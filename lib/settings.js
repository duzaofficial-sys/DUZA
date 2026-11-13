import { admin } from './serverTools'

export const DEFAULT_SETTINGS = {
  service_fee_step: 50,
  service_fee_tier: 5000,
  subscription_price: 2000,
  promotion_price_per_week: 500,
  free_delivery_slots: 20,
  promo_min_order: 2000,
  promo_discount_slots: 5,
  promo_discount_percent: 5,
  default_delivery_fee: 800,
  extra_item_delivery_fee: 250,
  delivery_markup: 50,
  processor_fee_bps: 150,
  processor_fee_cap: 2000,
   customer_bears_processor_fee: 1
}

export async function getSettings() {
  const { data } = await admin.from('platform_settings').select('key, value')
  const settings = { ...DEFAULT_SETTINGS }
  for (const row of data || []) {
    if (!(row.key in settings)) continue
    const n = Number(row.value)
    if (Number.isNaN(n) || n < 0) continue
    if (row.key === 'service_fee_tier' && n === 0) continue
    settings[row.key] = n
  }
  return settings
}

export function feeFor(subtotal, settings) {
  return Math.ceil(subtotal / settings.service_fee_tier) * settings.service_fee_step
}

// True only if this person finished the two-step (authenticator) login
export function tokenIsTwoStep(req) {
  try {
    const token = (req.headers.get('authorization') || '').slice(7)
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
    return payload.aal === 'aal2'
  } catch (e) {
    return false
  }
}

// Has this customer not had free delivery yet, and are slots still open?
export async function freeDeliveryAvailable(userId, settings) {
  if (!settings.free_delivery_slots || settings.free_delivery_slots <= 0) return false
  const { data: mine } = await admin
    .from('free_delivery_grants')
    .select('id')
    .eq('user_id', userId)
    .eq('kind', 'delivery')
    .neq('status', 'void')
    .limit(1)
  if (mine && mine.length > 0) return false
  const { count } = await admin
    .from('free_delivery_grants')
    .select('id', { count: 'exact', head: true })
    .eq('kind', 'delivery')
    .neq('status', 'void')
  return (count || 0) < settings.free_delivery_slots
}

// The promo percent for this customer's free-delivery order (0 when the promo slots are used up)
export async function promoDiscountPercent(settings) {
  if (!settings.promo_discount_slots || settings.promo_discount_slots <= 0) return 0
  if (!settings.promo_discount_percent || settings.promo_discount_percent <= 0) return 0
  const { count } = await admin
    .from('free_delivery_grants')
    .select('id', { count: 'exact', head: true })
    .eq('kind', 'delivery')
    .neq('status', 'void')
  return (count || 0) < settings.promo_discount_slots ? settings.promo_discount_percent : 0
}
// The payment company's fee, worked out so the customer covers it.
// It is charged on the whole total, so it is added on top of everything else.
export function processorFeeFor(amountBeforeFee, settings) {
  if (!settings.customer_bears_processor_fee) return 0
  const rate = Number(settings.processor_fee_bps || 0) / 10000
  if (!rate || amountBeforeFee <= 0) return 0
  const cap = Number(settings.processor_fee_cap || 0)
  const fee = amountBeforeFee / (1 - rate) - amountBeforeFee
  return Math.ceil(cap > 0 ? Math.min(cap, fee) : fee)
}
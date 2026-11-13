import { NextResponse } from 'next/server'
import { admin, getUser } from '../../../../lib/serverTools'
import { tokenIsTwoStep } from '../../../../lib/settings'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// The most and least each setting may be. Stops typos like 20000000.
const LIMITS = {
  service_fee_step: [0, 1000],
  service_fee_tier: [500, 100000],
  subscription_price: [100, 100000],
  promotion_price_per_week: [50, 100000],
  free_delivery_slots: [0, 10000],
  promo_min_order: [0, 100000],
  referrals_enabled: [0, 1],
  referral_credit: [0, 5000],
  referral_min_order: [0, 100000],
  vendor_referral_target: [1, 1000],
  vendor_reward_max_months: [1, 24],
  vendor_discount_percent: [1, 90],
  promo_discount_slots: [0, 1000],
  promo_discount_percent: [0, 50],
  vendor_bears_paystack_fee: [0, 1],
  logistics_enabled: [0, 1],
  delivery_duza_percent: [0, 100],
  delivery_code_max_tries: [1, 20],
  default_delivery_fee: [0, 100000],
  extra_item_delivery_fee: [0, 100000],
  rider_pay_after_confirmation: [0, 1],
  refund_window_days: [1, 60],
    delivery_markup: [0, 5000],
  processor_fee_bps: [0, 1000],
  processor_fee_cap: [0, 100000],
  customer_bears_processor_fee: [0, 1]
}

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

export async function POST(req) {
  const user = await getUser(req)
  if (!user) return fail('Please log in first.', 401)

  const { data: adminRow } = await admin.from('admins').select('id').eq('user_id', user.id).maybeSingle()
  if (!adminRow) return fail('Only DUZA admins can change settings.', 403)
  if (!tokenIsTwoStep(req)) return fail('Please finish your two-step login first.', 403)

  let body
  try {
    body = await req.json()
  } catch (e) {
    return fail('That request was not valid.')
  }

  const values = body.values || {}
  const rows = []
  for (const key of Object.keys(values)) {
    if (!LIMITS[key]) continue
    const number = Number(values[key])
    const [min, max] = LIMITS[key]
    if (!Number.isInteger(number) || number < min || number > max) {
      return fail('Each amount must be a whole number between ' + min + ' and ' + max + ' (' + key + ').')
    }
    rows.push({ key, value: number, updated_at: new Date().toISOString() })
  }
  if (rows.length === 0) return fail('Nothing to save.')

  const { error } = await admin.from('platform_settings').upsert(rows, { onConflict: 'key' })
  if (error) return fail('Could not save. Please try again.', 500)

  return NextResponse.json({ success: true })
}
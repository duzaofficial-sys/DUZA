import { admin, paystackRequest } from './serverTools'
export const SUBSCRIPTION_PRICE = 2000
export const PROMOTION_PRICE_PER_WEEK = 500
export const PROMOTION_WEEKS = [1, 2, 4]

export async function fulfilPlatformPayment(reference) {
  const { data: row } = await admin
    .from('platform_payments')
    .select('*')
    .eq('reference', reference)
    .maybeSingle()
  if (!row) return { ok: false, error: 'Payment not found.' }
  if (row.status === 'paid') return { ok: true, kind: row.kind, already: true }

  const check = await paystackRequest('/transaction/verify/' + encodeURIComponent(reference), { method: 'GET' })
  const tx = check.json && check.json.data
  if (!check.ok || !tx) return { ok: false, error: 'We could not confirm that payment yet.' }
  if (tx.status !== 'success') return { ok: false, error: 'This payment was not completed.' }
  if (Number(tx.amount) !== row.amount * 100) return { ok: false, error: 'The amount paid does not match.' }

  // Claim it once, so the webhook and the page can never both apply it
  const { data: claimed } = await admin
    .from('platform_payments')
    .update({ status: 'paid', paid_at: new Date().toISOString() })
    .eq('reference', reference)
    .eq('status', 'pending')
    .select()
    .maybeSingle()
  if (!claimed) return { ok: true, kind: row.kind, already: true }

  try {
    if (row.kind === 'subscription') {
      const { data: vendor } = await admin
        .from('vendors')
        .select('subscription_expires_at')
        .eq('id', row.vendor_id)
        .maybeSingle()
      const current = vendor && vendor.subscription_expires_at ? new Date(vendor.subscription_expires_at) : null
      const base = current && current > new Date() ? current : new Date()
      base.setMonth(base.getMonth() + 1)
      const { error } = await admin
        .from('vendors')
        .update({ subscription_expires_at: base.toISOString() })
        .eq('id', row.vendor_id)
      if (error) throw error
       if (row.discount_used) {
        const { data: rw } = await admin
          .from('vendor_rewards')
          .select('discount_months_left')
          .eq('vendor_id', row.vendor_id)
          .maybeSingle()
        if (rw && rw.discount_months_left > 0) {
          await admin
            .from('vendor_rewards')
            .update({ discount_months_left: rw.discount_months_left - 1, updated_at: new Date().toISOString() })
            .eq('vendor_id', row.vendor_id)
        }
      }     
      await admin.from('notifications').insert({
        vendor_id: row.vendor_id,
        type: 'subscription',
        message: 'Your subscription is active until ' + base.toDateString()
      })
    } else {
      const days = (row.weeks || 1) * 7
      const startsAt = new Date()
      const endsAt = new Date()
      endsAt.setDate(endsAt.getDate() + days)
      const { error } = await admin.from('promotions').insert({
        product_id: row.product_id,
        vendor_id: row.vendor_id,
        promotion_type: 'Product of the Week',
        duration_days: days,
        promotion_price: row.amount,
        status: 'active',
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString()
      })
      if (error) throw error
      await admin.from('notifications').insert({
        vendor_id: row.vendor_id,
        type: 'promotion',
        message: 'Your promotion is now live for ' + row.weeks + ' week' + (row.weeks > 1 ? 's' : '')
      })
    }
  } catch (e) {
    // Put it back so a retry can finish the job
    await admin.from('platform_payments').update({ status: 'pending', paid_at: null }).eq('reference', reference)
    return { ok: false, error: 'Payment received but we could not apply it. Please refresh and try again.' }
  }

  return { ok: true, kind: row.kind }
}
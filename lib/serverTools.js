import 'server-only'
import { createClient } from '@supabase/supabase-js'


export const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
)

export async function getUser(req) {
  const header = req.headers.get('authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) return null
  const { data, error } = await admin.auth.getUser(token)
  if (error || !data || !data.user) return null
  return data.user
}

export async function paystackRequest(path, options = {}) {
  const res = await fetch('https://api.paystack.co' + path, {
    ...options,
    headers: {
      Authorization: 'Bearer ' + process.env.PAYSTACK_SECRET_KEY,
      'Content-Type': 'application/json'
    }
  })
  const json = await res.json().catch(() => ({}))
  return { ok: res.ok && json.status === true, json }
}

export async function getSubaccount(vendorId) {
  const { data: payout } = await admin
    .from('vendor_payouts')
    .select('paystack_subaccount_code')
    .eq('vendor_id', vendorId)
    .maybeSingle()
  if (payout && payout.paystack_subaccount_code) return payout.paystack_subaccount_code

  const { data: vendor } = await admin
    .from('vendors')
    .select('paystack_subaccount_code')
    .eq('id', vendorId)
    .maybeSingle()
  return (vendor && vendor.paystack_subaccount_code) || ''
}

export async function fulfilReference(reference) {
  const { data: checkout } = await admin.from('checkouts').select('*').eq('reference', reference).maybeSingle()
  if (!checkout) {
    return { ok: false, status: 'unknown', error: 'We could not find that payment.' }
  }

  if (checkout.order_id) {
    return { ok: true, status: 'paid', orderId: checkout.order_id, vendorId: checkout.vendor_id, kind: checkout.kind }
  }

  const check = await paystackRequest('/transaction/verify/' + encodeURIComponent(reference))
  const trx = check.json && check.json.data
  if (!check.ok || !trx) {
    return { ok: false, status: 'pending', error: 'We could not confirm the payment yet.' }
  }
  if (['pending', 'ongoing', 'processing', 'queued'].includes(trx.status)) {
    return { ok: false, status: 'pending', error: 'The payment is still being confirmed.' }
  }
  if (trx.status !== 'success') {
    return { ok: false, status: 'failed', error: 'The payment was not completed, so you have not been charged.' }
  }
  if (Number(trx.amount) !== Math.round(Number(checkout.total) * 100) || trx.currency !== 'NGN') {
    await admin.from('checkouts').update({ status: 'mismatch' }).eq('id', checkout.id)
    return {
      ok: false,
      status: 'mismatch',
      error: 'The amount paid does not match this order. Please contact DUZA support with reference ' + reference + '.'
    }
  }

  const d = checkout.details || {}
  const { data: order, error: orderError } = await admin
    .from('orders')
    .insert({
      buyer_id: checkout.buyer_id,
      vendor_id: checkout.vendor_id,
      status: 'pending',
      total_amount: checkout.total,
      delivery_method: checkout.method,
      delivery_fee: checkout.delivery_charge,
      rider_fee: checkout.rider_fee,
      delivery_fee_payment: Number(checkout.rider_fee) > 0 ? 'on_arrival' : 'online',
      buyer_name: d.name || null,
      buyer_phone: d.phone || null,
      delivery_address: d.address || null,
      buyer_location: d.location || null,
      payment_ref: reference
    })
    .select()
    .single()

  if (orderError) {
    console.error('ORDER SAVE FAILED:', orderError)
    const { data: existing } = await admin.from('orders').select('id').eq('payment_ref', reference).maybeSingle()
    if (existing) {
      await admin
        .from('checkouts')
        .update({ status: 'paid', order_id: existing.id, paid_at: new Date().toISOString() })
        .eq('id', checkout.id)
      return { ok: true, status: 'paid', orderId: existing.id, vendorId: checkout.vendor_id, kind: checkout.kind }
    }
    return {
      ok: false,
      status: 'error',
      error: 'Your payment was received, but we could not save the order. Please contact DUZA with reference ' + reference + '.'
    }
  }
    if (Number(checkout.credit_used) > 0) {
    await admin.from('credit_ledger').insert({
      user_id: checkout.buyer_id,
      amount: -Number(checkout.credit_used),
      kind: 'spent',
      reference,
      note: 'Used on order #' + order.id
    })
  }

  const items = checkout.items || []
  await admin.from('order_items').insert(
    items.map((i) => ({
      order_id: order.id,
      product_id: i.product_id,
      quantity: i.quantity,
      price_at_purchase: i.price,
      variant_id: i.variant_id || null,
      variant_label: i.variant_label || null
    }))
  )

  let stockProblem = false
  for (const i of items) {
    const { data: ok } = i.variant_id
      ? await admin.rpc('take_variant_stock', { p_variant: i.variant_id, p_qty: i.quantity })
      : await admin.rpc('take_stock', { p_product: i.product_id, p_qty: i.quantity })
    if (ok === false) stockProblem = true
  }

  if (checkout.kind === 'request' && checkout.request_id) {
    await admin
      .from('delivery_requests')
      .update({ status: 'paid', order_id: order.id })
      .eq('id', checkout.request_id)
  }
  const promoDelivery = Number(d.free_delivery || 0)
  if (promoDelivery > 0) {
    await admin.from('free_delivery_grants').insert({
      user_id: checkout.buyer_id,
      vendor_id: checkout.vendor_id,
      order_id: order.id,
      amount: promoDelivery,
      status: 'owed'
    })
    await admin.from('orders').update({ promo_delivery_fee: promoDelivery }).eq('id', order.id)
  }
  const rider = Number(checkout.rider_fee)
  await admin.from('notifications').insert({
    vendor_id: checkout.vendor_id,
    type: 'order',
    message:
      'New order #' + order.id + ' — ₦' + checkout.total +
      (rider > 0 ? ' (collect ₦' + rider + ' delivery on arrival)' : '') +
      (stockProblem ? '. Stock ran short, please check this order.' : '') +
      (promoDelivery > 0 ? '. Free delivery order: DUZA will pay you the ₦' + promoDelivery + ' delivery fee' : '')
  })

  await admin
    .from('checkouts')
    .update({ status: 'paid', order_id: order.id, paid_at: new Date().toISOString() })
    .eq('id', checkout.id)

  return { ok: true, status: 'paid', orderId: order.id, vendorId: checkout.vendor_id, kind: checkout.kind }
}
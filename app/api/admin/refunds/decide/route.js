import { NextResponse } from 'next/server'
import { admin, getUser, paystackRequest } from '../../../../../lib/serverTools'
import { tokenIsTwoStep } from '../../../../../lib/settings'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

async function tell(userId, message, orderId) {
  await admin.from('user_notifications').insert({ user_id: userId, kind: 'refund', message, order_id: orderId, link: '/account?tab=orders' })
}

export async function POST(req) {
  const user = await getUser(req)
  if (!user) return fail('Please log in first.', 401)
  const { data: adminRow } = await admin.from('admins').select('id').eq('user_id', user.id).maybeSingle()
  if (!adminRow) return fail('Only DUZA admins can decide refunds.', 403)
  if (!tokenIsTwoStep(req)) return fail('Please finish your two-step login first.', 403)

  let body
  try {
    body = await req.json()
  } catch (e) {
    return fail('That request was not valid.')
  }
  const id = Number(body.id)
  const action = String(body.action || '')
  const note = String(body.note || '').slice(0, 300)

  const { data: r } = await admin.from('refund_requests').select('*').eq('id', id).maybeSingle()
  if (!r) return fail('Request not found.', 404)
  const { data: order } = await admin.from('orders').select('id, payment_ref').eq('id', r.order_id).maybeSingle()

  if (action === 'reject') {
    const { data: done } = await admin
      .from('refund_requests')
      .update({ status: 'rejected', admin_note: note, decided_by: user.id, decided_at: new Date().toISOString() })
      .eq('id', id)
      .in('status', ['requested', 'failed', 'approved'])
      .select('id')
      .maybeSingle()
    if (!done) return fail('This request was already handled.')
    await tell(r.buyer_id, 'Your refund request for order #' + r.order_id + ' was not approved.' + (note ? ' ' + note : ''), r.order_id)
    return NextResponse.json({ success: true })
  }

  if (action === 'manual') {
    const reference = String(body.reference || '').trim().slice(0, 100)
    if (reference.length < 3) return fail('Enter the refund reference.')
    const amount = Math.round(Number(body.amount || r.amount) * 100) / 100
    const { error } = await admin.rpc('finish_item_refund', { p_request: id, p_amount: amount, p_admin: user.id, p_reference: reference })
    if (error) return fail(error.message)
    await tell(r.buyer_id, 'Your refund of ₦' + amount.toLocaleString() + ' for order #' + r.order_id + ' has been sent.', r.order_id)
    return NextResponse.json({ success: true })
  }

  if (action === 'approve') {
    const amount = Math.round(Number(body.amount || r.amount) * 100) / 100
    if (!amount || amount <= 0 || amount > Number(r.amount) + 0.004) return fail('The refund cannot be more than the product amount.')
    if (!order || !order.payment_ref) return fail('This order has no payment record.')

    // Claim it first, so a double click cannot refund twice
    const { data: claimed } = await admin
      .from('refund_requests')
      .update({ status: 'approved', admin_note: note, decided_by: user.id, decided_at: new Date().toISOString() })
      .eq('id', id)
      .in('status', ['requested', 'failed'])
      .select('id')
      .maybeSingle()
    if (!claimed) return fail('This request was already handled.')

    const res = await paystackRequest('/refund', {
      method: 'POST',
      body: JSON.stringify({
        transaction: order.payment_ref,
        amount: Math.round(amount * 100),
        merchant_note: 'Refund for order #' + r.order_id,
        refund_ref: 'rf_item_' + id
      })
    })
    if (!res.ok || (res.json && res.json.status === false)) {
      const why = (res.json && res.json.message) || 'The payment provider could not start the refund.'
      await admin.from('refund_requests').update({ status: 'failed', admin_note: why }).eq('id', id)
      return fail(why + ' You can refund from the provider dashboard and use "I refunded it myself".')
    }

    const { error } = await admin.rpc('finish_item_refund', { p_request: id, p_amount: amount, p_admin: user.id, p_reference: 'rf_item_' + id })
    if (error) return fail(error.message)
    await tell(r.buyer_id, 'Your refund of ₦' + amount.toLocaleString() + ' for order #' + r.order_id + ' has been started. It can take a little time to reach your account.', r.order_id)
    await admin.from('notifications').insert({
      vendor_id: r.vendor_id, type: 'order', message: 'A refund of ₦' + amount.toLocaleString() + ' was approved on order #' + r.order_id + '.'
    })
    return NextResponse.json({ success: true })
  }

  return fail('Unknown action.')
}
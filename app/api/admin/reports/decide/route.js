import { NextResponse } from 'next/server'
import { admin, getUser, paystackRequest } from '../../../../../lib/serverTools'
import { tokenIsTwoStep } from '../../../../../lib/settings'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status })
}
const round2 = (n) => Math.round(Number(n) * 100) / 100

export async function POST(req) {
  const user = await getUser(req)
  if (!user) return fail('Please log in first.', 401)
  const { data: adminRow } = await admin.from('admins').select('id').eq('user_id', user.id).maybeSingle()
  if (!adminRow) return fail('Only DUZA admins can decide reports.', 403)
  if (!tokenIsTwoStep(req)) return fail('Please finish your two-step login first.', 403)

  let body
  try {
    body = await req.json()
  } catch (e) {
    return fail('That request was not valid.')
  }
  const reportId = String(body.reportId || '')
  const decision = String(body.decision || '')
  const note = String(body.note || '').trim().slice(0, 500)
  const manualReference = String(body.manualReference || '').trim().slice(0, 100)
  if (!['full_refund', 'partial_refund', 'rejected'].includes(decision)) return fail('Choose a decision.')

  const { data: report } = await admin.from('order_reports').select('*').eq('id', reportId).maybeSingle()
  if (!report) return fail('Report not found.', 404)
  if (report.status === 'resolved') return fail('This report is already closed.')

  async function tell(message) {
    await admin.from('user_notifications').insert({
      user_id: report.customer_id, kind: 'refund', message, order_id: report.order_id, link: '/account?tab=orders'
    })
    await admin.from('notifications').insert({ vendor_id: report.vendor_id, type: 'order', message: 'DUZA decided the report on order #' + report.order_id + '.' })
  }

  // No refund
  if (decision === 'rejected') {
    const { data: done } = await admin
      .from('order_reports')
      .update({ status: 'resolved', admin_decision: 'rejected', admin_note: note || null, decided_at: new Date().toISOString(), last_sender_role: 'admin' })
      .eq('id', reportId)
      .eq('status', 'open')
      .select('id')
      .maybeSingle()
    if (!done) return fail('This report was already handled.')
    await tell('DUZA looked at your report on order #' + report.order_id + ' and did not approve a refund.' + (note ? ' ' + note : ''))
    return NextResponse.json({ success: true })
  }

  // A refund
  const amount = round2(body.amount)
  if (!amount || amount <= 0) return fail('Enter the refund amount.')
  const vendorShare = round2(Math.min(Math.max(Number(body.vendorShare || 0), 0), amount))

  const { data: fin } = await admin.from('order_financials').select('customer_paid, refunded_total').eq('order_id', report.order_id).maybeSingle()
  if (fin && amount > Number(fin.customer_paid) - Number(fin.refunded_total) + 0.004) {
    return fail('That is more than the customer paid for this order, less refunds already sent.')
  }
  const { data: order } = await admin.from('orders').select('id, payment_ref').eq('id', report.order_id).maybeSingle()
  if (!manualReference && (!order || !order.payment_ref)) return fail('This order has no payment record. Refund it yourself and use "I refunded it myself".')

  // Claim it first, so a double click cannot refund twice
  const claim = admin
    .from('order_reports')
    .update({ refund_status: 'pending' })
    .eq('id', reportId)
    .eq('status', 'open')
  const { data: claimed } = await (manualReference
    ? claim.or('refund_status.is.null,refund_status.eq.failed,refund_status.eq.pending')
    : claim.or('refund_status.is.null,refund_status.eq.failed')
  ).select('id').maybeSingle()
  if (!claimed) return fail('This report is already being handled.')

  const reference = manualReference || 'rf_rep_' + reportId.replace(/-/g, '').slice(0, 24)
  if (!manualReference) {
    const res = await paystackRequest('/refund', {
      method: 'POST',
      body: JSON.stringify({
        transaction: order.payment_ref,
        amount: Math.round(amount * 100),
        merchant_note: 'Refund for order #' + report.order_id,
        refund_ref: reference
      })
    })
    if (!res.ok || (res.json && res.json.status === false)) {
      const why = (res.json && res.json.message) || 'The payment provider could not start the refund.'
      await admin.from('order_reports').update({ refund_status: 'failed' }).eq('id', reportId)
      return fail(why + ' You can send the refund yourself and tick "I refunded it myself".')
    }
  }

  const { error } = await admin.rpc('finish_report_refund', {
    p_report: reportId, p_decision: decision, p_amount: amount, p_vendor_share: vendorShare,
    p_note: note, p_admin: user.id, p_reference: reference
  })
  if (error) return fail('The refund was sent, but saving it failed: ' + error.message + ' Tick "I refunded it myself" and use reference ' + reference + ' to finish.')

  await tell('Your refund of ₦' + amount.toLocaleString() + ' for order #' + report.order_id + ' has been sent. It can take a little while to reach your account.' + (note ? ' ' + note : ''))
  return NextResponse.json({ success: true })
}
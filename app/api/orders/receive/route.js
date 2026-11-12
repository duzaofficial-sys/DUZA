import { NextResponse } from 'next/server'
import { admin, getUser } from '../../../../lib/serverTools'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

export async function POST(req) {
  const user = await getUser(req)
  if (!user) return fail('Please log in first.', 401)

  let body
  try {
    body = await req.json()
  } catch (e) {
    return fail('That request was not valid.')
  }

  const { data: order } = await admin.from('orders').select('*').eq('id', body.orderId).maybeSingle()
  if (!order || order.buyer_id !== user.id) return fail('Order not found.', 404)
  if (order.status !== 'completed') return fail('This order has not been marked completed by the shop yet.')
  if (order.received_at) return NextResponse.json({ success: true, already: true })
  if (order.payout_status === 'disputed') return fail('This order has an open report, so it cannot be confirmed yet.')

  const { data: updated } = await admin
    .from('orders')
    .update({ received_at: new Date().toISOString(), received_by: 'customer', payout_status: 'released' })
    .eq('id', order.id)
    .is('received_at', null)
    .select()
    .maybeSingle()
  if (!updated) return NextResponse.json({ success: true, already: true })

  await admin.from('notifications').insert({
    vendor_id: order.vendor_id,
    type: 'order',
    message: 'Order #' + order.id + ' was confirmed as received by the customer.'
  })
  return NextResponse.json({ success: true })
}
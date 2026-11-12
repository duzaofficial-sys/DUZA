import { NextResponse } from 'next/server'
import { admin, getUser, paystackRequest } from '../../../../lib/serverTools'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// IMPORTANT: change these words if your statuses are spelled differently
const BUYER_CAN_CANCEL = ['pending']
const STAFF_CAN_CANCEL = ['pending', 'confirmed', 'processing', 'ready_for_delivery']

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status })
}
// True only if this person finished the two-step (authenticator) login
function tokenIsTwoStep(req) {
  try {
    const token = (req.headers.get('authorization') || '').slice(7)
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
    return payload.aal === 'aal2'
  } catch (e) {
    return false
  }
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

  const orderId = body.orderId
  const reason = String(body.reason || '').slice(0, 300)
  if (!orderId) return fail('Which order?')

  const { data: order } = await admin.from('orders').select('*').eq('id', orderId).maybeSingle()
  if (!order) return fail('Order not found.', 404)

  // Work out who is asking
  let role = ''
  if (order.buyer_id === user.id) role = 'buyer'
  const { data: vendor } = await admin
    .from('vendors')
    .select('id, name')
    .eq('id', order.vendor_id)
    .maybeSingle()
  if (!role && vendor) {
    const { data: owner } = await admin.from('vendors').select('user_id').eq('id', vendor.id).maybeSingle()
    if (owner && owner.user_id === user.id) role = 'vendor'
  }
  if (!role) {
    const { data: isAdmin } = await admin.from('admins').select('id').eq('user_id', user.id).maybeSingle()
    if (isAdmin) {
      if (!tokenIsTwoStep(req)) return fail('Please finish your two-step login first.', 403)
      role = 'admin'
    }
  }
  if (!role) return fail('You cannot cancel this order.', 403)

  const allowed = role === 'buyer' ? BUYER_CAN_CANCEL : STAFF_CAN_CANCEL
  if (!allowed.includes(order.status)) {
    return fail(
      role === 'buyer'
        ? 'The shop has already started on this order. Please message the shop to ask for a cancellation.'
        : 'This order can no longer be cancelled.'
    )
  }

  // Claim the order once, so it can never be cancelled (and refunded) twice
  const { data: claimed } = await admin
    .from('orders')
    .update({
      status: 'cancelled',
      cancelled_at: new Date().toISOString(),
      cancelled_by: role,
      cancel_reason: reason || null,
      refund_status: order.payment_ref ? 'pending' : 'none'
    })
    .eq('id', orderId)
    .in('status', allowed)
    .select()
    .maybeSingle()
    await admin.from('free_delivery_grants').update({ status: 'void' }).eq('order_id', orderId).in('status', ['owed', 'included'])
  const { data: delivery } = await admin
    .from('deliveries')
    .select('id, rider_id, status')
    .eq('order_id', orderId)
    .maybeSingle()
  if (delivery && !['delivered', 'cancelled'].includes(delivery.status)) {
    await admin.from('deliveries').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', delivery.id)
    if (delivery.rider_id) {
      const { data: riderRow } = await admin.from('riders').select('user_id').eq('id', delivery.rider_id).maybeSingle()
      if (riderRow && riderRow.user_id) {
        await admin.from('user_notifications').insert({
          user_id: riderRow.user_id,
          kind: 'cancelled',
          message: 'Order #' + orderId + ' was cancelled. No delivery is needed.',
          order_id: orderId,
          link: '/rider'
        })
      }
    }
  }    
  if (order.payment_ref) {
    const { data: usedRow } = await admin
      .from('checkouts')
      .select('credit_used')
      .eq('reference', order.payment_ref)
      .maybeSingle()
    if (usedRow && Number(usedRow.credit_used) > 0) {
      await admin.from('credit_ledger').insert({
        user_id: order.buyer_id,
        amount: Number(usedRow.credit_used),
        kind: 'refund',
        reference: order.payment_ref,
        note: 'Returned from cancelled order #' + orderId
      })
    }
  }
  // Put the stock back on the shelf
  const { data: items } = await admin
    .from('order_items')
    .select('product_id, quantity, variant_id')
    .eq('order_id', orderId)
  for (const item of items || []) {
    if (item.variant_id) {
      // A size/colour option: its stock goes back, and the product total follows automatically
      const { data: variant } = await admin
        .from('product_variants')
        .select('stock')
        .eq('id', item.variant_id)
        .maybeSingle()
      if (variant) {
        await admin
          .from('product_variants')
          .update({ stock: Number(variant.stock) + Number(item.quantity) })
          .eq('id', item.variant_id)
      }
    } else {
      const { data: product } = await admin.from('products').select('stock').eq('id', item.product_id).maybeSingle()
      if (product && product.stock !== null && product.stock !== undefined) {
        await admin
          .from('products')
          .update({ stock: Number(product.stock) + Number(item.quantity) })
          .eq('id', item.product_id)
      }
    }
  }

  // Refund, only if the buyer paid online
  let refund = 'none'
  if (order.payment_ref) {
    const { data: checkout } = await admin
      .from('checkouts')
      .select('total, status')
      .eq('reference', order.payment_ref)
      .maybeSingle()

    if (checkout && checkout.status === 'paid') {
      const result = await paystackRequest('/refund', {
        method: 'POST',
        body: JSON.stringify({ transaction: order.payment_ref })
      })
      if (result.ok && result.json && result.json.status) {
        refund = 'requested'
        await admin
          .from('orders')
          .update({ refund_status: 'requested', refund_amount: checkout.total })
          .eq('id', orderId)
      } else {
        refund = 'failed'
        await admin.from('orders').update({ refund_status: 'failed' }).eq('id', orderId)
      }
    } else {
      await admin.from('orders').update({ refund_status: 'none' }).eq('id', orderId)
    }
  }

  // Tell the other side
  try {
    if (role !== 'vendor') {
      await admin.from('notifications').insert({
        vendor_id: order.vendor_id,
        type: 'order',
        message: 'Order #' + orderId + ' was cancelled' + (role === 'buyer' ? ' by the customer.' : ' by DUZA.')
      })
    }
    if (role !== 'buyer') {
      await admin.from('messages').insert({
        vendor_id: order.vendor_id,
        buyer_id: order.buyer_id,
        sender: 'vendor',
        order_id: orderId,
        body:
          'Order #' + orderId + ' was cancelled' +
          (role === 'admin' ? ' by DUZA.' : ' by the shop.') +
          (reason ? ' Reason: ' + reason : '') +
          (refund === 'requested' ? ' Your refund has been started.' : '')
      })
    }
  } catch (e) {}

  return NextResponse.json({ success: true, refund })
}
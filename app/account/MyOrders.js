'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'
import DeliveryRequests from './DeliveryRequests'
import { estimateRange } from '../deliveryEstimate'
import OrderMessage from '../OrderMessage'
import ReportProblem from './ReportProblem'
import ReviewOrder from './ReviewOrder'
import DeliveryTracker from '../DeliveryTracker'
import BuyAgain from './BuyAgain'
// import OrderItemsPanel from './OrderItemsPanel'
const steps = ['pending', 'confirmed', 'processing', 'ready_for_delivery', 'completed']

function stepLabel(step, method) {
  if (step === 'pending') return 'Placed'
  if (step === 'confirmed') return 'Confirmed'
  if (step === 'processing') return 'Preparing'
  if (step === 'ready_for_delivery') return method === 'delivery' ? 'Ready for delivery' : 'Ready for pickup'
  return 'Completed'
}

function Tracker({ status, method }) {
  const current = steps.indexOf(status)
  return (
    <div style={{ display: 'flex', gap: 4, marginTop: 14, flexWrap: 'wrap' }}>
      {steps.map((s, i) => {
        const done = i < current
        const now = i === current
        return (
          <div key={s} style={{ flex: '1 1 70px', minWidth: 70, textAlign: 'center' }}>
            <div style={{
              height: 6,
              borderRadius: 3,
              marginBottom: 6,
              background: done ? '#0B5E1E' : now ? '#D4AF37' : '#e2e8f0'
            }} />
            <span style={{
              fontSize: 11,
              color: now ? '#b45309' : done ? '#0B5E1E' : 'var(--text-muted)',
              fontWeight: now ? 700 : 400
            }}>
              {stepLabel(s, method)}
            </span>
          </div>
        )
      })}
    </div>
  )
}
function timeLeft(deadline) {
  if (!deadline) return ''
  const ms = new Date(deadline) - new Date()
  if (ms <= 0) return 'a few minutes'
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  return h > 0 ? h + 'h ' + m + 'm' : m + ' minutes'
}
export default function MyOrders({ userId, onChange }) {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [cancellingId, setCancellingId] = useState(null)
  const [receivingId, setReceivingId] = useState(null)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)

    const { data: orderRows } = await supabase
      .from('orders')
      .select('*')
      .eq('buyer_id', userId)
      .order('id', { ascending: false })
    const rows = orderRows || []

    const orderIds = rows.map((o) => o.id)
    let items = []
    if (orderIds.length > 0) {
      const { data: itemRows } = await supabase
        .from('order_items')
        .select('*, products(name)')
        .in('order_id', orderIds)
      items = itemRows || []
    }

    const vendorIds = [...new Set(rows.map((o) => o.vendor_id))]
    const vendorNames = {}
    const vendorDays = {}
    if (vendorIds.length > 0) {
      const { data: vendorRows } = await supabase
        .from('vendors')
        .select('id, name, delivery_days_min, delivery_days_max')
        .in('id', vendorIds)
      for (const v of vendorRows || []) {
        vendorNames[v.id] = v.name
        vendorDays[v.id] = { min: v.delivery_days_min, max: v.delivery_days_max }
      }
    }

    setOrders(
      rows.map((o) => ({
        ...o,
        shopName: vendorNames[o.vendor_id] || 'Shop #' + o.vendor_id,
        days: vendorDays[o.vendor_id]
       ,items: items.filter((i) => i.order_id === o.id)
      }))
    )
    setLoading(false)
  }
    async function cancelOrder(order) {
    const sure = confirm(
      'Cancel order #' + order.id + '?' + (order.payment_ref ? ' Your payment will be refunded in full.' : '')
    )
    if (!sure) return
    setCancellingId(order.id)
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const res = await fetch('/api/orders/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ orderId: order.id, reason: 'Cancelled by the customer' })
    })
    const result = await res.json().catch(() => ({}))
    setCancellingId(null)
    if (!res.ok || result.error) {
      alert(result.error || 'Could not cancel this order.')
      return
    }
    if (result.refund === 'failed') {
      alert('Your order is cancelled, but we could not start the refund automatically. Please contact Help and we will sort it out.')
    }
    await load()
    onChange?.()
  }
  async function confirmReceived(order) {
    setReceivingId(order.id)
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const res = await fetch('/api/orders/receive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ orderId: order.id })
    })
    const result = await res.json().catch(() => ({}))
    setReceivingId(null)
    if (!res.ok || result.error) {
      alert(result.error || 'Could not confirm. Please try again.')
      return
    }
    await load()
    onChange?.()
  }
  let visible = orders
  if (filter === 'inprogress') {
    visible = orders.filter((o) => !['completed', 'cancelled', 'refunded'].includes(o.status))
  }
  if (filter === 'completed') {
    visible = orders.filter((o) => o.status === 'completed')
  }
  if (filter === 'closed') {
    visible = orders.filter((o) => ['cancelled', 'refunded'].includes(o.status))
  }

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>My Orders</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Follow your orders from payment to delivery.</p>
            <DeliveryRequests userId={userId} onChange={() => { load(); onChange?.() }} />
      <div className="card" style={{ marginBottom: 20 }}>
        <select className="input" style={{ marginBottom: 0, maxWidth: 240 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All Orders</option>
          <option value="inprogress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="closed">Cancelled or Refunded</option>
        </select>
      </div>

      {loading && <p className="text-muted">Loading your orders...</p>}
      {!loading && visible.length === 0 && (
        <p className="text-muted">No orders to show here yet.</p>
      )}

      {visible.map((order) => {
        const closed = order.status === 'cancelled' || order.status === 'refunded'
        return (
          <div key={order.id} className="card" style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong style={{ color: 'var(--ink)' }}>Order #{order.id}</strong>
                <p className="text-muted" style={{ fontSize: 13, margin: '4px 0' }}>
                  {order.shopName} · {new Date(order.created_at).toLocaleDateString()} · {order.delivery_method === 'delivery' ? 'Delivery' : 'Pickup'}
                </p>
              </div>
              <div style={{ textAlign: 'right' }}>
                {closed && (
                  <span className="badge badge-orange">
                    {order.status === 'cancelled' ? 'Cancelled' : 'Refunded'}
                  </span>
                )}
                <p style={{ fontWeight: 700, color: 'var(--ink)', margin: '6px 0 0' }}>₦{order.total_amount}</p>
              </div>
            </div>

            <div style={{ marginTop: 8 }}>
              {order.items.map((it) => (
                <p key={it.id} style={{ fontSize: 14, margin: '2px 0' }}>
                  {it.products?.name || 'Product'}{it.variant_label ? ' (' + it.variant_label + ')' : ''} × {it.quantity} — ₦{it.price_at_purchase}
                  {order.status === 'completed' && it.product_id && (
                    <> · <a href={'/product/' + it.product_id + '#reviews'}>⭐ Rate</a></>
                  )}    
                </p>
              ))}
            </div>

                        {!closed && order.delivery_method === 'delivery' && order.status !== 'completed' &&
              estimateRange(order.days?.min, order.days?.max, new Date(order.created_at)) && (
                <p className="text-muted" style={{ fontSize: 13, margin: '12px 0 0' }}>
                  📅 Estimated delivery: <strong>{estimateRange(order.days.min, order.days.max, new Date(order.created_at))}</strong>
                </p>
              )}
              {Number(order.promo_delivery_fee) > 0 && (
              <p style={{ fontSize: 13, margin: '10px 0 0', color: 'var(--success)' }}>
              🎁 Delivery: <s style={{ opacity: 0.6 }}>₦{Number(order.promo_delivery_fee).toLocaleString()}</s> FREE, paid by DUZA.
               {Number(order.promo_discount) > 0 && (
                <> · <strong style={{ color: 'var(--success)' }}>🎁 Promo −₦{Number(order.promo_discount).toLocaleString()}</strong></>
               )}
             </p>
            )}
              {Number(order.rider_fee) > 0 && (
              <p style={{ fontSize: 13, margin: '10px 0 0', color: '#b45309' }}>
                🏍️ Remember to pay the rider ₦{Number(order.rider_fee).toLocaleString()} for delivery when your order arrives.
              </p>
            )}
            {!closed && <Tracker status={order.status} method={order.delivery_method} />}
            <DeliveryTracker orderId={order.id} role="buyer" />  
            <BuyAgain order={order} />            
            <div style={{ marginTop: 14 }}>
              <OrderMessage vendorId={order.vendor_id} buyerId={userId} orderId={order.id} from="buyer" />
            </div> 
            {!closed && order.status !== 'pending' && (
  <ReportProblem order={order} userId={userId} />
)}
{/* {order.status === 'completed' && <ReviewOrder order={order} userId={userId} />} */}
      
            {order.status === 'completed' && (
              <div style={{ background: 'var(--tint)', borderRadius: 10, padding: 12, marginTop: 14, fontSize: 14 }}>
                {order.received_at ? (
                  <span style={{ color: 'var(--success)', fontWeight: 600 }}>
                    ✅ Confirmed{order.received_by === 'auto' ? ' (confirmed automatically)' : ''}
                  </span>
                ) : (
                  <>
                    <p style={{ margin: '0 0 6px', fontWeight: 600, color: 'var(--ink)' }}>
                      {order.delivery_mode === 'logistics'
                        ? '📦 Your package was delivered with your code.'
                        : '📦 Is your package confirmed?'}
                    </p>
                    <p style={{ margin: '0 0 10px' }}>
                      {order.delivery_mode === 'logistics'
                        ? 'Please check that everything is correct and as described, then confirm within '
                        : 'Please check that you have it and that it is as described, then confirm within '}
                      <strong>{timeLeft(order.receipt_deadline)}</strong>. If you do nothing, we will confirm it for you.
                      Something wrong? Report a problem instead.
                    </p>
                    <button
                      onClick={() => confirmReceived(order)}
                      disabled={receivingId === order.id}
                      className="btn"
                      style={{ padding: '8px 16px', fontSize: 14 }}
                    >
                      {receivingId === order.id ? 'Saving...' : '✅ Yes, I have confirmed it'}
                    </button>
                  </>
                )}
              </div>
            )}
            {order.status === 'pending' && (
              <div style={{ marginTop: 14 }}>
                <button
                  onClick={() => cancelOrder(order)}
                  disabled={cancellingId === order.id}
                  className="btn btn-secondary"
                  style={{ padding: '8px 16px', fontSize: 14 }}
                >
                  {cancellingId === order.id ? 'Cancelling...' : 'Cancel order'}
                </button>
              </div>
            )}
            {['confirmed', 'processing', 'ready_for_delivery'].includes(order.status) && (
              <p className="text-muted" style={{ fontSize: 13, margin: '12px 0 0' }}>
                The shop has started on this order. To cancel it, use the Message the shop button below..
              </p>
            )}

            {closed && (
              <div style={{ background: 'var(--tint)', borderRadius: 8, padding: 10, marginTop: 12, fontSize: 14 }}>
                {order.cancelled_by === 'vendor'
                  ? 'The shop cancelled this order.'
                  : order.cancelled_by === 'admin'
                  ? 'DUZA cancelled this order.'
                  : 'You cancelled this order.'}
                {order.cancel_reason && order.cancelled_by !== 'buyer' ? ' Reason: ' + order.cancel_reason : ''}
                {order.refund_status === 'requested' && (
                  <>
                    <br />
                    💸 Your refund of ₦{Number(order.refund_amount || order.total_amount).toLocaleString()} has been started. It can take a few days to reach you.
                  </>
                )}
                {order.refund_status === 'failed' && (
                  <>
                    <br />
                    ⚠️ We could not start your refund automatically. Please contact Help and we will sort it out.
                  </>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
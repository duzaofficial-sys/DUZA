'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

const statuses = ['pending', 'confirmed', 'processing', 'ready_for_delivery', 'completed', 'cancelled', 'refunded']

const statusLabels = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  ready_for_delivery: 'Ready',
  completed: 'Completed',
  cancelled: 'Cancelled',
  refunded: 'Refunded'
}
// Cancelled and Refunded are not here on purpose. Use the Cancel order button.
const updatable = ['pending', 'confirmed', 'processing', 'ready_for_delivery', 'completed']
export default function AdminOrders({ onChange }) {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const { data: orderRows } = await supabase
      .from('orders')
      .select('*')
      .order('id', { ascending: false })
      .limit(200)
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

    const { data: vendorRows } = await supabase.from('vendors').select('id, name')
    const vendorNames = {}
    for (const v of vendorRows || []) {
      vendorNames[v.id] = v.name
    }

    const buyerIds = [...new Set(rows.map((o) => o.buyer_id))]
    const buyers = {}
    if (buyerIds.length > 0) {
      const { data: profileRows } = await supabase
        .from('profiles')
        .select('user_id, full_name, phone')
        .in('user_id', buyerIds)
      for (const p of profileRows || []) {
        buyers[p.user_id] = p
      }
    }

    setOrders(
      rows.map((o) => {
        const myItems = items.filter((i) => i.order_id === o.id)
        const itemsTotal = myItems.reduce((sum, i) => sum + Number(i.price_at_purchase) * i.quantity, 0)
        const fee = myItems.length > 0
          ? Math.max(0, Number(o.total_amount || 0) - Number(o.delivery_fee || 0) - itemsTotal)
          : null
        const buyer = buyers[o.buyer_id]
        const buyerLabel = buyer && buyer.full_name
          ? buyer.full_name + (buyer.phone ? ' (' + buyer.phone + ')' : '')
          : 'Customer ' + String(o.buyer_id).slice(0, 8)
        return {
          ...o,
          items: myItems,
          shopName: vendorNames[o.vendor_id] || 'Shop #' + o.vendor_id,
          buyerLabel,
          serviceFee: fee
        }
      })
    )
    setLoading(false)
  }

  async function changeStatus(order, newStatus) {
    if (newStatus === order.status) return
    if (newStatus === 'refunded' || newStatus === 'cancelled') {
      const ok = confirm(
        'Mark Order #' + order.id + ' as ' + statusLabels[newStatus].toLowerCase() +
        '? This only changes the status. Any money has to be returned through Paystack.'
      )
      if (!ok) return
    }
    setBusyId(order.id)
    const { data, error } = await supabase
      .from('orders')
      .update({ status: newStatus })
      .eq('id', order.id)
      .select()
    setBusyId(null)
    if (error || !data || data.length === 0) {
      alert('The update did not go through. Check the admin permission on the orders table.')
      return
    }
    await load()
    onChange?.()
  }
  async function cancelOrder(order) {
    const reason = prompt(
      'Why are you cancelling order #' + order.id + '? The customer and the shop will see this.' +
        (order.payment_ref ? ' The customer will be refunded in full.' : '')
    )
    if (reason === null) return
    setBusyId(order.id)
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const res = await fetch('/api/orders/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ orderId: order.id, reason })
    })
    const result = await res.json().catch(() => ({}))
    setBusyId(null)
    if (!res.ok || result.error) {
      alert(result.error || 'Could not cancel this order.')
      return
    }
    if (result.refund === 'failed') {
      alert(
        'The order is cancelled, but the refund could not be started automatically. ' +
        'Refund it by hand in the Paystack dashboard. Payment reference: ' + order.payment_ref
      )
    }
    await load()
    onChange?.()
  }
  let visible = orders
  if (filterStatus !== 'all') {
    visible = visible.filter((o) => o.status === filterStatus)
  }
  if (search.trim()) {
    const q = search.trim().toLowerCase().replace('#', '')
    visible = visible.filter((o) => {
      const productNames = o.items.map((i) => i.products?.name || '').join(' ')
      return [o.id, o.shopName, o.buyerLabel, productNames].join(' ').toLowerCase().includes(q)
    })
  }

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Orders</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Every order on DUZA. Step in when something goes wrong.</p>

      <div className="card" style={{ marginBottom: 20, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <input
          className="input"
          style={{ marginBottom: 0, flex: 1, minWidth: 180 }}
          placeholder="Search by order #, shop, customer or product..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input" style={{ marginBottom: 0, width: 190 }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="all">All Statuses</option>
          {statuses.map((s) => <option key={s} value={s}>{statusLabels[s]}</option>)}
        </select>
      </div>

      {loading && <p className="text-muted">Loading orders...</p>}
      {!loading && visible.length === 0 && <p className="text-muted">No orders match.</p>}

      {visible.map((order) => (
        <div key={order.id} className="card" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <strong style={{ color: 'var(--ink)' }}>Order #{order.id}</strong>
              <p className="text-muted" style={{ fontSize: 13, margin: '4px 0 0' }}>
                {order.shopName} · {new Date(order.created_at).toLocaleString()}
              </p>
              <p className="text-muted" style={{ fontSize: 13, margin: '2px 0 0' }}>
                Customer: {order.buyerLabel} · {order.delivery_method === 'delivery' ? 'Delivery' : 'Pickup'}
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span className={order.status === 'completed' ? 'badge badge-green' : 'badge badge-orange'}>
                {statusLabels[order.status] || order.status}
              </span>
              <p style={{ fontWeight: 700, color: 'var(--ink)', margin: '6px 0 0' }}>₦{order.total_amount}</p>
            </div>
          </div>

          <div style={{ marginTop: 8 }}>
            {order.items.map((it) => (
              <p key={it.id} style={{ fontSize: 14, margin: '2px 0' }}>
                {it.products?.name || 'Product'}{it.variant_label ? ' (' + it.variant_label + ')' : ''} × {it.quantity} — ₦{it.price_at_purchase}
              </p>
            ))}
            {order.items.length === 0 && (
              <p className="text-muted" style={{ fontSize: 13, margin: '2px 0' }}>No items recorded for this order.</p>
            )}
          </div>

          {order.serviceFee !== null && (
            <p className="text-muted" style={{ fontSize: 12, margin: '8px 0 0' }}>
              Includes service fee ₦{order.serviceFee}
              {Number(order.delivery_fee) > 0 ? ' and delivery ₦' + order.delivery_fee : ''}
            </p>
          )}

          <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            {['cancelled', 'refunded'].includes(order.status) ? (
              <p style={{ fontSize: 14, margin: 0 }}>
                {order.cancelled_by === 'buyer'
                  ? 'Cancelled by the customer.'
                  : order.cancelled_by === 'vendor'
                  ? 'Cancelled by the shop.'
                  : order.cancelled_by === 'admin'
                  ? 'Cancelled by DUZA.'
                  : 'This order is closed.'}
                {order.cancel_reason ? ' Reason: ' + order.cancel_reason : ''}
                {order.refund_status === 'requested' && ' 💸 Refund started: ₦' + Number(order.refund_amount || order.total_amount).toLocaleString() + '.'}
                {order.refund_status === 'failed' && ' ⚠️ Refund FAILED. Refund it by hand in Paystack. Payment reference: ' + order.payment_ref}
              </p>
            ) : (
              <>
                <label style={{ fontSize: 13, fontWeight: 600, marginRight: 8 }}>Change status:</label>
                <select
                  className="input"
                  style={{ display: 'inline-block', width: 200, marginBottom: 0 }}
                  value={order.status}
                  disabled={busyId === order.id}
                  onChange={(e) => changeStatus(order, e.target.value)}
                >
                  {updatable.map((s) => <option key={s} value={s}>{statusLabels[s]}</option>)}
                </select>
                {order.status !== 'completed' && (
                  <button
                    onClick={() => cancelOrder(order)}
                    disabled={busyId === order.id}
                    className="btn btn-secondary"
                    style={{ padding: '8px 16px', fontSize: 14, marginLeft: 8 }}
                  >
                    {busyId === order.id ? 'Cancelling...' : 'Cancel order'}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      ))}

      {orders.length === 200 && (
        <p className="text-muted" style={{ fontSize: 12 }}>Showing the latest 200 orders.</p>
      )}
    </div>
  )
}
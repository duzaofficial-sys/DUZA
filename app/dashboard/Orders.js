'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'
import OrderMessage from '../OrderMessage'
import ReportThread from '../ReportThread'
import PageLoader from '../PageLoader'
import DeliveryTracker from '../DeliveryTracker'
import HandoverUpload from './HandoverUpload'

const statuses = ['pending', 'confirmed', 'processing', 'ready_for_delivery', 'completed', 'cancelled', 'refunded']

const statusLabels = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  ready_for_delivery: 'Ready for Delivery',
  completed: 'Completed',
  cancelled: 'Cancelled',
  refunded: 'Refunded'
}

const statusColors = {
  pending: 'badge-orange',
  confirmed: 'badge-green',
  processing: 'badge-orange',
  ready_for_delivery: 'badge-green',
  completed: 'badge-green',
  cancelled: 'badge-orange',
  refunded: 'badge-orange'
}
// Cancelled and Refunded are not here on purpose. Shops use the Cancel order button.
const updatable = ['pending', 'confirmed', 'processing', 'ready_for_delivery', 'completed']
function money(value) {
  return '₦' + Number(value || 0).toLocaleString()
}

export default function Orders({ vendorId, onStatusChange }) {
  const [orders, setOrders] = useState([])
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [feeInputs, setFeeInputs] = useState({})
  const [busyId, setBusyId] = useState(null)
  const [reportsByOrder, setReportsByOrder] = useState({})
  const [myUserId, setMyUserId] = useState(null)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)

    const { data: orderRows } = await supabase
      .from('orders')
      .select('*')
      .eq('vendor_id', vendorId)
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
    setOrders(rows.map((o) => ({ ...o, items: items.filter((i) => i.order_id === o.id) })))

    const { data: userData } = await supabase.auth.getUser()
    setMyUserId(userData?.user?.id || null)
    const { data: reportRows } = await supabase
      .from('order_reports')
      .select('*')
      .eq('vendor_id', vendorId)
    const reportMap = {}
    for (const r of reportRows || []) reportMap[r.order_id] = r
    setReportsByOrder(reportMap)
    const { data: requestRows } = await supabase
      .from('delivery_requests')
      .select('*')
      .eq('vendor_id', vendorId)
      .in('status', ['waiting', 'quoted'])
      .order('id', { ascending: false })
    setRequests(requestRows || [])

    setLoading(false)
  }

  async function updateStatus(orderId, newStatus) {
    const { error } = await supabase.from('orders').update({ status: newStatus }).eq('id', orderId)
    if (error) alert(error.message)
    load()
    onStatusChange?.()
  }
    async function cancelOrder(order) {
    const reason = prompt(
      'Why are you cancelling order #' + order.id + '? The customer will see this and will be refunded.'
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
      alert('The order is cancelled, but the refund could not be started automatically. Please contact DUZA support.')
    }
    await load()
    onStatusChange?.()
  }

  async function sendFee(r) {
    const raw = feeInputs[r.id] !== undefined ? feeInputs[r.id] : r.delivery_fee
    const fee = Number(raw)
    if (raw === undefined || raw === null || raw === '' || Number.isNaN(fee) || fee < 0) {
      alert('Enter the delivery fee in naira. Use 0 for free delivery.')
      return
    }
    setBusyId(r.id)
    const { data, error } = await supabase
      .from('delivery_requests')
      .update({ delivery_fee: fee, status: 'quoted' })
      .eq('id', r.id)
      .in('status', ['waiting', 'quoted'])
      .select()
    setBusyId(null)
    if (error || !data || data.length === 0) {
      alert('Could not save the fee. The customer may have cancelled this request.')
    }
    await load()
    onStatusChange?.()
  }

  async function declineRequest(r) {
    if (!confirm('Tell this customer you cannot deliver? They will not be charged.')) return
    setBusyId(r.id)
    const { data, error } = await supabase
      .from('delivery_requests')
      .update({ status: 'declined' })
      .eq('id', r.id)
      .in('status', ['waiting', 'quoted'])
      .select()
    setBusyId(null)
    if (error || !data || data.length === 0) {
      alert('Could not update this request. The customer may have cancelled it.')
    }
    await load()
    onStatusChange?.()
  }

  let visible = orders
  if (filterStatus !== 'all') visible = visible.filter((o) => o.status === filterStatus)
  if (search) {
    visible = visible.filter((o) =>
      String(o.id).includes(search) ||
      o.items.some((i) => i.products?.name?.toLowerCase().includes(search.toLowerCase()))
    )
  }

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Orders</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Track and fulfil orders from your customers.</p>

      {requests.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <p className="section-label">DELIVERY REQUESTS</p>
          <h3 style={{ color: 'var(--ink)', marginBottom: 12 }}>🚚 Customers waiting for a delivery fee</h3>

          {requests.map((r) => {
            const requestItems = Array.isArray(r.items) ? r.items : []
            const onArrival = false
            const total = Number(r.subtotal) + Number(r.service_fee) + (onArrival ? 0 : Number(r.delivery_fee || 0))
            return (
              <div key={r.id} className="card" style={{ marginBottom: 14, borderLeft: '4px solid #D4AF37' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong style={{ color: 'var(--ink)' }}>Request #{r.id}</strong>
                    <p className="text-muted" style={{ fontSize: 13, margin: '4px 0 0' }}>
                      {new Date(r.created_at).toLocaleString()}
                    </p>
                  </div>
                  <span className="badge badge-orange">
                    {r.status === 'quoted' ? 'Waiting for customer to pay' : 'Needs your delivery fee'}
                  </span>
                </div>

                <div style={{ background: 'var(--tint)', borderRadius: 8, padding: 10, marginTop: 10, fontSize: 14 }}>
                  <strong>Deliver to:</strong> {r.buyer_name}{r.buyer_phone ? ' · ' + r.buyer_phone : ''}{r.buyer_location ? ' · 📍 ' + r.buyer_location : ''}
                  <br />
                  {r.delivery_address}
                  <br />
                  <strong>Delivery fee:</strong> {onArrival ? 'the customer pays the rider on arrival' : 'the customer pays online with the order'}
                </div>

                <div style={{ marginTop: 8 }}>
                  {requestItems.map((it, idx) => (
                    <p key={idx} style={{ fontSize: 14, margin: '2px 0' }}>
                      {it.name} × {it.quantity} — {money(it.price)}
                    </p>
                  ))}
                  <p className="text-muted" style={{ fontSize: 13, margin: '6px 0 0' }}>
                    Items total: {money(r.subtotal)}
                  </p>
                </div>

                <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    style={{ marginBottom: 0, width: 180 }}
                    placeholder="Delivery fee (₦)"
                    value={feeInputs[r.id] !== undefined ? feeInputs[r.id] : (r.delivery_fee ?? '')}
                    onChange={(e) => setFeeInputs({ ...feeInputs, [r.id]: e.target.value })}
                  />
                  <button onClick={() => sendFee(r)} disabled={busyId === r.id} className="btn" style={{ padding: '10px 16px', fontSize: 14 }}>
                    {r.status === 'quoted' ? 'Update fee' : 'Send fee to customer'}
                  </button>
                  <button onClick={() => declineRequest(r)} disabled={busyId === r.id} className="btn btn-secondary" style={{ padding: '10px 16px', fontSize: 14 }}>
                    Can't deliver
                  </button>
                </div>

                {r.status === 'quoted' && (
                  <p className="text-muted" style={{ fontSize: 13, margin: '10px 0 0' }}>
                    You quoted {money(r.delivery_fee)}.{' '}
                    {onArrival
                      ? 'The customer will pay this to the rider on arrival, and pays ' + money(total) + ' now for the items.'
                      : 'The customer pays ' + money(total) + " in total. You receive the items and the delivery fee, less Paystack's charge."}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      )}

      <div className="card" style={{ marginBottom: 20, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <input className="input" style={{ marginBottom: 0, flex: 1, minWidth: 180 }} placeholder="Search by order # or product..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="input" style={{ marginBottom: 0, width: 180 }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="all">All Statuses</option>
          {statuses.map((s) => <option key={s} value={s}>{statusLabels[s]}</option>)}
        </select>
      </div>

      {loading && <PageLoader compact label="Loading orders" />}
      {!loading && visible.length === 0 && <p className="text-muted">No orders found.</p>}

      {visible.map((order) => (
        <div key={order.id} className="card" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <strong style={{ color: 'var(--ink)' }}>Order #{order.id}</strong>
              <p className="text-muted" style={{ fontSize: 13, margin: '4px 0' }}>
                {new Date(order.created_at).toLocaleDateString()} · {order.delivery_method === 'delivery' ? 'Delivery' : 'Pickup'}
                {Number(order.delivery_fee) > 0 ? ' (' + money(order.delivery_fee) + ')' : ''}
                {Number(order.promo_delivery_fee) > 0 && (
                  <>
                    {' '}<s style={{ opacity: 0.6 }}>{money(order.promo_delivery_fee)}</s> <strong>FREE for the customer</strong>
                  </>
                )}
              </p>
              {order.items.map((it) => (
                <p key={it.id} style={{ fontSize: 14, margin: '2px 0' }}>
                  {it.products?.name || 'Product'}{it.variant_label ? ' (' + it.variant_label + ')' : ''} × {it.quantity} — {money(it.price_at_purchase)}
                </p>
              ))}
            </div>
            <div style={{ textAlign: 'right' }}>
              <span className={`badge ${statusColors[order.status] || 'badge-orange'}`}>{statusLabels[order.status] || order.status}</span>
              <p style={{ fontWeight: 700, color: 'var(--ink)', marginTop: 8 }}>{money(order.total_amount)}</p>
              <p className="text-muted" style={{ fontSize: 12 }}>Payment: Paid via Paystack</p>
                         {order.status === 'completed' && (
                <p style={{ fontSize: 12, margin: '4px 0 0' }}>
                  {order.received_at
                    ? '✅ ' + (order.received_by === 'auto' ? 'Confirmed automatically' : 'Confirmed by the customer')
                    : '⏳ Waiting for the customer. Confirms automatically ' + (order.receipt_deadline ? new Date(order.receipt_deadline).toLocaleString() : 'in 24 hours')}
                </p>
              )}   
            </div>
          </div>

          {order.delivery_address && (
            <>
              {Number(order.promo_delivery_fee) > 0 && (
                <>
                  <br />
                  <strong>🎁 Free delivery order: DUZA will pay you the {money(order.promo_delivery_fee)} delivery fee.</strong>
                </>
              )}
            <div style={{ background: 'var(--tint)', borderRadius: 8, padding: 10, marginTop: 10, fontSize: 14 }}>
              <strong>Deliver to:</strong> {order.buyer_name}{order.buyer_phone ? ' · ' + order.buyer_phone : ''}{order.buyer_location ? ' · 📍 ' + order.buyer_location : ''}
              <br />
              {order.delivery_address}
              {Number(order.rider_fee) > 0 && (
                <>
                  <br />
                  <strong>Collect {money(order.rider_fee)} delivery fee from the customer on arrival.</strong>
                </>
              )}
            </div>
            </>
          )}
          <DeliveryTracker orderId={order.id} role="vendor" />          
          <div style={{ marginTop: 12 }}>
            <OrderMessage vendorId={vendorId} buyerId={order.buyer_id} orderId={order.id} from="vendor" />
          </div>
                   {reportsByOrder[order.id] && (
            <div style={{ marginTop: 12 }}>
              <p style={{ fontSize: 14, fontWeight: 700, color: '#b45309', margin: 0 }}>
                ⚠️ The customer reported a problem with this order
              </p>
              <ReportThread
                report={reportsByOrder[order.id]}
                role="vendor"
                userId={myUserId}
                onChange={load}
              />
            </div>
          )} 
          <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            {['cancelled', 'refunded'].includes(order.status) ? (
              <p style={{ fontSize: 14, margin: 0 }}>
                {order.cancelled_by === 'buyer'
                  ? 'The customer cancelled this order.'
                  : order.cancelled_by === 'admin'
                  ? 'DUZA cancelled this order.'
                  : 'You cancelled this order.'}
                {order.cancel_reason && order.cancelled_by !== 'buyer' ? ' Reason: ' + order.cancel_reason : ''}
                {order.refund_status === 'requested' && ' The customer has been refunded.'}
                {order.refund_status === 'failed' && ' The refund needs DUZA support to finish.'}
              </p>
            ) : (
              <>
                <label style={{ fontSize: 13, fontWeight: 600, marginRight: 8 }}>Update Status:</label>
                <select
                  className="input"
                  style={{ display: 'inline-block', width: 200, marginBottom: 0 }}
                  value={order.status}
                  disabled={order.status === 'completed'}
                  onChange={(e) => updateStatus(order.id, e.target.value)}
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

                <HandoverUpload orderId={order.id} />

              </>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
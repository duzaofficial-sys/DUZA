'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'
import ReportThread from '../ReportThread'

const reasonLabel = {
  wrong_item: 'Wrong item received',
  damaged: 'Item is damaged',
  not_delivered: 'Order did not arrive',
  not_as_described: 'Not as described',
  changed_mind: 'Changed their mind',
  other: 'Something else'
}

export default function AdminReports({ onChange }) {
  const [reports, setReports] = useState([])
  const [orders, setOrders] = useState({})
  const [vendors, setVendors] = useState({})
  const [itemNames, setItemNames] = useState({})  
  const [adminId, setAdminId] = useState(null)
  const [filter, setFilter] = useState('open')
  const [openId, setOpenId] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const { data: userData } = await supabase.auth.getUser()
    setAdminId(userData?.user?.id || null)

    const { data: rows } = await supabase
      .from('order_reports')
      .select('*')
      .order('created_at', { ascending: false })
    const list = rows || []
    setReports(list)

    if (list.length > 0) {
      const orderIds = list.map((r) => r.order_id)
      const vendorIds = [...new Set(list.map((r) => r.vendor_id))]

      const { data: orderRows } = await supabase
        .from('orders')
        .select('id, total_amount, delivery_fee, buyer_name, payment_ref')
        .in('id', orderIds)
      const orderMap = {}
      for (const o of orderRows || []) orderMap[o.id] = o
      setOrders(orderMap)

      const { data: vendorRows } = await supabase.from('vendors').select('id, name').in('id', vendorIds)
      const vendorMap = {}
      for (const v of vendorRows || []) vendorMap[v.id] = v.name
      setVendors(vendorMap)
          const itemIds = list.map((r) => r.order_item_id).filter(Boolean)
      if (itemIds.length > 0) {
        const { data: itemRows } = await supabase.from('order_items').select('id, products(name)').in('id', itemIds)
        const names = {}
        for (const it of itemRows || []) names[it.id] = (it.products && it.products.name) || 'Product'
        setItemNames(names)
      }  
    }
    setLoading(false)
  }

  const openCount = reports.filter((r) => r.status === 'open').length
  const visible = filter === 'all' ? reports : reports.filter((r) => r.status === filter)

  return (
    <div style={{ marginBottom: 32 }}>
      <p className="section-label">PROBLEM REPORTS</p>
      <h3 style={{ color: 'var(--ink)', marginBottom: 4 }}>
        ⚠️ Customer reports {openCount > 0 ? '(' + openCount + ' open)' : ''}
      </h3>
      <p className="text-muted" style={{ fontSize: 13, marginBottom: 12 }}>
       Your decision is shown to the customer and the shop. When you choose a refund, DUZA sends it to the customer and takes the shop's share off its payout.
      </p>

      <div className="card" style={{ marginBottom: 12 }}>
        <select className="input" style={{ marginBottom: 0, maxWidth: 200 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
          <option value="all">All</option>
        </select>
      </div>

      {loading && <p className="text-muted">Loading reports...</p>}
      {!loading && visible.length === 0 && <p className="text-muted">No reports to show here.</p>}

      {visible.map((r) => {
        const order = orders[r.order_id]
        const isOpen = openId === r.id
        return (
          <div key={r.id} style={{ marginBottom: 10 }}>
            <div
              className="card"
              onClick={() => setOpenId(isOpen ? null : r.id)}
              style={{ cursor: 'pointer', borderLeft: r.status === 'open' ? '4px solid #D4AF37' : '4px solid #0B5E1E' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong style={{ color: 'var(--ink)' }}>Order #{r.order_id}</strong>{' '}
                  <span className="text-muted" style={{ fontSize: 13 }}>
                    · {vendors[r.vendor_id] || 'Shop #' + r.vendor_id}
                    {order ? ' · ' + (order.buyer_name || 'Customer') + ' · ₦' + Number(order.total_amount || 0).toLocaleString() : ''}
                  </span>
                    <p style={{ fontSize: 14, margin: '4px 0 0' }}>
                    {r.order_item_id ? (itemNames[r.order_item_id] || 'Product') + ': ' : 'Whole order: '}
                    {reasonLabel[r.reason] || r.reason}
                    {r.wants_refund && <span className="badge badge-orange" style={{ marginLeft: 8 }}>Refund asked</span>}
                  </p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span className={'badge ' + (r.status === 'open' ? 'badge-orange' : 'badge-green')}>
                    {r.status === 'open' ? 'Open' : 'Resolved'}
                  </span>
                  <p className="text-muted" style={{ fontSize: 12, margin: '4px 0 0' }}>
                    {new Date(r.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
            </div>
            {isOpen && <ReportThread report={r} role="admin" userId={adminId} onChange={load} />}
          </div>
        )
      })}
    </div>
  )
}
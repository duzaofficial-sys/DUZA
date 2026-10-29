'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

function money(v) {
  return '₦' + Number(v || 0).toLocaleString()
}

function dateText(v) {
  return new Date(v).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })
}

function whatsappLink(number) {
  let digits = String(number || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('0')) digits = '234' + digits.slice(1)
  return 'https://wa.me/' + digits
}

const statusInfo = {
  pending: { label: 'Pending', cls: 'badge-orange' },
  confirmed: { label: 'Confirmed', cls: 'badge-green' },
  processing: { label: 'Processing', cls: 'badge-orange' },
  ready_for_delivery: { label: 'Ready', cls: 'badge-green' },
  completed: { label: 'Delivered', cls: 'badge-green' },
  cancelled: { label: 'Cancelled', cls: 'badge-orange' },
  refunded: { label: 'Refunded', cls: 'badge-orange' }
}

export default function Customers({ vendorId, go }) {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [sortBy, setSortBy] = useState('spent')
  const [limit, setLimit] = useState(30)
  const [openId, setOpenId] = useState(null)
  const [composeId, setComposeId] = useState(null)
  const [messageText, setMessageText] = useState('')
  const [sending, setSending] = useState(false)
  const [sentTo, setSentTo] = useState({})

  useEffect(() => {
    if (!vendorId) return
    async function load() {
      const { data: orderRows } = await supabase
        .from('orders')
        .select('id, buyer_id, total_amount, status, created_at, delivery_method, buyer_name, buyer_phone, delivery_address, buyer_location')
        .eq('vendor_id', vendorId)
        .order('id', { ascending: false })
        .limit(500)
      const rows = orderRows || []

      const itemsByOrder = {}
      if (rows.length > 0) {
        const { data: itemRows } = await supabase
          .from('order_items')
          .select('order_id, quantity, price_at_purchase, products(name)')
          .in('order_id', rows.map((o) => o.id))
        for (const i of itemRows || []) {
          if (!itemsByOrder[i.order_id]) itemsByOrder[i.order_id] = []
          itemsByOrder[i.order_id].push(i)
        }
      }

      const byBuyer = {}
      for (const o of rows) {
        const items = itemsByOrder[o.id] || []
        const sales = items.length > 0
          ? items.reduce((sum, i) => sum + Number(i.price_at_purchase) * i.quantity, 0)
          : Number(o.total_amount || 0)
        let c = byBuyer[o.buyer_id]
        if (!c) {
          c = byBuyer[o.buyer_id] = {
            id: o.buyer_id,
            name: '',
            phone: '',
            address: '',
            location: '',
            orders: [],
            spent: 0,
            count: 0,
            last: o.created_at,
            first: o.created_at,
            lastOrderId: o.id,
            products: {}
          }
        }
        c.orders.push({ ...o, sales })
        c.first = o.created_at
        const valid = !['cancelled', 'refunded'].includes(o.status)
        if (valid) {
          c.spent += sales
          c.count += 1
          for (const i of items) {
            const name = i.products?.name || 'Item'
            c.products[name] = (c.products[name] || 0) + i.quantity
          }
        }
        if (!c.name && o.buyer_name) c.name = o.buyer_name
        if (!c.phone && o.buyer_phone) c.phone = o.buyer_phone
        if (!c.address && o.delivery_address) c.address = o.delivery_address
        if (!c.location && o.buyer_location) c.location = o.buyer_location
      }
      setCustomers(Object.values(byBuyer))
      setLoading(false)
    }
    load()
  }, [vendorId])

  async function sendMessage(c) {
    const clean = messageText.trim()
    if (!clean) return
    setSending(true)
    const { error } = await supabase.from('messages').insert({
      vendor_id: vendorId,
      buyer_id: c.id,
      sender: 'vendor',
      body: clean,
      order_id: c.lastOrderId
    })
    setSending(false)
    if (error) {
      alert('Could not send: ' + error.message)
      return
    }
    setSentTo({ ...sentTo, [c.id]: true })
    setMessageText('')
    setComposeId(null)
  }

  const DAY = 24 * 60 * 60 * 1000
  const active = customers.filter((c) => c.count > 0)
  const topIds = [...active].sort((a, b) => b.spent - a.spent).slice(0, 3).filter((c) => c.spent > 0).map((c) => c.id)
  const isNew = (c) => Date.now() - new Date(c.first).getTime() < 30 * DAY
  const totalSpent = active.reduce((sum, c) => sum + c.spent, 0)

  const cards = [
    { icon: '👥', label: 'Total Customers', value: active.length },
    { icon: '🔁', label: 'Repeat Customers', value: active.filter((c) => c.count >= 2).length },
    { icon: '🆕', label: 'New This Month', value: active.filter(isNew).length },
    { icon: '💰', label: 'Average Spend', value: money(active.length ? totalSpent / active.length : 0) }
  ]

  const q = search.trim().toLowerCase()
  let visible = customers.filter((c) => {
    if (filter === 'repeat' && c.count < 2) return false
    if (filter === 'new' && !isNew(c)) return false
    if (filter === 'top' && !topIds.includes(c.id)) return false
    if (q && ![c.name, c.phone, c.location].join(' ').toLowerCase().includes(q)) return false
    return true
  })
  if (sortBy === 'spent') visible = [...visible].sort((a, b) => b.spent - a.spent)
  if (sortBy === 'orders') visible = [...visible].sort((a, b) => b.count - a.count)
  if (sortBy === 'recent') visible = [...visible].sort((a, b) => new Date(b.last) - new Date(a.last))
  if (sortBy === 'name') visible = [...visible].sort((a, b) => (a.name || 'zzz').localeCompare(b.name || 'zzz'))

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', margin: '0 0 2px' }}>Customers</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>
        People who have bought from your shop. A name and phone number appear when a customer gave them for a delivery.
      </p>

      <div className="grid" style={{ marginBottom: 20 }}>
        {cards.map((c) => (
          <div key={c.label} className="card stat-card">
            <div className="stat-icon">{c.icon}</div>
            <div>
              <div className="text-muted" style={{ fontSize: 13 }}>{c.label}</div>
              <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--ink)', lineHeight: 1.2 }}>{loading ? '…' : c.value}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <input
          className="input"
          style={{ marginBottom: 0, flex: 1, minWidth: 180 }}
          placeholder="Search by name, phone or location..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input" style={{ marginBottom: 0, width: 160 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All customers</option>
          <option value="repeat">Repeat customers</option>
          <option value="new">New this month</option>
          <option value="top">Top customers</option>
        </select>
        <select className="input" style={{ marginBottom: 0, width: 170 }} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="spent">Sort: Most spent</option>
          <option value="orders">Sort: Most orders</option>
          <option value="recent">Sort: Most recent</option>
          <option value="name">Sort: Name</option>
        </select>
      </div>

      {loading && <p className="text-muted">Loading customers...</p>}

      {!loading && customers.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: 36 }}>
          <div style={{ fontSize: 40 }}>👥</div>
          <p style={{ fontWeight: 700, color: 'var(--ink)', margin: '8px 0 4px' }}>No customers yet</p>
          <p className="text-muted" style={{ margin: 0 }}>
            Share your store link (at the top of this page) on WhatsApp and Instagram, and your first customers will appear here.
          </p>
        </div>
      )}

      {!loading && customers.length > 0 && visible.length === 0 && (
        <p className="text-muted">No customers match your search.</p>
      )}

      {visible.slice(0, limit).map((c) => {
        const display = c.name || 'Customer ' + c.id.slice(0, 4).toUpperCase()
        const wa = whatsappLink(c.phone)
        const topProducts = Object.entries(c.products).sort((a, b) => b[1] - a[1]).slice(0, 4)
        return (
          <div key={c.id} className="card" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{
                width: 46,
                height: 46,
                borderRadius: '50%',
                flexShrink: 0,
                background: 'var(--gold-tint)',
                color: 'var(--ink)',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                {display.charAt(0).toUpperCase()}
              </div>

              <div style={{ flex: 1, minWidth: 190 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <strong style={{ color: 'var(--ink)' }}>{display}</strong>
                  {topIds.includes(c.id) && <span className="badge badge-orange">⭐ Top customer</span>}
                  {c.count >= 2 && <span className="badge badge-green">🔁 Repeat</span>}
                  {isNew(c) && <span className="badge badge-green">🆕 New</span>}
                </div>
                <div className="text-muted" style={{ fontSize: 13, marginTop: 2 }}>
                  {c.location ? '📍 ' + c.location : 'Location not shared'}
                  {c.phone ? ' · 📞 ' + c.phone : ''}
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 800, color: 'var(--ink)', fontSize: 18 }}>{money(c.spent)}</div>
                <div className="text-muted" style={{ fontSize: 12 }}>
                  {c.count} order{c.count === 1 ? '' : 's'} · last {dateText(c.last)}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              {wa && (
                <a href={wa} target="_blank" rel="noreferrer" className="btn" style={{ padding: '7px 12px', fontSize: 13 }}>💬 WhatsApp</a>
              )}
              {c.phone && (
                <a href={'tel:' + c.phone} className="btn btn-secondary" style={{ padding: '7px 12px', fontSize: 13 }}>📞 Call</a>
              )}
              <button
                className="btn btn-secondary"
                style={{ padding: '7px 12px', fontSize: 13 }}
                onClick={() => {
                  setComposeId(composeId === c.id ? null : c.id)
                  setMessageText('')
                }}
              >
                ✉️ Message
              </button>
              <button
                className="btn btn-secondary"
                style={{ padding: '7px 12px', fontSize: 13 }}
                onClick={() => setOpenId(openId === c.id ? null : c.id)}
              >
                {openId === c.id ? 'Hide orders ▲' : 'View orders ▼'}
              </button>
              {sentTo[c.id] && <span style={{ color: 'var(--success)', fontSize: 13, alignSelf: 'center' }}>✓ Message sent</span>}
            </div>

            {composeId === c.id && (
              <div style={{ marginTop: 12 }}>
                <textarea
                  className="input"
                  rows={3}
                  placeholder={'Write a message to ' + display + '...'}
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                />
                <button onClick={() => sendMessage(c)} disabled={sending} className="btn" style={{ padding: '8px 16px', fontSize: 14, opacity: sending ? 0.6 : 1 }}>
                  {sending ? 'Sending...' : 'Send message'}
                </button>
                <p className="text-muted" style={{ fontSize: 12, margin: '6px 0 0' }}>
                  They'll see it in their Messages. You can read their reply in your Messages section.
                </p>
              </div>
            )}

            {openId === c.id && (
              <div style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                {c.address && (
                  <p style={{ fontSize: 13, margin: '0 0 10px' }}>
                    <strong>Delivery address:</strong> <span className="text-muted">{c.address}</span>
                  </p>
                )}
                {topProducts.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                    <span className="text-muted" style={{ fontSize: 13 }}>Buys most:</span>
                    {topProducts.map(([name, qty]) => (
                      <span key={name} className="badge badge-orange">{name} × {qty}</span>
                    ))}
                  </div>
                )}
                {c.orders.map((o) => {
                  const st = statusInfo[o.status] || { label: o.status, cls: 'badge-orange' }
                  return (
                    <div key={o.id} className="ov-row" style={{ cursor: 'default' }}>
                      <div style={{ flex: 1, fontSize: 13, color: 'var(--text-muted)' }}>
                        #{o.id} · {dateText(o.created_at)} · {o.delivery_method === 'delivery' ? 'Delivery' : 'Pickup'}
                      </div>
                      <div style={{ fontWeight: 700, color: 'var(--ink)', fontSize: 14 }}>{money(o.sales)}</div>
                      <span className={'badge ' + st.cls}>{st.label}</span>
                    </div>
                  )
                })}
                <p style={{ fontSize: 12, margin: '8px 0 0' }}>
                  <a onClick={() => go('orders')} style={{ cursor: 'pointer' }}>Manage these orders in Orders →</a>
                </p>
              </div>
            )}
          </div>
        )
      })}

      {visible.length > limit && (
        <button className="btn btn-secondary" onClick={() => setLimit(limit + 30)}>Show more</button>
      )}
      {!loading && customers.length > 0 && (
        <p className="text-muted" style={{ fontSize: 12, marginTop: 14 }}>Based on your latest 500 orders.</p>
      )}
    </div>
  )
}
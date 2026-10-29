'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

function money(v) {
  return '₦' + Number(v || 0).toLocaleString()
}

function compact(v) {
  if (v >= 1000000) return '₦' + (v / 1000000).toFixed(1).replace(/\.0$/, '') + 'M'
  if (v >= 1000) return '₦' + Math.round(v / 1000) + 'k'
  return '₦' + Math.round(v)
}

function niceCeil(v) {
  const pow = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / pow
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10
  return step * pow
}

function pct(current, previous) {
  if (previous === 0) return current > 0 ? 'New this week' : 'No change yet'
  const change = Math.round(((current - previous) / previous) * 100)
  return (change >= 0 ? '+' : '') + change + '% this week'
}

function dayKey(date) {
  return date.getFullYear() + '-' + (date.getMonth() + 1) + '-' + date.getDate()
}

function when(value) {
  const d = new Date(value)
  const now = new Date()
  const yesterday = new Date()
  yesterday.setDate(now.getDate() - 1)
  if (dayKey(d) === dayKey(now)) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (dayKey(d) === dayKey(yesterday)) return 'Yesterday'
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' })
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

export default function VendorOverview({ vendorId, go }) {
  const [shopName, setShopName] = useState('')
  const [orders, setOrders] = useState([])
  const [productCount, setProductCount] = useState(0)
  const [waiting, setWaiting] = useState(0)
  const [range, setRange] = useState(7)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!vendorId) return
    async function load() {
      const { data: vendor } = await supabase.from('vendors').select('name').eq('id', vendorId).maybeSingle()
      setShopName(vendor?.name || '')

      const { data: orderRows } = await supabase
        .from('orders')
        .select('id, total_amount, status, created_at')
        .eq('vendor_id', vendorId)
        .order('id', { ascending: false })
        .limit(300)
      const rows = orderRows || []

      const itemTotals = {}
      if (rows.length > 0) {
        const { data: itemRows } = await supabase
          .from('order_items')
          .select('order_id, quantity, price_at_purchase')
          .in('order_id', rows.map((o) => o.id))
        for (const i of itemRows || []) {
          itemTotals[i.order_id] = (itemTotals[i.order_id] || 0) + Number(i.price_at_purchase) * i.quantity
        }
      }
      setOrders(
        rows.map((o) => ({
          ...o,
          sales: itemTotals[o.id] !== undefined ? itemTotals[o.id] : Number(o.total_amount || 0)
        }))
      )

      const { count: products } = await supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('vendor_id', vendorId)
      setProductCount(products || 0)

      const { count: requests } = await supabase
        .from('delivery_requests')
        .select('id', { count: 'exact', head: true })
        .eq('vendor_id', vendorId)
        .eq('status', 'waiting')
      setWaiting(requests || 0)
      setLoading(false)
    }
    load()
  }, [vendorId])

  const DAY = 24 * 60 * 60 * 1000
  const nowMs = Date.now()
  const valid = orders.filter((o) => !['cancelled', 'refunded'].includes(o.status))
  const age = (o) => nowMs - new Date(o.created_at).getTime()
  const totalSales = valid.reduce((sum, o) => sum + o.sales, 0)
  const salesThis = valid.filter((o) => age(o) < 7 * DAY).reduce((sum, o) => sum + o.sales, 0)
  const salesLast = valid.filter((o) => age(o) >= 7 * DAY && age(o) < 14 * DAY).reduce((sum, o) => sum + o.sales, 0)
  const ordersThis = valid.filter((o) => age(o) < 7 * DAY).length
  const ordersLast = valid.filter((o) => age(o) >= 7 * DAY && age(o) < 14 * DAY).length
  const pendingOrders = orders.filter((o) => o.status === 'pending').length

  const series = []
  for (let i = range - 1; i >= 0; i--) {
    const day = new Date()
    day.setDate(day.getDate() - i)
    const key = dayKey(day)
    series.push({
      label: range === 7 ? day.toLocaleDateString([], { weekday: 'short' }) : String(day.getDate()),
      value: valid.filter((o) => dayKey(new Date(o.created_at)) === key).reduce((sum, o) => sum + o.sales, 0)
    })
  }

  const W = 600
  const H = 220
  const L = 54
  const R = 14
  const T = 14
  const B = 28
  const innerW = W - L - R
  const innerH = H - T - B
  const maxValue = Math.max(...series.map((s) => s.value), 1)
  const niceMax = niceCeil(maxValue)
  const px = (i) => L + (series.length === 1 ? innerW / 2 : (i * innerW) / (series.length - 1))
  const py = (v) => T + innerH - (v / niceMax) * innerH
  const line = series.map((s, i) => (i === 0 ? 'M' : 'L') + px(i).toFixed(1) + ' ' + py(s.value).toFixed(1)).join(' ')
  const area = line + ' L' + px(series.length - 1).toFixed(1) + ' ' + (T + innerH) + ' L' + px(0).toFixed(1) + ' ' + (T + innerH) + ' Z'
  const ticks = [0, 1, 2, 3, 4].map((k) => (niceMax * k) / 4)

  const cards = [
    { icon: '💰', label: 'Total Sales', value: money(totalSales), note: pct(salesThis, salesLast), target: 'analytics' },
    { icon: '🧾', label: 'Total Orders', value: valid.length, note: pct(ordersThis, ordersLast), target: 'orders' },
    { icon: '⏳', label: 'Pending Orders', value: pendingOrders, note: 'View orders →', target: 'orders' },
    { icon: '📦', label: 'Products Listed', value: productCount, note: 'Manage products →', target: 'products' }
  ]

  const actions = [
    { icon: '➕', label: 'Add Product', target: 'products' },
    { icon: '📋', label: 'Manage Orders', target: 'orders' },
    { icon: '📦', label: 'Update Stock', target: 'products' },
    { icon: '📊', label: 'View Analytics', target: 'analytics' }
  ]

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', margin: '0 0 2px' }}>Welcome back{shopName ? ', ' + shopName : ''}!</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Here's your store performance at a glance.</p>

      {waiting > 0 && (
        <div className="card" style={{ marginBottom: 20, borderLeft: '4px solid #d4a62a', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <strong style={{ color: 'var(--ink)' }}>
            🚚 {waiting} delivery request{waiting === 1 ? '' : 's'} waiting for your delivery fee
          </strong>
          <button className="btn" style={{ padding: '8px 14px', fontSize: 13 }} onClick={() => go('orders')}>Set the fee</button>
        </div>
      )}

      <div className="grid" style={{ marginBottom: 20 }}>
        {cards.map((c) => (
          <div key={c.label} className="card stat-card" onClick={() => go(c.target)} style={{ cursor: 'pointer' }}>
            <div className="stat-icon">{c.icon}</div>
            <div>
              <div className="text-muted" style={{ fontSize: 13 }}>{c.label}</div>
              <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--ink)', lineHeight: 1.2 }}>{loading ? '…' : c.value}</div>
              <span style={{ fontSize: 12, color: 'var(--gold-text)', fontWeight: 600 }}>{c.note}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="ov-two">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <h3 style={{ color: 'var(--ink)', margin: 0 }}>Sales Overview</h3>
            <select className="input" style={{ marginBottom: 0, width: 130, padding: '6px 10px', fontSize: 13 }} value={range} onChange={(e) => setRange(Number(e.target.value))}>
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
            </select>
          </div>

          <svg viewBox={'0 0 ' + W + ' ' + H} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Sales chart">
            <defs>
              <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d4a62a" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#d4a62a" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={L} x2={W - R} y1={py(t)} y2={py(t)} stroke="#e6e0cf" strokeWidth="1" />
                <text x={L - 8} y={py(t) + 4} textAnchor="end" fontSize="11" fill="#6b7a72">{compact(t)}</text>
              </g>
            ))}
            <path d={area} fill="url(#salesFill)" />
            <path d={line} fill="none" stroke="#0f3d2e" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            {series.map((s, i) => (
              <g key={i}>
                <circle cx={px(i)} cy={py(s.value)} r="4" fill="#0f3d2e" stroke="#ffffff" strokeWidth="2">
                  <title>{s.label + ': ' + money(s.value)}</title>
                </circle>
                {(range === 7 || i % 5 === 0) && (
                  <text x={px(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#6b7a72">{s.label}</text>
                )}
              </g>
            ))}
          </svg>
          {!loading && totalSales === 0 && <p className="text-muted" style={{ fontSize: 13, margin: '6px 0 0' }}>No sales yet. Your chart will fill in as orders come in.</p>}
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <h3 style={{ color: 'var(--ink)', margin: 0 }}>Recent Orders</h3>
            <a onClick={() => go('orders')} style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>View all →</a>
          </div>
          {!loading && orders.length === 0 && <p className="text-muted" style={{ margin: '14px 0 4px' }}>No orders yet.</p>}
          {orders.slice(0, 5).map((o) => {
            const st = statusInfo[o.status] || { label: o.status, cls: 'badge-orange' }
            return (
              <div key={o.id} className="ov-row" onClick={() => go('orders')}>
                <div style={{ flex: 1, fontSize: 13, color: 'var(--text-muted)' }}>#{o.id}</div>
                <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>{money(o.sales)}</div>
                <span className={'badge ' + st.cls}>{st.label}</span>
                <div style={{ width: 70, textAlign: 'right', fontSize: 12, color: 'var(--text-muted)' }}>{when(o.created_at)}</div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="ov-two">
        <div className="card">
          <h3 style={{ color: 'var(--ink)', margin: '0 0 12px' }}>Quick Actions</h3>
          <div className="ov-tiles">
            {actions.map((a) => (
              <a key={a.label} className="ov-tile" onClick={() => go(a.target)}>
                <span className="ov-tile-icon">{a.icon}</span>
                {a.label}
              </a>
            ))}
          </div>
        </div>

        <div className="ov-banner" style={{ marginBottom: 0 }}>
          <div>
            <h3>Grow your business on DUZA</h3>
            <p>Promote a product to the Sponsored row and reach more customers.</p>
            <button className="btn" onClick={() => go('promotions')}>Promote a product →</button>
          </div>
          <div className="ov-banner-art">📈</div>
        </div>
      </div>
    </div>
  )
}
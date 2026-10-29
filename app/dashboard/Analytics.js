'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

const ranges = [
  { key: 'today', label: 'Today' },
  { key: '7days', label: '7 Days' },
  { key: '30days', label: '30 Days' },
  { key: '3months', label: '3 Months' },
  { key: 'custom', label: 'Custom Range' }
]

function getStartDate(rangeKey) {
  const now = new Date()
  if (rangeKey === 'today') {
    now.setHours(0, 0, 0, 0)
    return now
  }
  if (rangeKey === '7days') return new Date(now.setDate(now.getDate() - 7))
  if (rangeKey === '30days') return new Date(now.setDate(now.getDate() - 30))
  if (rangeKey === '3months') return new Date(now.setMonth(now.getMonth() - 3))
  return null
}

export default function Analytics({ vendorId }) {
  const [range, setRange] = useState('30days')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [loading, setLoading] = useState(true)

  const [orders, setOrders] = useState([])
  const [items, setItems] = useState([])

  useEffect(() => {
    loadData()
  }, [range, customFrom, customTo])

  async function loadData() {
    setLoading(true)

    let query = supabase.from('orders').select('*').eq('vendor_id', vendorId)

    if (range === 'custom') {
      if (customFrom) query = query.gte('created_at', customFrom)
      if (customTo) query = query.lte('created_at', customTo + 'T23:59:59')
    } else {
      const start = getStartDate(range)
      if (start) query = query.gte('created_at', start.toISOString())
    }

    const { data: orderData } = await query
    setOrders(orderData || [])

    if (orderData && orderData.length > 0) {
      const orderIds = orderData.map((o) => o.id)
      const { data: itemData } = await supabase
        .from('order_items')
        .select('*, products(name)')
        .in('order_id', orderIds)
      setItems(itemData || [])
    } else {
      setItems([])
    }

    setLoading(false)
  }

  const revenue = orders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0)
  const totalOrders = orders.length
  const productsSold = items.reduce((sum, i) => sum + i.quantity, 0)
  const avgOrderValue = totalOrders > 0 ? (revenue / totalOrders) : 0

  const bestSellers = {}
  items.forEach((i) => {
    const name = i.products?.name || 'Unknown product'
    bestSellers[name] = (bestSellers[name] || 0) + i.quantity
  })
  const bestSellerList = Object.entries(bestSellers).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const maxSold = bestSellerList.length > 0 ? bestSellerList[0][1] : 1

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Store Analytics</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>See how your store is performing.</p>

      <div className="card" style={{ marginBottom: 20, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {ranges.map((r) => (
          <button
            key={r.key}
            onClick={() => setRange(r.key)}
            className={range === r.key ? 'btn' : 'btn btn-secondary'}
            style={{ padding: '8px 14px', fontSize: 13 }}
          >
            {r.label}
          </button>
        ))}
        {range === 'custom' && (
          <>
            <input type="date" className="input" style={{ marginBottom: 0, width: 150 }} value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
            <span className="text-muted">to</span>
            <input type="date" className="input" style={{ marginBottom: 0, width: 150 }} value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
          </>
        )}
      </div>

      {loading && <p className="text-muted">Loading analytics...</p>}

      {!loading && (
        <>
          <div className="grid" style={{ marginBottom: 24 }}>
            <div className="card" style={{ borderTop: '4px solid #d4a62a' }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>₦{revenue.toLocaleString()}</div>
              <div className="text-muted" style={{ fontSize: 13 }}>Revenue</div>
            </div>
            <div className="card" style={{ borderTop: '4px solid #d4a62a' }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>{totalOrders}</div>
              <div className="text-muted" style={{ fontSize: 13 }}>Orders</div>
            </div>
            <div className="card" style={{ borderTop: '4px solid #d4a62a' }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>{productsSold}</div>
              <div className="text-muted" style={{ fontSize: 13 }}>Products Sold</div>
            </div>
            <div className="card" style={{ borderTop: '4px solid #d4a62a' }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>₦{avgOrderValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
              <div className="text-muted" style={{ fontSize: 13 }}>Average Order Value</div>
            </div>
          </div>

          <div className="card">
            <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>🏆 Best-Selling Products</h3>
            {bestSellerList.length === 0 && <p className="text-muted">No sales in this period.</p>}
            {bestSellerList.map(([name, qty]) => (
              <div key={name} style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 4 }}>
                  <span>{name}</span>
                  <strong>{qty} sold</strong>
                </div>
                <div style={{ background: 'var(--tint)', borderRadius: 6, height: 10 }}>
                  <div style={{
                    width: `${(qty / maxSold) * 100}%`,
                    background: '#d4a62a',
                    height: 10,
                    borderRadius: 6
                  }} />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { BarChart, BarList, Kpi, Periods, pct, dayLabel } from '../SalesChart'

const money = (v) => '₦' + Number(v || 0).toLocaleString()

export default function SalesCharts() {
  const [days, setDays] = useState(30)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [metric, setMetric] = useState('revenue')

  useEffect(() => {
    let alive = true
    setLoading(true)
    supabase.rpc('vendor_sales', { p_days: days }).then(({ data: result }) => {
      if (!alive) return
      setData(result)
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [days])

  if (loading && !data) return <p className="text-muted">Loading your sales...</p>
  if (!data) return <p className="text-muted">Sales charts will appear here once your shop is set up.</p>

  const daily = (data.daily || []).map((d) => ({ key: d.day, label: dayLabel(d.day), value: Number(metric === 'revenue' ? d.revenue : d.orders) }))
  const t = data.totals || {}
  const prev = data.previous || {}
  const best = (data.daily || []).reduce((a, d) => (Number(d.revenue) > Number(a.revenue || 0) ? d : a), {})
  const avg = Number(t.orders) > 0 ? Number(t.revenue) / Number(t.orders) : 0

  return (
    <div style={{ marginBottom: 28 }}>
      <h2 style={{ color: 'var(--ink)', marginBottom: 2 }}>Sales</h2>
      <p className="text-muted" style={{ fontSize: 14 }}>Your product sales from paid orders that were not cancelled or refunded. Delivery and DUZA fees are not included.</p>
      <Periods days={days} setDays={setDays} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 16 }}>
        <Kpi label="Sales" value={money(t.revenue)} change={pct(Number(t.revenue), Number(prev.revenue))} />
        <Kpi label="Orders" value={Number(t.orders || 0)} change={pct(Number(t.orders), Number(prev.orders))} />
        <Kpi label="Items sold" value={Number(t.units || 0)} />
        <Kpi label="Average order" value={money(avg)} />
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
          <h3 style={{ margin: 0, color: 'var(--ink)' }}>{metric === 'revenue' ? 'Sales each day' : 'Orders each day'}</h3>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className={metric === 'revenue' ? 'btn' : 'btn btn-secondary'} style={{ padding: '4px 12px', fontSize: 12.5 }} onClick={() => setMetric('revenue')}>Naira</button>
            <button className={metric === 'orders' ? 'btn' : 'btn btn-secondary'} style={{ padding: '4px 12px', fontSize: 12.5 }} onClick={() => setMetric('orders')}>Orders</button>
          </div>
        </div>
        <BarChart data={daily} formatTip={(v) => (metric === 'revenue' ? money(v) : v + ' order' + (v === 1 ? '' : 's'))} formatTick={(v) => (metric === 'revenue' ? '₦' + Math.round(v).toLocaleString() : String(Math.round(v)))} />
        {Number(best.revenue) > 0 && <p className="text-muted" style={{ fontSize: 13, margin: '8px 0 0' }}>🏆 Best day: <strong>{dayLabel(best.day)}</strong> with {money(best.revenue)}</p>}
      </div>

      <div className="card">
        <h3 style={{ margin: '0 0 10px', color: 'var(--ink)' }}>Best sellers</h3>
        <BarList rows={data.top || []} format={money} />
      </div>
    </div>
  )
}
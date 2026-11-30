'use client'

function niceMax(v) {
  if (v <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p
}

export function short(n) {
  const v = Number(n || 0)
  if (v >= 1e6) return (v / 1e6).toFixed(v % 1e6 === 0 ? 0 : 1) + 'M'
  if (v >= 1e3) return (v / 1e3).toFixed(v % 1e3 === 0 ? 0 : 1) + 'k'
  return String(Math.round(v))
}

export function BarChart({ data, color = '#D4AF37', formatTip = (v) => String(v), formatTick = short, height = 200 }) {
  const W = 640
  const H = height
  const L = 46
  const R = 8
  const T = 10
  const B = 28
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)))
  const plotW = W - L - R
  const plotH = H - T - B
  const slot = plotW / Math.max(1, data.length)
  const bw = Math.max(3, Math.min(30, slot * 0.66))
  const every = Math.max(1, Math.ceil(data.length / 7))
  const label = { fill: 'var(--text-muted)', fontSize: 11 }
  return (
    <svg viewBox={'0 0 ' + W + ' ' + H} width="100%" role="img" style={{ display: 'block' }}>
      {[0, 0.5, 1].map((t) => {
        const y = T + plotH - t * plotH
        return (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y} y2={y} style={{ stroke: 'var(--border)' }} strokeDasharray={t === 0 ? '0' : '4 4'} />
            <text x={L - 6} y={y + 4} textAnchor="end" style={label}>{formatTick(max * t)}</text>
          </g>
        )
      })}
      {data.map((d, i) => {
        const bh = max ? (d.value / max) * plotH : 0
        const x = L + i * slot + (slot - bw) / 2
        return (
          <g key={d.key || i}>
            <rect x={x} y={T + plotH - bh} width={bw} height={Math.max(bh, d.value > 0 ? 2 : 0)} rx={Math.min(6, bw / 2)} fill={color}>
              <title>{d.label + ': ' + formatTip(d.value)}</title>
            </rect>
            {i % every === 0 && <text x={x + bw / 2} y={H - 8} textAnchor="middle" style={label}>{d.label}</text>}
          </g>
        )
      })}
    </svg>
  )
}

export function BarList({ rows, format }) {
  const max = Math.max(1, ...rows.map((r) => Number(r.revenue)))
  if (rows.length === 0) return <p className="text-muted" style={{ fontSize: 14 }}>Nothing yet for this period.</p>
  return (
    <div>
      {rows.map((r, i) => (
        <div key={r.name + i} style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13.5 }}>
            <span style={{ fontWeight: 600, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i + 1}. {r.name}</span>
            <span style={{ fontWeight: 700, color: 'var(--price)', flexShrink: 0 }}>{format(r.revenue)}</span>
          </div>
          <div style={{ height: 8, borderRadius: 999, background: 'var(--tint)', marginTop: 4 }}>
            <div style={{ width: (Number(r.revenue) / max) * 100 + '%', height: '100%', borderRadius: 999, background: 'linear-gradient(90deg, #0B5E1E, #D4AF37)' }} />
          </div>
          <div className="text-muted" style={{ fontSize: 12, marginTop: 2 }}>{r.units} {r.unitLabel || 'sold'}</div>
        </div>
      ))}
    </div>
  )
}

export function Kpi({ label, value, change }) {
  return (
    <div className="card" style={{ padding: 14 }}>
      <div className="text-muted" style={{ fontSize: 12.5 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)', margin: '2px 0' }}>{value}</div>
      {change !== undefined && (
        <div style={{ fontSize: 12.5, fontWeight: 600, color: change === null ? 'var(--text-muted)' : change >= 0 ? 'var(--success)' : 'var(--danger)' }}>
          {change === null ? 'No earlier sales to compare' : (change >= 0 ? '▲ ' : '▼ ') + Math.abs(change) + '% vs the period before'}
        </div>
      )}
    </div>
  )
}

export function Periods({ days, setDays }) {
  return (
    <div style={{ display: 'flex', gap: 8, margin: '10px 0 16px' }}>
      {[7, 30, 90].map((d) => (
        <button key={d} type="button" className={days === d ? 'btn' : 'btn btn-secondary'} style={{ padding: '6px 16px', fontSize: 13 }} onClick={() => setDays(d)}>
          {d} days
        </button>
      ))}
    </div>
  )
}

export const pct = (now, before) => (before > 0 ? Math.round(((now - before) / before) * 100) : null)
export const dayLabel = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
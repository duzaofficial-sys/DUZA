'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function InstallsCard() {
  const [d, setD] = useState(undefined)

  useEffect(() => {
    supabase.rpc('admin_installs').then(({ data }) => setD(data || null))
  }, [])

  if (!d) return null
  const bp = d.by_platform || {}
  const daily = d.daily || []
  const max = Math.max(1, ...daily.map((x) => x.n))
  const label = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const box = (title, value) => (
    <div style={{ flex: '1 1 110px', padding: 10, borderRadius: 12, background: 'var(--tint)', textAlign: 'center' }}>
      <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>{value}</div>
      <div className="text-muted" style={{ fontSize: 12 }}>{title}</div>
    </div>
  )

  return (
    <div className="card" style={{ padding: 14, marginTop: 14 }}>
      <strong style={{ color: 'var(--ink)' }}>📲 App installs</strong>
      <div className="text-muted" style={{ fontSize: 12.5, margin: '2px 0 10px' }}>
        People who opened DUZA from their home screen icon. Someone who installs and never opens it can't be counted, and an uninstall isn't seen.
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {box('Total', Number(d.total))}
        {box('New today', Number(d.today))}
        {box('New in 7 days', Number(d.week))}
        {box('Used in 7 days', Number(d.active_week))}
      </div>
      <div className="text-muted" style={{ fontSize: 13, margin: '10px 0' }}>
        📱 iPhone / iPad: <strong>{Number(bp.ios || 0)}</strong> · 🤖 Android: <strong>{Number(bp.android || 0)}</strong> · 💻 Computer: <strong>{Number(bp.desktop || 0)}</strong> · Logged in: <strong>{Number(d.signed_in)}</strong>
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 90 }}>
        {daily.map((x) => (
          <div key={x.day} title={label(x.day) + ': ' + x.n} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%' }}>
            <div style={{ height: Math.max(x.n ? 4 : 0, (x.n / max) * 100) + '%', background: 'linear-gradient(180deg, #D4AF37, #0B5E1E)', borderRadius: 4 }} />
          </div>
        ))}
      </div>
      <div className="text-muted" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginTop: 2 }}>
        <span>{daily.length ? label(daily[0].day) : ''}</span>
        <span>New installs per day, last 14 days</span>
        <span>{daily.length ? label(daily[daily.length - 1].day) : ''}</span>
      </div>
    </div>
  )
}
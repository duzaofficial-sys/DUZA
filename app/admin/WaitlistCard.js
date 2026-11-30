'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function WaitlistCard() {
  const [data, setData] = useState(null)
  const [open, setOpen] = useState(false)
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  async function load() {
    const { data: d } = await supabase.rpc('admin_waitlist')
    setData(d)
    const { data: s } = await supabase.rpc('access_switches')
    setOpen(!!(s && s.marketplace_open))
  }
  useEffect(() => {
    load()
  }, [])

  async function send(test) {
    setBusy(true)
    setMsg('')
    setAsk(false)
    const { data: sess } = await supabase.auth.getSession()
    const res = await fetch('/api/admin/waitlist/announce', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sess?.session?.access_token || '') },
      body: JSON.stringify({ test })
    })
    const r = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) return setMsg(r.error || 'Could not send.')
    if (test) setMsg('Test email sent to you. Check your inbox and spam folder.')
    else setMsg('Sent ' + r.sent + (r.failed ? ' (' + r.failed + ' failed)' : '') + '. ' + (r.remaining > 0 ? r.remaining + ' still waiting. Press the button again.' : 'Everyone has been told. 🎉'))
    load()
  }

  function download() {
    const cell = (v) => '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"'
    const lines = ['email,joined,told_we_are_open', ...(data.all || []).map((w) => [w.email, w.joined, w.notified].map(cell).join(','))]
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'duza-waiting-list.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!data) return null
  const pending = Number(data.pending || 0)

  return (
    <div className="card" style={{ padding: 14, marginTop: 14 }}>
      <strong style={{ color: 'var(--ink)' }}>📬 Waiting list</strong>
      <div className="text-muted" style={{ fontSize: 12.5, marginBottom: 8 }}>
        People who left their email on the Coming soon page. {data.total} joined, {pending} not told yet.
      </div>
      {(data.recent || []).map((w) => (
        <div key={w.email} style={{ fontSize: 13, padding: '3px 0' }}>{w.email}</div>
      ))}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        <button className="btn btn-secondary" style={{ padding: '7px 14px', fontSize: 13 }} onClick={download} disabled={!data.total}>Download list (CSV)</button>
        <button className="btn btn-secondary" style={{ padding: '7px 14px', fontSize: 13 }} onClick={() => send(true)} disabled={busy}>Send me a test email</button>
        <button className="btn" style={{ padding: '7px 14px', fontSize: 13 }} onClick={() => setAsk(true)} disabled={busy || pending === 0}>Email everyone: we're open</button>
      </div>

      {ask && (
        <div style={{ marginTop: 12, padding: 12, borderRadius: 12, border: '2px solid #D4AF37' }}>
          <strong>Send "DUZA is open" to {Math.min(pending, 100)} people now?</strong>
          {!open && <p style={{ color: 'var(--danger)', fontSize: 13, margin: '6px 0' }}>The marketplace is still closed. Open it first (switch it on above), or people will land on the Coming soon page.</p>}
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="btn" onClick={() => send(false)} disabled={busy}>Yes, send</button>
            <button className="btn btn-secondary" onClick={() => setAsk(false)}>Cancel</button>
          </div>
        </div>
      )}
      {msg && <p style={{ marginTop: 10, fontWeight: 600, fontSize: 14, color: msg.startsWith('Sent') || msg.startsWith('Test') ? 'var(--success)' : 'var(--danger)' }}>{msg}</p>}
    </div>
  )
}
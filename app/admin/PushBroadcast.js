'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

const templates = [
  { label: '🆕 New arrivals', title: 'New arrivals at DUZA 🆕', body: 'Fresh products just landed. Come and take a look!', link: '/store' },
  { label: '🔥 Sale', title: 'Deals you will love 🔥', body: 'Great prices from your favourite shops today.', link: '/store' },
  { label: '🛍️ Shops only', title: 'A message for shops', body: 'Open your dashboard to see what is new.', link: '/dashboard' }
]

export default function PushBroadcast() {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [link, setLink] = useState('/store')
  const [audience, setAudience] = useState('me')
  const [history, setHistory] = useState([])
  const [phones, setPhones] = useState(0)
  const [newCount, setNewCount] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  async function call(method, payload) {
    const { data: sessionData } = await supabase.auth.getSession()
    const res = await fetch('/api/admin/push/broadcast', {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sessionData?.session?.access_token },
      body: payload ? JSON.stringify(payload) : undefined
    })
    return { ok: res.ok, data: await res.json().catch(() => ({})) }
  }

  async function load() {
    const r = await call('GET')
    if (r.ok) {
      setHistory(r.data.history || [])
      setPhones(r.data.phones || 0)
    }
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    const { count } = await supabase.from('products').select('id', { count: 'exact', head: true }).gte('created_at', since).eq('is_active', true)
    setNewCount(count || 0)
  }

  useEffect(() => {
    load()
  }, [])

  async function send() {
    setMsg('')
    if (audience !== 'me' && !confirm('Send this to ' + (audience === 'all' ? 'everyone' : audience) + '? It cannot be undone.')) return
    setBusy(true)
    const r = await call('POST', { title, body, link, audience })
    setBusy(false)
    if (!r.ok) {
      setMsg(r.data.error || 'Could not send.')
      return
    }
    setMsg('Sent to ' + r.data.sent + ' phone' + (r.data.sent === 1 ? '' : 's') + (r.data.failed ? ' (' + r.data.failed + ' could not be reached)' : '') + '.')
    load()
  }

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Send an alert</h1>
      <p className="text-muted" style={{ marginBottom: 16 }}>
        Sends a real notification to phones that turned DUZA alerts on ({phones} phone{phones === 1 ? '' : 's'} right now). Start with "Only me" to see how it looks.
      </p>

      <div className="card" style={{ maxWidth: 560, marginBottom: 20 }}>
        <p style={{ fontSize: 13, fontWeight: 600, margin: '0 0 8px' }}>Quick messages</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {templates.map((t) => (
            <button key={t.label} className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 13 }} onClick={() => { setTitle(t.title); setBody(t.body); setLink(t.link) }}>
              {t.label}
            </button>
          ))}
          {newCount !== null && newCount > 0 && (
            <button
              className="btn btn-secondary"
              style={{ padding: '6px 12px', fontSize: 13 }}
              onClick={() => { setTitle('New arrivals at DUZA 🆕'); setBody(newCount + ' new product' + (newCount === 1 ? '' : 's') + ' this week. Come and see!'); setLink('/store') }}
            >
              ✨ This week's {newCount} new products
            </button>
          )}
        </div>

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Who gets it?</label>
        <select className="input" value={audience} onChange={(e) => setAudience(e.target.value)}>
          <option value="me">Only me (a test)</option>
          <option value="customers">Customers</option>
          <option value="vendors">Shops</option>
          <option value="all">Everyone</option>
        </select>

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Title ({title.length}/60)</label>
        <input className="input" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Message ({body.length}/160)</label>
        <textarea className="input" rows={3} maxLength={160} value={body} onChange={(e) => setBody(e.target.value)} />
        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Opens this page when tapped</label>
        <input className="input" value={link} onChange={(e) => setLink(e.target.value)} />

        {msg && <p style={{ fontSize: 14, color: msg.startsWith('Sent') ? 'var(--success)' : 'var(--danger)', margin: '0 0 10px' }}>{msg}</p>}
        <button className="btn" onClick={send} disabled={busy}>{busy ? 'Sending...' : audience === 'me' ? 'Send me a test' : 'Send alert'}</button>
        <p className="text-muted" style={{ fontSize: 12, margin: '10px 0 0' }}>To keep people happy, DUZA allows 3 alerts to the public per hour. Weekly is plenty.</p>
      </div>

      <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>Sent so far</h3>
      {history.length === 0 && <p className="text-muted">Nothing sent yet.</p>}
      {history.map((h) => (
        <div key={h.id} className="card" style={{ marginBottom: 8, padding: 12, fontSize: 14 }}>
          <strong>{h.title}</strong> <span className="badge badge-green">{h.audience}</span>
          <div className="text-muted" style={{ fontSize: 13 }}>{h.body}</div>
          <div className="text-muted" style={{ fontSize: 12 }}>{new Date(h.created_at).toLocaleString()} · reached {h.sent_count}</div>
        </div>
      ))}
    </div>
  )
}
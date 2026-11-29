'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function Announcements() {
  const [vendors, setVendors] = useState([])
  const [history, setHistory] = useState([])
  const [text, setText] = useState('')
  const [audience, setAudience] = useState('all')
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const { data: vendorRows } = await supabase.from('vendors').select('id, is_approved')
    setVendors(vendorRows || [])

    const { data: rows } = await supabase
      .from('notifications')
      .select('message, created_at')
      .eq('type', 'announcement')
      .order('created_at', { ascending: false })
      .limit(500)

    const groups = {}
    for (const r of rows || []) {
      const key = r.created_at + '|' + r.message
      if (!groups[key]) {
        groups[key] = { message: r.message, created_at: r.created_at, count: 0 }
      }
      groups[key].count += 1
    }
    setHistory(Object.values(groups).slice(0, 10))
  }

  const recipients = audience === 'approved' ? vendors.filter((v) => v.is_approved) : vendors

  async function send() {
    setMessage('')
    const clean = text.trim()
    if (!clean) {
      setMessage('Please write a message first.')
      return
    }
    if (recipients.length === 0) {
      setMessage('There is nobody to send this to.')
      return
    }
    const ok = confirm('Send this to ' + recipients.length + ' vendor' + (recipients.length === 1 ? '' : 's') + '?')
    if (!ok) return

    setSending(true)
    const rows = recipients.map((v) => ({ vendor_id: v.id, type: 'announcement', message: clean }))
    const { error } = await supabase.from('notifications').insert(rows)
    setSending(false)
    if (error) {
      setMessage('Error: ' + error.message)
      return
    }
    setText('')
    setMessage('Sent to ' + rows.length + ' vendor' + (rows.length === 1 ? '' : 's') + '.')
    load()
  }

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Announcements</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Send a message to your vendors. It shows up in their Notifications.</p>

      <div className="card" style={{ borderTop: '5px solid #D4AF37', maxWidth: 560, marginBottom: 24 }}>
        <p className="section-label">NEW ANNOUNCEMENT</p>
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>📣 Write your message</h3>

        <textarea
          className="input"
          rows={3}
          maxLength={200}
          placeholder="e.g. Orders close early this Friday for the holiday."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <p className="text-muted" style={{ fontSize: 12, marginTop: -8, marginBottom: 12 }}>{text.length} / 200</p>

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Send to</label>
        <label style={{ display: 'block', marginBottom: 6, fontSize: 14 }}>
          <input type="radio" name="audience" checked={audience === 'all'} onChange={() => setAudience('all')} />
          {' '}All vendors ({vendors.length})
        </label>
        <label style={{ display: 'block', marginBottom: 14, fontSize: 14 }}>
          <input type="radio" name="audience" checked={audience === 'approved'} onChange={() => setAudience('approved')} />
          {' '}Approved shops only ({vendors.filter((v) => v.is_approved).length})
        </label>

        {message && (
          <p style={{ fontSize: 13, color: message.startsWith('Sent') ? 'var(--success)' : 'var(--danger)', marginBottom: 12 }}>
            {message}
          </p>
        )}

        <button onClick={send} disabled={sending} className="btn" style={{ padding: 14, opacity: sending ? 0.6 : 1 }}>
          {sending ? 'Sending...' : 'Send Announcement'}
        </button>
      </div>

      <h3 style={{ color: 'var(--ink)', marginBottom: 10 }}>Recent announcements</h3>
      {history.length === 0 && <p className="text-muted">Nothing sent yet.</p>}
      {history.map((h) => (
        <div key={h.created_at + h.message} className="card" style={{ marginBottom: 10 }}>
          <p style={{ margin: 0 }}>📣 {h.message}</p>
          <p className="text-muted" style={{ fontSize: 12, margin: '4px 0 0' }}>
            {new Date(h.created_at).toLocaleString()} · sent to {h.count} vendor{h.count === 1 ? '' : 's'}
          </p>
        </div>
      ))}
    </div>
  )
}
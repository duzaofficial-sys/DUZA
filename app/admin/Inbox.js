'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function Inbox() {
  const [threads, setThreads] = useState([])
  const [names, setNames] = useState({})
  const [selected, setSelected] = useState(null)
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const { data } = await supabase
      .from('support_messages')
      .select('*')
      .order('id', { ascending: true })
      .limit(2000)
    const rows = data || []

    const byUser = {}
    for (const m of rows) {
      if (!byUser[m.user_id]) byUser[m.user_id] = []
      byUser[m.user_id].push(m)
    }

    const list = Object.keys(byUser)
      .map((uid) => {
        const msgs = byUser[uid]
        const roleMsg = msgs.find((m) => m.role)
        return {
          userId: uid,
          messages: msgs,
          last: msgs[msgs.length - 1],
          unread: msgs.filter((m) => m.sender === 'user' && !m.is_read).length,
          role: roleMsg ? roleMsg.role : 'customer'
        }
      })
      .sort((a, b) => b.last.id - a.last.id)
    setThreads(list)

    const ids = list.map((t) => t.userId)
    if (ids.length > 0) {
      const { data: vendorRows } = await supabase.from('vendors').select('user_id, name').in('user_id', ids)
      const { data: profileRows } = await supabase.from('profiles').select('user_id, full_name').in('user_id', ids)
      const map = {}
      for (const p of profileRows || []) {
        if (p.full_name) map[p.user_id] = p.full_name
      }
      for (const v of vendorRows || []) {
        map[v.user_id] = v.name + ' (shop)'
      }
      setNames(map)
    }
    setLoading(false)
  }

  async function openThread(t) {
    setSelected(t.userId)
    if (t.unread > 0) {
      await supabase
        .from('support_messages')
        .update({ is_read: true })
        .eq('user_id', t.userId)
        .eq('sender', 'user')
        .eq('is_read', false)
      await load()
      window.dispatchEvent(new Event('support-read'))
    }
  }

  async function sendReply() {
    const clean = reply.trim()
    if (!clean || !selected) return
    setSending(true)
    const { error } = await supabase.from('support_messages').insert({
      user_id: selected,
      sender: 'admin',
      body: clean
    })
    setSending(false)
    if (error) {
      alert('Could not send: ' + error.message)
      return
    }
    setReply('')
    await load()
  }

  const labelFor = (t) => names[t.userId] || (t.role === 'vendor' ? 'Vendor ' : 'Customer ') + t.userId.slice(0, 6)
  const thread = threads.find((t) => t.userId === selected)

  if (thread) {
    return (
      <div>
        <a onClick={() => setSelected(null)} style={{ cursor: 'pointer', fontWeight: 600 }}>← All messages</a>
        <h1 style={{ color: 'var(--ink)', margin: '8px 0 4px' }}>{labelFor(thread)}</h1>
        <p className="text-muted" style={{ marginBottom: 16 }}>
          {thread.role === 'vendor' ? 'Vendor' : 'Customer'}
        </p>

        <div className="card" style={{ padding: 16, marginBottom: 16, maxHeight: 440, overflowY: 'auto' }}>
          {thread.messages.map((m) => {
            const fromUser = m.sender === 'user'
            return (
              <div key={m.id} style={{ display: 'flex', justifyContent: fromUser ? 'flex-start' : 'flex-end', marginBottom: 10 }}>
                <div style={{
                  maxWidth: '80%',
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: fromUser ? 'var(--tint)' : '#0f3d2e',
                  color: fromUser ? 'var(--text)' : 'white'
                }}>
                  {fromUser && m.subject && <div style={{ fontSize: 11, color: '#b45309', fontWeight: 700, marginBottom: 2 }}>{m.subject}</div>}
                  <div style={{ whiteSpace: 'pre-line', fontSize: 14 }}>{m.body}</div>
                  <div style={{ fontSize: 11, opacity: 0.65, marginTop: 4 }}>{new Date(m.created_at).toLocaleString()}</div>
                </div>
              </div>
            )
          })}
        </div>

        <div className="card">
          <textarea className="input" rows={3} placeholder="Write your reply..." value={reply} onChange={(e) => setReply(e.target.value)} />
          <button onClick={sendReply} disabled={sending} className="btn" style={{ opacity: sending ? 0.6 : 1 }}>
            {sending ? 'Sending...' : 'Send reply'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Inbox</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Messages from customers and vendors.</p>

      {loading && <p className="text-muted">Loading messages...</p>}
      {!loading && threads.length === 0 && <p className="text-muted">No messages yet.</p>}

      {threads.map((t) => (
        <div
          key={t.userId}
          className="card"
          onClick={() => openThread(t)}
          style={{ marginBottom: 10, cursor: 'pointer', borderLeft: t.unread > 0 ? '4px solid #d4a62a' : '4px solid transparent' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <strong style={{ color: 'var(--ink)' }}>{labelFor(t)}</strong>{' '}
              <span className={t.role === 'vendor' ? 'badge badge-green' : 'badge badge-orange'}>
                {t.role === 'vendor' ? 'Vendor' : 'Customer'}
              </span>
            </div>
            <span className="text-muted" style={{ fontSize: 12 }}>{new Date(t.last.created_at).toLocaleString()}</span>
          </div>
          <p style={{ fontSize: 14, margin: '6px 0 0' }}>
            {t.last.sender === 'admin' ? 'You: ' : ''}{t.last.body.length > 100 ? t.last.body.slice(0, 100) + '...' : t.last.body}
            {t.unread > 0 && <span className="badge badge-orange" style={{ marginLeft: 8 }}>{t.unread} new</span>}
          </p>
        </div>
      ))}
    </div>
  )
}
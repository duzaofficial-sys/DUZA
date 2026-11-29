'use client'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabaseClient'

const topics = ['Order problem', 'Payment', 'A shop or vendor', 'My account', 'Report a user or product', 'Other']

export default function Support() {
  const router = useRouter()
  const [userId, setUserId] = useState(null)
  const [role, setRole] = useState('customer')
  const [messages, setMessages] = useState([])
  const [topic, setTopic] = useState(topics[0])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)
  const endRef = useRef(null)

  useEffect(() => {
    async function init() {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) {
        router.push('/login')
        return
      }
      setUserId(userData.user.id)
      const { data: vendor } = await supabase
        .from('vendors')
        .select('id')
        .eq('user_id', userData.user.id)
        .maybeSingle()
      setRole(vendor ? 'vendor' : 'customer')
      await load(userData.user.id)
      setLoading(false)
    }
    init()
  }, [])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages])

  async function load(uid) {
    const { data } = await supabase
      .from('support_messages')
      .select('*')
      .eq('user_id', uid)
      .order('id', { ascending: true })
    setMessages(data || [])
    await supabase
      .from('support_messages')
      .update({ is_read: true })
      .eq('user_id', uid)
      .eq('sender', 'admin')
      .eq('is_read', false)
  }

  async function send() {
    const clean = text.trim()
    if (!clean || !userId) return
    setSending(true)
    const { error } = await supabase.from('support_messages').insert({
      user_id: userId,
      sender: 'user',
      role,
      subject: topic,
      body: clean
    })
    setSending(false)
    if (error) {
      alert('Could not send: ' + error.message)
      return
    }
    setText('')
    await load(userId)
  }

  return (
    <div className="container" style={{ maxWidth: 720 }}>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Help & Support</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>
        Message the DUZA team about an order, a payment, a shop, or anything else. Replies appear here.
      </p>

      <div className="card" style={{ padding: 16, marginBottom: 16, minHeight: 200, maxHeight: 460, overflowY: 'auto' }}>
        {loading && <p className="text-muted">Loading...</p>}
        {!loading && messages.length === 0 && (
          <p className="text-muted" style={{ textAlign: 'center', margin: '50px 0' }}>No messages yet. Write to us below.</p>
        )}
        {messages.map((m) => {
          const mine = m.sender === 'user'
          return (
            <div key={m.id} style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', marginBottom: 10 }}>
              <div style={{
                maxWidth: '80%',
                padding: '10px 14px',
                borderRadius: 12,
                background: mine ? '#0B5E1E' : 'var(--tint)',
                color: mine ? 'white' : 'var(--text)'
              }}>
                {!mine && <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink)', marginBottom: 2 }}>DUZA Team</div>}
                {mine && m.subject && <div style={{ fontSize: 11, color: '#D4AF37', fontWeight: 700, marginBottom: 2 }}>{m.subject}</div>}
                <div style={{ whiteSpace: 'pre-line', fontSize: 14 }}>{m.body}</div>
                <div style={{ fontSize: 11, opacity: 0.65, marginTop: 4 }}>{new Date(m.created_at).toLocaleString()}</div>
              </div>
            </div>
          )
        })}
        <div ref={endRef} />
      </div>

      <div className="card">
        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>What is it about?</label>
        <select className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>
          {topics.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <textarea
          className="input"
          rows={4}
          placeholder="Tell us what happened. Include the order number if there is one."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button onClick={send} disabled={sending} className="btn" style={{ width: '100%', opacity: sending ? 0.6 : 1 }}>
          {sending ? 'Sending...' : 'Send message'}
        </button>
      </div>
    </div>
  )
}
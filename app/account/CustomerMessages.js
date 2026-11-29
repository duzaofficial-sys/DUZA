'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function CustomerMessages({ userId, onRead }) {
  const [conversations, setConversations] = useState([])
  const [selectedVendor, setSelectedVendor] = useState(null)
  const [reply, setReply] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    loadConversations()
  }, [])

  async function loadConversations() {
    const { data } = await supabase
      .from('messages')
      .select('*, products(name)')
      .eq('buyer_id', userId)
      .order('id', { ascending: true })
    const rows = data || []

    const vendorIds = [...new Set(rows.map((m) => m.vendor_id))]
    const names = {}
    if (vendorIds.length > 0) {
      const { data: vendorRows } = await supabase
        .from('vendors')
        .select('id, name')
        .in('id', vendorIds)
      for (const v of vendorRows || []) {
        names[v.id] = v.name
      }
    }

    const grouped = {}
    for (const m of rows) {
      if (!grouped[m.vendor_id]) {
        grouped[m.vendor_id] = {
          vendor_id: m.vendor_id,
          name: names[m.vendor_id] || 'Shop #' + m.vendor_id,
          messages: [],
          unread: 0,
          product: null
        }
      }
      const g = grouped[m.vendor_id]
      g.messages.push(m)
      if (m.products?.name) g.product = m.products.name
      if (m.sender === 'vendor' && !m.is_read) g.unread += 1
    }

    const list = Object.values(grouped).sort((a, b) => {
      const lastA = a.messages[a.messages.length - 1].id
      const lastB = b.messages[b.messages.length - 1].id
      return lastB - lastA
    })
    setConversations(list)
    setLoading(false)
  }

  async function openConversation(vendorId) {
    setSelectedVendor(vendorId)
    await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('buyer_id', userId)
      .eq('vendor_id', vendorId)
      .eq('sender', 'vendor')
      .eq('is_read', false)
    await loadConversations()
    onRead?.()
  }

  async function sendReply() {
    if (!reply.trim() || !selectedVendor) return
    setSending(true)
    const { error } = await supabase.from('messages').insert({
      vendor_id: selectedVendor,
      buyer_id: userId,
      sender: 'buyer',
      body: reply
    })
    if (!error) {
      await supabase.from('notifications').insert({
        vendor_id: selectedVendor,
        type: 'message',
        message: 'New message from a customer'
      })
      setReply('')
      await loadConversations()
    }
    setSending(false)
  }

  const current = conversations.find((c) => c.vendor_id === selectedVendor)

  if (loading) return <p className="text-muted">Loading messages...</p>

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Messages</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Your conversations with shops.</p>

      {conversations.length === 0 && (
        <div className="card">
          <p className="text-muted" style={{ margin: 0 }}>
            No messages yet. Open any product and use "Message this Vendor" to ask a question.
          </p>
        </div>
      )}

      {conversations.length > 0 && (
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div className="card" style={{ width: 280, flex: '1 1 260px', padding: 0, overflow: 'hidden' }}>
            {conversations.map((c) => {
              const last = c.messages[c.messages.length - 1]
              return (
                <div
                  key={c.vendor_id}
                  onClick={() => openConversation(c.vendor_id)}
                  style={{
                    padding: 14,
                    borderBottom: '1px solid var(--border)',
                    cursor: 'pointer',
                    background: selectedVendor === c.vendor_id ? 'var(--tint)' : 'transparent'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong style={{ fontSize: 14 }}>{c.name}</strong>
                    {c.unread > 0 && <span className="badge badge-orange">{c.unread}</span>}
                  </div>
                  <p className="text-muted" style={{ fontSize: 12, margin: '4px 0 0' }}>
                    Re: {c.product || 'General'}
                  </p>
                  <p className="text-muted" style={{ fontSize: 12, margin: '2px 0 0' }}>
                    {last.body.length > 40 ? last.body.slice(0, 40) + '...' : last.body}
                  </p>
                </div>
              )
            })}
          </div>

          <div className="card" style={{ flex: '2 1 320px', display: 'flex', flexDirection: 'column' }}>
            {!current && <p className="text-muted" style={{ margin: 0 }}>Select a conversation to read it.</p>}
            {current && (
              <>
                <h3 style={{ color: 'var(--ink)', marginBottom: 12 }}>{current.name}</h3>
                <div style={{ overflowY: 'auto', maxHeight: 320, marginBottom: 12 }}>
                  {current.messages.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        display: 'flex',
                        justifyContent: m.sender === 'buyer' ? 'flex-end' : 'flex-start',
                        marginBottom: 8
                      }}
                    >
                      <div style={{
                        background: m.sender === 'buyer' ? '#0B5E1E' : 'var(--tint)',
                        color: m.sender === 'buyer' ? 'white' : '#0B5E1E',
                        padding: '8px 12px',
                        borderRadius: 10,
                        maxWidth: '75%',
                        fontSize: 14
                      }}>
                        {m.body}
                        <div style={{ fontSize: 10, opacity: 0.7, marginTop: 4 }}>
                          {new Date(m.created_at).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input"
                    style={{ marginBottom: 0, flex: 1 }}
                    placeholder="Type a message..."
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                  />
                  <button onClick={sendReply} disabled={sending} className="btn">
                    {sending ? '...' : 'Send'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
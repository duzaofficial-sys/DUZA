'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function Messages({ vendorId, onRead }) {
  const [conversations, setConversations] = useState([])
  const [selectedBuyer, setSelectedBuyer] = useState(null)
  const [thread, setThread] = useState([])
  const [reply, setReply] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadConversations()
  }, [])

  async function loadConversations() {
    setLoading(true)
    const { data } = await supabase
      .from('messages')
      .select('*, products(name)')
      .eq('vendor_id', vendorId)
      .order('id', { ascending: false })

    const grouped = {}
    ;(data || []).forEach((m) => {
      if (!grouped[m.buyer_id]) {
        grouped[m.buyer_id] = { buyer_id: m.buyer_id, messages: [], unread: 0, lastProduct: m.products?.name }
      }
      grouped[m.buyer_id].messages.push(m)
      if (m.sender === 'buyer' && !m.is_read) grouped[m.buyer_id].unread += 1
    })

    setConversations(Object.values(grouped))
    setLoading(false)
  }

  async function openConversation(buyerId) {
    setSelectedBuyer(buyerId)
    const convo = conversations.find((c) => c.buyer_id === buyerId)
    setThread(convo ? convo.messages.slice().reverse() : [])

    await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('vendor_id', vendorId)
      .eq('buyer_id', buyerId)
      .eq('sender', 'buyer')

    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('vendor_id', vendorId)
      .eq('type', 'message')
      .eq('is_read', false)

    loadConversations()
    onRead?.()
  }

  async function sendReply() {
    if (!reply.trim() || !selectedBuyer) return
    await supabase.from('messages').insert({
      vendor_id: vendorId,
      buyer_id: selectedBuyer,
      sender: 'vendor',
      body: reply
    })
    setReply('')
    const convo = conversations.find((c) => c.buyer_id === selectedBuyer)
    await loadConversations()
    openConversation(selectedBuyer)
  }

  const visibleConversations = conversations.filter((c) =>
    (c.lastProduct || '').toLowerCase().includes(search.toLowerCase()) || search === ''
  )

  if (loading) return <p className="text-muted">Loading messages...</p>

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Messages</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Talk to customers about products and orders.</p>

      <div style={{ display: 'flex', gap: 16, minHeight: 400 }}>
        <div className="card" style={{ width: 280, padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: 12, borderBottom: '1px solid var(--border)' }}>
            <input className="input" style={{ marginBottom: 0 }} placeholder="Search by product..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {visibleConversations.length === 0 && <p className="text-muted" style={{ padding: 16, fontSize: 14 }}>No conversations yet.</p>}
          {visibleConversations.map((c) => (
            <div
              key={c.buyer_id}
              onClick={() => openConversation(c.buyer_id)}
              style={{
                padding: 14,
                borderBottom: '1px solid var(--border)',
                cursor: 'pointer',
                background: selectedBuyer === c.buyer_id ? 'var(--tint)' : 'transparent'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong style={{ fontSize: 14 }}>Buyer {c.buyer_id.slice(0, 8)}</strong>
                {c.unread > 0 && <span className="badge badge-orange">{c.unread}</span>}
              </div>
              <p className="text-muted" style={{ fontSize: 12, margin: '4px 0 0' }}>Re: {c.lastProduct || 'General'}</p>
            </div>
          ))}
        </div>

        <div className="card" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          {!selectedBuyer && <p className="text-muted">Select a conversation to view messages.</p>}
          {selectedBuyer && (
            <>
              <div style={{ flex: 1, overflowY: 'auto', marginBottom: 12, maxHeight: 320 }}>
                {thread.map((m) => (
                  <div key={m.id} style={{
                    display: 'flex',
                    justifyContent: m.sender === 'vendor' ? 'flex-end' : 'flex-start',
                    marginBottom: 8
                  }}>
                    <div style={{
                      background: m.sender === 'vendor' ? '#0f3d2e' : 'var(--tint)',
                      color: m.sender === 'vendor' ? 'white' : '#0f3d2e',
                      padding: '8px 12px',
                      borderRadius: 10,
                      maxWidth: '70%',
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
                <input className="input" style={{ marginBottom: 0, flex: 1 }} placeholder="Type a reply..." value={reply} onChange={(e) => setReply(e.target.value)} />
                <button onClick={sendReply} className="btn">Send</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
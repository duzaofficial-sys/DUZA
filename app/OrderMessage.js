'use client'
import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export default function OrderMessage({ vendorId, buyerId, orderId, from }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [note, setNote] = useState('')

  const buttonLabel = from === 'buyer' ? '💬 Message the shop' : '💬 Message the customer'

  async function send() {
    const body = text.trim()
    if (!body) {
      setNote('Type your message first.')
      return
    }
    setSending(true)
    setNote('')
    const { error } = await supabase.from('messages').insert({
      vendor_id: vendorId,
      buyer_id: buyerId,
      sender: from,
      order_id: orderId,
      body: 'About order #' + orderId + ': ' + body
    })
    setSending(false)
    if (error) {
      setNote('Could not send: ' + error.message)
      return
    }
    setText('')
    setOpen(false)
    setNote(
      from === 'buyer'
        ? 'Message sent. The shop will reply in your Messages.'
        : 'Message sent. The customer will see it in their Messages.'
    )
  }

  if (!open) {
    return (
      <div>
        <button
          onClick={() => { setOpen(true); setNote('') }}
          className="btn btn-secondary"
          style={{ padding: '8px 16px', fontSize: 14 }}
        >
          {buttonLabel}
        </button>
        {note && <p style={{ fontSize: 13, margin: '8px 0 0', color: 'var(--success)' }}>{note}</p>}
      </div>
    )
  }

  return (
    <div>
      <textarea
        className="input"
        rows={3}
        maxLength={1000}
        placeholder={from === 'buyer' ? 'Write to the shop about this order...' : 'Write to the customer about this order...'}
        value={text}
        onChange={(e) => setText(e.target.value)}
        style={{ marginBottom: 8 }}
      />
      {note && <p style={{ fontSize: 13, margin: '0 0 8px', color: 'var(--danger)' }}>{note}</p>}
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={send} disabled={sending} className="btn" style={{ padding: '8px 16px', fontSize: 14 }}>
          {sending ? 'Sending...' : 'Send message'}
        </button>
        <button
          onClick={() => { setOpen(false); setText(''); setNote('') }}
          className="btn btn-secondary"
          style={{ padding: '8px 16px', fontSize: 14 }}
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

const labels = { requested: 'Waiting for DUZA', approved: 'Being refunded', refunded: 'Refunded', rejected: 'Not approved', failed: 'Being sorted out' }

export default function OrderItemsPanel({ order }) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [requests, setRequests] = useState({})
  const [reasons, setReasons] = useState({})
  const [busy, setBusy] = useState(null)
  const [msg, setMsg] = useState('')

  async function load() {
    const { data: rows } = await supabase
      .from('order_items')
      .select('id, quantity, price_at_purchase, variant_label, products(name)')
      .eq('order_id', order.id)
    setItems(rows || [])
    const { data: reqs } = await supabase
      .from('refund_requests')
      .select('order_item_id, status, amount, admin_note')
      .eq('order_id', order.id)
      .order('id', { ascending: true })
    const map = {}
    for (const r of reqs || []) map[r.order_item_id] = r
    setRequests(map)
  }

  useEffect(() => {
    if (open) load()
  }, [open])

  if (order.status !== 'completed') return null

  const active = (it) => requests[it.id] && ['requested', 'approved', 'refunded', 'failed'].includes(requests[it.id].status)

  async function ask(it, reason) {
    const { error } = await supabase.rpc('request_item_refund', { p_item: it.id, p_reason: reason })
    return error ? error.message : ''
  }

  async function askOne(it) {
    setMsg('')
    setBusy(it.id)
    const err = await ask(it, reasons[it.id] || '')
    setBusy(null)
    if (err) return setMsg(err)
    load()
  }

  async function askAll() {
    const reason = prompt('What is wrong with this order?')
    if (!reason || !reason.trim()) return
    setMsg('')
    setBusy('all')
    for (const it of items.filter((x) => !active(x))) {
      const err = await ask(it, reason)
      if (err) {
        setMsg(err)
        break
      }
    }
    setBusy(null)
    load()
  }

  return (
    <div style={{ marginTop: 12 }}>
      <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 13 }} onClick={() => setOpen(!open)}>
        {open ? 'Hide' : '↩️ Products and refunds'}
      </button>
      {open && (
        <div style={{ marginTop: 10 }}>
          {items.map((it) => {
            const req = requests[it.id]
            return (
              <div key={it.id} style={{ background: 'var(--tint)', borderRadius: 10, padding: 10, marginBottom: 8, fontSize: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <strong>{it.products ? it.products.name : 'Product'}{it.variant_label ? ' (' + it.variant_label + ')' : ''} × {it.quantity}</strong>
                  <span>₦{(Number(it.price_at_purchase) * it.quantity).toLocaleString()}</span>
                </div>
                {req && (
                  <p style={{ margin: '6px 0 0', color: req.status === 'refunded' ? 'var(--success)' : '#b45309' }}>
                    {labels[req.status] || req.status}{req.status === 'refunded' ? ' · ₦' + Number(req.amount).toLocaleString() : ''}
                    {req.status === 'rejected' && req.admin_note ? ' · ' + req.admin_note : ''}
                  </p>
                )}
                {!active(it) && (
                  <div style={{ marginTop: 6 }}>
                    <textarea
                      className="input"
                      rows={2}
                      placeholder="What is wrong with this product?"
                      value={reasons[it.id] || ''}
                      onChange={(e) => setReasons({ ...reasons, [it.id]: e.target.value })}
                    />
                    <button className="btn" style={{ padding: '6px 12px', fontSize: 13 }} disabled={busy === it.id} onClick={() => askOne(it)}>
                      {busy === it.id ? 'Sending...' : 'Request a refund for this product'}
                    </button>
                  </div>
                )}
              </div>
            )
          })}
          {items.some((x) => !active(x)) && items.length > 1 && (
            <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 13 }} disabled={busy === 'all'} onClick={askAll}>
              Request a refund for every product in this order
            </button>
          )}
          {msg && <p style={{ color: 'var(--danger)', fontSize: 13, marginTop: 8 }}>{msg}</p>}
        </div>
      )}
    </div>
  )
}
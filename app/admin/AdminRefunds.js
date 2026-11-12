'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

function money(v) {
  return '₦' + Number(v || 0).toLocaleString()
}

const labels = { requested: 'Waiting', approved: 'Approved', rejected: 'Not approved', refunded: 'Refunded', failed: 'Refund failed' }

export default function AdminRefunds({ onChange }) {
  const [rows, setRows] = useState([])
  const [items, setItems] = useState({})
  const [vendors, setVendors] = useState({})
  const [filter, setFilter] = useState('open')
  const [amounts, setAmounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const { data } = await supabase.from('refund_requests').select('*').order('id', { ascending: false }).limit(200)
    const list = data || []
    setRows(list)
    if (list.length > 0) {
      const { data: it } = await supabase
        .from('order_items')
        .select('id, quantity, price_at_purchase, variant_label, products(name)')
        .in('id', list.map((r) => r.order_item_id))
      const map = {}
      for (const x of it || []) map[x.id] = x
      setItems(map)
      const { data: v } = await supabase.from('vendors').select('id, name').in('id', [...new Set(list.map((r) => r.vendor_id))])
      const vm = {}
      for (const x of v || []) vm[x.id] = x.name
      setVendors(vm)
    }
    setLoading(false)
  }

  async function decide(r, action, extra) {
    setMsg('')
    setBusy(r.id)
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const res = await fetch('/api/admin/refunds/decide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ id: r.id, action, amount: amounts[r.id] || r.amount, ...extra })
    })
    const result = await res.json().catch(() => ({}))
    setBusy(null)
    if (!res.ok || result.error) setMsg(result.error || 'Something went wrong.')
    await load()
    onChange?.()
  }

  const visible = filter === 'open' ? rows.filter((r) => ['requested', 'approved', 'failed'].includes(r.status)) : rows

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Refunds</h1>
      <p className="text-muted" style={{ marginBottom: 16 }}>
        Each product is refunded on its own. The vendor's payout drops by the same amount. DUZA keeps its service fee unless you change the amount.
      </p>
      <div className="card" style={{ marginBottom: 14 }}>
        <select className="input" style={{ marginBottom: 0, maxWidth: 220 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="open">Needs a decision</option>
          <option value="all">All requests</option>
        </select>
      </div>
      {msg && <p style={{ color: 'var(--danger)', marginBottom: 12 }}>{msg}</p>}
      {loading && <p className="text-muted">Loading...</p>}
      {!loading && visible.length === 0 && <p className="text-muted">Nothing here.</p>}

      {visible.map((r) => {
        const it = items[r.order_item_id]
        const open = ['requested', 'failed', 'approved'].includes(r.status)
        return (
          <div key={r.id} className="card" style={{ marginBottom: 12, borderLeft: open ? '4px solid #d4a62a' : undefined }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ color: 'var(--ink)' }}>
                {it && it.products ? it.products.name : 'Product'}{it && it.variant_label ? ' (' + it.variant_label + ')' : ''} × {it ? it.quantity : ''}
              </strong>
              <span className={r.status === 'refunded' ? 'badge badge-green' : 'badge badge-orange'}>{labels[r.status] || r.status}</span>
            </div>
            <p className="text-muted" style={{ fontSize: 13, margin: '4px 0' }}>
              Order #{r.order_id} · {vendors[r.vendor_id] || 'Shop'} · {new Date(r.created_at).toLocaleDateString()} · asked for {money(r.amount)}
            </p>
            <p style={{ margin: '6px 0', fontSize: 14 }}>"{r.reason}"</p>
            {r.admin_note && <p style={{ margin: '4px 0', fontSize: 13, color: '#b45309' }}>Note: {r.admin_note}</p>}
            {open && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
                <input
                  className="input"
                  type="number"
                  style={{ marginBottom: 0, width: 140 }}
                  value={amounts[r.id] ?? r.amount}
                  onChange={(e) => setAmounts({ ...amounts, [r.id]: e.target.value })}
                />
                <button className="btn" style={{ padding: '8px 14px', fontSize: 14 }} disabled={busy === r.id} onClick={() => decide(r, 'approve', { note: '' })}>
                  Approve and refund
                </button>
                <button
                  className="btn btn-secondary"
                  style={{ padding: '8px 14px', fontSize: 14 }}
                  disabled={busy === r.id}
                  onClick={() => {
                    const reference = prompt('Reference from the refund you sent yourself:')
                    if (reference) decide(r, 'manual', { reference })
                  }}
                >
                  I refunded it myself
                </button>
                <button
                  className="btn btn-secondary"
                  style={{ padding: '8px 14px', fontSize: 14 }}
                  disabled={busy === r.id}
                  onClick={() => {
                    const note = prompt('Why is this refund not approved? The customer will see it.')
                    if (note !== null) decide(r, 'reject', { note })
                  }}
                >
                  Do not approve
                </button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

function money(v) {
  return '₦' + Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })
}

export default function MyPayouts() {
  const [balance, setBalance] = useState(null)
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const [b, l] = await Promise.all([supabase.rpc('vendor_my_balance'), supabase.rpc('vendor_my_payouts')])
      setBalance(b.data || null)
      setList(l.data || [])
      setLoading(false)
    }
    load()
  }, [])

  if (loading) return <p className="text-muted">Loading payouts...</p>

  const cards = balance
    ? [
        ['Ready to be paid', balance.eligible, 'var(--success)'],
        ['Waiting for the customer to confirm', balance.awaiting],
        ['On hold (a problem was reported)', balance.disputed, '#b45309'],
        ['Paid to you so far', balance.paid]
      ]
    : []

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Payouts</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>
        DUZA holds a customer's payment until they confirm their order, or 24 hours pass with no problem. Then it is paid to your bank account.
      </p>

      <div className="grid" style={{ marginBottom: 22 }}>
        {cards.map(([label, value, color]) => (
          <div key={label} className="card" style={{ borderTop: '4px solid #D4AF37' }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: color || 'var(--ink)' }}>{money(value)}</div>
            <div className="text-muted" style={{ fontSize: 13 }}>{label}</div>
          </div>
        ))}
      </div>

      <h3 style={{ color: 'var(--ink)', marginBottom: 10 }}>Payments you have received</h3>
      {list.length === 0 && <p className="text-muted">No payments yet. They appear here, with a slip, when DUZA pays you.</p>}
      {list.map((p) => (
        <div key={p.id} className="card" style={{ marginBottom: 10, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <strong style={{ color: 'var(--ink)', fontSize: 17 }}>{money(p.amount)}</strong>
            <p className="text-muted" style={{ fontSize: 13, margin: '2px 0 0' }}>
              {p.paid_on ? new Date(p.paid_on).toLocaleDateString() : new Date(p.created_at).toLocaleDateString()} · {p.orders_count} order{p.orders_count === 1 ? '' : 's'} · Ref: {p.reference}
            </p>
          </div>
          <a href={'/slip/' + p.id} target="_blank" rel="noreferrer" className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 14 }}>
            🧾 View slip
          </a>
        </div>
      ))}
    </div>
  )
}
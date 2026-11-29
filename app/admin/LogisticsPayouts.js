'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

function money(v) {
  return '₦' + Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })
}
function newKey() {
  try {
    return crypto.randomUUID()
  } catch (e) {
    return String(Date.now()) + Math.random().toString(36).slice(2)
  }
}

export function MoneyOverview() {
  const [o, setO] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    supabase.rpc('admin_money_overview').then(({ data, error }) => {
      if (error) setErr(error.message)
      else setO(data)
    })
  }, [])
  if (err) return <p style={{ color: 'var(--danger)' }}>{err}</p>
  if (!o) return null
  const vOut = Number(o.vendor.awaiting) + Number(o.vendor.eligible) + Number(o.vendor.disputed)
  const lOut = Number(o.logistics.awaiting) + Number(o.logistics.eligible)
  const cards = [
    ['Owed to vendors', vOut],
    ['Vendors: ready to pay', o.vendor.eligible],
    ['Vendors: awaiting customer confirmation', o.vendor.awaiting],
    ['Vendors: on hold (reports)', o.vendor.disputed],
    ['Paid to vendors', o.vendor.paid],
    ['Owed to riders', lOut],
    ['Riders: ready to pay', o.logistics.eligible],
    ['Paid to riders', o.logistics.paid],
    ['DUZA keeps (service fees, after promos and costs)', o.duza_fees]
  ]
  return (
    <div style={{ marginBottom: 24 }}>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Money overview</h1>
      <p className="text-muted" style={{ marginBottom: 14 }}>Everything DUZA owes and keeps, from the orders paid since payments moved to DUZA's account.</p>
      <div className="grid">
        {cards.map(([label, value]) => (
          <div key={label} className="card" style={{ borderTop: '4px solid #D4AF37' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--ink)' }}>{money(value)}</div>
            <div className="text-muted" style={{ fontSize: 13 }}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

const stateLabels = { awaiting: 'Waiting', eligible: 'Ready to pay', paid: 'Paid', cancelled: 'Cancelled' }

export default function LogisticsPayouts({ onChange }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState({})
  const [details, setDetails] = useState({})
  const [form, setForm] = useState({})
  const [busyId, setBusyId] = useState(null)
  const [messages, setMessages] = useState({})

  useEffect(() => {
    refresh()
  }, [])

  async function refresh() {
    const { data, error: err } = await supabase.rpc('admin_partner_payout_summary')
    if (err) setError('Could not load: ' + err.message)
    else {
      setError('')
      setRows(data || [])
    }
    setLoading(false)
  }

  async function loadDetails(id) {
    const [d, h] = await Promise.all([
      supabase.rpc('admin_partner_deliveries', { p_partner: id }),
      supabase.rpc('admin_partner_payout_history', { p_partner: id })
    ])
    setDetails((all) => ({ ...all, [id]: { deliveries: d.data || [], history: h.data || [] } }))
  }

  function toggle(row, what) {
    const id = row.partner_id
    setOpen((o) => ({ ...o, [id]: o[id] === what ? null : what }))
    if (!details[id]) loadDetails(id)
    if (what === 'pay') {
      setForm((f) => ({ ...f, [id]: { amount: String(row.eligible), reference: '', paidOn: new Date().toISOString().slice(0, 10), notes: '', key: newKey() } }))
    }
  }
  const setField = (id, field, value) => setForm((f) => ({ ...f, [id]: { ...f[id], [field]: value } }))
  const say = (id, ok, text) => setMessages((m) => ({ ...m, [id]: { ok, text } }))

  async function submit(row) {
    const id = row.partner_id
    const f = form[id]
    const amount = Number(f.amount)
    if (!amount || amount <= 0) return say(id, false, 'Enter an amount above zero.')
    if (amount > Number(row.eligible) + 0.004) return say(id, false, 'That is more than the eligible balance of ' + money(row.eligible) + '.')
    if (!f.reference.trim()) return say(id, false, 'Enter the bank transfer reference.')
    if (!confirm('Record a payout of ' + money(amount) + ' to ' + row.partner_name + '?\n\nOnly do this after the bank transfer has been sent.')) return
    setBusyId(id)
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const res = await fetch('/api/admin/logistics-payouts/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ partnerId: id, amount, reference: f.reference.trim(), paidOn: f.paidOn, notes: f.notes, key: f.key })
    })
    const result = await res.json().catch(() => ({}))
    setBusyId(null)
    if (!res.ok || result.error) return say(id, false, result.error || 'Could not record the payout.')
    say(id, true, result.duplicate ? 'This payout had already been recorded.' : 'Payout recorded.')
    setOpen((o) => ({ ...o, [id]: 'history' }))
    await refresh()
    await loadDetails(id)
    onChange?.()
  }

  if (loading) return <p className="text-muted">Loading...</p>

  return (
    <div style={{ marginTop: 30 }}>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Logistics payments</h1>
      <p className="text-muted" style={{ marginBottom: 16 }}>
        What DUZA owes each delivery company. Deliveries paid in cash by the customer never appear here, because the rider already has that money.
      </p>
      {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}
      {rows.length === 0 && !error && <p className="text-muted">No deliveries owed yet.</p>}

      {rows.map((row) => {
        const id = row.partner_id
        const f = form[id]
        const d = details[id]
        const msg = messages[id]
        return (
          <div key={id} className="card" style={{ marginBottom: 16, borderLeft: Number(row.eligible) > 0 ? '4px solid #0B5E1E' : '4px solid #D4AF37' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong style={{ color: 'var(--ink)', fontSize: 17 }}>🛵 {row.partner_name}</strong>
                <p className="text-muted" style={{ fontSize: 13, margin: '2px 0 0' }}>{row.deliveries_count} deliveries owed</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>{money(row.eligible)}</div>
                <div className="text-muted" style={{ fontSize: 12 }}>ready to pay</div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '6px 16px', marginTop: 12, fontSize: 14 }}>
              <div><span className="text-muted">Total owed: </span><strong>{money(row.total_owed)}</strong></div>
              <div><span className="text-muted">Waiting: </span>{money(row.awaiting)}</div>
              <div><span className="text-muted">Paid so far: </span>{money(row.paid)}</div>
              <div><span className="text-muted">Outstanding: </span><strong>{money(row.outstanding)}</strong></div>
            </div>
            <div style={{ background: 'var(--tint)', borderRadius: 8, padding: 10, marginTop: 12, fontSize: 14 }}>
              {row.account_number ? (
                <>
                  <strong>Bank:</strong> {row.bank_name || '—'}<br />
                  <strong>Account number:</strong> {row.account_number}<br />
                  <strong>Account name:</strong> {row.account_name || '—'}
                </>
              ) : (
                <span style={{ color: 'var(--danger)' }}>No bank details saved for this company. Add them when you register the company in Logistics.</span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              <button className="btn" style={{ padding: '8px 14px', fontSize: 14 }} disabled={Number(row.eligible) <= 0} onClick={() => toggle(row, 'pay')}>Record manual payout</button>
              <button className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 14 }} onClick={() => toggle(row, 'deliveries')}>Deliveries</button>
              <button className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 14 }} onClick={() => toggle(row, 'history')}>Payout history</button>
            </div>
            {msg && msg.text && <p style={{ fontSize: 14, margin: '10px 0 0', color: msg.ok ? 'var(--success)' : 'var(--danger)' }}>{msg.text}</p>}

            {open[id] === 'pay' && f && (
              <div style={{ borderTop: '1px solid var(--border)', marginTop: 14, paddingTop: 14, maxWidth: 460 }}>
                <p className="text-muted" style={{ fontSize: 13, marginTop: 0 }}>The most you can record is {money(row.eligible)}. Send the bank transfer first, then record it here.</p>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Amount paid (₦)</label>
                <input className="input" type="number" min="0" step="0.01" value={f.amount} onChange={(e) => setField(id, 'amount', e.target.value)} />
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Bank transfer reference</label>
                <input className="input" value={f.reference} onChange={(e) => setField(id, 'reference', e.target.value)} />
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Date paid</label>
                <input className="input" type="date" value={f.paidOn} onChange={(e) => setField(id, 'paidOn', e.target.value)} />
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Notes (optional)</label>
                <textarea className="input" rows={2} value={f.notes} onChange={(e) => setField(id, 'notes', e.target.value)} />
                <button className="btn" disabled={busyId === id} onClick={() => submit(row)}>{busyId === id ? 'Saving...' : 'Confirm and record payout'}</button>
              </div>
            )}

            {open[id] === 'deliveries' && (
              <div style={{ borderTop: '1px solid var(--border)', marginTop: 14, paddingTop: 10 }}>
                {!d && <p className="text-muted">Loading...</p>}
                {d && d.deliveries.length === 0 && <p className="text-muted">None yet.</p>}
                {d && d.deliveries.map((x) => (
                  <div key={x.delivery_id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 14 }}>
                    <strong>Order #{x.order_id}</strong>
                    <span className="text-muted">{x.rider_name || ''}</span>
                    <span className={x.state === 'eligible' ? 'badge badge-green' : 'badge badge-orange'}>{stateLabels[x.state] || x.state}</span>
                    <span>{money(x.rider_amount)} · paid {money(x.paid_amount)}</span>
                  </div>
                ))}
              </div>
            )}

            {open[id] === 'history' && (
              <div style={{ borderTop: '1px solid var(--border)', marginTop: 14, paddingTop: 10 }}>
                {!d && <p className="text-muted">Loading...</p>}
                {d && d.history.length === 0 && <p className="text-muted">No payouts recorded yet.</p>}
                {d && d.history.map((h) => (
                  <div key={h.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <strong>{money(h.amount)}</strong>
                      <span className="badge badge-green">{h.status}</span>
                      <span>Ref: {h.reference}</span>
                      <span className="text-muted">{h.paid_on ? new Date(h.paid_on).toLocaleDateString() : ''}</span>
                    </div>
                    <div className="text-muted" style={{ fontSize: 12, marginTop: 2 }}>
                      {h.method} · covered {h.deliveries_count} deliver{h.deliveries_count === 1 ? 'y' : 'ies'}
                      {h.notes ? ' · ' + h.notes : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
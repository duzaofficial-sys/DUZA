'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

function money(value) {
  return '₦' + Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })
}

const stateLabels = {
  awaiting: 'Awaiting confirmation',
  eligible: 'Ready to pay',
  disputed: 'On hold (report)',
  paid: 'Paid',
  cancelled: 'Cancelled'
}

function newKey() {
  try {
    return crypto.randomUUID()
  } catch (e) {
    return String(Date.now()) + Math.random().toString(36).slice(2)
  }
}

function netPayable(row) {
  return Math.max(0, Number(row.eligible) + Number(row.adjustments))
}

export default function VendorPayouts({ onChange }) {
  const [rows, setRows] = useState([])
  const [bankNames, setBankNames] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState({})
  const [details, setDetails] = useState({})
  const [form, setForm] = useState({})
  const [busyId, setBusyId] = useState(null)
  const [messages, setMessages] = useState({})
  const [copied, setCopied] = useState(null)

  useEffect(() => {
    refresh().then(loadBankNames)
  }, [])

  async function refresh() {
    const { data, error: err } = await supabase.rpc('admin_vendor_payout_summary')
    if (err) {
      setError('Could not load payouts: ' + err.message)
    } else {
      setError('')
      setRows(data || [])
    }
    setLoading(false)
  }

  async function loadBankNames() {
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token
      const res = await fetch('/api/banks', { headers: { Authorization: 'Bearer ' + token } })
      const result = await res.json().catch(() => ({}))
      if (res.ok && result.banks) {
        const names = {}
        for (const b of result.banks) names[b.code] = b.name
        setBankNames(names)
      }
    } catch (e) {}
  }

  async function loadDetails(vendorId) {
    const [orders, history] = await Promise.all([
      supabase.rpc('admin_vendor_payable_orders', { p_vendor: vendorId }),
      supabase.rpc('admin_payout_history', { p_vendor: vendorId })
    ])
    setDetails((d) => ({ ...d, [vendorId]: { orders: orders.data || [], history: history.data || [] } }))
  }

  function toggle(row, what) {
    const id = row.vendor_id
    setOpen((o) => ({ ...o, [id]: o[id] === what ? null : what }))
    if (!details[id]) loadDetails(id)
    if (what === 'pay') {
      setForm((f) => ({
        ...f,
        [id]: {
          amount: String(netPayable(row)),
          reference: '',
          paidOn: new Date().toISOString().slice(0, 10),
          notes: '',
          key: newKey()
        }
      }))
    }
  }

  function setField(id, field, value) {
    setForm((f) => ({ ...f, [id]: { ...f[id], [field]: value } }))
  }

  function say(id, ok, text) {
    setMessages((m) => ({ ...m, [id]: { ok, text } }))
  }

  async function copyBank(row) {
    const text = [
      row.vendor_name,
      bankNames[row.bank_code] || row.bank_code || '',
      row.account_number || '',
      row.account_name || ''
    ].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(row.vendor_id)
      setTimeout(() => setCopied(null), 2000)
    } catch (e) {
      window.prompt('Copy these details:', text)
    }
  }

  async function submitPayout(row) {
    const id = row.vendor_id
    const f = form[id]
    const amount = Number(f.amount)
    if (!amount || amount <= 0) return say(id, false, 'Enter an amount above zero.')
    if (amount > netPayable(row) + 0.004) return say(id, false, 'That is more than the eligible balance of ' + money(netPayable(row)) + '.')
    if (!f.reference.trim()) return say(id, false, 'Enter the bank transfer reference.')
    if (!confirm('Record a payout of ' + money(amount) + ' to ' + row.vendor_name + '?\n\nOnly do this after the bank transfer has been sent.')) return

    setBusyId(id)
    say(id, true, '')
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const res = await fetch('/api/admin/payouts/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ vendorId: id, amount, reference: f.reference.trim(), paidOn: f.paidOn, notes: f.notes, key: f.key })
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

  if (loading) return <p className="text-muted">Loading payouts...</p>

  const totals = rows.reduce(
    (t, r) => ({
      ready: t.ready + netPayable(r),
      awaiting: t.awaiting + Number(r.awaiting),
      disputed: t.disputed + Number(r.disputed),
      paid: t.paid + Number(r.paid),
      outstanding: t.outstanding + Number(r.outstanding)
    }),
    { ready: 0, awaiting: 0, disputed: 0, paid: 0, outstanding: 0 }
  )

  const cards = [
    { label: 'Ready to pay now', value: totals.ready, color: 'var(--success)' },
    { label: 'Awaiting customer confirmation', value: totals.awaiting },
    { label: 'On hold (reports)', value: totals.disputed, color: '#b45309' },
    { label: 'Total outstanding', value: totals.outstanding },
    { label: 'Paid to vendors so far', value: totals.paid }
  ]

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Vendor Payouts</h1>
      <p className="text-muted" style={{ marginBottom: 6 }}>
        Customer payments go to DUZA's Paystack account. Each vendor is paid by bank transfer once the customer has confirmed the order,
        or 24 hours have passed with no report. After you send the transfer, record it here.
      </p>
      <p style={{ fontSize: 13, marginBottom: 18 }}>
        <span className="badge badge-green">Payout method: manual bank transfer</span>
      </p>

      {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}

      <div className="grid" style={{ marginBottom: 22 }}>
        {cards.map((c) => (
          <div key={c.label} className="card" style={{ borderTop: '4px solid #d4a62a' }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: c.color || 'var(--ink)' }}>{money(c.value)}</div>
            <div className="text-muted" style={{ fontSize: 13 }}>{c.label}</div>
          </div>
        ))}
      </div>

      {rows.length === 0 && !error && (
        <p className="text-muted">No vendor has money owed yet. Orders paid from now on appear here.</p>
      )}

      {rows.map((row) => {
        const id = row.vendor_id
        const net = netPayable(row)
        const f = form[id]
        const msg = messages[id]
        const d = details[id]
        return (
          <div key={id} className="card" style={{ marginBottom: 16, borderLeft: net > 0 ? '4px solid #0f3d2e' : '4px solid #d4a62a' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong style={{ color: 'var(--ink)', fontSize: 17 }}>{row.vendor_name}</strong>
                <p className="text-muted" style={{ fontSize: 13, margin: '2px 0 0' }}>{row.orders_count} order{row.orders_count === 1 ? '' : 's'} owed</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>{money(net)}</div>
                <div className="text-muted" style={{ fontSize: 12 }}>ready to pay</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '6px 16px', marginTop: 12, fontSize: 14 }}>
              <div><span className="text-muted">Total owed: </span><strong>{money(row.total_owed)}</strong></div>
              <div><span className="text-muted">Awaiting: </span>{money(row.awaiting)}</div>
              <div><span className="text-muted">On hold: </span>{money(row.disputed)}</div>
              <div><span className="text-muted">Paid so far: </span>{money(row.paid)}</div>
              <div><span className="text-muted">Outstanding: </span><strong>{money(row.outstanding)}</strong></div>
              {Number(row.adjustments) !== 0 && (
                <div style={{ color: '#b45309' }}><span>Adjustments: </span>{money(row.adjustments)}</div>
              )}
            </div>

            <div style={{ background: 'var(--tint)', borderRadius: 8, padding: 10, marginTop: 12, fontSize: 14 }}>
              {row.bank_code ? (
                <>
                  <strong>Bank:</strong> {bankNames[row.bank_code] || 'Bank code ' + row.bank_code}
                  <br />
                  <strong>Account number:</strong> {row.account_number}
                  <br />
                  <strong>Account name:</strong>{' '}
                  {row.account_name ? (
                    <>
                      {row.account_name} <span className="badge badge-green">checked</span>
                    </>
                  ) : (
                    <span style={{ color: '#b45309' }}>not checked. Confirm the name with the vendor before paying</span>
                  )}
                </>
              ) : (
                <span style={{ color: 'var(--danger)' }}>This shop has not saved bank details yet. Ask them to add them in Store Settings.</span>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              <button className="btn" style={{ padding: '8px 14px', fontSize: 14 }} disabled={net <= 0 || !row.bank_code} onClick={() => toggle(row, 'pay')}>
                Record manual payout
              </button>
              <button className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 14 }} onClick={() => toggle(row, 'orders')}>
                Orders
              </button>
              <button className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 14 }} onClick={() => toggle(row, 'history')}>
                Payout history
              </button>
              {row.bank_code && (
                <button className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 14 }} onClick={() => copyBank(row)}>
                  {copied === id ? '✅ Copied' : '📋 Copy bank details'}
                </button>
              )}
            </div>

            {msg && msg.text && (
              <p style={{ fontSize: 14, margin: '10px 0 0', color: msg.ok ? 'var(--success)' : 'var(--danger)' }}>{msg.text}</p>
            )}

            {open[id] === 'pay' && f && (
              <div style={{ borderTop: '1px solid var(--border)', marginTop: 14, paddingTop: 14, maxWidth: 460 }}>
                <p className="text-muted" style={{ fontSize: 13, marginTop: 0 }}>
                  Eligible {money(row.eligible)}
                  {Number(row.adjustments) !== 0 ? ', adjustments ' + money(row.adjustments) : ''}. The most you can record is {money(net)}.
                  Send the bank transfer first, then record it here.
                </p>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Amount paid (₦)</label>
                <input className="input" type="number" min="0" step="0.01" value={f.amount} onChange={(e) => setField(id, 'amount', e.target.value)} />
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Bank transfer reference</label>
                <input className="input" placeholder="From your bank receipt" value={f.reference} onChange={(e) => setField(id, 'reference', e.target.value)} />
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Date paid</label>
                <input className="input" type="date" value={f.paidOn} onChange={(e) => setField(id, 'paidOn', e.target.value)} />
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Notes (optional)</label>
                <textarea className="input" rows={2} value={f.notes} onChange={(e) => setField(id, 'notes', e.target.value)} />
                <button className="btn" disabled={busyId === id} onClick={() => submitPayout(row)}>
                  {busyId === id ? 'Saving...' : 'Confirm and record payout'}
                </button>
              </div>
            )}

            {open[id] === 'orders' && (
              <div style={{ borderTop: '1px solid var(--border)', marginTop: 14, paddingTop: 10 }}>
                {!d && <p className="text-muted">Loading...</p>}
                {d && d.orders.length === 0 && <p className="text-muted">No orders yet.</p>}
                {d && d.orders.map((o) => (
                  <div key={o.order_id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <strong>Order #{o.order_id}</strong>
                      <span className={o.state === 'eligible' ? 'badge badge-green' : 'badge badge-orange'}>{stateLabels[o.state] || o.state}</span>
                      <span>Vendor gets {money(o.vendor_amount)} · paid {money(o.paid_amount)}</span>
                    </div>
                    <div className="text-muted" style={{ fontSize: 12, marginTop: 2 }}>
                      Customer paid {money(o.customer_paid)} · items {money(o.items_subtotal)} · service fee {money(o.service_fee)}
                      {Number(o.credit_used) > 0 ? ' · credit −' + money(o.credit_used) : ''}
                      {Number(o.promo_discount) > 0 ? ' · promo discount ' + money(o.promo_discount) + ' (DUZA pays)' : ''}
                      {Number(o.promo_delivery) > 0 ? ' · free delivery ' + money(o.promo_delivery) + ' (DUZA pays)' : ''}
                      {' · Paystack fee ' + money(o.paystack_fee)} · DUZA keeps {money(o.duza_amount)}
                    </div>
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
                      {h.method} · covered {h.orders_count} order{h.orders_count === 1 ? '' : 's'} · recorded by admin {String(h.recorded_by || '').slice(0, 8)}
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
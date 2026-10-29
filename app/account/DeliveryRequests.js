'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

function money(value) {
  return '₦' + Number(value || 0).toLocaleString()
}

export default function DeliveryRequests({ userId, onChange }) {
  const [requests, setRequests] = useState([])
  const [shopNames, setShopNames] = useState({})
  const [busyId, setBusyId] = useState(null)
  const [message, setMessage] = useState('')
  const [feeRules, setFeeRules] = useState({ step: 50, tier: 5000 })

  function feeNow(r) {
    return Math.ceil(Number(r.subtotal || 0) / feeRules.tier) * feeRules.step
  }

  useEffect(() => {
    if (!document.getElementById('paystack-script')) {
      const script = document.createElement('script')
      script.id = 'paystack-script'
      script.src = 'https://js.paystack.co/v1/inline.js'
      document.body.appendChild(script)
    }
    load()
  }, [])

  async function load() {
  const { data: ruleRows } = await supabase
      .from('platform_settings')
      .select('key, value')
      .in('key', ['service_fee_step', 'service_fee_tier'])
    const rules = { step: 50, tier: 5000 }
    for (const row of ruleRows || []) {
      if (row.key === 'service_fee_step') rules.step = Number(row.value)
      if (row.key === 'service_fee_tier') rules.tier = Number(row.value)
    }
    setFeeRules(rules)
    const { data } = await supabase
      .from('delivery_requests')
      .select('*')
      .eq('buyer_id', userId)
      .in('status', ['waiting', 'quoted', 'declined'])
      .order('id', { ascending: false })
    const rows = data || []
    setRequests(rows)

    const ids = [...new Set(rows.map((r) => r.vendor_id))]
    if (ids.length > 0) {
      const { data: vendorRows } = await supabase.from('vendors').select('id, name').in('id', ids)
      const names = {}
      for (const v of vendorRows || []) {
        names[v.id] = v.name
      }
      setShopNames(names)
    }
  }

  async function closeRequest(r, question) {
    if (!confirm(question)) return
    setBusyId(r.id)
    await supabase
      .from('delivery_requests')
      .update({ status: 'cancelled' })
      .eq('id', r.id)
      .in('status', ['waiting', 'quoted', 'declined'])
    setBusyId(null)
    await load()
    onChange?.()
  }

  async function pay(r) {
    setMessage('')
    setBusyId(r.id)
    window.addEventListener('pageshow', () => setBusyId(null), { once: true })
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    try {
      const res = await fetch('/api/checkout/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ kind: 'request', requestId: r.id })
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.url) {
        setBusyId(null)
        setMessage(data.error || 'Could not start the payment. Please try again.')
        return
      }
      window.location.href = data.url
    } catch (e) {
      setBusyId(null)
      setMessage('Could not reach the payment service. Please try again.')
    }
  }

  return (
    <div style={{ marginBottom: requests.length > 0 || message ? 24 : 0 }}>
      {message && (
        <p style={{ color: message.startsWith('Payment received') ? 'var(--success)' : 'var(--danger)', fontSize: 14, marginBottom: 12 }}>
          {message}
        </p>
      )}

      {requests.length > 0 && (
        <>
          <p className="section-label">DELIVERY FEES</p>
          <h3 style={{ color: 'var(--ink)', marginBottom: 12 }}>🚚 Waiting on delivery</h3>

          {requests.map((r) => {
            const list = Array.isArray(r.items) ? r.items : []
            const quoted = Number(r.delivery_fee || 0)
            const onArrival = false
            const total = Number(r.subtotal) + feeNow(r) + (onArrival ? 0 : quoted)
            return (
              <div key={r.id} className="card" style={{ marginBottom: 14, borderLeft: r.status === 'quoted' ? '4px solid #0f3d2e' : '4px solid #d4a62a' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong style={{ color: 'var(--ink)' }}>{shopNames[r.vendor_id] || 'Shop #' + r.vendor_id}</strong>
                    <p className="text-muted" style={{ fontSize: 12, margin: '2px 0 0' }}>
                      Request #{r.id} · {new Date(r.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span className={r.status === 'quoted' ? 'badge badge-green' : 'badge badge-orange'}>
                    {r.status === 'quoted' ? 'Ready to pay' : r.status === 'declined' ? "Shop can't deliver" : 'Waiting for the delivery fee'}
                  </span>
                </div>

                <div style={{ marginTop: 8 }}>
                  {list.map((it, idx) => (
                    <p key={idx} style={{ fontSize: 14, margin: '2px 0' }}>
                      {it.name} × {it.quantity} — {money(it.price)}
                    </p>
                  ))}
                </div>

                {r.status !== 'declined' && (
                  <div style={{ background: 'var(--tint)', borderRadius: 8, padding: 12, marginTop: 10, fontSize: 14 }}>
                    <p style={{ margin: '0 0 3px' }}>Items: {money(r.subtotal)}</p>
                    <p style={{ margin: '0 0 3px' }}>Service fee: {money(feeNow(r))}</p>
                    <p style={{ margin: '0 0 3px' }}>
                      Delivery:{' '}
                      {r.status === 'quoted'
                        ? onArrival
                          ? money(quoted) + ' (you pay the rider on arrival)'
                          : money(quoted)
                        : 'waiting for the shop to set it'}
                    </p>
                    <p className="text-muted" style={{ fontSize: 12, margin: '3px 0 0' }}>
                      You chose to pay the delivery fee {onArrival ? 'to the rider on arrival' : 'now, with your order'}.
                    </p>
                    {r.status === 'quoted' && (
                      <p style={{ margin: '8px 0 0', fontWeight: 800, color: 'var(--ink)', fontSize: 17 }}>
                        Pay now: {money(total)}
                      </p>
                    )}
                  </div>
                )}

                {r.status === 'declined' && (
                  <p className="text-muted" style={{ fontSize: 14, margin: '10px 0 0' }}>
                    This shop can't deliver to you. You haven't been charged.
                  </p>
                )}

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  {r.status === 'quoted' && (
                    <button onClick={() => pay(r)} disabled={busyId === r.id} className="btn" style={{ padding: '10px 16px', fontSize: 14 }}>
                      Pay {money(total)}
                    </button>
                  )}
                  {r.status === 'declined' ? (
                    <button onClick={() => closeRequest(r, 'Remove this from your list?')} className="btn btn-secondary" style={{ padding: '10px 16px', fontSize: 14 }}>
                      Dismiss
                    </button>
                  ) : (
                    <button
                      onClick={() => closeRequest(r, 'Cancel this request? You have not paid anything.')}
                      disabled={busyId === r.id}
                      className="btn btn-secondary"
                      style={{ padding: '10px 16px', fontSize: 14 }}
                    >
                      {r.status === 'quoted' ? 'Decline' : 'Cancel request'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </>
      )}
    </div>
  )
}
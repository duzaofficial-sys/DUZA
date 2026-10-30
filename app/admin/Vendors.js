'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function Vendors({ onChange }) {
  const [vendors, setVendors] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const { data } = await supabase.from('vendors').select('*').order('id', { ascending: false })
    const { data: payouts } = await supabase.from('vendor_payouts').select('vendor_id, paystack_subaccount_code')
    const { data: privates } = await supabase
      .from('vendor_private')
      .select('vendor_id, email, phone, full_name, business_address')
    const ready = {}
    for (const p of payouts || []) {
      if (p.paystack_subaccount_code) ready[p.vendor_id] = p.paystack_subaccount_code
    }
    const priv = {}
    for (const p of privates || []) priv[p.vendor_id] = p
    setVendors(
      (data || []).map((v) => ({
        ...v,
        email: priv[v.id] ? priv[v.id].email : null,
        phone: priv[v.id] ? priv[v.id].phone : null,
        full_name: priv[v.id] ? priv[v.id].full_name : null,
        business_address: priv[v.id] ? priv[v.id].business_address : null,
        paystack_subaccount_code: ready[v.id] || null
      }))
    )
    setLoading(false)
  }

  async function updateVendor(id, changes) {
    setBusyId(id)
    const { data, error } = await supabase.from('vendors').update(changes).eq('id', id).select()
    setBusyId(null)
    if (error || !data || data.length === 0) {
      alert('The update did not go through. Check the admin permissions on the vendors table.')
      return
    }
    await load()
    onChange?.()
  }

  function approve(v) {
    updateVendor(v.id, { is_approved: true })
  }

  function suspend(v) {
    if (!confirm('Suspend ' + v.name + '? Their products will disappear from the Shop until you approve them again.')) return
    updateVendor(v.id, { is_approved: false })
  }

  function extend(v) {
    if (!confirm('Add one month to the subscription of ' + v.name + '?')) return
    const now = new Date()
    const current = v.subscription_expires_at ? new Date(v.subscription_expires_at) : null
    const base = current && current > now ? current : now
    base.setMonth(base.getMonth() + 1)
    updateVendor(v.id, { subscription_expires_at: base.toISOString() })
  }

  const now = new Date()
  const isExpired = (v) => !v.subscription_expires_at || new Date(v.subscription_expires_at) <= now

  let visible = vendors.filter((v) => {
    const text = [v.name, v.full_name, v.email, v.university].join(' ').toLowerCase()
    return text.includes(search.toLowerCase())
  })
  if (filter === 'pending') visible = visible.filter((v) => !v.is_approved)
  if (filter === 'approved') visible = visible.filter((v) => v.is_approved)
  if (filter === 'expired') visible = visible.filter((v) => isExpired(v))

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Vendors</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Approve new shops and keep an eye on subscriptions.</p>

      <div className="card" style={{ marginBottom: 20, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <input
          className="input"
          style={{ marginBottom: 0, flex: 1, minWidth: 180 }}
          placeholder="Search by shop, owner, email or location..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input" style={{ marginBottom: 0, width: 190 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All Vendors</option>
          <option value="pending">Waiting for Approval</option>
          <option value="approved">Approved</option>
          <option value="expired">Subscription Expired</option>
        </select>
      </div>

      {loading && <p className="text-muted">Loading vendors...</p>}
      {!loading && visible.length === 0 && <p className="text-muted">No vendors match.</p>}

      {visible.map((v) => {
        const expired = isExpired(v)
        const delivery = [v.offers_pickup && 'Pickup', v.offers_delivery && 'Delivery'].filter(Boolean).join(' and ')
        return (
          <div
            key={v.id}
            className="card"
            style={{ marginBottom: 14, borderLeft: v.is_approved ? '4px solid #0f3d2e' : '4px solid #d4a62a' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <div style={{
                  width: 48,
                  height: 48,
                  borderRadius: 10,
                  flexShrink: 0,
                  background: v.logo_url ? `url(${v.logo_url}) center/cover` : 'var(--tint)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 22
                }}>
                  {!v.logo_url && '🏪'}
                </div>
                <div>
                  <strong style={{ color: 'var(--ink)', fontSize: 16 }}>{v.name}</strong>
                  <p className="text-muted" style={{ fontSize: 12, margin: '2px 0 0' }}>
                    Vendor #{v.id} · {v.business_category || 'No category'}
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className={v.is_approved ? 'badge badge-green' : 'badge badge-orange'}>
                  {v.is_approved ? 'Approved' : 'Waiting for approval'}
                </span>
                <span className={expired ? 'badge badge-orange' : 'badge badge-green'}>
                  {expired ? 'Subscription expired' : 'Subscribed'}
                </span>
              </div>
            </div>

            {v.description && (
              <p className="text-muted" style={{ fontSize: 14, margin: '12px 0 0' }}>{v.description}</p>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '6px 20px', marginTop: 12, fontSize: 14 }}>
              <div><span className="text-muted">Owner: </span>{v.full_name || '—'}</div>
              <div><span className="text-muted">Email: </span>{v.email || '—'}</div>
              <div><span className="text-muted">Phone: </span>{v.phone || '—'}</div>
              <div>
                <span className="text-muted">Location: </span>
                {v.university ? (v.university_town && v.university_town !== v.university ? `${v.university} (${v.university_town})` : v.university) : '—'}
              </div>
              <div><span className="text-muted">Area: </span>{v.business_area || '—'}</div>
              <div><span className="text-muted">Address: </span>{v.business_address || '—'}</div>
              <div>
                <span className="text-muted">Subscription: </span>
                {v.subscription_expires_at ? (expired ? 'ended ' : 'until ') + new Date(v.subscription_expires_at).toLocaleDateString() : 'none'}
              </div>
              <div>
                <span className="text-muted">Payments: </span>
                {v.paystack_subaccount_code ? 'Bank details set up' : 'No bank details yet'}
              </div>
              <div>
                <span className="text-muted">Fulfilment: </span>
                {delivery || 'Not set'}{v.offers_delivery && v.delivery_fee ? ` (₦${v.delivery_fee})` : ''}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
              {v.is_approved ? (
                <button onClick={() => suspend(v)} disabled={busyId === v.id} className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 13 }}>
                  Suspend
                </button>
              ) : (
                <button onClick={() => approve(v)} disabled={busyId === v.id} className="btn" style={{ padding: '8px 14px', fontSize: 13 }}>
                  Approve
                </button>
              )}
              <button onClick={() => extend(v)} disabled={busyId === v.id} className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 13 }}>
                + 1 month subscription
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
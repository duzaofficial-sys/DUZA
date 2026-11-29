'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

function naira(value) {
  return '₦' + Math.round(Number(value) || 0).toLocaleString()
}

const stateLabels = {
  live: 'Live',
  expired: 'Expired',
  taken_down: 'Taken down',
  other: 'Not active'
}

const stateClass = {
  live: 'badge badge-green',
  expired: 'badge badge-orange',
  taken_down: 'badge badge-orange',
  other: 'badge badge-orange'
}

export default function AdminPromotions({ onChange }) {
  const [promos, setPromos] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const { data } = await supabase
      .from('promotions')
      .select('*')
      .order('id', { ascending: false })
    const rows = data || []

    const productIds = [...new Set(rows.map((p) => p.product_id))]
    const productNames = {}
    if (productIds.length > 0) {
      const { data: productRows } = await supabase
        .from('products')
        .select('id, name')
        .in('id', productIds)
      for (const p of productRows || []) {
        productNames[p.id] = p.name
      }
    }

    const { data: vendorRows } = await supabase.from('vendors').select('id, name')
    const vendorNames = {}
    for (const v of vendorRows || []) {
      vendorNames[v.id] = v.name
    }

    setPromos(
      rows.map((p) => ({
        ...p,
        productName: productNames[p.product_id] || 'Product #' + p.product_id,
        shopName: vendorNames[p.vendor_id] || 'Shop #' + p.vendor_id
      }))
    )
    setLoading(false)
  }

  async function changeStatus(p, newStatus, question) {
    if (question && !confirm(question)) return
    setBusyId(p.id)
    const { data, error } = await supabase
      .from('promotions')
      .update({ status: newStatus })
      .eq('id', p.id)
      .select()
    setBusyId(null)
    if (error || !data || data.length === 0) {
      alert('The update did not go through. Check the admin permission on the promotions table.')
      return
    }
    await load()
    onChange?.()
  }

  function takeDown(p) {
    changeStatus(
      p,
      'rejected',
      'Remove "' + p.productName + '" from the Sponsored row? The vendor already paid ' + naira(p.promotion_price) + '. Any refund has to go through Paystack.'
    )
  }

  function restore(p) {
    changeStatus(p, 'active', null)
  }

  const now = new Date()

  function stateOf(p) {
    if (p.status === 'rejected') return 'taken_down'
    if (p.status === 'active') {
      if (p.ends_at && new Date(p.ends_at) <= now) return 'expired'
      return 'live'
    }
    return 'other'
  }

  const liveCount = promos.filter((p) => stateOf(p) === 'live').length
  const expiredCount = promos.filter((p) => stateOf(p) === 'expired').length
  const collected = promos.reduce((sum, p) => sum + Number(p.promotion_price || 0), 0)

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Promotions</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Vendors pay and go live straight away. You can take one down if needed.</p>

      <div className="grid" style={{ marginBottom: 24 }}>
        <div className="card" style={{ borderTop: '4px solid #D4AF37' }}>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>{liveCount}</div>
          <div className="text-muted" style={{ fontSize: 13 }}>Live Now</div>
        </div>
        <div className="card" style={{ borderTop: '4px solid #D4AF37' }}>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>{expiredCount}</div>
          <div className="text-muted" style={{ fontSize: 13 }}>Expired</div>
        </div>
        <div className="card" style={{ borderTop: '4px solid #D4AF37' }}>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>{naira(collected)}</div>
          <div className="text-muted" style={{ fontSize: 13 }}>Promotion Fees Recorded</div>
        </div>
      </div>

      {loading && <p className="text-muted">Loading promotions...</p>}
      {!loading && promos.length === 0 && <p className="text-muted">No promotions yet.</p>}

      {promos.map((p) => {
        const state = stateOf(p)
        const weeks = Math.round(Number(p.duration_days || 0) / 7)
        return (
          <div key={p.id} className="card" style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <strong style={{ color: 'var(--ink)' }}>{p.productName}</strong>
              <p className="text-muted" style={{ fontSize: 13, margin: '2px 0 0' }}>
                {p.shopName} · {weeks} week{weeks === 1 ? '' : 's'} · {naira(p.promotion_price)} paid
              </p>
              {p.starts_at && (
                <p className="text-muted" style={{ fontSize: 12, margin: '2px 0 0' }}>
                  {new Date(p.starts_at).toLocaleDateString()} to {p.ends_at ? new Date(p.ends_at).toLocaleDateString() : '—'}
                </p>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span className={stateClass[state]}>{stateLabels[state]}</span>
              {state === 'live' && (
                <button onClick={() => takeDown(p)} disabled={busyId === p.id} className="btn btn-danger" style={{ padding: '8px 14px', fontSize: 13 }}>
                  Take down
                </button>
              )}
              {state === 'taken_down' && (
                <button onClick={() => restore(p)} disabled={busyId === p.id} className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 13 }}>
                  Restore
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
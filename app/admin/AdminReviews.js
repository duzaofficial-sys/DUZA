'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function AdminReviews({ onChange }) {
  const [reviews, setReviews] = useState([])
  const [products, setProducts] = useState({})
  const [vendors, setVendors] = useState({})
  const [filter, setFilter] = useState('flagged')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const { data: rows, error } = await supabase.rpc('admin_reviews')
    if (error) console.error('ADMIN REVIEWS FAILED:', error)
    const list = rows || []
    setReviews(list)

    if (list.length > 0) {
      const productIds = [...new Set(list.map((r) => r.product_id))]
      const vendorIds = [...new Set(list.map((r) => r.vendor_id))]
      const { data: productRows } = await supabase.from('products').select('id, name').in('id', productIds)
      const { data: vendorRows } = await supabase.from('vendors').select('id, name').in('id', vendorIds)
      const productMap = {}
      for (const p of productRows || []) productMap[p.id] = p.name
      const vendorMap = {}
      for (const v of vendorRows || []) vendorMap[v.id] = v.name
      setProducts(productMap)
      setVendors(vendorMap)
    }
    setLoading(false)
  }

  async function deleteReview(r) {
    if (!confirm('Delete this review permanently?')) return
    setBusyId(r.id)
    const { data, error } = await supabase.from('reviews').delete().eq('id', r.id).select('id')
    setBusyId(null)
    if (error || !data || data.length === 0) {
      alert('Could not delete. Make sure you are logged in with two-step login.')
      return
    }
    await load()
    onChange?.()
  }

  async function keepReview(r) {
    setBusyId(r.id)
    const { error } = await supabase.rpc('dismiss_review_flag', { p_review_id: r.id })
    setBusyId(null)
    if (error) {
      alert('Could not update. Make sure you are logged in with two-step login.')
      return
    }
    await load()
    onChange?.()
  }

  const visible = filter === 'flagged' ? reviews.filter((r) => r.flagged) : reviews
  const flaggedCount = reviews.filter((r) => r.flagged).length

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Reviews</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>
        Shops can flag a review they think is unfair. You decide to keep it or delete it.
        {flaggedCount > 0 ? ' ' + flaggedCount + ' flagged.' : ''}
      </p>

      <div className="card" style={{ marginBottom: 14 }}>
        <select className="input" style={{ marginBottom: 0, maxWidth: 220 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="flagged">Flagged by shops</option>
          <option value="all">All reviews</option>
        </select>
      </div>

      {loading && <p className="text-muted">Loading reviews...</p>}
      {!loading && visible.length === 0 && <p className="text-muted">No reviews to show here.</p>}

      {visible.map((r) => (
        <div key={r.id} className="card" style={{ marginBottom: 12, borderLeft: r.flagged ? '4px solid #d4a62a' : undefined }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <strong style={{ color: '#b45309', fontSize: 18 }}>
                {'★'.repeat(Number(r.rating))}{'☆'.repeat(5 - Number(r.rating))}
              </strong>
              <p className="text-muted" style={{ fontSize: 13, margin: '4px 0 0' }}>
                {products[r.product_id] || 'Product #' + r.product_id} · {vendors[r.vendor_id] || 'Shop #' + r.vendor_id} · {new Date(r.created_at).toLocaleDateString()}
              </p>
            </div>
            {r.flagged && <span className="badge badge-orange">Flagged</span>}
          </div>

          {r.comment && <p style={{ margin: '10px 0 0', fontSize: 14 }}>{r.comment}</p>}
          {r.vendor_reply && (
            <p className="text-muted" style={{ margin: '8px 0 0', fontSize: 13 }}>Shop replied: {r.vendor_reply}</p>
          )}
          {r.flagged && r.flag_reason && (
            <p style={{ margin: '8px 0 0', fontSize: 13, color: '#b45309' }}>Shop's reason: {r.flag_reason}</p>
          )}

          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            {r.flagged && (
              <button className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 13 }} disabled={busyId === r.id} onClick={() => keepReview(r)}>
                Keep review
              </button>
            )}
            <button className="btn" style={{ padding: '8px 14px', fontSize: 13 }} disabled={busyId === r.id} onClick={() => deleteReview(r)}>
              Delete review
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
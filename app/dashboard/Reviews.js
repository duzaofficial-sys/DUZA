'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function Reviews({ vendorId, onReplied }) {
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [replyDrafts, setReplyDrafts] = useState({})
  const [saving, setSaving] = useState(null)

  useEffect(() => {
    loadReviews()
  }, [])

  async function loadReviews() {
    setLoading(true)
    const { data } = await supabase
      .from('reviews')
      .select('*, products(name)')
      .eq('vendor_id', vendorId)
      .order('id', { ascending: false })
    setReviews(data || [])
    setLoading(false)

    const hasUnseen = (data || []).some((r) => !r.vendor_seen)
    if (hasUnseen) {
      await supabase
        .from('reviews')
        .update({ vendor_seen: true })
        .eq('vendor_id', vendorId)
        .eq('vendor_seen', false)
      onReplied?.()
    }
  }

  async function handleReply(reviewId) {
    const replyText = replyDrafts[reviewId]
    if (!replyText || !replyText.trim()) return
    setSaving(reviewId)
    await supabase.from('reviews').update({ vendor_reply: replyText }).eq('id', reviewId)
    setSaving(null)
    loadReviews()
    onReplied?.()
  }

  if (loading) return <p className="text-muted">Loading reviews...</p>

  const avgRating = reviews.length
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : null

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Reviews</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>See what customers are saying about your products.</p>

      {avgRating && (
        <div className="card" style={{ marginBottom: 20, borderTop: '4px solid #d4a62a', maxWidth: 260 }}>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--ink)' }}>{avgRating} / 5</div>
          <div className="text-muted" style={{ fontSize: 13 }}>Average rating across {reviews.length} review{reviews.length !== 1 ? 's' : ''}</div>
        </div>
      )}

      {reviews.length === 0 && <p className="text-muted">No reviews yet.</p>}

      {reviews.map((r) => (
        <div key={r.id} className="card" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div>
              <div>{'⭐'.repeat(r.rating)}</div>
              <p className="text-muted" style={{ fontSize: 13, margin: '4px 0' }}>
                {r.products?.name || 'Product'} · {new Date(r.created_at).toLocaleDateString()}
              </p>
            </div>
          </div>
          <p style={{ margin: '8px 0' }}>{r.comment}</p>

          {r.vendor_reply ? (
            <div style={{ background: 'var(--tint)', padding: 10, borderRadius: 8, marginTop: 8 }}>
              <strong style={{ color: 'var(--ink)', fontSize: 13 }}>Your reply:</strong>
              <p style={{ fontSize: 14, margin: '4px 0 0' }}>{r.vendor_reply}</p>
            </div>
          ) : (
            <div style={{ marginTop: 10 }}>
              <textarea
                className="input"
                rows={2}
                placeholder="Reply professionally to this review..."
                value={replyDrafts[r.id] || ''}
                onChange={(e) => setReplyDrafts({ ...replyDrafts, [r.id]: e.target.value })}
              />
              <button onClick={() => handleReply(r.id)} disabled={saving === r.id} className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 13 }}>
                {saving === r.id ? 'Posting...' : 'Post Reply'}
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function Reviews({ vendorId, onReplied }) {
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [replyDrafts, setReplyDrafts] = useState({})
  const [saving, setSaving] = useState(null)
  const [flagging, setFlagging] = useState(null)

  useEffect(() => {
    loadReviews()
  }, [])

  async function loadReviews() {
    setLoading(true)
    const { data } = await supabase
      .from('reviews')
      .select('id, created_at, product_id, vendor_id, buyer_id, rating, comment, vendor_reply, vendor_seen, flagged, products(name)')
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

  async function handleFlag(review) {
    const reason = prompt('Why is this review unfair or fake? DUZA will check it, so please be specific.')
    if (reason === null) return
    if (!reason.trim()) {
      alert('Please give a reason so DUZA can check it.')
      return
    }
    setFlagging(review.id)
    const { error } = await supabase.rpc('flag_review', { p_review_id: review.id, p_reason: reason.trim() })
    setFlagging(null)
    if (error) {
      alert('Could not flag this review: ' + error.message)
      return
    }
    loadReviews()
  }

  if (loading) return <p className="text-muted">Loading reviews...</p>

  const avgRating = reviews.length >= 3
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : null

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Reviews</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>See what customers are saying about your products.</p>

      <div className="card" style={{ marginBottom: 20, borderTop: '4px solid #D4AF37', maxWidth: 320 }}>
        {avgRating ? (
          <>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--ink)' }}>{avgRating} / 5</div>
            <div className="text-muted" style={{ fontSize: 13 }}>Average rating across {reviews.length} reviews</div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--ink)' }}>Not rated yet</div>
            <div className="text-muted" style={{ fontSize: 13 }}>
              Your rating shows publicly after 3 reviews. You have {reviews.length}.
            </div>
          </>
        )}
      </div>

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

          <div style={{ marginTop: 12, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {r.flagged ? (
              <span className="badge badge-orange">🚩 Flagged. DUZA is checking it</span>
            ) : (
              <button
                onClick={() => handleFlag(r)}
                disabled={flagging === r.id}
                className="btn btn-secondary"
                style={{ padding: '6px 12px', fontSize: 13 }}
              >
                {flagging === r.id ? 'Flagging...' : '🚩 Flag this review'}
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
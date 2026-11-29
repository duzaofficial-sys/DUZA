'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function ReviewOrder({ order, userId }) {
  const [review, setReview] = useState(null)
  const [checking, setChecking] = useState(true)
  const [stars, setStars] = useState(0)
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    loadReview()
  }, [order.id])

  async function loadReview() {
  const { data } = await supabase
  .from('reviews')
  .select('id, order_id, vendor_id, buyer_id, rating, comment, created_at')
  .eq('order_id', order.id)
  .maybeSingle()
    setReview(data)
    setChecking(false)
  }

  async function submit() {
    if (stars < 1) {
      setError('Please tap a star rating.')
      return
    }
    setSaving(true)
    setError('')
    const { error: insertError } = await supabase.from('reviews').insert({
      order_id: order.id,
      vendor_id: order.vendor_id,
      buyer_id: userId,
      rating: stars,
      comment: comment.trim() || null
    })
    setSaving(false)
    if (insertError) {
      setError('Could not save your review. Please try again.')
      return
    }
    await loadReview()
  }

  if (checking) return null

  if (review) {
    return (
      <div style={{ background: 'var(--tint)', borderRadius: 10, padding: 12, marginTop: 14, fontSize: 14 }}>
        <strong style={{ color: '#b45309', fontSize: 18 }}>
          {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
        </strong>
        <span style={{ marginLeft: 8 }}>Thanks for reviewing {order.shopName}!</span>
        {review.comment && <p style={{ margin: '6px 0 0' }}>{review.comment}</p>}
      </div>
    )
  }

  return (
    <div style={{ background: 'var(--tint)', borderRadius: 10, padding: 12, marginTop: 14, fontSize: 14 }}>
      <strong style={{ color: 'var(--ink)' }}>How was {order.shopName}?</strong>
      <div style={{ margin: '8px 0' }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            onClick={() => setStars(n)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 28, color: n <= stars ? '#D4AF37' : '#cbd5e1', padding: '0 2px' }}
            aria-label={n + ' stars'}
          >
            ★
          </button>
        ))}
      </div>
      <textarea
        className="input"
        rows={2}
        maxLength={500}
        placeholder="Add a comment (optional)"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      {error && <p style={{ color: '#b91c1c', fontSize: 13, margin: '4px 0' }}>{error}</p>}
      <button className="btn" style={{ padding: '8px 16px', fontSize: 14 }} onClick={submit} disabled={saving}>
        {saving ? 'Saving...' : 'Submit review'}
      </button>
    </div>
  )
}
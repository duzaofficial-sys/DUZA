'use client'
import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { supabase } from '../../../lib/supabaseClient'
import { estimateRange } from '../../deliveryEstimate'
import PageLoader from '../../PageLoader'
import { playSound } from '../../sounds'

function money(value) {
  return '₦' + Number(value || 0).toLocaleString()
}

function Stars({ value }) {
  const full = Math.round(value)
  return (
    <span style={{ color: '#d4a62a', letterSpacing: 1 }}>
      {'★'.repeat(full)}
      <span style={{ color: '#d1d9d5' }}>{'★'.repeat(5 - full)}</span>
    </span>
  )
}

function Chip({ icon, label, value }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 150 }}>
      <div style={{
        width: 40,
        height: 40,
        borderRadius: '50%',
        background: 'var(--tint)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 18,
        flexShrink: 0
      }}>
        {icon}
      </div>
      <div style={{ fontSize: 13 }}>
        <div className="text-muted" style={{ fontSize: 12 }}>{label}</div>
        <strong>{value}</strong>
      </div>
    </div>
  )
}

export default function ProductDetail() {
  const params = useParams()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [reviews, setReviews] = useState([])
  const [related, setRelated] = useState([])
  const [activeImage, setActiveImage] = useState(0)
  const [qty, setQty] = useState(1)
  const [tab, setTab] = useState('details')
  const [toast, setToast] = useState('')
  const [variants, setVariants] = useState([])
  const [deliveryDefaults, setDeliveryDefaults] = useState({ base: 800, extra: 250 })
  const [selSize, setSelSize] = useState('')
  const [selColor, setSelColor] = useState('')

  const [messageText, setMessageText] = useState('')
  const [messageSent, setMessageSent] = useState(false)
  const [sending, setSending] = useState(false)

  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [reviewSent, setReviewSent] = useState(false)
  const [reviewSaving, setReviewSaving] = useState(false)
  const [reviewGate, setReviewGate] = useState('checking')

  useEffect(() => {
    async function load() {
      setActiveImage(0)
      setQty(1)
      const { data } = await supabase
        .from('products')
        .select('*, vendors!products_vendor_id_fkey(name, university, offers_delivery, offers_pickup, delivery_fee, delivery_fee_mode, delivery_days_min, delivery_days_max)')
        .eq('id', params.id)
        .single()
        const { data: variantRows } = await supabase
        .from('product_variants')
        .select('*')
        .eq('product_id', params.id)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true })
      setVariants(variantRows || [])
      setSelSize('')
      setSelColor('')
        const { data: feeRows } = await supabase
        .from('platform_settings')
        .select('key, value')
        .in('key', ['default_delivery_fee', 'extra_item_delivery_fee'])
      const dd = { base: 800, extra: 250 }
      for (const row of feeRows || []) {
        if (row.key === 'default_delivery_fee') dd.base = Number(row.value)
        if (row.key === 'extra_item_delivery_fee') dd.extra = Number(row.value)
      }
      setDeliveryDefaults(dd)    
      setProduct(data)
      setLoading(false)

      const { data: reviewRows } = await supabase
        .from('reviews')
        .select('id, rating, comment, vendor_reply, created_at, buyer_id')
        .eq('product_id', params.id)
        .order('id', { ascending: false })
      setReviews(reviewRows || [])

      // Who is allowed to review this product?
      const { data: who } = await supabase.auth.getUser()
      if (!who?.user) {
        setReviewGate('login')
      } else {
        const uid = who.user.id
        if ((reviewRows || []).some((r) => r.buyer_id === uid)) {
          setReviewGate('done')
        } else {
          const { data: doneOrders } = await supabase
            .from('orders')
            .select('id')
            .eq('buyer_id', uid)
            .eq('status', 'completed')
          const ids = (doneOrders || []).map((o) => o.id)
          let bought = false
          if (ids.length > 0) {
            const { data: items } = await supabase
              .from('order_items')
              .select('id')
              .in('order_id', ids)
              .eq('product_id', params.id)
              .limit(1)
            bought = !!(items && items.length > 0)
          }
          setReviewGate(bought ? 'ok' : 'notbought')
        }
      }
      if (window.location.hash === '#reviews') setTab('reviews')

      if (data) {
        const { data: moreRows } = await supabase
          .from('products')
          .select('id, name, price, discount_price, images')
          .eq('vendor_id', data.vendor_id)
          .eq('is_active', true)
          .eq('admin_hidden', false)
          .neq('id', data.id)
          .limit(4)
        setRelated(moreRows || [])
      }
    }
    if (params.id) load()
  }, [params.id])

  function showToast(text) {
    setToast(text)
    setTimeout(() => setToast(''), 3000)
  }

  function addToCart(unitPrice, stock, chosen) {
    if (variants.length > 0 && !chosen) {
      showToast('⚠️ Please choose your options first')
      return
    }
    const cart = JSON.parse(localStorage.getItem('cart') || '[]')
    const variantId = chosen ? chosen.id : null
    const existing = cart.find((i) => i.id === product.id && (i.variantId || null) === variantId)
    const already = existing ? existing.quantity : 0
    if (already + qty > stock) {
      showToast('⚠️ Only ' + stock + ' in stock' + (already ? ' (you have ' + already + ' in your cart)' : ''))
      return
    }
    if (existing) {
      existing.quantity += qty
    } else {
      cart.push({
        id: product.id,
        name: product.name,
        price: unitPrice,
        quantity: qty,
        vendorId: product.vendor_id,
        variantId,
        variantLabel: chosen ? [chosen.size, chosen.color].filter(Boolean).join(' · ') : null
      })
    }
    localStorage.setItem('cart', JSON.stringify(cart))
    playSound('pop')
    showToast('✅ ' + product.name + ' added to cart')
  }

  async function handleSendMessage() {
    if (!messageText.trim()) return
    setSending(true)
    const { data: userData } = await supabase.auth.getUser()
    if (!userData?.user) {
      setSending(false)
      alert('Please log in to message this shop.')
      return
    }
    const { error } = await supabase.from('messages').insert({
      vendor_id: product.vendor_id,
      buyer_id: userData.user.id,
      sender: 'buyer',
      body: messageText,
      product_id: product.id
    })
    setSending(false)
    if (!error) {
      await supabase.from('notifications').insert({
        vendor_id: product.vendor_id,
        type: 'message',
        message: `New message about ${product.name}`
      })
      setMessageText('')
      setMessageSent(true)
    }
  }

  async function handleSubmitReview() {
    if (!comment.trim()) return
    setReviewSaving(true)
    const { data: userData } = await supabase.auth.getUser()
    if (!userData?.user) {
      setReviewSaving(false)
      alert('Please log in to leave a review.')
      return
    }
    const { error } = await supabase.from('reviews').insert({
      product_id: product.id,
      vendor_id: product.vendor_id,
      buyer_id: userData.user.id,
      rating,
      comment
    })
    setReviewSaving(false)
    if (error) {
      alert(
        error.message && error.message.toLowerCase().includes('duplicate')
          ? 'You have already reviewed this product.'
          : 'Could not post your review. Only customers whose order for this product is completed can review it.'
      )
      return
    }
    if (!error) {
      await supabase.from('notifications').insert({
        vendor_id: product.vendor_id,
        type: 'review',
        message: `New ${rating}-star review on ${product.name}`
      })
      setComment('')
      setReviewSent(true)
      setReviewGate('done')      
const { data } = await supabase
  .from('reviews')
  .select('id, rating, comment, vendor_reply, created_at, buyer_id')
  .eq('product_id', params.id)
  .order('id', { ascending: false })
    }
  }

  function openReviews() {
    setTab('reviews')
    setTimeout(() => {
      document.getElementById('pdp-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  if (loading) {
        return <PageLoader label="Loading product" />
  }

  if (!product || product.admin_hidden) {
    return (
      <div className="container" style={{ maxWidth: 560 }}>
        <div className="card" style={{ textAlign: 'center' }}>
          <p style={{ fontWeight: 700, color: 'var(--ink)' }}>Product not found</p>
          <a href="/store" className="btn" style={{ display: 'inline-block', marginTop: 8 }}>Back to the Shop</a>
        </div>
      </div>
    )
  }

  const v = product.vendors
  const images = product.images ? product.images.split(',').filter(Boolean) : []
  const baseDiscounted = !!(product.discount_price && Number(product.discount_price) < Number(product.price))
  const baseEffective = baseDiscounted ? Number(product.discount_price) : Number(product.price)

  const hasOptions = variants.length > 0
  const sizeList = [...new Set(variants.map((o) => o.size).filter(Boolean))]
  const colorList = [...new Set(variants.map((o) => o.color).filter(Boolean))]
  const chosen = hasOptions
    ? variants.find((o) => (o.size || '') === selSize && (o.color || '') === selColor) || null
    : null
  const selectionComplete = (sizeList.length === 0 || !!selSize) && (colorList.length === 0 || !!selColor)
  const needsChoice = hasOptions && !chosen
  const stock = hasOptions ? (chosen ? Number(chosen.stock) : 0) : Number(product.stock)
  const chosenOwnPrice = !!(chosen && chosen.price !== null && chosen.price !== undefined)
  const hasDiscount = baseDiscounted && !chosenOwnPrice
  const effectivePrice = chosenOwnPrice ? Number(chosen.price) : baseEffective
  const percentOff = hasDiscount ? Math.round((1 - effectivePrice / Number(product.price)) * 100) : 0
  const optionPrices = variants.map((o) => (o.price !== null && o.price !== undefined ? Number(o.price) : baseEffective))
  const lowestPrice = optionPrices.length ? Math.min(...optionPrices) : effectivePrice
  const highestPrice = optionPrices.length ? Math.max(...optionPrices) : effectivePrice
  const showFrom = needsChoice && lowestPrice !== highestPrice
  const shownPrice = showFrom ? lowestPrice : effectivePrice
  const isNew = product.created_at ? Date.now() - new Date(product.created_at).getTime() < 14 * 24 * 60 * 60 * 1000 : false
  const avg = reviews.length >= 3 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : null
  const specs = String(product.specifications || '').split('\n').map((s) => s.trim()).filter(Boolean)

  const deliveryLines = []
  if (v?.offers_pickup) deliveryLines.push('Pickup (free)')
  if (v?.offers_delivery) {
    deliveryLines.push(
      product.vendor_delivers
        ? 'Delivered by the shop (' + money(product.vendor_delivery_fee ?? v.delivery_fee ?? 0) + ')'
        : 'Delivered by DUZA riders: ' + money(product.delivery_fee ?? deliveryDefaults.base) + ', plus ' + money(deliveryDefaults.extra) + ' for each extra product in the same order'
    )
  }
  const fulfilment = v?.offers_pickup && v?.offers_delivery
    ? 'Pickup or delivery'
    : v?.offers_delivery
      ? 'Delivery'
      : v?.offers_pickup
        ? 'Pickup'
        : 'Ask the shop'
  const estimate = v?.offers_delivery ? estimateRange(v.delivery_days_min, v.delivery_days_max) : null
  function step(delta) {
    setActiveImage((i) => (i + delta + images.length) % images.length)
  }

  const arrowStyle = {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    width: 38,
    height: 38,
    borderRadius: '50%',
    border: 'none',
    background: 'var(--surface)',
    boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
    cursor: 'pointer',
    fontSize: 20,
    color: 'var(--ink)'
  }

  return (
    <div className="container">
      <p className="text-muted" style={{ fontSize: 13, marginBottom: 18 }}>
        <a href="/store">Shop</a> › {product.category || 'Products'} › {product.name}
      </p>

      <div className="pdp-grid">
        {/* Gallery */}
        <div>
          <div style={{ position: 'relative' }}>
            <div style={{
              aspectRatio: '4 / 3',
              borderRadius: 14,
              background: images[activeImage] ? `#f1f5f3 url(${images[activeImage]}) center/contain no-repeat` : 'var(--tint)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 80
            }}>
              {images.length === 0 && '🛍️'}
            </div>
            {isNew && <span className="badge badge-green" style={{ position: 'absolute', top: 14, left: 14 }}>New</span>}
            {percentOff > 0 && (
              <span className="badge badge-orange" style={{ position: 'absolute', top: isNew ? 44 : 14, left: 14 }}>
                {percentOff}% OFF
              </span>
            )}
            {images.length > 1 && (
              <>
                <button aria-label="Previous image" onClick={() => step(-1)} style={{ ...arrowStyle, left: 12 }}>‹</button>
                <button aria-label="Next image" onClick={() => step(1)} style={{ ...arrowStyle, right: 12 }}>›</button>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div className="pdp-thumbs">
              {images.map((url, i) => (
                <img
                  key={url}
                  src={url}
                  alt=""
                  onClick={() => setActiveImage(i)}
                  style={{
                    width: 84,
                    height: 70,
                    objectFit: 'cover',
                    borderRadius: 10,
                    cursor: 'pointer',
                    flexShrink: 0,
                    border: i === activeImage ? '2px solid #d4a62a' : '2px solid transparent',
                    opacity: i === activeImage ? 1 : 0.75
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div>
          <p style={{ letterSpacing: 1.5, fontSize: 12, fontWeight: 700, color: '#d4a62a', margin: 0 }}>
            <a href={'/shop/' + product.vendor_id} style={{ color: 'inherit' }}>SOLD BY {(v?.name || 'SHOP').toUpperCase()}</a>
          </p>
          <h1 style={{ color: 'var(--ink)', fontSize: 'clamp(26px, 4vw, 36px)', margin: '6px 0 10px' }}>{product.name}</h1>

          <p style={{ fontSize: 14, margin: '0 0 14px' }}>
            {avg ? (
              <a onClick={openReviews} style={{ cursor: 'pointer', color: 'var(--text)' }}>
                <Stars value={avg} /> {avg.toFixed(1)} ({reviews.length} review{reviews.length === 1 ? '' : 's'})
              </a>
            ) : (
              <a onClick={openReviews} style={{ cursor: 'pointer' }} className="text-muted">
                {reviews.length === 0 ? 'No reviews yet' : reviews.length + ' review' + (reviews.length === 1 ? '' : 's') + ' · rated after 3 reviews'}
              </a>
            )}
          </p>
          <p style={{
            fontSize: 14,
            fontWeight: 600,
            margin: '0 0 16px',
            color: needsChoice ? 'var(--text-muted)' : stock <= 0 ? 'var(--danger)' : stock <= 5 ? '#b45309' : 'var(--success)'
          }}>
            {needsChoice
              ? 'Choose your options below'
              : stock <= 0
                ? 'Out of stock'
                : stock <= 5
                  ? 'Only ' + stock + ' left'
                  : 'In stock'}
          </p>

          <p style={{ whiteSpace: 'pre-line', color: 'var(--text-muted)', marginBottom: 20 }}>
            {product.description || 'The shop has not added a description yet.'}
          </p>

          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginBottom: 22 }}>
            <Chip icon="📦" label="Category" value={product.category || 'General'} />
            <Chip icon="📍" label="Location" value={v?.university || 'Not set'} />
            <Chip icon="🚚" label="Fulfilment" value={fulfilment} />
          </div>
          {hasOptions && (
            <div style={{ marginBottom: 18 }}>
              {sizeList.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <p style={{ fontSize: 13, fontWeight: 600, margin: '0 0 6px' }}>Size{selSize ? ': ' + selSize : ''}</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {sizeList.map((s) => {
                      const available = variants.some(
                        (o) => o.size === s && Number(o.stock) > 0 && (!selColor || (o.color || '') === selColor)
                      )
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => { setSelSize(s); setQty(1) }}
                          style={{
                            padding: '8px 14px',
                            borderRadius: 10,
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: 14,
                            border: selSize === s ? '2px solid #d4a62a' : '1px solid var(--border)',
                            background: selSize === s ? 'var(--gold-tint)' : 'var(--surface)',
                            color: 'var(--text)',
                            opacity: available ? 1 : 0.4,
                            textDecoration: available ? 'none' : 'line-through'
                          }}
                        >
                          {s}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              {colorList.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <p style={{ fontSize: 13, fontWeight: 600, margin: '0 0 6px' }}>Colour{selColor ? ': ' + selColor : ''}</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {colorList.map((c) => {
                      const available = variants.some(
                        (o) => o.color === c && Number(o.stock) > 0 && (!selSize || (o.size || '') === selSize)
                      )
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => { setSelColor(c); setQty(1) }}
                          style={{
                            padding: '8px 14px',
                            borderRadius: 10,
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: 14,
                            border: selColor === c ? '2px solid #d4a62a' : '1px solid var(--border)',
                            background: selColor === c ? 'var(--gold-tint)' : 'var(--surface)',
                            color: 'var(--text)',
                            opacity: available ? 1 : 0.4,
                            textDecoration: available ? 'none' : 'line-through'
                          }}
                        >
                          {c}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              {selectionComplete && !chosen && (
                <p style={{ color: 'var(--danger)', fontSize: 13, margin: 0 }}>That combination isn't available.</p>
              )}
            </div>
          )}
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="qty">
              <button disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
              <span>{qty}</span>
              <button disabled={qty >= stock} onClick={() => setQty(qty + 1)}>+</button>
            </div>
             <button
              onClick={() => addToCart(effectivePrice, stock, chosen)}
              disabled={needsChoice || stock <= 0}
              className="btn"
              style={{ flex: 1, minWidth: 180, padding: 15, fontSize: 16 }}
            >
              {needsChoice ? 'Choose your options' : stock <= 0 ? 'Out of stock' : '🛒 Add to Cart'}
            </button>
          </div>

          <p className="text-muted" style={{ fontSize: 13, marginTop: 14 }}>
            🚚 {deliveryLines.join(' · ') || 'Ask the shop about pickup or delivery'}
          </p>
            {estimate && (
         <p style={{ fontSize: 14, margin: '8px 0 0' }}>
            📅 Estimated delivery: <strong>{estimate}</strong>
            <span className="text-muted" style={{ fontSize: 12 }}> (the shop's estimate, from the day you order)</span>
         </p>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div id="pdp-tabs" style={{ marginTop: 44, scrollMarginTop: 90 }}>
        <div style={{ display: 'flex', gap: 24, borderBottom: '1px solid var(--border)', overflowX: 'auto' }}>
          {[['details', 'Product Details'], ['delivery', 'Delivery & Pickup'], ['reviews', 'Reviews (' + reviews.length + ')']].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '14px 2px',
                fontSize: 15,
                fontWeight: tab === key ? 700 : 500,
                color: tab === key ? 'var(--ink)' : 'var(--text-muted)',
                borderBottom: tab === key ? '3px solid #d4a62a' : '3px solid transparent',
                whiteSpace: 'nowrap'
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="pdp-lower">
          <div>
            {tab === 'details' && (
              <div>
                <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>Product Details</h3>
                <p style={{ whiteSpace: 'pre-line', color: 'var(--text-muted)' }}>
                  {product.description || 'The shop has not added a description yet.'}
                </p>
                {specs.length > 0 && (
                  <ul style={{ color: 'var(--text-muted)', lineHeight: 1.9, paddingLeft: 20 }}>
                    {specs.map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                )}
                <p className="text-muted" style={{ fontSize: 13 }}>
                  Category: {product.category || 'General'}{product.sku ? ' · Reference: ' + product.sku : ''}
                </p>
              </div>
            )}

            {tab === 'delivery' && (
              <div>
                <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>Delivery & Pickup</h3>
                {deliveryLines.length > 0 ? (
                  <ul style={{ color: 'var(--text-muted)', lineHeight: 1.9, paddingLeft: 20 }}>
                    {deliveryLines.map((l) => <li key={l}>{l}</li>)}
                  </ul>
                ) : (
                  <p className="text-muted">This shop hasn't set its delivery options yet. Send it a message to ask.</p>
                )}
                <p className="text-muted">
                  If something goes wrong with an order, contact the shop first. If it isn't resolved, report it to DUZA.
                </p>
              </div>
            )}

            {tab === 'reviews' && (
              <div>
                <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>
                  Reviews {avg && <span style={{ fontSize: 15, fontWeight: 500 }}> · <Stars value={avg} /> {avg.toFixed(1)}</span>}
                </h3>

                {reviews.length === 0 && <p className="text-muted">No reviews yet.</p>}
                {reviews.map((r) => (
                  <div key={r.id} style={{ borderBottom: '1px solid var(--border)', padding: '12px 0' }}>
                    <Stars value={r.rating} />
                    <p style={{ fontSize: 14, margin: '4px 0' }}>{r.comment}</p>
                    {r.vendor_reply && (
                      <div style={{ background: 'var(--tint)', padding: 10, borderRadius: 8, marginTop: 6, fontSize: 13 }}>
                        <strong style={{ color: 'var(--ink)' }}>Shop reply:</strong> {r.vendor_reply}
                      </div>
                    )}
                  </div>
                ))}

                <div style={{ marginTop: 18 }}>
                  {reviewSent ? (
                    <p style={{ color: 'var(--success)' }}>Thanks for your review!</p>
                  ) : reviewGate === 'ok' ? (
                    <>
                      <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Your rating</label>
                      <select className="input" value={rating} onChange={(e) => setRating(Number(e.target.value))} style={{ width: 140 }}>
                        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)}</option>)}
                      </select>
                      <textarea
                        className="input"
                        rows={3}
                        placeholder="Share your experience with this product..."
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                      />
                      <button onClick={handleSubmitReview} disabled={reviewSaving} className="btn">
                        {reviewSaving ? 'Posting...' : 'Post Review'}
                      </button>
                    </>
                  ) : reviewGate === 'done' ? (
                    <p className="text-muted">You have already reviewed this product. Thank you!</p>
                  ) : reviewGate === 'login' ? (
                    <p className="text-muted"><a href="/login">Log in</a> to review products you have bought.</p>
                  ) : reviewGate === 'notbought' ? (
                    <p className="text-muted">Only customers whose order for this product is completed can leave a review.</p>
                  ) : null}
                </div>
              </div>
            )}
          </div>

          {/* Ask the shop */}
          <div>
            <div className="card" style={{ marginBottom: 16 }}>
              <h3 style={{ color: 'var(--ink)', marginBottom: 4 }}>💬 Ask the shop</h3>
              <p className="text-muted" style={{ fontSize: 13, marginBottom: 12 }}>Questions about this product? Message {v?.name || 'the shop'}.</p>
              {messageSent ? (
                <p style={{ color: 'var(--success)', margin: 0 }}>Message sent! The shop will reply soon. Find the reply in My Account → Messages.</p>
              ) : (
                <>
                  <textarea
                    className="input"
                    rows={3}
                    placeholder="Ask about this product..."
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                  />
                  <button onClick={handleSendMessage} disabled={sending} className="btn" style={{ width: '100%' }}>
                    {sending ? 'Sending...' : 'Send Message'}
                  </button>
                </>
              )}
            </div>

            <div className="card">
              <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
                <span style={{ fontSize: 22 }}>🛡️</span>
                <div>
                  <strong style={{ fontSize: 14 }}>Secure Payments</strong>
                  <p className="text-muted" style={{ fontSize: 12, margin: '2px 0 0' }}>Paid through Paystack. DUZA never sees your card details.</p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 12 }}>
                <span style={{ fontSize: 22 }}>🚚</span>
                <div>
                  <strong style={{ fontSize: 14 }}>Pickup or Delivery</strong>
                  <p className="text-muted" style={{ fontSize: 12, margin: '2px 0 0' }}>Choose what suits you at checkout.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* More from this shop */}
      {related.length > 0 && (
        <div style={{ marginTop: 40 }}>
          <h2 style={{ color: 'var(--ink)', marginBottom: 14 }}>More from {v?.name || 'this shop'}</h2>
          <div className="grid">
            {related.map((p) => {
              const first = p.images ? p.images.split(',').filter(Boolean)[0] : null
              const disc = p.discount_price && Number(p.discount_price) < Number(p.price)
              return (
                <a key={p.id} href={'/product/' + p.id} className="card" style={{ display: 'block', padding: 14 }}>
                  <div style={{
                    height: 130,
                    borderRadius: 8,
                    marginBottom: 10,
                    background: first ? `url(${first}) center/cover no-repeat` : 'var(--tint)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 34
                  }}>
                    {!first && '🛍️'}
                  </div>
                  <strong style={{ color: 'var(--text)', fontSize: 14 }}>{p.name}</strong>
                  <p style={{ margin: '4px 0 0', fontWeight: 700, color: 'var(--ink)' }}>
                    {money(disc ? p.discount_price : p.price)}
                  </p>
                </a>
              )
            })}
          </div>
        </div>
      )}

      {toast && (
        <div className="toast-top">
          <span>{toast}</span>
          {toast.startsWith('✅') && <a href="/cart">View cart →</a>}
        </div>
      )}
    </div>
  )
}
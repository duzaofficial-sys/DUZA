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
    <span style={{ color: '#D4AF37', letterSpacing: 1 }}>
      {'★'.repeat(full)}
      <span style={{ color: '#d1d9d5' }}>{'★'.repeat(5 - full)}</span>
    </span>
  )
}

function Icon({ name, size = 20 }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
  if (name === 'truck') return (<svg {...p}><path d="M3 7h11v9H3z" /><path d="M14 10h4l3 3v3h-7z" /><circle cx="7" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" /></svg>)
  if (name === 'shield') return (<svg {...p}><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5L16 9.5" /></svg>)
  if (name === 'doc') return (<svg {...p}><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4" /><path d="M10 12h5M10 16h5" /></svg>)
  if (name === 'chat') return (<svg {...p}><path d="M4 5h16v11H9l-5 4z" /></svg>)
  if (name === 'bag') return (<svg {...p}><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6a3 3 0 016 0v2" /></svg>)
  if (name === 'leaf') return (<svg {...p}><path d="M5 19C5 10 10 5 20 4c0 10-5 15-14 15" /><path d="M5 19c3-5 6-8 10-10" /></svg>)
  if (name === 'chev') return (<svg {...p}><path d="M6 9l6 6 6-6" /></svg>)
  return null
}

// Common colour names become round swatches. Anything else becomes a pill with the name.
const swatchColors = {
  black: '#111111', white: '#ffffff', red: '#e53935', blue: '#1e88e5', green: '#43a047', yellow: '#fdd835',
  orange: '#fb8c00', pink: '#ec407a', purple: '#8e24aa', brown: '#6d4c41', grey: '#9e9e9e', gray: '#9e9e9e',
  gold: '#D4AF37', silver: '#c0c0c0', navy: '#1a237e', cream: '#f5f0e1', beige: '#d9c7a3', maroon: '#800000',
  wine: '#722f37', khaki: '#bdb76b', teal: '#00897b', nude: '#e3bc9a', ash: '#b2b2b2', lilac: '#c8a2c8',
  'sky blue': '#87ceeb', 'light blue': '#add8e6', 'dark blue': '#0d2a6b', 'dark green': '#1b5e20', 'light pink': '#f8bbd0'
}
const swatchFor = (name) => swatchColors[String(name || '').trim().toLowerCase()] || null

const leaf =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 300'%3E%3Cpath d='M20 285C-15 185 15 60 125 8c32 98 22 222-105 277z' fill='%232E7D32' fill-opacity='0.13'/%3E%3Cpath d='M20 285C52 195 92 112 125 8' stroke='%23ffffff' stroke-opacity='0.45' stroke-width='3' fill='none'/%3E%3C/svg%3E\")"

const css = `
.pd-bg { position: relative; overflow: hidden; }
.pd-bg::before, .pd-bg::after { content: ''; position: absolute; z-index: 0; pointer-events: none; width: 200px; height: 300px; background-repeat: no-repeat; background-size: contain; background-image: ${leaf}; }
.pd-bg::before { left: -80px; top: 90px; transform: rotate(-14deg); }
.pd-bg::after { right: -90px; top: 380px; transform: scaleX(-1) rotate(-10deg); }
.container.pd-page { position: relative; z-index: 1; padding-bottom: 44px; max-width: 1080px; }
.pd-crumbs { font-size: 12px; margin: 0 0 12px; }
.pd-grid { display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(0, 1fr); gap: 30px; align-items: start; }
.pd-hero { position: relative; width: 100%; aspect-ratio: 4 / 3; max-height: 420px; border-radius: 22px; overflow: hidden; background-color: var(--tint); background-repeat: no-repeat; background-position: center; background-size: contain; border: 1px solid var(--border); box-shadow: 0 10px 26px rgba(11, 94, 30, 0.13); display: flex; align-items: center; justify-content: center; font-size: 70px; }
.pd-stock { position: absolute; top: 12px; left: 12px; display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; font-size: 13px; font-weight: 600; color: #fff; }
.pd-new { position: absolute; top: 48px; left: 12px; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #D4AF37; color: #1F2937; }
.pd-arrow { position: absolute; top: 50%; transform: translateY(-50%); width: 36px; height: 36px; border-radius: 50%; border: none; background: #fff; box-shadow: 0 3px 10px rgba(0,0,0,0.2); cursor: pointer; font-size: 20px; color: #1F2937; }
.pd-thumbs { display: flex; justify-content: center; gap: 10px; margin-top: 12px; overflow-x: auto; padding: 3px; }
.pd-thumb { width: 60px; height: 60px; border-radius: 12px; background-size: cover; background-position: center; cursor: pointer; border: 2px solid var(--border); flex-shrink: 0; opacity: 0.85; }
.pd-thumb.on { border-color: #D4AF37; box-shadow: 0 0 0 2px rgba(212,175,55,0.35); opacity: 1; }
.pd-title { font-weight: 700; text-transform: uppercase; letter-spacing: 0.2px; font-size: clamp(20px, 3.2vw, 27px); line-height: 1.15; margin: 0 0 4px; color: var(--ink); }
.pd-sub { font-size: 13px; margin: 0 0 6px; color: var(--text-muted); }
.pd-rate { font-size: 13px; margin: 0 0 6px; color: var(--text-muted); }
.pd-price { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; padding-bottom: 12px; margin-bottom: 2px; border-bottom: 1px solid var(--border); }
.pd-price strong { font-weight: 700; font-size: clamp(28px, 5vw, 36px); line-height: 1; color: var(--price); }
.pd-price s { font-size: 17px; font-weight: 600; color: var(--price-old); }
.pd-off { padding: 4px 12px; border-radius: 999px; font-size: 13px; font-weight: 700; background: var(--gold-tint); color: var(--gold-text); }
.pd-label { font-size: 15px; font-weight: 600; margin: 14px 0 8px; color: var(--ink); }
.pd-label span { font-size: 13px; font-weight: 400; color: var(--text-muted); }
.pd-swatches { display: flex; gap: 11px; flex-wrap: wrap; }
.pd-swatch { width: 34px; height: 34px; border-radius: 50%; border: 1px solid rgba(0,0,0,0.18); cursor: pointer; padding: 0; position: relative; }
.pd-swatch.on { outline: 2.5px solid #D4AF37; outline-offset: 3px; }
.pd-sizes { display: flex; gap: 10px; flex-wrap: wrap; }
.pd-size { padding: 8px 20px; border-radius: 999px; border: 1.5px solid var(--primary); background: var(--surface); color: var(--text); font-size: 14px; font-weight: 600; cursor: pointer; }
.pd-size.on { background: #0B5E1E; color: #fff; border-color: #D4AF37; box-shadow: 0 0 0 1.5px #D4AF37; }
.pd-gone { opacity: 0.35; }
.pd-gone.pd-swatch::after { content: ''; position: absolute; left: 50%; top: -3px; bottom: -3px; width: 2px; background: #b91c1c; transform: rotate(45deg); }
.pd-actions { display: flex; gap: 12px; margin-top: 16px; align-items: center; }
.pd-qty { display: flex; align-items: center; gap: 2px; border: 1.5px solid #D4AF37; border-radius: 999px; padding: 4px; background: var(--surface); }
.pd-qty button { width: 34px; height: 34px; border-radius: 50%; border: none; background: transparent; color: var(--text); font-size: 20px; font-weight: 600; cursor: pointer; }
.pd-qty button:disabled { opacity: 0.35; cursor: not-allowed; }
.pd-qty span { min-width: 28px; text-align: center; font-weight: 700; font-size: 16px; color: var(--text); }
.pd-add { flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 13px; border-radius: 999px; border: none; background: #0B5E1E; color: #fff; font-size: 15px; font-weight: 600; cursor: pointer; box-shadow: 0 5px 14px rgba(11,94,30,0.28); }
.pd-add:disabled, .pd-buy:disabled { opacity: 0.5; cursor: not-allowed; }
.pd-buy { width: 100%; margin-top: 10px; padding: 13px; border-radius: 999px; border: none; background: linear-gradient(180deg, #E8CB63 0%, #D4AF37 55%, #C29B22 100%); color: #1F2937; font-size: 16px; font-weight: 700; cursor: pointer; box-shadow: 0 5px 14px rgba(212,175,55,0.35); display: flex; align-items: center; justify-content: center; gap: 8px; }
.pd-safe { font-size: 11.5px; margin: 10px 0 0; text-align: center; color: var(--text-muted); }
.pd-acc { margin-top: 14px; background: var(--surface); border: 1px solid var(--border); border-radius: 18px; padding: 0 16px; box-shadow: 0 4px 14px rgba(15,23,42,0.06); }
.pd-acc-row { border-top: 1px solid var(--border); }
.pd-acc-row:first-child { border-top: none; }
.pd-acc-head { width: 100%; display: flex; align-items: center; gap: 10px; padding: 12px 0; background: none; border: none; cursor: pointer; font-size: 15px; font-weight: 600; color: var(--text); text-align: left; }
.pd-acc-head .ico { color: var(--secondary); display: flex; }
.pd-acc-head .chev { margin-left: auto; display: flex; transition: transform 0.2s; color: var(--text); }
.pd-acc-row.open .chev { transform: rotate(180deg); }
.pd-acc-body { padding: 0 0 14px 30px; font-size: 13.5px; line-height: 1.65; color: var(--text-muted); }
.pd-section { margin-top: 38px; }
.pd-head { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 14px; }
.pd-head h2 { margin: 0; font-size: clamp(21px, 3.4vw, 26px); }
.pd-head a { font-weight: 600; font-size: 13px; color: #B8860B; }
.pd-cards { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.pd-card { display: block; background: var(--surface); border: 1px solid var(--border); border-radius: 18px; padding: 8px; color: var(--text); box-shadow: 0 4px 14px rgba(15,23,42,0.06); }
.pd-card-img { aspect-ratio: 1 / 1; border-radius: 13px; background-size: cover; background-position: center; background-color: var(--tint); display: flex; align-items: center; justify-content: center; font-size: 34px; margin-bottom: 8px; }
.pd-card h4 { margin: 0; font-size: 14px; font-weight: 600; color: var(--ink); }
.pd-card p { margin: 2px 0 0; font-size: 11.5px; color: var(--text-muted); }
.pd-card-foot { display: flex; align-items: center; justify-content: space-between; margin-top: 6px; }
.pd-card-foot strong { font-size: 15px; font-weight: 700; color: var(--price); }
.pd-plus { width: 28px; height: 28px; border-radius: 50%; background: var(--tint); display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 700; color: var(--primary); }
@media (max-width: 900px) {
  .pd-grid { grid-template-columns: 1fr; gap: 4px; }
  .pd-hero { max-height: 340px; }
  .pd-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.pd-sharebtn { margin: 0 0 10px; padding: 5px 14px; border-radius: 999px; border: 1.5px solid var(--primary); background: transparent; color: var(--primary); font-size: 13px; font-weight: 600; cursor: pointer; font-family: inherit; }  
}
`

export default function ProductDetail() {
  const params = useParams()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [reviews, setReviews] = useState([])
  const [related, setRelated] = useState([])
  const [activeImage, setActiveImage] = useState(0)
  const [qty, setQty] = useState(1)
  const [toast, setToast] = useState('')
  const [variants, setVariants] = useState([])
  const [selSize, setSelSize] = useState('')
  const [selColor, setSelColor] = useState('')
  const [openPanel, setOpenPanel] = useState('')
  const [deliveryDefaults, setDeliveryDefaults] = useState({ base: 800, extra: 250 })

  const [messageText, setMessageText] = useState('')
  const [messageSent, setMessageSent] = useState(false)
  const [sending, setSending] = useState(false)

  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [reviewSent, setReviewSent] = useState(false)
  const [reviewSaving, setReviewSaving] = useState(false)
  const [reviewGate, setReviewGate] = useState('checking')

  const [shared, setShared] = useState(false)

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
          const { data: doneOrders } = await supabase.from('orders').select('id').eq('buyer_id', uid).eq('status', 'completed')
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

      if (data) {
        const { data: moreRows } = await supabase
          .from('products')
          .select('id, name, price, discount_price, images, category')
          .eq('vendor_id', data.vendor_id)
          .eq('is_active', true)
          .eq('admin_hidden', false)
          .neq('id', data.id)
          .limit(4)
        setRelated(moreRows || [])
      }
      if (window.location.hash === '#reviews') {
        setTimeout(() => document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' }), 400)
      }
    }
    if (params.id) load()
  }, [params.id])

  function showToast(text) {
    setToast(text)
    setTimeout(() => setToast(''), 3000)
  }

  // Returns true when the item was really added
  function addToCart(unitPrice, stock, chosen) {
    if (variants.length > 0 && !chosen) {
      showToast('⚠️ Please choose your options first')
      return false
    }
    const cart = JSON.parse(localStorage.getItem('cart') || '[]')
    const variantId = chosen ? chosen.id : null
    const existing = cart.find((i) => i.id === product.id && (i.variantId || null) === variantId)
    const already = existing ? existing.quantity : 0
    if (already + qty > stock) {
      showToast('⚠️ Only ' + stock + ' in stock' + (already ? ' (you have ' + already + ' in your cart)' : ''))
      return false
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
    return true
  }

  function buyNow(unitPrice, stock, chosen) {
    if (addToCart(unitPrice, stock, chosen)) window.location.assign('/cart')
  }
  async function shareProduct() {
    const url = window.location.origin + '/product/' + product.id
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, text: product.name + ' on DUZA', url })
        return
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(url)
      setShared(true)
      setTimeout(() => setShared(false), 2000)
    } catch (e) {
      window.prompt('Copy this link:', url)
    }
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
    setReviews(data || [])
  }

  function openReviews() {
    document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  if (loading) return <PageLoader label="Loading product" />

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
  const chosen = hasOptions ? variants.find((o) => (o.size || '') === selSize && (o.color || '') === selColor) || null : null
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
  if (v?.offers_pickup) deliveryLines.push('Pickup is free')
  if (v?.offers_delivery) {
    deliveryLines.push(
      product.vendor_delivers
        ? 'Delivered by the shop (' + money(product.vendor_delivery_fee ?? v.delivery_fee ?? 0) + ')'
        : 'Delivered by DUZA riders: ' + money(product.delivery_fee ?? deliveryDefaults.base) + (deliveryDefaults.extra > 0 ? ', plus ' + money(deliveryDefaults.extra) + ' for each extra product in the same order' : '')
    )
  }
  const estimate = v?.offers_delivery ? estimateRange(v.delivery_days_min, v.delivery_days_max) : null

  // The stock tag on the picture
  const stockTag = needsChoice
    ? { text: 'Choose options', bg: '#1F2937' }
    : stock <= 0
      ? { text: 'Out of stock', bg: '#b91c1c' }
      : stock <= 5
        ? { text: 'Only ' + stock + ' left', bg: '#9a6b00' }
        : { text: 'In Stock', bg: '#0B5E1E' }

  function step(delta) {
    setActiveImage((i) => (i + delta + images.length) % images.length)
  }

  const panels = [
    {
      key: 'delivery',
      icon: 'truck',
      title: 'Delivery & Pickup',
      body: deliveryLines.length > 0 ? (
        <>
          <ul style={{ paddingLeft: 18, margin: '0 0 8px' }}>{deliveryLines.map((l) => <li key={l}>{l}</li>)}</ul>
          {estimate && <span>📅 Estimated delivery: <strong>{estimate}</strong></span>}
        </>
      ) : (
        'This shop has not set its delivery options yet. Send it a message to ask.'
      )
    },
    {
      key: 'refunds',
      icon: 'shield',
      title: 'Returns & Refunds',
      body: (
        <>
          After you receive your order, you have 24 hours to confirm it or report a problem. You can report each product separately, with photos, and ask for a refund.{' '}
          <a href="/legal/refunds-delivery">Read the full policy</a>
        </>
      )
    },
    {
      key: 'ask',
      icon: 'chat',
      title: 'Ask the shop',
      body: messageSent ? (
        <span style={{ color: 'var(--success)' }}>Message sent! The shop will reply soon. Find the reply in My Account, then Messages.</span>
      ) : (
        <>
          <textarea className="input" rows={3} placeholder="Ask about this product..." value={messageText} onChange={(e) => setMessageText(e.target.value)} />
          <button onClick={handleSendMessage} disabled={sending} className="btn" style={{ width: '100%' }}>
            {sending ? 'Sending...' : 'Send Message'}
          </button>
        </>
      )
    },
    {
      key: 'overview',
      icon: 'doc',
      title: 'Product Overview',
      body: (
        <>
          <p style={{ margin: '0 0 8px', whiteSpace: 'pre-line' }}>{product.description || 'The shop has not added a description yet.'}</p>
          {specs.length > 0 && <ul style={{ paddingLeft: 18, margin: '0 0 8px' }}>{specs.map((s, i) => <li key={i}>{s}</li>)}</ul>}
          <span style={{ fontSize: 12.5 }}>Category: {product.category || 'General'}{product.sku ? ' · Reference: ' + product.sku : ''}</span>
        </>
      )
    }
  ]

  const toastGood = toast.startsWith('✅')

  return (
    <div className="pd-bg">
      <style>{css}</style>
      <div className="container pd-page">
        <p className="pd-crumbs text-muted">
          <a href="/store">Shop</a> › {product.category || 'Products'} › {product.name}
        </p>

        <div className="pd-grid">
          {/* Left: the pictures */}
          <div>
            <div className="pd-hero" style={images[activeImage] ? { backgroundImage: 'url(' + images[activeImage] + ')' } : undefined}>
              {images.length === 0 && '🛍️'}
              <span className="pd-stock" style={{ background: stockTag.bg }}>
                <Icon name="leaf" size={15} /> {stockTag.text}
              </span>
              {isNew && <span className="pd-new">New</span>}
              {images.length > 1 && (
                <>
                  <button aria-label="Previous image" className="pd-arrow" style={{ left: 12 }} onClick={() => step(-1)}>‹</button>
                  <button aria-label="Next image" className="pd-arrow" style={{ right: 12 }} onClick={() => step(1)}>›</button>
                </>
              )}
            </div>
            {images.length > 1 && (
              <div className="pd-thumbs">
                {images.map((url, i) => (
                  <div key={url} className={i === activeImage ? 'pd-thumb on' : 'pd-thumb'} style={{ backgroundImage: 'url(' + url + ')' }} onClick={() => setActiveImage(i)} />
                ))}
              </div>
            )}
          </div>

          {/* Right: choose, buy, then read more */}
          <div>
            <h1 className="pd-title">{product.name}</h1>
            <p className="pd-sub">
              {product.category || 'General'} · Sold by{' '}
              <a href={'/shop/' + product.vendor_id} style={{ fontWeight: 600 }}>{v?.name || 'the shop'}</a>
            </p>
            <button type="button" className="pd-sharebtn" onClick={shareProduct}>↗ {shared ? 'Link copied' : 'Share'}</button>
            <p className="pd-rate">
              {avg ? (
                <a onClick={openReviews} style={{ cursor: 'pointer', color: 'var(--text)' }}>
                  <Stars value={avg} /> <strong>{avg.toFixed(1)}</strong> ({reviews.length} review{reviews.length === 1 ? '' : 's'})
                </a>
              ) : (
                <a onClick={openReviews} style={{ cursor: 'pointer', color: 'var(--text-muted)' }}>
                  {reviews.length === 0 ? 'No reviews yet' : reviews.length + ' review' + (reviews.length === 1 ? '' : 's') + ' · rated after 3 reviews'}
                </a>
              )}
            </p>

            <div className="pd-price">
              {showFrom && <span className="text-muted" style={{ fontSize: 13 }}>From</span>}
              <strong>{money(shownPrice)}</strong>
              {hasDiscount && <s>{money(product.price)}</s>}
              {percentOff > 0 && <span className="pd-off">{percentOff}% OFF</span>}
            </div>

            {colorList.length > 0 && (
              <>
                <div className="pd-label">Colour{selColor ? <span> · {selColor}</span> : null}</div>
                <div className="pd-swatches">
                  {colorList.map((c) => {
                    const available = variants.some((o) => o.color === c && Number(o.stock) > 0 && (!selSize || (o.size || '') === selSize))
                    const hex = swatchFor(c)
                    if (!hex) {
                      return (
                        <button
                          key={c}
                          type="button"
                          className={'pd-size' + (selColor === c ? ' on' : '') + (available ? '' : ' pd-gone')}
                          style={available ? undefined : { textDecoration: 'line-through' }}
                          onClick={() => { setSelColor(c); setQty(1) }}
                        >
                          {c}
                        </button>
                      )
                    }
                    return (
                      <button
                        key={c}
                        type="button"
                        aria-label={c}
                        title={c}
                        className={'pd-swatch' + (selColor === c ? ' on' : '') + (available ? '' : ' pd-gone')}
                        style={{ background: hex }}
                        onClick={() => { setSelColor(c); setQty(1) }}
                      />
                    )
                  })}
                </div>
              </>
            )}

            {sizeList.length > 0 && (
              <>
                <div className="pd-label">Select Size{selSize ? <span> · {selSize}</span> : null}</div>
                <div className="pd-sizes">
                  {sizeList.map((s) => {
                    const available = variants.some((o) => o.size === s && Number(o.stock) > 0 && (!selColor || (o.color || '') === selColor))
                    return (
                      <button
                        key={s}
                        type="button"
                        className={'pd-size' + (selSize === s ? ' on' : '') + (available ? '' : ' pd-gone')}
                        style={available ? undefined : { textDecoration: 'line-through' }}
                        onClick={() => { setSelSize(s); setQty(1) }}
                      >
                        {s}
                      </button>
                    )
                  })}
                </div>
              </>
            )}
            {selectionComplete && hasOptions && !chosen && (
              <p style={{ color: 'var(--danger)', fontSize: 13, margin: '10px 0 0' }}>That combination isn't available.</p>
            )}

            <div className="pd-actions">
              <div className="pd-qty">
                <button disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
                <span>{qty}</span>
                <button disabled={qty >= stock} onClick={() => setQty(qty + 1)}>+</button>
              </div>
              <button className="pd-add" onClick={() => addToCart(effectivePrice, stock, chosen)} disabled={needsChoice || stock <= 0}>
                <Icon name="bag" size={20} />
                {needsChoice ? 'Choose options' : stock <= 0 ? 'Out of stock' : 'Add to Cart'}
              </button>
            </div>
            <button className="pd-buy" onClick={() => buyNow(effectivePrice, stock, chosen)} disabled={needsChoice || stock <= 0}>
              Buy Now <span style={{ fontSize: 20 }}>›</span>
            </button>
            <p className="pd-safe">🛡️ Paid securely online. DUZA keeps your payment safe until you confirm your order.</p>

            <div className="pd-acc">
              {panels.map((p) => (
                <div key={p.key} className={openPanel === p.key ? 'pd-acc-row open' : 'pd-acc-row'}>
                  <button className="pd-acc-head" onClick={() => setOpenPanel(openPanel === p.key ? '' : p.key)}>
                    <span className="ico"><Icon name={p.icon} /></span>
                    {p.title}
                    <span className="chev"><Icon name="chev" size={18} /></span>
                  </button>
                  {openPanel === p.key && <div className="pd-acc-body">{p.body}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Reviews */}
        <section id="reviews" className="pd-section" style={{ scrollMarginTop: 90 }}>
          <div className="pd-head"><h2>Reviews</h2></div>
          {avg && <p style={{ margin: '0 0 12px' }}><Stars value={avg} /> <strong>{avg.toFixed(1)}</strong> from {reviews.length} reviews</p>}
          {reviews.length === 0 && <p className="text-muted">No reviews yet.</p>}
          {reviews.map((r) => (
            <div key={r.id} className="card" style={{ marginBottom: 10, padding: '12px 16px' }}>
              <Stars value={r.rating} />
              <p style={{ fontSize: 14, margin: '4px 0' }}>{r.comment}</p>
              {r.vendor_reply && (
                <div style={{ background: 'var(--tint)', padding: 10, borderRadius: 12, marginTop: 6, fontSize: 13 }}>
                  <strong style={{ color: 'var(--ink)' }}>Shop reply:</strong> {r.vendor_reply}
                </div>
              )}
            </div>
          ))}

          <div style={{ marginTop: 16, maxWidth: 520 }}>
            {reviewSent ? (
              <p style={{ color: 'var(--success)' }}>Thanks for your review!</p>
            ) : reviewGate === 'ok' ? (
              <>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Your rating</label>
                <select className="input" value={rating} onChange={(e) => setRating(Number(e.target.value))} style={{ width: 140 }}>
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)}</option>)}
                </select>
                <textarea className="input" rows={3} placeholder="Share your experience with this product..." value={comment} onChange={(e) => setComment(e.target.value)} />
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
        </section>

        {/* Related products */}
        {related.length > 0 && (
          <section className="pd-section">
            <div className="pd-head">
              <h2>Related Products</h2>
              <a href={'/shop/' + product.vendor_id}>See All →</a>
            </div>
            <div className="pd-cards">
              {related.map((p) => {
                const first = p.images ? p.images.split(',').filter(Boolean)[0] : null
                const disc = p.discount_price && Number(p.discount_price) < Number(p.price)
                return (
                  <a key={p.id} href={'/product/' + p.id} className="pd-card">
                    <div className="pd-card-img" style={first ? { backgroundImage: 'url(' + first + ')' } : undefined}>{!first && '🛍️'}</div>
                    <h4>{p.name}</h4>
                    <p>{p.category || v?.name || 'Product'}</p>
                    <div className="pd-card-foot">
                      <strong>{money(disc ? p.discount_price : p.price)}</strong>
                      <span className="pd-plus">+</span>
                    </div>
                  </a>
                )
              })}
            </div>
          </section>
        )}

        {toast && (
          <div key={toast} className={'dz-toast' + (toastGood ? '' : ' warn')}>
            <span className="dz-toast-icon">{toastGood ? '✓' : '!'}</span>
            <div className="dz-toast-text">
              <strong>{toastGood ? 'Added to cart' : 'Please check'}</strong>
              <span>{toast.replace(/^(✅|⚠️)\s*/, '').replace(/ added to cart$/, '')}</span>
            </div>
            {toastGood && <a href="/cart">View cart</a>}
          </div>
        )}
      </div>
    </div>
  )
}
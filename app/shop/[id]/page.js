'use client'
import { useState, useEffect, useMemo } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '../../../lib/supabaseClient'
import { estimateRange } from '../../deliveryEstimate'
import { resolveTheme, buildUi, fonts } from '../../storeTheme'
import PageLoader from '../../PageLoader'
import { playSound } from '../../sounds'

const vendorColumns =
  'id, name, description, logo_url, banner_url, business_category, university, service_locations, serves_all_locations, opening_hours, instagram_url, tiktok_url, whatsapp_number, offers_delivery, offers_pickup, delivery_fee, delivery_fee_mode, delivery_days_min, delivery_days_max, subscription_expires_at, theme'

function money(value) {
  return '₦' + Number(value || 0).toLocaleString()
}

function socialLink(value, kind) {
  const v = String(value || '').trim()
  if (!v) return ''
  if (/^https?:\/\//i.test(v)) return v
  if (v.startsWith('@')) return (kind === 'tiktok' ? 'https://www.tiktok.com/@' : 'https://instagram.com/') + v.slice(1)
  return 'https://' + v
}

function whatsappLink(number) {
  let digits = String(number || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('0')) digits = '234' + digits.slice(1)
  return 'https://wa.me/' + digits
}

const css = `
.sf { min-height: 100vh; background: var(--bg); color: var(--txt); }
.sf * { box-sizing: border-box; }
.sf a { color: inherit; }
.sf-announce { text-align: center; padding: 9px 14px; font-size: 14px; font-weight: 600; background: var(--a); color: var(--ona); }
.sf-wrap { max-width: 1120px; margin: 0 auto; padding: 0 12px; }
.sf-back { display: inline-flex; align-items: center; gap: 8px; padding: 10px 2px; font-size: 14px; font-weight: 600; color: var(--head); text-decoration: none; }

/* Every section is a card */
.sf-box { background: var(--card); border: 1px solid var(--bd); border-radius: 24px; box-shadow: 0 10px 28px rgba(15,23,42,0.09); margin-top: 14px; }
.sf-pad { padding: 16px; }

/* Header card */
.sf-top { margin-top: 2px; overflow: hidden; }
.sf-banner { height: 150px; background-size: cover; background-position: center; }
.sf-goldline { height: 5px; background: linear-gradient(90deg, var(--a), #F1D36B 50%, var(--a)); }
.sf-top-body { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 8px 18px; padding: 0 18px 18px; align-items: start; }
.sf-logo { margin-top: -46px; width: 92px; height: 92px; border-radius: 50%; border: 4px solid var(--card); background-color: var(--p); background-size: cover; background-position: center; display: flex; align-items: center; justify-content: center; font-size: 34px; box-shadow: 0 0 0 3px var(--a), 0 8px 20px rgba(0,0,0,0.2); }
.sf-id { padding-top: 10px; min-width: 0; }
.sf-name { margin: 0; font-size: clamp(20px, 5vw, 30px); font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: var(--head); display: flex; align-items: center; gap: 8px; flex-wrap: wrap; line-height: 1.15; }
.sf-badge { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 50%; background: #2E7D32; color: #fff; font-size: 13px; font-weight: 800; }
.sf-tag { margin: 2px 0 0; color: var(--a); font-weight: 600; font-size: 14px; }
.sf-meta { display: flex; align-items: center; gap: 6px 14px; flex-wrap: wrap; margin: 6px 0 2px; font-size: 13px; color: var(--mut); }
.sf-meta strong { color: var(--txt); }
.sf-desc { margin: 6px 0 10px; font-size: 13.5px; line-height: 1.55; color: var(--txt); white-space: pre-line; max-width: 640px; }
.sf-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.sf-chip { display: inline-flex; align-items: center; gap: 5px; padding: 4px 11px; border-radius: 999px; font-size: 12px; font-weight: 600; text-decoration: none; background: var(--bg); border: 1px solid var(--bd); color: var(--txt); }
.sf-actions { display: flex; gap: 8px; padding-top: 10px; }
.sf-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 9px 18px; border-radius: 999px; font-size: 13.5px; font-weight: 600; cursor: pointer; font-family: inherit; text-decoration: none; border: 1.5px solid var(--p); background: transparent; color: var(--head); }
.sf-btn.solid, .sf-btn.on { background: var(--p); color: var(--onp); }
.sf-note { display: flex; gap: 10px; justify-content: space-between; align-items: center; flex-wrap: wrap; padding: 11px 16px; font-size: 14px; border-left: 4px solid var(--a); }

/* The four facts, always on one line */
.sf-stats { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; padding: 10px; overflow-x: auto; scrollbar-width: none; }
.sf-stats::-webkit-scrollbar { display: none; }
.sf-stat { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 3px; padding: 9px 4px; border-radius: 16px; background: var(--bg); min-width: 0; }
.sf-stat .ico { width: 28px; height: 28px; border-radius: 50%; background: var(--p); color: var(--onp); display: flex; align-items: center; justify-content: center; font-size: 14px; }
.sf-stat strong { display: block; max-width: 100%; font-size: 14.5px; font-weight: 800; color: var(--head); line-height: 1.15; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sf-stat span.l { font-size: 10.5px; color: var(--mut); line-height: 1.1; }

/* Categories */
.sf-catbox { padding: 10px 12px; }
.sf-cats { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; }
.sf-cats::-webkit-scrollbar { display: none; }
.sf-cat { flex-shrink: 0; padding: 8px 16px; border-radius: 999px; border: 1.5px solid var(--bd); background: var(--bg); color: var(--txt); font-size: 13px; font-weight: 600; cursor: pointer; font-family: inherit; }
.sf-cat.on { background: var(--p); color: var(--onp); border-color: var(--p); box-shadow: 0 0 0 2px var(--a); }

/* Sections */
.sf-sec-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
.sf-sec-head h2 { margin: 0; font-size: clamp(17px, 3.4vw, 22px); font-weight: 800; color: var(--head); display: flex; align-items: center; gap: 10px; }
.sf-sec-head h2::before { content: ''; width: 5px; height: 22px; border-radius: 3px; background: var(--a); }
.sf-viewall { font-size: 13px; font-weight: 600; color: var(--head); cursor: pointer; background: none; border: none; font-family: inherit; }
.sf-tools { display: flex; gap: 8px; flex: 1; justify-content: flex-end; min-width: 0; }
.sf-input { height: 38px; padding: 0 14px; border-radius: 999px; border: 1.5px solid var(--bd); background: var(--bg); color: var(--txt); font-size: 13.5px; font-family: inherit; min-width: 0; }
.sf-input:focus { outline: none; border-color: var(--p); }

/* Product cards, smaller */
.sf-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.sf-card { display: flex; flex-direction: column; background: var(--card); border: 1px solid var(--bd); border-radius: 18px; overflow: hidden; box-shadow: 0 4px 14px rgba(15,23,42,0.07); transition: transform 0.15s, border-color 0.15s; }
.sf-card:hover { transform: translateY(-2px); border-color: var(--a); }
.sf-img { position: relative; aspect-ratio: 1 / 1; background-color: var(--bg); background-size: cover; background-position: center; display: flex; align-items: center; justify-content: center; font-size: 38px; }
.sf-tagpill { position: absolute; top: 8px; left: 8px; padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 700; background: var(--p); color: var(--onp); }
.sf-tagpill.gold { background: var(--a); color: var(--ona); }
.sf-body { padding: 10px; display: flex; flex-direction: column; gap: 5px; flex: 1; }
.sf-pname { margin: 0; font-size: 12.5px; font-weight: 700; line-height: 1.25; text-transform: uppercase; letter-spacing: 0.2px; }
.sf-pname a { color: var(--head); text-decoration: none; }
.sf-priceline { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.sf-price { font-size: 16px; font-weight: 800; color: var(--price); }
.sf-old { font-size: 11.5px; color: var(--mut); text-decoration: line-through; }
.sf-off { padding: 1px 7px; border-radius: 999px; font-size: 10.5px; font-weight: 700; background: var(--a); color: var(--ona); }
.sf-sub { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 11.5px; color: var(--mut); }
.sf-ok { color: #2E7D32; font-weight: 600; }
.sf-low { color: #b45309; font-weight: 600; }
.sf-out { color: #b91c1c; font-weight: 600; }
.sf-add { margin-top: auto; width: 100%; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 9px; border-radius: 999px; border: none; background: var(--p); color: var(--onp); font-size: 12.5px; font-weight: 600; cursor: pointer; font-family: inherit; text-decoration: none; }
.sf-add:disabled { opacity: 0.5; cursor: not-allowed; }
.sf-empty { text-align: center; padding: 26px; border-radius: 16px; background: var(--bg); color: var(--mut); }
.sf-more { display: flex; margin: 16px auto 0; }

/* Footer: dark green with rounded top */
.sf-foot { margin-top: 26px; background: linear-gradient(135deg, var(--p) 0%, #0a2820 100%); border-top: 4px solid var(--a); border-radius: 26px 26px 0 0; color: #fff; }
.sf-foot-in { max-width: 1120px; margin: 0 auto; padding: 20px 16px 10px; display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
.sf-foot-brand { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.sf-foot-logo { font-size: 22px; font-weight: 800; letter-spacing: 1px; color: var(--a); padding-right: 14px; border-right: 1px solid rgba(255,255,255,0.35); }
.sf-foot strong { display: block; font-size: 15px; }
.sf-foot .t { font-size: 12.5px; opacity: 0.85; }
.sf-foot .sf-btn { border-color: var(--a); color: var(--a); }
.sf-foot-links { max-width: 1120px; margin: 0 auto; padding: 0 16px 14px; font-size: 12px; opacity: 0.85; display: flex; gap: 14px; flex-wrap: wrap; }
.sf-foot-links a { color: inherit; }

@media (max-width: 700px) {
  .sf-banner { height: 118px; }
  .sf-top-body { grid-template-columns: auto minmax(0, 1fr); padding: 0 14px 14px; }
  .sf-logo { width: 76px; height: 76px; margin-top: -38px; font-size: 28px; }
  .sf-actions { grid-column: 1 / -1; padding-top: 4px; }
  .sf-actions .sf-btn { flex: 1; }
  .sf-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .sf-tools { width: 100%; justify-content: stretch; }
  .sf-tools .sf-input:first-child { flex: 1; }
  .sf-foot-logo { border-right: none; padding-right: 0; }
}
`

export default function PublicStore() {
  const params = useParams()
  const router = useRouter()
  const vendorId = parseInt(String(params.id), 10)

  const [vendor, setVendor] = useState(null)
  const [products, setProducts] = useState([])
  const [ratings, setRatings] = useState({})
  const [stats, setStats] = useState(null)
  const [approved, setApproved] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loggedIn, setLoggedIn] = useState(false)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('newest')
  const [visible, setVisible] = useState(12)
  const [toast, setToast] = useState(null)
  const [saved, setSaved] = useState(false)
  const [followers, setFollowers] = useState(0)
  const [shareNote, setShareNote] = useState('')

  useEffect(() => {
    async function load() {
      const { data: userData } = await supabase.auth.getUser()
      setLoggedIn(!!userData?.user)

      const { data: v } = await supabase.from('vendors').select(vendorColumns).eq('id', vendorId).maybeSingle()
      const live = v && v.subscription_expires_at && new Date(v.subscription_expires_at) > new Date()
      if (!v || !live) {
        setLoading(false)
        return
      }
      setVendor(v)

      const [prodRes, reviewRes, statRes, approvedRes] = await Promise.all([
        supabase.from('products').select('*').eq('vendor_id', vendorId).eq('is_active', true).eq('admin_hidden', false).order('id', { ascending: false }),
        supabase.from('reviews').select('product_id, rating').eq('vendor_id', vendorId).limit(3000),
        supabase.from('vendor_public_stats').select('*').eq('vendor_id', vendorId).maybeSingle(),
        supabase.from('vendors').select('is_approved').eq('id', vendorId).maybeSingle()
      ])
      setProducts(prodRes.data || [])

      const map = {}
      for (const r of reviewRes.data || []) {
        const m = map[r.product_id] || (map[r.product_id] = { sum: 0, count: 0 })
        m.sum += Number(r.rating)
        m.count += 1
      }
      setRatings(map)
      setStats(statRes.data || null)
      // Shown only when the database says DUZA approved the shop
      if (!approvedRes.error && approvedRes.data && approvedRes.data.is_approved === true) setApproved(true)

      const { data: count } = await supabase.rpc('shop_followers', { p_vendor: vendorId })
      setFollowers(Number(count || 0))
      if (userData?.user) {
        const { data: row } = await supabase
          .from('shop_follows')
          .select('vendor_id')
          .eq('vendor_id', vendorId)
          .eq('user_id', userData.user.id)
          .maybeSingle()
        setSaved(!!row)
      }
      setLoading(false)
    }
    if (vendorId) load()
    else setLoading(false)
  }, [vendorId])

  const items = useMemo(() => {
    const twoWeeks = 14 * 24 * 60 * 60 * 1000
    return products.map((p) => {
      const hasDiscount = p.discount_price && Number(p.discount_price) < Number(p.price)
      const r = ratings[p.id]
      const enough = r && r.count >= 3
      return {
        ...p,
        effectivePrice: hasDiscount ? Number(p.discount_price) : Number(p.price),
        percentOff: hasDiscount ? Math.round((1 - Number(p.discount_price) / Number(p.price)) * 100) : 0,
        isNew: p.created_at ? Date.now() - new Date(p.created_at).getTime() < twoWeeks : false,
        ratingAvg: enough ? r.sum / r.count : 0,
        ratingCount: r ? r.count : 0,
        firstImage: p.images ? p.images.split(',').filter(Boolean)[0] : null
      }
    })
  }, [products, ratings])

  const categoryList = useMemo(() => {
    const counts = {}
    for (const p of items) if (p.category) counts[p.category] = (counts[p.category] || 0) + 1
    return Object.keys(counts).map((name) => ({ name, count: counts[name] }))
  }, [items])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = items.filter((p) => {
      if (category && p.category !== category) return false
      if (q && !(p.name + ' ' + (p.description || '')).toLowerCase().includes(q)) return false
      return true
    })
    const by = {
      newest: (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0) || b.id - a.id,
      low: (a, b) => a.effectivePrice - b.effectivePrice,
      high: (a, b) => b.effectivePrice - a.effectivePrice,
      rated: (a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount
    }
    return list.sort(by[sort] || by.newest)
  }, [items, search, category, sort])

  function showToast(text, good) {
    setToast({ id: Date.now(), text, good })
    setTimeout(() => setToast(null), 3000)
  }

  function addToCart(p) {
    const cart = JSON.parse(localStorage.getItem('cart') || '[]')
    const existing = cart.find((i) => i.id === p.id && !i.variantId)
    if (existing) {
      if (existing.quantity + 1 > Number(p.stock)) {
        showToast('Only ' + p.stock + ' of ' + p.name + ' in stock', false)
        return
      }
      existing.quantity += 1
    } else {
      cart.push({ id: p.id, name: p.name, price: p.effectivePrice, quantity: 1, vendorId: p.vendor_id, variantId: null, variantLabel: null })
    }
    localStorage.setItem('cart', JSON.stringify(cart))
    playSound('pop')
    showToast(p.name, true)
  }

  function goLogin() {
    sessionStorage.setItem('afterLogin', window.location.pathname)
    router.push('/login')
  }

  async function shareStore() {
    const url = window.location.origin + '/shop/' + vendorId
    try {
      if (navigator.share) {
        await navigator.share({ title: vendor.name + ' on DUZA', text: 'Shop at ' + vendor.name + ' on DUZA', url })
        return
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(url)
      setShareNote('Link copied')
    } catch (e) {
      window.prompt('Copy this link:', url)
    }
    setTimeout(() => setShareNote(''), 2000)
  }

  async function toggleSaved() {
    const { data: userData } = await supabase.auth.getUser()
    if (!userData?.user) {
      goLogin()
      return
    }
    if (saved) {
      await supabase.from('shop_follows').delete().eq('vendor_id', vendorId).eq('user_id', userData.user.id)
      setSaved(false)
      setFollowers((n) => Math.max(0, n - 1))
    } else {
      const { error } = await supabase.from('shop_follows').insert({ vendor_id: vendorId, user_id: userData.user.id })
      if (error) return
      setSaved(true)
      setFollowers((n) => n + 1)
      if ('Notification' in window && Notification.permission === 'default') window.dispatchEvent(new Event('duza-push-open'))
    }
  }

  if (loading) return <PageLoader label="Opening the store" />

  if (!vendor) {
    return (
      <div className="container" style={{ maxWidth: 520 }}>
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 40 }}>🏪</div>
          <p style={{ fontWeight: 700, color: 'var(--ink)', margin: '8px 0 4px' }}>This store isn't available right now</p>
          <p className="text-muted" style={{ marginBottom: 12 }}>It may be waiting for approval, or taking a break.</p>
          <a href={loggedIn ? '/store' : '/login'} className="btn" style={{ display: 'inline-block' }}>
            {loggedIn ? 'Browse the Shop' : 'Log in to DUZA'}
          </a>
        </div>
      </div>
    )
  }

  const theme = resolveTheme(vendor.theme)
  const ui = buildUi(theme)
  const vars = {
    '--p': theme.primary, '--a': theme.accent, '--bg': ui.pageBg, '--txt': ui.text, '--head': ui.heading, '--mut': ui.muted,
    '--bd': ui.border, '--card': ui.cardBg, '--price': ui.price, '--onp': ui.onPrimary, '--ona': ui.onAccent,
    fontFamily: fonts[theme.font].stack
  }

  const featured = items.filter((p) => p.is_featured).slice(0, 8)
  const estimate = vendor.offers_delivery ? estimateRange(vendor.delivery_days_min, vendor.delivery_days_max) : null
  const wa = whatsappLink(vendor.whatsapp_number)
  const ig = socialLink(vendor.instagram_url, 'instagram')
  const tt = socialLink(vendor.tiktok_url, 'tiktok')
  const rating = stats && stats.average_rating ? Number(stats.average_rating) : null
  const reviewCount = stats ? Number(stats.review_count || 0) : 0
  const completedOrders = stats && stats.completed_orders !== null && stats.completed_orders !== undefined ? Number(stats.completed_orders) : null

  function card(p, isFeatured) {
    const out = Number(p.stock) <= 0
    return (
      <div key={(isFeatured ? 'f' : 'a') + p.id} className="sf-card">
        <a href={'/product/' + p.id} className="sf-img" style={p.firstImage ? { backgroundImage: 'url(' + p.firstImage + ')' } : undefined}>
          {!p.firstImage && '🛍️'}
          {isFeatured ? <span className="sf-tagpill gold">⭐ Featured</span> : p.isNew ? <span className="sf-tagpill">New</span> : null}
        </a>
        <div className="sf-body">
          <h3 className="sf-pname"><a href={'/product/' + p.id}>{p.name}</a></h3>
          <div className="sf-priceline">
            <span className="sf-price">{money(p.effectivePrice)}</span>
            {p.percentOff > 0 && <span className="sf-old">{money(p.price)}</span>}
            {p.percentOff > 0 && <span className="sf-off">{p.percentOff}% OFF</span>}
          </div>
          <div className="sf-sub">
            {p.ratingAvg > 0 && <span>★ {p.ratingAvg.toFixed(1)} ({p.ratingCount})</span>}
            {out ? <span className="sf-out">Out of stock</span> : Number(p.stock) <= 5 ? <span className="sf-low">Only {p.stock} left</span> : <span className="sf-ok">● In stock</span>}
          </div>
          {p.has_variants && !out ? (
            <a href={'/product/' + p.id} className="sf-add">Choose options</a>
          ) : (
            <button className="sf-add" onClick={() => addToCart(p)} disabled={out}>
              {out ? 'Out of stock' : '🛒 Add to Cart'}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="sf shop-themed" style={vars}>
      <style>{css}</style>

      {theme.announcement && <div className="sf-announce">{theme.announcement}</div>}

      <div className="sf-wrap">
        <a href="/store" className="sf-back">← Back to marketplace</a>

        {/* Header card */}
        <section className="sf-box sf-top">
          <div
            className="sf-banner"
            style={{
              backgroundImage: vendor.banner_url
                ? 'url(' + vendor.banner_url + ')'
                : 'linear-gradient(135deg, ' + theme.primary + ' 0%, ' + theme.primary + ' 55%, ' + theme.accent + ' 170%)'
            }}
          />
          <div className="sf-goldline" />
          <div className="sf-top-body">
            <div className="sf-logo" style={vendor.logo_url ? { backgroundImage: 'url(' + vendor.logo_url + ')' } : undefined}>
              {!vendor.logo_url && '🏪'}
            </div>

            <div className="sf-id">
              <h1 className="sf-name">
                {vendor.name}
                {approved && <span className="sf-badge" title="Approved by DUZA" aria-label="Approved by DUZA">✓</span>}
              </h1>
              {theme.tagline && <p className="sf-tag">{theme.tagline}</p>}
              <div className="sf-meta">
                {theme.showRating && (
                  <span>
                    {rating ? (
                      <>⭐ <strong>{rating.toFixed(1)}</strong> ({reviewCount} review{reviewCount === 1 ? '' : 's'})</>
                    ) : (
                      <>New shop · rated after 3 reviews</>
                    )}
                  </span>
                )}
                {vendor.university && <span>📍 {vendor.university}</span>}
                {vendor.business_category && <span>🏷️ {vendor.business_category}</span>}
              </div>
              {vendor.description && <p className="sf-desc">{vendor.description}</p>}
              <div className="sf-chips">
                {vendor.offers_pickup && <span className="sf-chip">🏪 Pickup</span>}
                {vendor.offers_delivery && <span className="sf-chip">🛵 Delivery{estimate ? ' · ' + estimate : ''}</span>}
                {theme.showHours && vendor.opening_hours && <span className="sf-chip">🕒 {vendor.opening_hours}</span>}
                {theme.showSocials && wa && <a className="sf-chip" href={wa} target="_blank" rel="noreferrer">💬 WhatsApp</a>}
                {theme.showSocials && ig && <a className="sf-chip" href={ig} target="_blank" rel="noreferrer">📸 Instagram</a>}
                {theme.showSocials && tt && <a className="sf-chip" href={tt} target="_blank" rel="noreferrer">🎵 TikTok</a>}
              </div>
            </div>

            <div className="sf-actions">
              <button className="sf-btn" onClick={shareStore}>↗ {shareNote || 'Share Store'}</button>
              <button className={'sf-btn' + (saved ? ' on' : '')} onClick={toggleSaved}>
                {saved ? '♥ Following' : '♡ Follow'}
              </button>
            </div>
          </div>
        </section>

        {!loggedIn && (
          <section className="sf-box sf-note">
            <span>Browse freely. Log in or sign up when you are ready to order from {vendor.name}.</span>
            <button className="sf-btn solid" style={{ padding: '7px 16px', fontSize: 13 }} onClick={goLogin}>Log in / Sign up</button>
          </section>
        )}

        {/* The facts, on one line */}
        <section className="sf-box sf-stats">
          <div className="sf-stat"><div className="ico">📦</div><strong>{items.length}</strong><span className="l">Product{items.length === 1 ? '' : 's'}</span></div>
          <div className="sf-stat"><div className="ico">⭐</div><strong>{rating ? rating.toFixed(1) : 'New'}</strong><span className="l">{rating ? 'Rating' : 'Not rated'}</span></div>
          {vendor.university && <div className="sf-stat"><div className="ico">📍</div><strong>{vendor.university}</strong><span className="l">Location</span></div>}
          {completedOrders !== null && <div className="sf-stat"><div className="ico">✅</div><strong>{completedOrders}</strong><span className="l">Completed</span></div>}
          {followers > 0 && <div className="sf-stat"><div className="ico">♥</div><strong>{followers}</strong><span className="l">Follower{followers === 1 ? '' : 's'}</span></div>}
        </section>

        {categoryList.length > 0 && (
          <section className="sf-box sf-catbox">
            <div className="sf-cats">
              <button className={'sf-cat' + (!category ? ' on' : '')} onClick={() => { setCategory(''); setVisible(12) }}>All Products</button>
              {categoryList.map((c) => (
                <button key={c.name} className={'sf-cat' + (category === c.name ? ' on' : '')} onClick={() => { setCategory(c.name); setVisible(12) }}>
                  {c.name} ({c.count})
                </button>
              ))}
            </div>
          </section>
        )}

        {featured.length > 0 && !search && !category && (
          <section className="sf-box sf-pad">
            <div className="sf-sec-head">
              <h2>Featured Products</h2>
              <button className="sf-viewall" onClick={() => document.getElementById('sf-all')?.scrollIntoView({ behavior: 'smooth' })}>View All →</button>
            </div>
            <div className="sf-grid">{featured.map((p) => card(p, true))}</div>
          </section>
        )}

        <section className="sf-box sf-pad" id="sf-all" style={{ scrollMarginTop: 70 }}>
          <div className="sf-sec-head">
            <h2>All Products</h2>
            <div className="sf-tools">
              <input
                className="sf-input"
                style={{ flex: 1, maxWidth: 300 }}
                placeholder={'Search in ' + vendor.name + '...'}
                value={search}
                onChange={(e) => { setSearch(e.target.value); setVisible(12) }}
              />
              <select className="sf-input" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort products">
                <option value="newest">Newest</option>
                <option value="low">Price: low to high</option>
                <option value="high">Price: high to low</option>
                <option value="rated">Top rated</option>
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="sf-empty">{items.length === 0 ? 'This shop has no products yet.' : 'Nothing matches your search.'}</div>
          ) : (
            <>
              <div className="sf-grid">{filtered.slice(0, visible).map((p) => card(p, false))}</div>
              {filtered.length > visible && (
                <button className="sf-btn sf-more" onClick={() => setVisible(visible + 12)}>
                  Show more ({filtered.length - visible} left)
                </button>
              )}
            </>
          )}
        </section>
      </div>

      <footer className="sf-foot">
        <div className="sf-foot-in">
          <div className="sf-foot-brand">
            <span className="sf-foot-logo">DUZA</span>
            <div>
              <strong>{vendor.name}</strong>
              <span className="t">Shop smart, shop {vendor.name}!{vendor.university ? ' · ' + vendor.university : ''}</span>
            </div>
          </div>
          <a href="/store" className="sf-btn">Back to Marketplace →</a>
        </div>
        <div className="sf-foot-links">
          <a href="/legal">Terms &amp; Policies</a>
          <span>© 2026 DUZA</span>
        </div>
      </footer>

      {toast && (
        <div key={toast.id} className={'dz-toast' + (toast.good ? '' : ' warn')}>
          <span className="dz-toast-icon">{toast.good ? '✓' : '!'}</span>
          <div className="dz-toast-text">
            <strong>{toast.good ? 'Added to cart' : 'Please check'}</strong>
            <span>{toast.text}</span>
          </div>
          {toast.good && <a href="/cart">View cart</a>}
        </div>
      )}
    </div>
  )
}
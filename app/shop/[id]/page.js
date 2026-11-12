'use client'
import { useState, useEffect } from 'react'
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

export default function PublicStore() {
  const params = useParams()
  const router = useRouter()
  const vendorId = parseInt(String(params.id), 10)

  const [vendor, setVendor] = useState(null)
  const [products, setProducts] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loggedIn, setLoggedIn] = useState(false)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [toast, setToast] = useState('')
  const [copied, setCopied] = useState(false)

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

      const { data: rows } = await supabase
        .from('products')
        .select('*')
        .eq('vendor_id', vendorId)
        .eq('is_active', true)
        .eq('admin_hidden', false)
        .order('id', { ascending: false })

      const twoWeeks = 14 * 24 * 60 * 60 * 1000
      setProducts(
        (rows || []).map((p) => {
          const hasDiscount = p.discount_price && Number(p.discount_price) < Number(p.price)
          return {
            ...p,
            effectivePrice: hasDiscount ? Number(p.discount_price) : Number(p.price),
            percentOff: hasDiscount ? Math.round((1 - Number(p.discount_price) / Number(p.price)) * 100) : 0,
            isNew: p.created_at ? Date.now() - new Date(p.created_at).getTime() < twoWeeks : false
          }
        })
      )

      const { data: statRow } = await supabase
        .from('vendor_public_stats')
        .select('*')
        .eq('vendor_id', vendorId)
        .maybeSingle()
      setStats(statRow || null)
      setLoading(false)
    }
    if (vendorId) {
      load()
    } else {
      setLoading(false)
    }
  }, [vendorId])

  function showToast(text) {
    setToast(text)
    setTimeout(() => setToast(''), 3000)
  }

  function addToCart(p) {
    const cart = JSON.parse(localStorage.getItem('cart') || '[]')
    const existing = cart.find((i) => i.id === p.id)
    if (existing) {
      if (existing.quantity + 1 > Number(p.stock)) {
        showToast('⚠️ Only ' + p.stock + ' of this in stock')
        return
      }
      existing.quantity += 1
    } else {
      cart.push({ id: p.id, name: p.name, price: p.effectivePrice, quantity: 1, vendorId: p.vendor_id })
    }
    localStorage.setItem('cart', JSON.stringify(cart))
    playSound('pop')
    showToast('✅ ' + p.name + ' added to cart')
  }

  function goLogin() {
    sessionStorage.setItem('afterLogin', window.location.pathname)
    router.push('/login')
  }

  async function copyLink() {
    const link = window.location.href
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (e) {
      window.prompt('Copy this link:', link)
    }
  }

  if (loading) {
  return <PageLoader label="Opening the store" />
  }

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
  const solid = {
    background: theme.accent,
    color: ui.onAccent,
    border: 'none',
    borderRadius: ui.radius,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    textDecoration: 'none',
    display: 'inline-block'
  }
  const outline = {
    background: 'transparent',
    color: ui.text,
    border: '1.5px solid ' + ui.border,
    borderRadius: ui.radius,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    textDecoration: 'none',
    display: 'inline-block'
  }
  const cardStyle = { background: ui.cardBg, border: '1px solid ' + ui.border, borderRadius: 14 }

  const categories = [...new Set(products.map((p) => p.category).filter(Boolean))]
  const q = search.trim().toLowerCase()
  const visible = products
    .filter((p) => {
      if (category && p.category !== category) return false
      if (q && !(p.name + ' ' + (p.description || '')).toLowerCase().includes(q)) return false
      return true
    })
    .sort((a, b) => Number(!!b.is_featured) - Number(!!a.is_featured))

  const estimate = vendor.offers_delivery ? estimateRange(vendor.delivery_days_min, vendor.delivery_days_max) : null
  const deliveryParts = []
  if (vendor.offers_pickup) deliveryParts.push('Pickup (free)')
  if (vendor.offers_delivery) {
    deliveryParts.push(
      'Delivery (fee set per product)'
    )
  }
  const extraLocations = vendor.service_locations || []
  const wa = whatsappLink(vendor.whatsapp_number)
  const ig = socialLink(vendor.instagram_url, 'instagram')
  const tt = socialLink(vendor.tiktok_url, 'tiktok')
  const hasSocials = wa || ig || tt

  return (
    <div style={{ background: ui.pageBg, color: ui.text, fontFamily: fonts[theme.font].stack, minHeight: '100vh' }}>
      {theme.announcement && (
        <div style={{ background: theme.accent, color: ui.onAccent, textAlign: 'center', padding: '9px 14px', fontSize: 14, fontWeight: 600 }}>
          {theme.announcement}
        </div>
      )}

      <div style={{
        height: 190,
        background: vendor.banner_url
          ? 'url(' + vendor.banner_url + ') center/cover no-repeat'
          : 'linear-gradient(135deg, ' + theme.primary + ' 0%, ' + theme.primary + ' 55%, ' + theme.accent + ' 150%)'
      }} />

      <div className="container" style={{ marginTop: -56 }}>
        <div style={{ ...cardStyle, padding: 22 }}>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <div style={{
              width: 88,
              height: 88,
              borderRadius: '50%',
              border: '4px solid ' + ui.cardBg,
              boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
              flexShrink: 0,
              background: vendor.logo_url ? 'url(' + vendor.logo_url + ') center/cover no-repeat' : theme.primary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 36
            }}>
              {!vendor.logo_url && '🏪'}
            </div>

            <div style={{ flex: 1, minWidth: 220 }}>
              <h1 style={{ color: ui.heading, margin: '0 0 2px', fontSize: 'clamp(24px, 4vw, 32px)' }}>{vendor.name}</h1>
              {theme.tagline && <p style={{ margin: '0 0 6px', color: theme.accent, fontWeight: 600 }}>{theme.tagline}</p>}
              <p style={{ fontSize: 14, margin: '0 0 8px', color: ui.muted }}>
                {vendor.business_category || 'Local shop'}
                {theme.showRating && stats && (
                  stats.average_rating
                    ? <> · <span style={{ color: theme.accent }}>★</span> {Number(stats.average_rating).toFixed(1)} ({stats.review_count} reviews)</>
                    : <> · New shop, rated after 3 reviews</>
                )}
                {stats && stats.completed_orders !== null && stats.completed_orders !== undefined && (
                  <> · ✅ {stats.completed_orders} completed order{stats.completed_orders === 1 ? '' : 's'}</>
                )}
              </p>
              {vendor.description && <p style={{ margin: '0 0 10px', whiteSpace: 'pre-line' }}>{vendor.description}</p>}

              <div style={{ fontSize: 14, display: 'grid', gap: 4, color: ui.muted }}>
                {vendor.university && <span>📍 {vendor.university}</span>}
                {vendor.serves_all_locations ? (
                  <span>🌍 Delivers to all locations</span>
                ) : (
                  extraLocations.length > 0 && <span>🚚 Also delivers to: {extraLocations.join(', ')}</span>
                )}
                {theme.showHours && vendor.opening_hours && <span>🕒 {vendor.opening_hours}</span>}
                {deliveryParts.length > 0 && <span>🛵 {deliveryParts.join(' · ')}</span>}
                {estimate && <span>📅 Estimated delivery: {estimate}</span>}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {theme.showSocials && wa && <a href={wa} target="_blank" rel="noreferrer" style={{ ...solid, padding: '10px 14px', fontSize: 14 }}>💬 WhatsApp</a>}
              {theme.showSocials && ig && <a href={ig} target="_blank" rel="noreferrer" style={{ ...outline, padding: '10px 14px', fontSize: 14 }}>Instagram</a>}
              {theme.showSocials && tt && <a href={tt} target="_blank" rel="noreferrer" style={{ ...outline, padding: '10px 14px', fontSize: 14 }}>TikTok</a>}
              <button onClick={copyLink} style={{ ...outline, padding: '10px 14px', fontSize: 14 }}>
                {copied ? '✅ Copied' : '🔗 Share'}
              </button>
            </div>
          </div>
        </div>

        {!loggedIn && (
          <div style={{ ...cardStyle, marginTop: 16, padding: 16, borderLeft: '4px solid ' + theme.accent, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span>Log in or sign up to order from {vendor.name}. We'll bring you straight back here.</span>
            <button onClick={goLogin} style={{ ...solid, padding: '8px 16px', fontSize: 14 }}>Log in / Sign up</button>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '24px 0 14px' }}>
          <input
            className="input"
            style={{ marginBottom: 0, flex: 1, minWidth: 200, background: ui.cardBg, color: ui.text, borderColor: ui.border }}
            placeholder={'Search in ' + vendor.name + '...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {categories.length > 1 && (
            <select
              className="input"
              style={{ marginBottom: 0, width: 200, background: ui.cardBg, color: ui.text, borderColor: ui.border }}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
        </div>

        {visible.length === 0 && (
          <div style={{ ...cardStyle, textAlign: 'center', padding: 30 }}>
            <p style={{ margin: 0, color: ui.muted }}>
              {products.length === 0 ? 'This shop has no products yet.' : 'Nothing matches your search.'}
            </p>
          </div>
        )}

        <div className="shop-grid" style={{ '--cols': theme.columns, paddingBottom: 40 }}>
          {visible.map((p) => {
            const first = p.images ? p.images.split(',').filter(Boolean)[0] : null
            const out = Number(p.stock) <= 0
            return (
              <div key={p.id} style={{ ...cardStyle, padding: 14, display: 'flex', flexDirection: 'column' }}>
                <a href={'/product/' + p.id} className="img-zoom" style={{ position: 'relative', display: 'block', marginBottom: 10 }}>
                  <div style={{
                    height: 150,
                    borderRadius: 8,
                    background: first ? 'url(' + first + ') center/cover no-repeat' : ui.border,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 40
                  }}>
                    {!first && '🛍️'}
                  </div>
                  <div style={{ position: 'absolute', top: 8, left: 8, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {p.is_featured && <span style={{ background: theme.primary, color: ui.onPrimary, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999 }}>⭐ Featured</span>}
                    {p.percentOff > 0 && <span style={{ background: theme.accent, color: ui.onAccent, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999 }}>{p.percentOff}% OFF</span>}
                    {p.isNew && <span style={{ background: theme.primary, color: ui.onPrimary, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999 }}>New</span>}
                  </div>
                </a>
                <h3 style={{ fontSize: 15, marginBottom: 6 }}>
                  <a href={'/product/' + p.id} style={{ color: ui.text }}>{p.name}</a>
                </h3>
                <p style={{ margin: '0 0 12px' }}>
                  <strong style={{ fontSize: 18, color: ui.price }}>{money(p.effectivePrice)}</strong>
                  {p.percentOff > 0 && (
                    <span style={{ textDecoration: 'line-through', color: ui.muted, fontSize: 13, marginLeft: 8 }}>
                      {money(p.price)}
                    </span>
                  )}
                </p>
                {p.has_variants && !out ? (
                  <a
                    href={'/product/' + p.id}
                    style={{ ...solid, width: '100%', marginTop: 'auto', padding: '10px 14px', fontSize: 14, textAlign: 'center', boxSizing: 'border-box' }}
                  >
                    Choose options
                  </a>
                ) : (
                  <button
                    onClick={() => addToCart(p)}
                    disabled={out}
                    style={{ ...solid, width: '100%', marginTop: 'auto', padding: '10px 14px', fontSize: 14, opacity: out ? 0.5 : 1, cursor: out ? 'not-allowed' : 'pointer' }}
                  >
                    {out ? 'Out of stock' : '🛒 Add to Cart'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {toast && (
        <div className="toast-top">
          <span>{toast}</span>
          {toast.startsWith('✅') && <a href="/cart">View cart →</a>}
        </div>
      )}
    </div>
  )
}
'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { categoryList } from '../categories'
import { locationMatches, findLocation, stateEntryOf } from '../locations'
import { LAUNCH_LOCATIONS, isLaunchOpen } from '../launch'

const heroSlides = [
  { eyebrow: 'New Arrivals', title: 'Step into style', text: 'Fresh drops. Better prices. Just for you.', category: 'Fashion', art: '👟🧢' },
  { eyebrow: 'Tech Deals', title: 'Upgrade your gadgets', text: 'Phones, laptops and accessories from trusted vendors.', category: 'Electronics', art: '💻🎧' },
  { eyebrow: 'Fresh and Tasty', title: 'Eats near you', text: 'Snacks and meals from local kitchens.', category: 'Food', art: '🍔🥤' },
  { eyebrow: 'Glow Up', title: 'Beauty you will love', text: 'Skincare and makeup from local shops.', category: 'Beauty', art: '💄🧴' }
]

const banners = [
  { title: 'Tech for a Smarter You', text: 'Upgrade your gadgets and stay ahead.', category: 'Electronics', art: '💻🎧', theme: 'green' },
  { title: 'Fashion That Fits You', text: 'Trendy styles for every occasion.', category: 'Fashion', art: '👕👟', theme: 'gold' },
  { title: 'Play. Compete. Win.', text: 'Consoles, controllers and games.', category: 'Gaming', art: '🎮🕹️', theme: 'green' },
  { title: 'Fresh and Tasty', text: 'Snacks and meals from local kitchens.', category: 'Food', art: '🍔🍟', theme: 'gold' },
  { title: 'Phones and More', text: 'Phones, tablets and chargers.', category: 'Phones & Tablets', art: '📱🔌', theme: 'green' },
  { title: 'Glow Up', text: 'Beauty and skincare you will love.', category: 'Beauty', art: '💄🧴', theme: 'gold' },
  { title: 'Make Home Yours', text: 'Little upgrades for your space.', category: 'Home & Living', art: '🛋️🪴', theme: 'green' },
  { title: 'Study Smarter', text: 'Books and school supplies.', category: 'Books', art: '📚✏️', theme: 'gold' }
]
const slotA = banners.filter((_, i) => i % 2 === 0)
const slotB = banners.filter((_, i) => i % 2 === 1)
const SLOT_HEIGHT = 200

function money(value) {
  return '₦' + Number(value).toLocaleString()
}

function ProductImage({ product, height = 150 }) {
  const images = product.images ? product.images.split(',').filter(Boolean) : []
  const first = images[0]
  return (
    <div style={{
      height,
      borderRadius: 8,
      background: first ? `url(${first}) center/cover no-repeat` : 'var(--tint)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 40
    }}>
      {!first && '🛍️'}
    </div>
  )
}

function Heart({ liked }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill={liked ? '#e0475b' : 'none'} stroke={liked ? '#e0475b' : '#0f3d2e'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  )
}

function ProductCard({ p, onAdd, liked, onLike }) {
  const out = Number(p.stock) <= 0
  return (
    <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ position: 'relative', marginBottom: 10 }}>
        <a href={'/product/' + p.id} className="img-zoom" style={{ position: 'relative', display: 'block' }}>
          <ProductImage product={p} />
          <div style={{ position: 'absolute', top: 8, left: 8, display: 'flex', gap: 4, flexWrap: 'wrap', maxWidth: '70%' }}>
            {p.isPromoted && <span className="badge badge-orange">⭐ Sponsored</span>}
            {p.percentOff > 0 && <span className="badge badge-orange">{p.percentOff}% OFF</span>}
            {p.isNew && <span className="badge badge-green">New</span>}
          </div>
        </a>
        <button
          type="button"
          className={liked ? 'heart-btn liked' : 'heart-btn'}
          aria-label={liked ? 'Remove from wishlist' : 'Add to wishlist'}
          onClick={() => onLike(p)}
        >
          <Heart liked={liked} />
        </button>
      </div>

      <h3 style={{ fontSize: 15, marginBottom: 4 }}>
        <a href={'/product/' + p.id} style={{ color: 'var(--text)' }}>{p.name}</a>
      </h3>
      <p className="text-muted" style={{ fontSize: 12, margin: '0 0 6px' }}>
        <a href={'/shop/' + p.vendor_id} style={{ color: 'inherit' }}>{p.shopName}</a>
        {p.location ? ' · ' + p.location : ''}
      </p>

      <p style={{ fontSize: 13, margin: '0 0 6px' }}>
        {p.rating ? (
          <>
            <span style={{ color: '#d4a62a' }}>★</span> {p.rating.toFixed(1)}{' '}
            <span className="text-muted">({p.reviewCount})</span>
          </>
        ) : (
          <span className="text-muted">No reviews yet</span>
        )}
      </p>

      <p style={{ margin: '0 0 12px' }}>
        <strong style={{ fontSize: 18, color: 'var(--primary)' }}>{money(p.effectivePrice)}</strong>
        {p.percentOff > 0 && (
          <span style={{ textDecoration: 'line-through', color: 'var(--text-muted)', fontSize: 13, marginLeft: 8 }}>
            {money(p.price)}
          </span>
        )}
      </p>

      {p.has_variants && !out ? (
        <a href={'/product/' + p.id} className="btn" style={{ width: '100%', marginTop: 'auto', textAlign: 'center', display: 'block', boxSizing: 'border-box' }}>
          Choose options
        </a>
      ) : (
        <button
          onClick={() => onAdd(p)}
          disabled={out}
          className="btn"
          style={{ width: '100%', marginTop: 'auto', opacity: out ? 0.5 : 1, cursor: out ? 'not-allowed' : 'pointer' }}
        >
          {out ? 'Out of stock' : '🛒 Add to Cart'}
        </button>
      )}
    </div>
  )
}

function HeroCarousel({ slides, onShop }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = slides.length

  useEffect(() => {
    if (paused || count < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), 5200)
    return () => clearInterval(timer)
  }, [paused, count])

  return (
    <div className="hero-carousel" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="hero-track" style={{ transform: 'translateX(-' + index * 100 + '%)' }}>
        {slides.map((s) => (
          <div className="hero-slide" key={s.title}>
            <div className="hero-copy">
              <h2>{s.eyebrow}<br /><span>{s.title}</span></h2>
              <p>{s.text}</p>
              <button className="btn" onClick={() => onShop(s.category)}>Shop Now →</button>
            </div>
            <div className="hero-art">{s.art}</div>
          </div>
        ))}
      </div>
      <button className="hero-arrow left" aria-label="Previous slide" onClick={() => setIndex((index - 1 + count) % count)}>‹</button>
      <button className="hero-arrow right" aria-label="Next slide" onClick={() => setIndex((index + 1) % count)}>›</button>
      <div className="hero-dots">
        {slides.map((s, i) => (
          <span key={s.title} className={i === index ? 'on' : undefined} onClick={() => setIndex(i)} />
        ))}
      </div>
    </div>
  )
}

function BannerSlot({ items, onShop, delay = 0 }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = items.length

  useEffect(() => {
    if (paused || count < 3) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), 4200 + delay)
    return () => clearInterval(timer)
  }, [paused, count, delay])

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      style={{ position: 'relative', height: SLOT_HEIGHT, borderRadius: 16, overflow: 'hidden' }}
    >
      {items.map((b, i) => {
        const pos = (i - index + count) % count
        const y = pos === 0 ? 0 : pos === count - 1 ? -100 : 100
        const green = b.theme === 'green'
        return (
          <div
            key={b.title}
            style={{
              position: 'absolute',
              inset: 0,
              padding: 28,
              overflow: 'hidden',
              background: green ? 'linear-gradient(160deg, #0b3a2c 0%, #082a20 100%)' : 'linear-gradient(180deg, #e0b73f 0%, #c99a1f 100%)',
              color: green ? 'white' : '#082a20',
              transform: 'translateY(' + y + '%)',
              transition: pos === 0 || pos === count - 1 ? 'transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)' : 'none'
            }}
          >
            <h3 style={{ color: green ? 'white' : '#082a20', fontSize: 24, marginBottom: 6 }}>{b.title}</h3>
            <p style={{ color: green ? '#cfe3d9' : '#082a20', fontSize: 14, marginBottom: 16, maxWidth: 230 }}>{b.text}</p>
            {green ? (
              <button onClick={() => onShop(b.category)} className="btn" style={{ padding: '10px 16px', fontSize: 14 }}>
                Shop {b.category} →
              </button>
            ) : (
              <button
                onClick={() => onShop(b.category)}
                style={{ background: '#082a20', color: 'white', border: 'none', borderRadius: 10, padding: '10px 16px', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}
              >
                Shop {b.category} →
              </button>
            )}
            <span style={{ position: 'absolute', right: 16, bottom: 10, fontSize: 56 }}>{b.art}</span>
          </div>
        )
      })}

      <div style={{
        position: 'absolute',
        right: 10,
        top: '50%',
        transform: 'translateY(-50%)',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        padding: '6px 4px',
        background: 'rgba(255,255,255,0.85)',
        borderRadius: 10,
        zIndex: 2
      }}>
        {items.map((b, i) => (
          <span
            key={b.title}
            onClick={() => setIndex(i)}
            style={{ width: 6, height: 6, borderRadius: '50%', cursor: 'pointer', background: i === index ? '#d4a62a' : '#cbd5d0' }}
          />
        ))}
      </div>
    </div>
  )
}

export default function Store() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [location, setLocation] = useState('')
  const [sortBy, setSortBy] = useState('newest')
  const [toast, setToast] = useState('')
  const [sponsorPaused, setSponsorPaused] = useState(false)
  const [userId, setUserId] = useState(null)
  const [wishIds, setWishIds] = useState([])
  const [opensAt, setOpensAt] = useState(null)
  const sponsorRef = useRef(null)
  const seed = useRef(Math.random())

  useEffect(() => {
    const afterLogin = sessionStorage.getItem('afterLogin')
    if (afterLogin) {
      sessionStorage.removeItem('afterLogin')
      window.location.href = afterLogin
      return
    }

    const savedLocation = localStorage.getItem('shopLocation')
    if (savedLocation && isLaunchOpen(savedLocation) && LAUNCH_LOCATIONS.length !== 1) setLocation(savedLocation)

    async function loadProducts() {
      const { data } = await supabase
        .from('products')
        .select('*, vendors!products_vendor_id_fkey(name, subscription_expires_at, university, service_locations, serves_all_locations)')
        .eq('is_active', true)
        .eq('admin_hidden', false)
        .order('id', { ascending: false })

      const now = new Date()
      const valid = (data || []).filter((p) => {
        const expiry = p.vendors?.subscription_expires_at
        return expiry && new Date(expiry) > now && isLaunchOpen(p.vendors?.university)
      })

      const { data: promoRows } = await supabase
        .from('promotions')
        .select('product_id, ends_at')
        .eq('status', 'active')
      const promotedIds = (promoRows || [])
        .filter((p) => !p.ends_at || new Date(p.ends_at) > now)
        .map((p) => p.product_id)

      const { data: reviewRows } = await supabase.from('reviews').select('product_id, rating')
      const ratings = {}
      for (const r of reviewRows || []) {
        if (!ratings[r.product_id]) ratings[r.product_id] = { sum: 0, count: 0 }
        ratings[r.product_id].sum += r.rating
        ratings[r.product_id].count += 1
      }

      const twoWeeks = 14 * 24 * 60 * 60 * 1000
      setProducts(
        valid.map((p) => {
          const hasDiscount = p.discount_price && Number(p.discount_price) < Number(p.price)
          const r = ratings[p.id]
          return {
            ...p,
            shopName: p.vendors?.name || 'Shop',
            location: p.vendors?.university || '',
            serviceLocations: p.vendors?.service_locations || [],
            servesAll: !!p.vendors?.serves_all_locations,
            isPromoted: promotedIds.includes(p.id),
            effectivePrice: hasDiscount ? Number(p.discount_price) : Number(p.price),
            percentOff: hasDiscount ? Math.round((1 - Number(p.discount_price) / Number(p.price)) * 100) : 0,
            isNew: p.created_at ? now - new Date(p.created_at) < twoWeeks : false,
            rating: r ? r.sum / r.count : null,
            reviewCount: r ? r.count : 0
          }
        })
      )
      setLoading(false)
    }
    loadProducts()
  }, [])

  useEffect(() => {
    const urlSearch = new URLSearchParams(window.location.search).get('search')
    if (urlSearch) setSearch(urlSearch)
    function onSearchEvent(e) {
      setSearch((e.detail || '').toString())
      jumpToProducts()
    }
    function onLocationEvent(e) {
      setLocation(LAUNCH_LOCATIONS.length === 1 ? '' : (e.detail || '').toString())
    }
    window.addEventListener('duza-search', onSearchEvent)
    window.addEventListener('duza-location', onLocationEvent)
    return () => {
      window.removeEventListener('duza-search', onSearchEvent)
      window.removeEventListener('duza-location', onLocationEvent)
    }
  }, [])

  useEffect(() => {
    async function loadWishlist() {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) return
      setUserId(userData.user.id)
      const { data } = await supabase.from('wishlist').select('product_id').eq('user_id', userData.user.id)
      setWishIds((data || []).map((r) => r.product_id))
    }
    loadWishlist()
  }, [])
  useEffect(() => {
    async function loadLaunch() {
      if (new URLSearchParams(window.location.search).get('preview') === '1') return
      const { data } = await supabase.from('platform_settings').select('value').eq('key', 'launch_date').maybeSingle()
      if (data && Number(data.value) * 1000 > Date.now()) setOpensAt(new Date(Number(data.value) * 1000))
    }
    loadLaunch()
  }, [])
  function showToast(text) {
    setToast(text)
    setTimeout(() => setToast(''), 3000)
  }

  function addToCart(product) {
    const cart = JSON.parse(localStorage.getItem('cart') || '[]')
    const existing = cart.find((i) => i.id === product.id)
    if (existing) {
      if (existing.quantity + 1 > Number(product.stock)) {
        showToast('⚠️ Only ' + product.stock + ' of this in stock')
        return
      }
      existing.quantity += 1
    } else {
      cart.push({
        id: product.id,
        name: product.name,
        price: product.effectivePrice,
        quantity: 1,
        vendorId: product.vendor_id
      })
    }
    localStorage.setItem('cart', JSON.stringify(cart))
    showToast('✅ ' + product.name + ' added to cart')
  }

  async function toggleWish(product) {
    if (!userId) {
      showToast('⚠️ Please log in to save favourites')
      return
    }
    const liked = wishIds.includes(product.id)
    setWishIds(liked ? wishIds.filter((id) => id !== product.id) : [...wishIds, product.id])
    if (liked) {
      await supabase.from('wishlist').delete().eq('user_id', userId).eq('product_id', product.id)
    } else {
      const { error } = await supabase.from('wishlist').insert({ user_id: userId, product_id: product.id })
      if (error) {
        setWishIds((ids) => ids.filter((id) => id !== product.id))
        showToast('⚠️ Could not save that. Please try again.')
      } else {
        showToast('💛 Saved to your wishlist')
      }
    }
  }

  function jumpToProducts() {
    setTimeout(() => {
      document.getElementById('products')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  function pickCategory(name) {
    if (name === 'All') {
      setCategory('')
    } else {
      setCategory(category === name ? '' : name)
    }
    jumpToProducts()
  }

  function goCategory(name) {
    setCategory(name)
    jumpToProducts()
  }

  function changeLocation(value) {
    setLocation(value)
    if (value) {
      localStorage.setItem('shopLocation', value)
    } else {
      localStorage.removeItem('shopLocation')
    }
    window.dispatchEvent(new CustomEvent('duza-location', { detail: value }))
    if (userId) {
      supabase
        .from('profiles')
        .upsert({ user_id: userId, university: value || null }, { onConflict: 'user_id' })
        .then(() => {})
    }
  }

  function clearFilters() {
    setSearch('')
    setCategory('')
    changeLocation('')
    window.dispatchEvent(new Event('duza-search-reset'))
  }

  const inLocation = products.filter((p) =>
    locationMatches(location, [p.location, ...p.serviceLocations], p.servesAll)
  )

  const counts = {}
  for (const p of inLocation) {
    counts[p.category] = (counts[p.category] || 0) + 1
  }

  const q = search.trim().toLowerCase()
  let results = inLocation.filter((p) => {
    if (category && p.category !== category) return false
    if (q) {
      const text = [p.name, p.description, p.category, p.shopName].join(' ').toLowerCase()
      if (!text.includes(q)) return false
    }
    return true
  })

  if (sortBy === 'priceLow') results = [...results].sort((a, b) => a.effectivePrice - b.effectivePrice)
  if (sortBy === 'priceHigh') results = [...results].sort((a, b) => b.effectivePrice - a.effectivePrice)
  if (sortBy === 'rating') results = [...results].sort((a, b) => (b.rating || 0) - (a.rating || 0))

  const isSearching = !!(q || category)
  const locInfo = location ? findLocation(location) : null
  const widenTo = locInfo && locInfo.type === 'campus' ? stateEntryOf(locInfo) : null
  const isFiltering = !!(q || category || location)

  const shuffleRank = (id) => {
    const x = Math.sin(id * 12.9898 + seed.current * 78.233) * 43758.5453
    return x - Math.floor(x)
  }
  const sponsored = inLocation
    .filter((p) => p.isPromoted)
    .sort((a, b) => shuffleRank(a.id) - shuffleRank(b.id))
    .slice(0, 12)

  useEffect(() => {
    const el = sponsorRef.current
    if (!el || sponsorPaused || sponsored.length < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => {
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4
      el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + 264, behavior: 'smooth' })
    }, 3500)
    return () => clearInterval(timer)
  }, [sponsorPaused, sponsored.length])

  const tiles = [{ name: 'All', icon: '🛍️' }, ...categoryList]
  if (opensAt) {
    return (
      <div className="container" style={{ maxWidth: 560, paddingTop: 60 }}>
        <div className="card" style={{ textAlign: 'center', borderTop: '5px solid #d4a62a', padding: 30 }}>
          <div style={{ fontSize: 44 }}>🛍️</div>
          <h1 style={{ color: 'var(--ink)', marginBottom: 8 }}>DUZA opens soon</h1>
          <p className="text-muted" style={{ marginBottom: 6 }}>
            The shop opens to customers on <strong>{opensAt.toDateString()}</strong>.
          </p>
          <p className="text-muted">Vendors are getting their shops ready. Come back then!</p>
        </div>
      </div>
    )
  }
  return (
    <div>
      <div className="container" style={{ paddingTop: 22 }}>
        <h1 style={{ color: 'var(--ink)', margin: '0 0 2px', fontSize: 'clamp(26px, 4vw, 34px)' }}>Shop</h1>
        <p className="text-muted" style={{ margin: '0 0 14px' }}>Discover amazing products from trusted vendors.</p>

        {location && LAUNCH_LOCATIONS.length !== 1 && (
          <p style={{ fontSize: 14, margin: '0 0 14px' }}>
            📍 Showing products in <strong>{location}</strong>{' · '}
            {widenTo && (
              <>
                <a onClick={() => changeLocation(widenTo.name)} style={{ cursor: 'pointer', fontWeight: 600 }}>Widen to {widenTo.name}</a>{' · '}
              </>
            )}
            <a onClick={() => changeLocation('')} style={{ cursor: 'pointer', fontWeight: 600 }}>Show all locations</a>
          </p>
        )}
        {/* Sponsored */}
        {!isSearching && sponsored.length > 0 && (
          <div style={{ marginBottom: 36 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ color: 'var(--ink)', margin: 0 }}>⭐ Sponsored</h3>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  aria-label="Scroll left"
                  className="btn btn-secondary"
                  style={{ padding: '6px 12px' }}
                  onClick={() => sponsorRef.current?.scrollBy({ left: -264, behavior: 'smooth' })}
                >
                  ‹
                </button>
                <button
                  aria-label="Scroll right"
                  className="btn btn-secondary"
                  style={{ padding: '6px 12px' }}
                  onClick={() => sponsorRef.current?.scrollBy({ left: 264, behavior: 'smooth' })}
                >
                  ›
                </button>
              </div>
            </div>
            <div
              ref={sponsorRef}
              className="no-scrollbar sponsor-row"
              onMouseEnter={() => setSponsorPaused(true)}
              onMouseLeave={() => setSponsorPaused(false)}
              onTouchStart={() => setSponsorPaused(true)}
              style={{ display: 'flex', gap: 16, overflowX: 'auto', scrollSnapType: 'x mandatory', paddingBottom: 8 }}
            >
              {sponsored.map((p) => (
                <div key={p.id} style={{ flex: '0 0 248px', scrollSnapAlign: 'start' }}>
                  <ProductCard p={p} onAdd={addToCart} liked={wishIds.includes(p.id)} onLike={toggleWish} />
                </div>
              ))}
            </div>
          </div>
        )}
        <HeroCarousel slides={heroSlides} onShop={goCategory} />

        {/* Categories */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 style={{ marginBottom: 4 }}>Shop by Category</h2>
            <p className="text-muted" style={{ marginBottom: 14 }}>Find exactly what you need, faster.</p>
          </div>
        </div>

        <div className="cat-marquee">
          <div className="cat-track">
            {[...tiles, ...tiles].map((c, i) => {
              const active = c.name === 'All' ? !category : category === c.name
              const count = c.name === 'All' ? inLocation.length : counts[c.name] || 0
              return (
                <div
                  key={c.name + i}
                  className={i >= tiles.length ? 'cat-dup' : undefined}
                  onClick={() => pickCategory(c.name)}
                  style={{ flex: '0 0 104px', marginRight: 16, textAlign: 'center', cursor: 'pointer' }}
                >
                  <div style={{
                    width: 76,
                    height: 76,
                    margin: '0 auto 8px',
                    borderRadius: '50%',
                    background: active ? '#d4a62a' : 'var(--gold-tint)',
                    border: active ? '2px solid #0f3d2e' : '2px solid transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 32,
                    transition: 'transform 0.2s, background 0.2s'
                  }}>
                    {c.icon}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', lineHeight: 1.2, minHeight: 30 }}>{c.name}</div>
                  <div className="text-muted" style={{ fontSize: 11 }}>{count} items</div>
                </div>
              )
            })}
          </div>
        </div>
        
        {/* Products */}
        <div id="products" style={{ scrollMarginTop: 90 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
            <div>
              <h2 style={{ marginBottom: 4 }}>{isSearching ? 'Results' : 'Featured Products'}</h2>
              <p className="text-muted" style={{ margin: 0 }}>
                {isSearching
                  ? results.length + ' product' + (results.length === 1 ? '' : 's') +
                    (category ? ' in ' + category : '') +
                    (q ? ' for "' + search.trim() + '"' : '')
                  : 'Top picks from our vendors'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              {isFiltering && (
                <button onClick={clearFilters} className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 13 }}>
                  Clear filters
                </button>
              )}
              <select className="input" style={{ marginBottom: 0, width: 190 }} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="newest">Sort: Newest</option>
                <option value="priceLow">Price: Low to High</option>
                <option value="priceHigh">Price: High to Low</option>
                <option value="rating">Top Rated</option>
              </select>
            </div>
          </div>

          {loading && (
            <div className="grid">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="card">
                  <div className="skeleton" style={{ height: 150 }} />
                  <div className="skeleton" style={{ height: 14, width: '70%', marginTop: 12 }} />
                  <div className="skeleton" style={{ height: 12, width: '40%', marginTop: 8 }} />
                  <div className="skeleton" style={{ height: 38, marginTop: 14 }} />
                </div>
              ))}
            </div>
          )}

          {!loading && results.length === 0 && (
            <div className="card" style={{ textAlign: 'center', padding: 30 }}>
              <div style={{ fontSize: 36 }}>🔍</div>
              <p style={{ fontWeight: 700, color: 'var(--ink)', margin: '8px 0 4px' }}>
                {isFiltering ? 'Nothing matches that yet' : 'No products available yet'}
              </p>
              <p className="text-muted" style={{ fontSize: 14, marginBottom: 12 }}>
                {isFiltering ? 'Try another search or location.' : 'Check back soon.'}
              </p>
              {isFiltering && <button onClick={clearFilters} className="btn">Clear filters</button>}
            </div>
          )}

          <div className="grid">
            {results.map((p) => (
              <ProductCard key={p.id} p={p} onAdd={addToCart} liked={wishIds.includes(p.id)} onLike={toggleWish} />
            ))}
          </div>
        </div>

        {/* Promo banners */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap: 16, marginTop: 44 }}>
          <BannerSlot items={slotA} onShop={goCategory} />
          <BannerSlot items={slotB} onShop={goCategory} delay={900} />
        </div>
      </div>

      {/* Why shop with us */}
      <div className="reveal" style={{ background: 'var(--tint)', padding: '40px 0', marginTop: 44 }}>
        <div className="container" style={{ display: 'flex', gap: 40, flexWrap: 'wrap', paddingTop: 0, paddingBottom: 0 }}>
          <div>
            <h3 style={{ marginBottom: 4 }}>Why Shop With Us?</h3>
            <p className="text-muted">Your satisfaction is our priority.</p>
          </div>
          <div style={{ display: 'flex', gap: 30, flexWrap: 'wrap' }}>
            <div style={{ textAlign: 'center', maxWidth: 120 }}>
              <div style={{ fontSize: 24, marginBottom: 6 }}>🛡️</div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Secure Shopping</div>
            </div>
            <div style={{ textAlign: 'center', maxWidth: 120 }}>
              <div style={{ fontSize: 24, marginBottom: 6 }}>🚚</div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Fast Delivery</div>
            </div>
            <div style={{ textAlign: 'center', maxWidth: 120 }}>
              <div style={{ fontSize: 24, marginBottom: 6 }}>🎧</div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Great Support</div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer style={{ background: '#082a20', color: 'white', padding: '14px 0' }}>
        <div className="container" style={{ padding: '0 clamp(16px, 4vw, 64px)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <span style={{ color: '#d4a62a', fontWeight: 800, fontSize: 18, letterSpacing: '0.1em' }}>DUZA</span>
            <a href="/store" style={{ color: '#cfe3d9', fontSize: 13 }}>Shop</a>
            <a href="/cart" style={{ color: '#cfe3d9', fontSize: 13 }}>Cart</a>
            <a href="/account" style={{ color: '#cfe3d9', fontSize: 13 }}>My Account</a>
            <a href="/vendor-signup" style={{ color: '#cfe3d9', fontSize: 13 }}>Sell on DUZA</a>
          </div>
          <span style={{ color: '#9bb8aa', fontSize: 12 }}>© {new Date().getFullYear()} DUZA. All rights reserved.</span>
                    <span style={{ color: '#9bb8aa', fontSize: 12 }}>Akanbid7 LABS.</span>
        </div>
      </footer>

      {toast && (
        <div className="toast-top">
          <span>{toast}</span>
          {toast.startsWith('✅') && <a href="/cart">View cart →</a>}
        </div>
      )}
    </div>
  )
}
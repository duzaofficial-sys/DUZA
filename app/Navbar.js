'use client'

import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import { usePathname, useRouter } from 'next/navigation'
import LocationPicker from './LocationPicker'
import { LAUNCH_LOCATIONS, isLaunchOpen } from './launch'
import SearchSuggestions from './SearchSuggestions'

function Icon({ name, size = 22 }) {
  const common = {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round'
  }
  if (name === 'search') return (<svg {...common}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>)
  if (name === 'person') return (<svg {...common}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></svg>)
  if (name === 'home') return (<svg {...common}><path d="M3 11l9-8 9 8" /><path d="M5 10v10h5v-6h4v6h5V10" /></svg>)
  if (name === 'store') return (<svg {...common}><path d="M3 9l1-5h16l1 5" /><path d="M4 9v11h16V9" /><path d="M9 20v-6h6v6" /></svg>)
  if (name === 'shield') return (<svg {...common}><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5L16 9.5" /></svg>)
  if (name === 'login') return (<svg {...common}><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><path d="M10 17l5-5-5-5" /><path d="M15 12H3" /></svg>)
  if (name === 'sun') return (<svg {...common}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></svg>)
  if (name === 'moon') return (<svg {...common}><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>)
  return (
    <svg {...common}>
      <circle cx="9" cy="21" r="1" />
      <circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
    </svg>
  )
}

export default function Navbar() {
  const router = useRouter()
  const pathname = usePathname()
  const [user, setUser] = useState(null)
  const [isVendor, setIsVendor] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [roleLoaded, setRoleLoaded] = useState(false)
  const [navUnreadCount, setNavUnreadCount] = useState(0)
  const [accountCount, setAccountCount] = useState(0)
  const [cartCount, setCartCount] = useState(0)
  const [helpCount, setHelpCount] = useState(0)
  const [adminCount, setAdminCount] = useState(0)
  const [acceptedVendorTerms, setAcceptedVendorTerms] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchText, setSearchText] = useState('')
  const [locationValue, setLocationValue] = useState('')
  const [theme, setTheme] = useState('light')
  const lastChange = useRef(0)
  const menuRef = useRef(null)

  const hidden = pathname === '/' || pathname === '/login' || pathname === '/terms' || pathname.startsWith('/rider') || pathname.startsWith('/auth') || pathname === '/reset-password'

  // Makes room at the bottom of every page for the bar
  useEffect(() => {
    document.body.classList.toggle('has-bottom-nav', !hidden)
    return () => document.body.classList.remove('has-bottom-nav')
  }, [hidden])

  useEffect(() => {
    async function checkUser() {
      const { data } = await supabase.auth.getUser()
      setUser(data?.user || null)
      if (data?.user) checkVendor(data.user.id)
    }
    checkUser()
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user || null)
      if (session?.user) {
        checkVendor(session.user.id)
      } else {
        setIsVendor(false)
        setRoleLoaded(false)
      }
    })
    return () => {
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    async function checkAdmin() {
      if (!user) {
        setIsAdmin(false)
        return
      }
      const { data } = await supabase.from('admins').select('user_id').eq('user_id', user.id).maybeSingle()
      setIsAdmin(!!data)
    }
    checkAdmin()
  }, [user])

  useEffect(() => {
    async function loadAccountCount() {
      if (!user) {
        setAccountCount(0)
        return
      }
      const { count: messages } = await supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('buyer_id', user.id)
        .eq('sender', 'vendor')
        .eq('is_read', false)
      const { count: fees } = await supabase
        .from('delivery_requests')
        .select('id', { count: 'exact', head: true })
        .eq('buyer_id', user.id)
        .eq('status', 'quoted')
      const { count: alerts } = await supabase
        .from('user_notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false)
      setAccountCount((messages || 0) + (fees || 0) + (alerts || 0))
    }
    loadAccountCount()
    window.addEventListener('duza-alerts-changed', loadAccountCount)
    return () => window.removeEventListener('duza-alerts-changed', loadAccountCount)
  }, [user, pathname])

  useEffect(() => {
    let alive = true
    async function loadHelpCounts() {
      if (!user) {
        setHelpCount(0)
        setAdminCount(0)
        return
      }
      const { count: replies } = await supabase
        .from('support_messages')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('sender', 'admin')
        .eq('is_read', false)
      if (alive) setHelpCount(replies || 0)

      if (isAdmin) {
        const head = { count: 'exact', head: true }
        const results = await Promise.all([
          supabase.from('support_messages').select('id', head).eq('sender', 'user').eq('is_read', false),
          supabase.from('vendors').select('id', head).eq('is_approved', false),
          supabase.from('order_reports').select('id', head).eq('status', 'open').neq('last_sender_role', 'admin'),
          supabase.from('orders').select('id', head).eq('refund_status', 'failed'),
          supabase.from('reviews').select('id', head).eq('flagged', true),
          supabase.from('deliveries').select('id', head).in('status', ['pending_assignment', 'failed'])
        ])
        if (alive) setAdminCount(results.reduce((sum, r) => sum + (r.count || 0), 0))
      } else if (alive) {
        setAdminCount(0)
      }
    }
    loadHelpCounts()
    const timer = setInterval(loadHelpCounts, 20000)
    window.addEventListener('duza-alerts-changed', loadHelpCounts)
    return () => {
      alive = false
      clearInterval(timer)
      window.removeEventListener('duza-alerts-changed', loadHelpCounts)
    }
  }, [user, isAdmin, pathname])

  useEffect(() => {
    function readCart() {
      try {
        const cart = JSON.parse(localStorage.getItem('cart') || '[]')
        setCartCount(cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0))
      } catch (e) {
        setCartCount(0)
      }
    }
    readCart()
    const timer = setInterval(readCart, 1000)
    window.addEventListener('storage', readCart)
    return () => {
      clearInterval(timer)
      window.removeEventListener('storage', readCart)
    }
  }, [])

  useEffect(() => {
    function onDown(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
    }
  }, [])

  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    setLocationValue(localStorage.getItem('shopLocation') || '')
    function onLocation(e) {
      setLocationValue((e.detail || '').toString())
      lastChange.current = Date.now()
    }
    function onSearchReset() {
      setSearchText('')
    }
    window.addEventListener('duza-location', onLocation)
    window.addEventListener('duza-search-reset', onSearchReset)
    return () => {
      window.removeEventListener('duza-location', onLocation)
      window.removeEventListener('duza-search-reset', onSearchReset)
    }
  }, [])

  async function checkVendor(uid) {
    const { data } = await supabase.from('vendors').select('id').eq('user_id', uid).maybeSingle()
    setIsVendor(!!data)
    if (data) {
      const { count } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('vendor_id', data.id)
        .eq('is_read', false)
      setNavUnreadCount(count || 0)
    } else {
      const { data: terms } = await supabase
        .from('terms_acceptances')
        .select('id')
        .eq('user_id', uid)
        .eq('role', 'vendor')
        .maybeSingle()
      setAcceptedVendorTerms(!!terms)
    }
    setRoleLoaded(true)
  }

  async function handleLogout() {
    window.dispatchEvent(new Event('duza-push-off'))
    await new Promise((r) => setTimeout(r, 500))
    localStorage.removeItem('shopLocation')
    await supabase.auth.signOut()
    window.location.href = '/'
  }

  useEffect(() => {
    setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light')
  }, [])

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    if (next === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark')
    } else {
      document.documentElement.removeAttribute('data-theme')
    }
    try {
      localStorage.setItem('theme', next)
    } catch (e) {}
  }

  useEffect(() => {
    if (!user) return
    if (LAUNCH_LOCATIONS.length === 1) return
    if (Date.now() - lastChange.current < 5000) return
    async function syncLocation() {
      const { data } = await supabase.from('profiles').select('university').eq('user_id', user.id).maybeSingle()
      const saved = data?.university || ''
      const local = localStorage.getItem('shopLocation') || ''
      if (saved && saved !== local && isLaunchOpen(saved)) {
        localStorage.setItem('shopLocation', saved)
        setLocationValue(saved)
        window.dispatchEvent(new CustomEvent('duza-location', { detail: saved }))
      } else if (!saved && local) {
        await supabase.from('profiles').upsert({ user_id: user.id, university: local }, { onConflict: 'user_id' })
      }
    }
    syncLocation()
  }, [user, pathname])

  useEffect(() => {
    if (!user || !isVendor) return
    let alive = true
    let vendorId = null
    let channel = null

    async function loadUnread() {
      if (!vendorId || !alive) return
      const open = ['pending', 'confirmed', 'processing', 'ready_for_delivery']
      const [orders, requests, messages, notifs] = await Promise.all([
        supabase.from('orders').select('id', { count: 'exact', head: true }).eq('vendor_id', vendorId).in('status', open),
        supabase.from('delivery_requests').select('id', { count: 'exact', head: true }).eq('vendor_id', vendorId).eq('status', 'waiting'),
        supabase.from('messages').select('id', { count: 'exact', head: true }).eq('vendor_id', vendorId).eq('sender', 'buyer').eq('is_read', false),
        supabase
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .eq('vendor_id', vendorId)
          .eq('is_read', false)
          .not('type', 'in', '(order,message)')
      ])
      if (!alive) return
      if (orders.error || requests.error || messages.error || notifs.error) return
      setNavUnreadCount((orders.count || 0) + (requests.count || 0) + (messages.count || 0) + (notifs.count || 0))
    }

    async function start() {
      const { data: v } = await supabase.from('vendors').select('id').eq('user_id', user.id).maybeSingle()
      if (!v || !alive) return
      vendorId = v.id
      await loadUnread()
      if (!alive) return
      channel = supabase
        .channel('vendor-notifs-' + v.id + '-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: 'vendor_id=eq.' + v.id }, () => loadUnread())
        .subscribe()
    }
    start()
    const timer = setInterval(loadUnread, 30000)
    window.addEventListener('duza-notifs-changed', loadUnread)
    return () => {
      alive = false
      clearInterval(timer)
      window.removeEventListener('duza-notifs-changed', loadUnread)
      if (channel) supabase.removeChannel(channel)
    }
  }, [user?.id, isVendor])

  function changeLocation(value) {
    lastChange.current = Date.now()
    setLocationValue(value)
    if (value) localStorage.setItem('shopLocation', value)
    else localStorage.removeItem('shopLocation')
    window.dispatchEvent(new CustomEvent('duza-location', { detail: value }))
    if (user) {
      supabase.from('profiles').upsert({ user_id: user.id, university: value || null }, { onConflict: 'user_id' }).then(() => {})
    }
  }

  function runSearch(raw) {
    const text = String(raw || '').trim()
    setSearchText(text)
    if (pathname === '/store') {
      window.dispatchEvent(new CustomEvent('duza-search', { detail: text }))
    } else {
      router.push('/store' + (text ? '?search=' + encodeURIComponent(text) : ''))
    }
  }

  function submitSearch(e) {
    e.preventDefault()
    runSearch(searchText)
  }

  if (hidden) return null

  const initial = user && user.email ? user.email.charAt(0).toUpperCase() : 'D'
  const homeActive = pathname === '/store' || pathname.startsWith('/shop') || pathname.startsWith('/product') || pathname.startsWith('/wishlist')
  const accountTotal = accountCount + helpCount
  const showVendor = user && roleLoaded && isVendor && !isAdmin
  const cls = (on, extra) => 'dz-nav-item' + (on ? ' active' : '') + (extra ? ' ' + extra : '')

  return (
    <>
      <style>{`
        :root { --topbar-h: 54px; }
        body.has-bottom-nav { padding-bottom: calc(86px + env(safe-area-inset-bottom)); }

        /* ---- Slim top bar: search only ---- */
        .dz-top { position: sticky; top: 0; z-index: 8000; height: 54px; box-sizing: border-box; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 8px 12px; background: #0B5E1E; border-bottom: 2px solid #D4AF37; }
        :root[data-theme="dark"] .dz-top { background: #05110B; border-bottom-color: #D4AF37; }
        .dz-top .topbar-search { flex: 1; max-width: 760px; width: 100%; height: 38px !important; margin: 0 !important; padding: 0 5px 0 14px !important; display: flex !important; align-items: center; gap: 8px; border-radius: 999px !important; border: none !important; background: rgba(255,255,255,0.97) !important; box-shadow: none !important; }
        :root[data-theme="dark"] .dz-top .topbar-search { background: #0F2A1C !important; border: 1px solid #1F4A33 !important; }
        .dz-top .topbar-search input { flex: 1; min-width: 0; border: none !important; outline: none !important; background: transparent !important; box-shadow: none !important; font-size: 14px; color: #1F2937; padding: 0 !important; height: auto !important; }
        :root[data-theme="dark"] .dz-top .topbar-search input { color: #E3EDE4; }
        .dz-top .topbar-search button { width: 30px; height: 30px; flex-shrink: 0; border: none; border-radius: 50%; background: #D4AF37; color: #0B5E1E; display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; }

        /* ---- Bottom bar ---- */
        .dz-bottom { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(10px + env(safe-area-inset-bottom)); width: min(calc(100% - 20px), 560px); z-index: 9000; display: flex; align-items: stretch; justify-content: space-around; padding: 6px 4px; background: var(--surface, #fff); border: 1px solid var(--border, #E5E7EB); border-radius: 22px; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2); }
        .dz-bottom .dz-nav-item { flex: 1 1 0; min-width: 0; position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 7px 2px 5px; width: auto !important; height: auto !important; border: none !important; border-radius: 14px !important; background: none !important; box-shadow: none !important; color: var(--text-muted, #6B7280); font-size: 11px; font-weight: 600; line-height: 1; text-decoration: none; cursor: pointer; font-family: inherit; }
        .dz-bottom .dz-nav-item span.lbl { white-space: nowrap; }
        .dz-bottom .dz-nav-item.active { color: var(--primary, #0B5E1E); }
        :root[data-theme="dark"] .dz-bottom .dz-nav-item.active { color: #D4AF37; }
        .dz-bottom .dz-nav-item.active::before { content: ''; position: absolute; top: -7px; left: 28%; right: 28%; height: 3px; border-radius: 0 0 4px 4px; background: #D4AF37; }
        .dz-badge { position: absolute; top: 1px; right: calc(50% - 24px); min-width: 17px; height: 17px; padding: 0 4px; border-radius: 999px; background: #D4AF37; color: #0B3D1A; font-size: 10.5px; font-weight: 800; display: flex; align-items: center; justify-content: center; box-sizing: border-box; font-style: normal; }
        .dash-badge-pop { animation: dashPop 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.4); }
        @keyframes dashPop { 0% { transform: scale(0.4); } 60% { transform: scale(1.25); } 100% { transform: scale(1); } }
        .dz-avatar { width: 24px; height: 24px; border-radius: 50%; background: #0B5E1E; color: #fff; border: 1.5px solid #D4AF37; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; }
        .dz-menu-wrap { position: relative; flex: 1 1 0; display: flex; min-width: 0; }
        .dz-menu-wrap > .dz-nav-item { width: 100% !important; }

        /* The menu opens upward from the bar */
        .dz-sheet { position: absolute !important; top: auto !important; left: auto !important; right: 0 !important; bottom: calc(100% + 14px) !important; width: 252px; max-height: min(68vh, 460px); overflow-y: auto; z-index: 9100; }


        .dz-theme { flex-shrink: 0; width: 36px; height: 36px; border-radius: 50%; border: 1.5px solid rgba(212,175,55,0.85); background: rgba(255,255,255,0.12); color: #D4AF37; display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; transition: transform 0.25s, background 0.2s, color 0.2s; }
       .dz-theme:hover { background: #D4AF37; color: #0B5E1E; transform: rotate(20deg); }


        /* The add-to-cart popup stays above the bar */
        .toast-top, .dz-toast { bottom: calc(92px + env(safe-area-inset-bottom)) !important; }
        @media (min-width: 901px) { .toast-top, .dz-toast { top: 70px !important; bottom: auto !important; } }
      `}</style>

      <header className="dz-top">
        {user && !isAdmin ? (
          <SearchSuggestions
            value={searchText}
            onChange={setSearchText}
            onSubmit={submitSearch}
            run={runSearch}
            locationNode={LAUNCH_LOCATIONS.length !== 1 ? <LocationPicker value={locationValue} onChange={changeLocation} /> : null}
            searchIcon={<Icon name="search" size={16} />}
          />
        ) : (
          <a href="/store" className="dz-brand" title="Back to the shop" aria-label="DUZA. Go back to the shop">
            <svg viewBox="0 0 24 24" fill="#0B5E1E" aria-hidden="true">
              <path d="M4 20C4 11 9 5 20 4c0 10-5 16-14 16z" />
              <path d="M6 19c2-4 5-8 9-10" stroke="#E8CB63" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            </svg>
            DUZA
          </a>
        )}
        {user && (
          <button
            type="button"
            className="dz-theme"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
          </button>
        )}

      </header>

      <nav className="dz-bottom" aria-label="Main navigation">
        <a href="/store" className={cls(homeActive)} aria-label="Home">
          <Icon name="home" />
          <span className="lbl">Home</span>
        </a>

        {showVendor && (
          <a href="/dashboard" className={cls(pathname.startsWith('/dashboard'), 'topbar-dash-mobile')} aria-label="Vendor dashboard">
            <Icon name="store" />
            <span className="lbl">Dashboard</span>
            {navUnreadCount > 0 && <i key={navUnreadCount} className="dz-badge dash-badge-pop">{navUnreadCount}</i>}
          </a>
        )}

        {user && isAdmin && (
          <a href="/admin" className={cls(pathname.startsWith('/admin'), 'topbar-dash-mobile')} aria-label="Admin dashboard">
            <Icon name="shield" />
            <span className="lbl">Admin</span>
            {adminCount > 0 && <i key={adminCount} className="dz-badge dash-badge-pop">{adminCount}</i>}
          </a>
        )}

        {user && !isAdmin && (
          <a href="/cart" className={cls(pathname.startsWith('/cart'))} aria-label="Cart">
            <Icon name="cart" />
            <span className="lbl">Cart</span>
            {cartCount > 0 && <i key={cartCount} className="dz-badge dash-badge-pop">{cartCount}</i>}
          </a>
        )}

        {user && !isAdmin && (
          <a href="/account" className={cls(pathname.startsWith('/account'))} aria-label="My account" title="My account">
            <Icon name="person" />
            <span className="lbl">Account</span>
            {accountTotal > 0 && <i key={accountTotal} className="dz-badge dash-badge-pop">{accountTotal}</i>}
          </a>
        )}


        {!user && (
          <>
            <button type="button" className={cls(false)} onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
              <span className="lbl">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <a href="/login" className={cls(false)} aria-label="Log in or sign up">
              <Icon name="login" />
              <span className="lbl">Log in</span>
            </a>
          </>
        )}

        {user && (
          <div className="dz-menu-wrap" ref={menuRef}>
            <button
              className={cls(menuOpen || ['/support', '/wishlist'].some((p) => pathname.startsWith(p)), 'topbar-avatar')}
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Account menu"
            >
              <span className="dz-avatar">{initial}</span>
              <span className="lbl">Menu</span>
            </button>

            {menuOpen && (
              <div className="topbar-menu dz-sheet">
                <div className="menu-head">
                  <strong style={{ fontSize: 14, wordBreak: 'break-all' }}>{user.email}</strong>
                  <div className="text-muted" style={{ fontSize: 12 }}>
                    {isAdmin ? 'Admin' : isVendor ? 'Vendor' : 'Customer'}
                  </div>
                </div>
                <a href="/store">🛍️ Shop</a>
                {!isAdmin && <a href="/wishlist">❤️ Wishlist</a>}
                {!isAdmin && <a href="/rewards">🎁 Rewards</a>}
                {isAdmin && (
                  <a href="/admin">
                    🛡️ Admin Panel
                    {adminCount > 0 && <span className="menu-count">{adminCount}</span>}
                  </a>
                )}

                {!isAdmin && roleLoaded && isVendor && (
                  <>
                    <a href="/subscribe">💳 Subscription</a>
                    <a href="/account">
                      📦 My Shopping
                      {accountCount > 0 && <span className="menu-count">{accountCount}</span>}
                    </a>
                  </>
                )}
                {!isAdmin && roleLoaded && !isVendor && (
                  <a href="/account">
                    👤 My Account
                    {accountCount > 0 && <span className="menu-count">{accountCount}</span>}
                  </a>
                )}
                {!isAdmin && <a href="/legal">📄 Terms &amp; policies</a>}
                {!isAdmin && roleLoaded && !isVendor && acceptedVendorTerms && <a href="/vendor-signup">🏪 Become a Vendor</a>}
                <button onClick={toggleTheme}>{theme === 'dark' ? '☀️ Light mode' : '🌙 Dark mode'}</button>
                {!isAdmin && (
                  <button
                    onClick={() => {
                      setMenuOpen(false)
                      window.dispatchEvent(new Event('duza-start-tour'))
                    }}
                  >
                    🧭 Take a tour
                  </button>
                )}
                <button onClick={() => { setMenuOpen(false); window.dispatchEvent(new Event('duza-install')) }}>📲 Install the app</button>
                <button onClick={() => { setMenuOpen(false); window.dispatchEvent(new Event('duza-push-open')) }}>🔔 Notifications</button>
                <button onClick={handleLogout}>🚪 Log out</button>
              </div>
            )}
          </div>
        )}
      </nav>
    </>
  )
}
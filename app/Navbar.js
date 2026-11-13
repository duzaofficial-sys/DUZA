'use client'

import { useState, useEffect, useRef } from 'react'

import { supabase } from '../lib/supabaseClient'

import { usePathname, useRouter } from 'next/navigation'

import LocationPicker from './LocationPicker'

import { LAUNCH_LOCATIONS, isLaunchOpen } from './launch'

function Icon({ name }) {

  const common = {

    width: 20,

    height: 20,

    viewBox: '0 0 24 24',

    fill: 'none',

    stroke: 'currentColor',

    strokeWidth: 2,

    strokeLinecap: 'round',

    strokeLinejoin: 'round'

  }

  if (name === 'search') {

    return (

      <svg {...common}>

        <circle cx="11" cy="11" r="7" />

        <path d="M20 20l-3.5-3.5" />

      </svg>

    )

  }

  if (name === 'bell') {

    return (

      <svg {...common}>

        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />

        <path d="M13.73 21a2 2 0 0 1-3.46 0" />

      </svg>

    )

  }

  if (name === 'person') {

    return (

      <svg {...common}>

        <circle cx="12" cy="8" r="4" />

        <path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" />

      </svg>

    )

  }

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

  const [scrolled, setScrolled] = useState(false)

  const [menuOpen, setMenuOpen] = useState(false)

  const [searchText, setSearchText] = useState('')

  const [locationValue, setLocationValue] = useState('')

  const [theme, setTheme] = useState('light')

  const lastChange = useRef(0)

  const menuRef = useRef(null)

  useEffect(() => {

    async function checkUser() {

      const { data } = await supabase.auth.getUser()

      setUser(data?.user || null)

      if (data?.user) {

        checkVendor(data.user.id)

      }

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

      const { data } = await supabase

        .from('admins')

        .select('user_id')

        .eq('user_id', user.id)

        .maybeSingle()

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

    const onScroll = () => setScrolled(window.scrollY > 8)

    onScroll()

    window.addEventListener('scroll', onScroll, { passive: true })

    return () => window.removeEventListener('scroll', onScroll)

  }, [])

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

    return () => document.removeEventListener('mousedown', onDown)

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

    const { data } = await supabase

      .from('vendors')

      .select('id')

      .eq('user_id', uid)

      .maybeSingle()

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

        .on(

          'postgres_changes',

          { event: '*', schema: 'public', table: 'notifications', filter: 'vendor_id=eq.' + v.id },

          () => loadUnread()

        )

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

    if (value) {

      localStorage.setItem('shopLocation', value)

    } else {

      localStorage.removeItem('shopLocation')

    }

    window.dispatchEvent(new CustomEvent('duza-location', { detail: value }))

    if (user) {

      supabase

        .from('profiles')

        .upsert({ user_id: user.id, university: value || null }, { onConflict: 'user_id' })

        .then(() => {})

    }

  }

  function submitSearch(e) {

    e.preventDefault()

    const text = searchText.trim()

    if (pathname === '/store') {

      window.dispatchEvent(new CustomEvent('duza-search', { detail: text }))

    } else {

      router.push('/store' + (text ? '?search=' + encodeURIComponent(text) : ''))

    }

  }

    if (pathname === '/' || pathname === '/login' || pathname === '/terms' || pathname.startsWith('/rider')) {

    return null

  }

  const linkClass = (path) => (pathname === path || pathname.startsWith(path + '/') ? 'active' : undefined)

  const initial = user && user.email ? user.email.charAt(0).toUpperCase() : 'D'

  const bellCount = isAdmin ? adminCount : isVendor ? navUnreadCount + accountCount : accountCount

  const bellHref = isAdmin ? '/admin' : isVendor ? '/dashboard' : '/account'

  return (

    <header className={scrolled ? 'topbar scrolled' : 'topbar'}>

      <style>{`

        .topbar-menu { max-height: calc(100vh - 90px); overflow-y: auto; }

        @media (min-width: 901px) { .topbar-dash-mobile { display: none !important; } }

        .dash-badge-pop { animation: dashPop 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.4); }

        @keyframes dashPop { 0% { transform: scale(0.4); } 60% { transform: scale(1.25); } 100% { transform: scale(1); } }

      `}</style>

      <a href={user ? '/store' : '/'} className="topbar-logo">DUZA</a>

      {user && (

        <nav className="topbar-links">

          <a href="/store" className={linkClass('/store')}>Shop</a>

          {roleLoaded && isVendor && !isAdmin && (

            <a href="/dashboard" className={linkClass('/dashboard')}>

              Vendor Dashboard

              {navUnreadCount > 0 && (

                <span

                  key={navUnreadCount}

                  className="dash-badge-pop"

                  style={{ marginLeft: 8, background: '#d4a62a', color: '#082a20', borderRadius: 999, padding: '1px 8px', fontSize: 12, fontWeight: 800, display: 'inline-block' }}

                >

                  {navUnreadCount}

                </span>

              )}

            </a>

          )}

          {isAdmin && (

            <a href="/admin" className={linkClass('/admin')}>

              Admin{adminCount > 0 ? ' (' + adminCount + ')' : ''}

            </a>

          )}

        </nav>

      )}

      {user && !isAdmin && (

      <form className="topbar-search" onSubmit={submitSearch}>

          {LAUNCH_LOCATIONS.length !== 1 && <LocationPicker value={locationValue} onChange={changeLocation} />}

          <input

            value={searchText}

            onChange={(e) => setSearchText(e.target.value)}

            placeholder="Search for products, vendors and more..."

            aria-label="Search"

          />

          <button type="submit" aria-label="Search"><Icon name="search" /></button>

        </form>

      )}

      <div className="topbar-actions">

        <button

          type="button"

          className="topbar-icon"

          onClick={toggleTheme}

          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}

          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}

        >

          {theme === 'dark' ? (

            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">

              <circle cx="12" cy="12" r="4" />

              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />

            </svg>

          ) : (

            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">

              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />

            </svg>

          )}

        </button>

        {!user && (

          <a href="/login" className="btn" style={{ padding: '9px 18px', fontSize: 14 }}>Log In / Sign Up</a>

        )}

        {user && (

          <>

            {isVendor && !isAdmin && (

              <a

                href="/dashboard"

                className={pathname.startsWith('/dashboard') ? 'topbar-icon topbar-dash-mobile active' : 'topbar-icon topbar-dash-mobile'}

                aria-label="Vendor dashboard"

                title="Vendor dashboard"

              >

                🏪

                {navUnreadCount > 0 && <span key={navUnreadCount} className="topbar-count cart-pop">{navUnreadCount}</span>}

              </a>

            )}

            {isAdmin && (

              <a

                href="/admin"

                className={pathname.startsWith('/admin') ? 'topbar-icon topbar-dash-mobile active' : 'topbar-icon topbar-dash-mobile'}

                aria-label="Admin dashboard"

                title="Admin dashboard"

              >

                🛡️

                {adminCount > 0 && <span key={adminCount} className="topbar-count cart-pop">{adminCount}</span>}

              </a>

            )}

            {!isAdmin && user && (

              <a

                href="/account"

                className={pathname.startsWith('/account') ? 'topbar-icon active' : 'topbar-icon'}

                aria-label="My account"

                title="My account"

              >

                <Icon name="person" />

                {accountCount + helpCount > 0 && (

                  <span key={accountCount + helpCount} className="topbar-count cart-pop">{accountCount + helpCount}</span>

                )}

              </a>

            )}

            {!isAdmin && (

              <a

                href="/cart"

                className={pathname.startsWith('/cart') ? 'topbar-icon active' : 'topbar-icon'}

                aria-label="Cart"

              >

                <Icon name="cart" />

                {cartCount > 0 && <span key={cartCount} className="topbar-count cart-pop">{cartCount}</span>}

              </a>

            )}

            <div style={{ position: 'relative' }} ref={menuRef}>

              <button

                className={menuOpen || ['/account', '/support', '/wishlist'].some((p) => pathname.startsWith(p)) ? 'topbar-avatar active' : 'topbar-avatar'}

                onClick={() => setMenuOpen(!menuOpen)}

                aria-label="Account menu"

              >

                {initial}

              </button>

              {isAdmin && adminCount > 0 && (

                <span className="topbar-count" style={{ position: 'absolute', top: -4, right: -4, pointerEvents: 'none' }}>

                  {isAdmin ? adminCount : accountCount + helpCount}

                </span>

              )}

              {menuOpen && (

                <div className="topbar-menu">

                  <div className="menu-head">

                    <strong style={{ fontSize: 14 }}>{user.email}</strong>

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

                  {!isAdmin && (

                   <a href="/legal">📄 Terms &amp; policies</a>

                  )}

                  {!isAdmin && roleLoaded && !isVendor && acceptedVendorTerms && (

                    <a href="/vendor-signup">🏪 Become a Vendor</a>

                  )}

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

                  <button onClick={handleLogout}>🚪 Log out</button>

                </div>

              )}

            </div>

          </>

        )}

      </div>

    </header>

  )

}


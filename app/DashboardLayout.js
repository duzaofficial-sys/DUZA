'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'
import StoreLinkBar from './dashboard/StoreLinkBar'

const navItems = [
  { key: 'overview', label: 'Dashboard', icon: '📊' },
  { key: 'store', label: 'My Store', icon: '🏪' },
  { key: 'products', label: 'Products', icon: '📦' },
  { key: 'orders', label: 'Orders', icon: '🧾' },
  { key: 'customers', label: 'Customers', icon: '👥' },
  { key: 'messages', label: 'Messages', icon: '💬' },
  { key: 'promotions', label: 'Promotions', icon: '⭐' },
  { key: 'reviews', label: 'Reviews', icon: '📝' },
  { key: 'notifications', label: 'Notifications', icon: '🔔' },
  { key: 'analytics', label: 'Store Analytics', icon: '📈' },
  { key: 'settings', label: 'Store Settings', icon: '⚙️' },
  { key: 'help', label: 'Help & Support', icon: '❓' }
]

export default function DashboardLayout({ active, setActive, onLogout, badges: baseBadges = {}, children }) {
  const [ordersToHandle, setOrdersToHandle] = useState(0)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    let alive = true
    async function loadOrdersBadge() {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) return
      const { data: vendor } = await supabase
        .from('vendors')
        .select('id')
        .eq('user_id', userData.user.id)
        .maybeSingle()
      if (!vendor) return
      const { count: pending } = await supabase
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('vendor_id', vendor.id)
        .eq('status', 'pending')
      const { count: waiting } = await supabase
        .from('delivery_requests')
        .select('id', { count: 'exact', head: true })
        .eq('vendor_id', vendor.id)
        .eq('status', 'waiting')
      if (alive) setOrdersToHandle((pending || 0) + (waiting || 0))
    }
    loadOrdersBadge()
    const timer = setInterval(loadOrdersBadge, 15000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [active])

  useEffect(() => {
    if (!mobileOpen) return
    function onKey(e) {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    const wide = window.matchMedia('(min-width: 901px)')
    function onWide(e) {
      if (e.matches) setMobileOpen(false)
    }
    document.addEventListener('keydown', onKey)
    wide.addEventListener('change', onWide)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      wide.removeEventListener('change', onWide)
      document.body.style.overflow = previous
    }
  }, [mobileOpen])
  useEffect(() => {
    function measure() {
      const bar = document.querySelector('.topbar')
      if (bar) document.documentElement.style.setProperty('--topbar-h', bar.offsetHeight + 'px')
    }
    measure()
    window.addEventListener('resize', measure)
    const bar = document.querySelector('.topbar')
    let observer
    if (bar && window.ResizeObserver) {
      observer = new ResizeObserver(measure)
      observer.observe(bar)
    }
    return () => {
      window.removeEventListener('resize', measure)
      if (observer) observer.disconnect()
    }
  }, [])
  const badges = { ...baseBadges, orders: ordersToHandle }
  const current = navItems.find((item) => item.key === active)

  return (
    <div className="vp-wrap">
      <div className="vp-topbar">
        <button type="button" onClick={() => setMobileOpen(true)}>☰ Menu</button>
        <span className="vp-current">{current ? current.icon + ' ' + current.label : 'Dashboard'}</span>
      </div>

      {mobileOpen && <div className="vp-scrim" onClick={() => setMobileOpen(false)} />}

      <aside className={mobileOpen ? 'vp-sidebar open' : 'vp-sidebar'}>
        <div className="vp-title">
          <span>Vendor Panel</span>
          <button type="button" className="vp-close" aria-label="Close menu" onClick={() => setMobileOpen(false)}>✕</button>
        </div>

        {navItems.map((item) => (
          <div
            key={item.key}
            className={active === item.key ? 'vp-item active' : 'vp-item'}
            onClick={() => {
              setActive(item.key)
              setMobileOpen(false)
            }}
          >
            <span className="vp-label">
              <span>{item.icon}</span> {item.label}
            </span>
            {badges[item.key] > 0 && <span className="vp-badge">{badges[item.key]}</span>}
          </div>
        ))}

        <a href="/account" className="vp-link">🛍️ My Shopping</a>

        <div className="vp-logout" onClick={onLogout}>🚪 Logout</div>
      </aside>

      {!mobileOpen && (
        <button type="button" className="vp-fab" aria-label="Open menu" onClick={() => setMobileOpen(true)}>☰</button>
      )}

      <main className="vp-content">
        <StoreLinkBar />
        {children}
      </main>
    </div>
  )
}
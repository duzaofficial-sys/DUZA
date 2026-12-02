'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'

const navItems = [
  { key: 'overview', label: 'Overview', icon: '📊' },
  { key: 'inbox', label: 'Inbox', icon: '💬' },
  { key: 'vendors', label: 'Vendors', icon: '🏪' },
  { key: 'orders', label: 'Orders', icon: '🧾' },
  { key: 'products', label: 'Products', icon: '📦' },
  { key: 'promotions', label: 'Promotions', icon: '⭐' },
  { key: 'announcements', label: 'Announcements', icon: '📣' },
  { key: 'settings', label: 'Settings', icon: '⚙️' },
  { key: 'payouts', label: 'Payouts', icon: '🎁' },
  { key: 'reviews', label: 'Reviews', icon: '📝' },
  { key: 'logistics', label: 'Logistics', icon: '🛵' },
  { key: 'refunds', label: 'Refunds', icon: '↩️' },
  { key: 'push', label: 'Send alert', icon: '🔔' },
  { key: 'sales', label: 'Sales', icon: '📈' },
  { key: 'access', label: 'Access', icon: '🚦' }   
]

export default function AdminLayout({ active, setActive, onLogout, badges: baseBadges = {}, children }) {
  const [unread, setUnread] = useState(0)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    let alive = true
    async function loadUnread() {
      const { count } = await supabase
        .from('support_messages')
        .select('id', { count: 'exact', head: true })
        .eq('sender', 'user')
        .eq('is_read', false)
      if (alive) setUnread(count || 0)
    }
    loadUnread()
    const timer = setInterval(loadUnread, 15000)
    window.addEventListener('support-read', loadUnread)
    return () => {
      alive = false
      clearInterval(timer)
      window.removeEventListener('support-read', loadUnread)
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

  const badges = { ...baseBadges, inbox: unread }
  const current = navItems.find((item) => item.key === active)

  return (
    <div className="vp-wrap">
      <div className="vp-topbar">
        <button type="button" onClick={() => setMobileOpen(true)}>☰ Menu</button>
        <span className="vp-current">{current ? current.icon + ' ' + current.label : 'Admin Panel'}</span>
      </div>

      {mobileOpen && <div className="vp-scrim" onClick={() => setMobileOpen(false)} />}

      <aside className={mobileOpen ? 'vp-sidebar open' : 'vp-sidebar'}>
        <div className="vp-title">
          <span>Admin Panel</span>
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

        <div className="vp-logout" onClick={onLogout}>🚪 Logout</div>
      </aside>

      {!mobileOpen && (
        <button type="button" className="vp-fab" aria-label="Open menu" onClick={() => setMobileOpen(true)}>☰</button>
      )}

      <main className="vp-content">{children}</main>
    </div>
  )
}
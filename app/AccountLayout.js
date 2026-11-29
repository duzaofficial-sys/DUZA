'use client'
import { useState, useEffect } from 'react'

const navItems = [
  { key: 'overview', label: 'Overview', icon: '📊' },
  { key: 'orders', label: 'My Orders', icon: '🧾' },
  { key: 'messages', label: 'Messages', icon: '💬' },
  { key: 'profile', label: 'My Profile', icon: '👤' },
  { key: 'settings', label: 'Account Settings', icon: '⚙️' },
  { key: 'reviews', label: 'Reviews', icon: '📝' }
]

export default function AccountLayout({ active, setActive, onLogout, badges = {}, children }) {
  const [mobileOpen, setMobileOpen] = useState(false)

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

  const current = navItems.find((item) => item.key === active)

  return (
    <div className="vp-wrap">
      <div className="vp-topbar">
        <button type="button" onClick={() => setMobileOpen(true)}>☰ Menu</button>
        <span className="vp-current">{current ? current.icon + ' ' + current.label : 'My Account'}</span>
      </div>

      {mobileOpen && <div className="vp-scrim" onClick={() => setMobileOpen(false)} />}

      <aside className={mobileOpen ? 'vp-sidebar open' : 'vp-sidebar'}>
        <div className="vp-title">
          <span>My Account</span>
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

        <a href="/rewards" className="vp-link">🎁 Rewards</a>
        <a href="/wishlist" className="vp-link">❤️ Wishlist</a>
        <a href="/support" className="vp-link">❓ Help &amp; Support</a>

        <div className="vp-logout" onClick={onLogout}>🚪 Logout</div>
      </aside>

      {/* {!mobileOpen && (
        <button type="button" className="vp-fab" aria-label="Open menu" onClick={() => setMobileOpen(true)}>☰</button>
      )} */}

      <main className="vp-content">{children}</main>
    </div>
  )
}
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

  const badges = { ...baseBadges, inbox: unread }

  return (
    <div className="acct-wrap">
      <div className="acct-sidebar">
        <div className="acct-title" style={{ padding: '0 20px 20px', fontWeight: 800, fontSize: 18, color: '#D4AF37' }}>
          Admin Panel
        </div>

        {navItems.map((item) => (
          <div
            key={item.key}
            onClick={() => setActive(item.key)}
            className={active === item.key ? 'acct-item active' : 'acct-item'}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span>{item.icon}</span> {item.label}
            </span>
            {badges[item.key] > 0 && <span className="acct-badge">{badges[item.key]}</span>}
          </div>
        ))}

        <div onClick={onLogout} className="acct-item acct-logout">
          🚪 Logout
        </div>
      </div>

      <div className="acct-content">{children}</div>
    </div>
  )
}
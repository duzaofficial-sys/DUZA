'use client'

const navItems = [
  { key: 'overview', label: 'Overview', icon: '📊' },
  { key: 'orders', label: 'My Orders', icon: '🧾' },
  { key: 'messages', label: 'Messages', icon: '💬' },
  { key: 'profile', label: 'My Profile', icon: '👤' },
  { key: 'settings', label: 'Account Settings', icon: '⚙️' },
  { key: 'reviews', label: 'Reviews', icon: '📝' },
]

export default function AccountLayout({ active, setActive, onLogout, badges = {}, children }) {
  return (
    <div className="acct-wrap">
      <div className="acct-sidebar">
        <div className="acct-title" style={{ padding: '0 20px 20px', fontWeight: 800, fontSize: 18, color: '#d4a62a' }}>
          My Account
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
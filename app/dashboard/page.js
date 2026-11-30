'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabaseClient'
import DashboardLayout from '../DashboardLayout'
import MyStore from './MyStore'
import Products from './Products'
import Orders from './Orders'
import VendorOverview from './VendorOverview'
import Customers from './Customers'
import StoreSettings from './StoreSettings'
import Messages from './Messages'
import Reviews from './Reviews'
import Promotions from './Promotions'
import Analytics from './Analytics'
import Notifications from './Notifications'
import PageLoader, { vendorTips } from '../PageLoader'
import MyPayouts from './MyPayouts'
import SectionSeen from './SectionSeen'
import SalesCharts from './SalesCharts'

export default function Dashboard() {
  const router = useRouter()
  const [active, setActive] = useState('overview')
  const [vendorId, setVendorId] = useState(null)
  const [vendorName, setVendorName] = useState('')
  const [loading, setLoading] = useState(true)

  const [stats, setStats] = useState({
    totalSales: 0,
    totalOrders: 0,
    pendingOrders: 0,
    completedOrders: 0,
    totalProducts: 0,
    lowStockProducts: 0,
    unreadMessages: 0
  })
  const [unreadNotifCount, setUnreadNotifCount] = useState(0)
  const [unreadReviewCount, setUnreadReviewCount] = useState(0)
  const [waitingRequests, setWaitingRequests] = useState(0)
  const [subExpires, setSubExpires] = useState(null)
  useEffect(() => {
    async function init() {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) {
        router.push('/login')
        return
      }

      const { data: vendorData } = await supabase
        .from('vendors')
        .select('id, name, subscription_expires_at')
        .eq('user_id', userData.user.id)
        .single()

      if (!vendorData) {
        router.push('/vendor-signup')
        return
      }

      setVendorId(vendorData.id)
      setVendorName(vendorData.name)
      setSubExpires(vendorData.subscription_expires_at || null)
      await loadStats(vendorData.id)
      await loadUnreadNotifications(vendorData.id)
      await loadUnreadReviews(vendorData.id)
      await loadWaitingRequests(vendorData.id)
      setLoading(false)

      const go = new URLSearchParams(window.location.search).get('go')
      if (go) setActive(go)
    }
    init()
  }, [])

  async function loadStats(vId) {
    const { data: orders } = await supabase.from('orders').select('*').eq('vendor_id', vId)
    const { data: products } = await supabase.from('products').select('*').eq('vendor_id', vId)
    const { data: messages } = await supabase.from('messages').select('id, is_read').eq('vendor_id', vId).eq('sender', 'buyer')

    const totalSales = (orders || []).reduce((sum, o) => sum + Number(o.total_amount || 0), 0)
    const pendingOrders = (orders || []).filter((o) => o.status === 'pending').length
    const completedOrders = (orders || []).filter((o) => o.status === 'completed').length
    const lowStockProducts = (products || []).filter((p) => p.stock <= 3).length
    const unreadMessages = (messages || []).filter((m) => !m.is_read).length

    setStats({
      totalSales,
      totalOrders: (orders || []).length,
      pendingOrders,
      completedOrders,
      totalProducts: (products || []).length,
      lowStockProducts,
      unreadMessages
    })
  }
  async function loadWaitingRequests(vId) {
    const { count } = await supabase
      .from('delivery_requests')
      .select('id', { count: 'exact', head: true })
      .eq('vendor_id', vId)
      .eq('status', 'waiting')
    setWaitingRequests(count || 0)
  }
  async function loadUnreadReviews(vId) {
    const { count } = await supabase
      .from('reviews')
      .select('id', { count: 'exact', head: true })
      .eq('vendor_id', vId)
      .eq('vendor_seen', false)
    setUnreadReviewCount(count || 0)
  }
async function loadUnreadNotifications(vId) {
    const { count } = await supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('vendor_id', vId)
      .eq('is_read', false)
    setUnreadNotifCount(count || 0)
    window.dispatchEvent(new Event('duza-notifs-changed'))
  }
  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/')
  }

  if (loading) {
    return <PageLoader label="Opening your dashboard" tips={vendorTips} />
  }

  const statCards = [
    { label: 'Total Sales', value: '₦' + stats.totalSales.toLocaleString(), icon: '💰' },
    { label: 'Total Orders', value: stats.totalOrders, icon: '🧾' },
    { label: 'Pending Orders', value: stats.pendingOrders, icon: '⏳' },
    { label: 'Completed Orders', value: stats.completedOrders, icon: '✅' },
    { label: 'Total Products', value: stats.totalProducts, icon: '📦' },
    { label: 'Low Stock Products', value: stats.lowStockProducts, icon: '⚠️' },
    { label: 'Unread Messages', value: stats.unreadMessages, icon: '💬' }
  ]
  const daysLeft = subExpires ? Math.ceil((new Date(subExpires) - new Date()) / 86400000) : null
  const knownSections = [
    'overview', 'store', 'products', 'addProduct', 'orders', 'settings',
    'messages', 'reviews', 'promotions', 'analytics', 'notifications', 'customers', 'help'
  ]

  return (
    <DashboardLayout
      active={active}
      setActive={setActive}
      onLogout={handleLogout}
      badges={{
        orders: stats.pendingOrders + waitingRequests,
        messages: stats.unreadMessages,
        reviews: unreadReviewCount,
        notifications: unreadNotifCount
      }}
    >
      <SectionSeen active={active} />
          {daysLeft !== null && daysLeft <= 7 && (
        <div
          className="card"
          style={{
            marginBottom: 16,
            borderLeft: '4px solid ' + (daysLeft <= 0 ? '#b91c1c' : '#D4AF37'),
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10
          }}
        >
          <div>
            <strong style={{ color: 'var(--ink)' }}>
              {daysLeft <= 0
                ? 'Your subscription has expired'
                : 'Your subscription ends in ' + daysLeft + (daysLeft === 1 ? ' day' : ' days')}
            </strong>
            <p className="text-muted" style={{ fontSize: 14, margin: '4px 0 0' }}>
              {daysLeft <= 0
                ? 'Your shop is not taking new orders until you renew.'
                : 'Renew before ' + new Date(subExpires).toDateString() + ' to keep your shop open.'}
            </p>
          </div>
          <a href="/subscribe" className="btn" style={{ padding: '8px 14px', fontSize: 13 }}>Renew now</a>
        </div>
      )}
      {active === 'overview' && <VendorOverview vendorId={vendorId} go={setActive} />}
      {false && (
        <div>
          <h1 style={{ color: 'var(--ink)' }}>Welcome back, {vendorName}</h1>
          <p className="text-muted" style={{ marginBottom: 24 }}>Here's how your store is doing.</p>

          <div className="grid">
            {statCards.map((card) => (
              <div key={card.label} className="card" style={{ borderTop: '4px solid #D4AF37' }}>
                <div style={{ fontSize: 26, marginBottom: 6 }}>{card.icon}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>{card.value}</div>
                <div className="text-muted" style={{ fontSize: 13 }}>{card.label}</div>
              </div>
            ))}
          </div>

          <div className="card" style={{ marginTop: 24 }}>
            <h3 style={{ color: 'var(--ink)' }}>Sales & Orders Charts</h3>
            <p className="text-muted" style={{ fontSize: 14 }}>
              See full breakdowns and best-sellers in Store Analytics.
            </p>
          </div>
        </div>
      )}

      {active === 'store' && <MyStore vendorId={vendorId} />}
      {(active === 'products' || active === 'addProduct') && <Products vendorId={vendorId} />}
      {active === 'orders' && <Orders vendorId={vendorId} onStatusChange={() => { loadStats(vendorId); loadWaitingRequests(vendorId); window.dispatchEvent(new Event('duza-notifs-changed')) }} />}
      {active === 'customers' && <Customers vendorId={vendorId} go={setActive} />}    
      {active === 'settings' && <StoreSettings vendorId={vendorId} />}
      {active === 'messages' && <Messages vendorId={vendorId} onRead={() => loadStats(vendorId)} />}
      {active === 'reviews' && <Reviews vendorId={vendorId} onReplied={() => loadUnreadReviews(vendorId)} />}
      {active === 'payouts' && <MyPayouts />}
      {active === 'promotions' && <Promotions vendorId={vendorId} />}
      {active === 'analytics' && (
  <>
    <SalesCharts />
    <Analytics vendorId={vendorId} />
  </>
)}

      {active === 'notifications' && <Notifications vendorId={vendorId} onRead={() => loadUnreadNotifications(vendorId)} />}

      {active === 'help' && (
        <div className="card">
          <h2 style={{ color: 'var(--ink)' }}>Help & Support</h2>
          <p className="text-muted">Need help? Reach the DUZA team and we'll get back to you.</p>
        </div>
      )}

      {!knownSections.includes(active) && (
        <div className="card">
          <h2 style={{ color: 'var(--ink)' }}>{active}</h2>
          <p className="text-muted">This section is being built next.</p>
        </div>
      )}
    </DashboardLayout>
  )
}
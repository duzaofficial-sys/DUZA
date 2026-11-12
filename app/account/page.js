'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabaseClient'
import AccountLayout from '../AccountLayout'
import MyOrders from './MyOrders'
import AccountOverview from './AccountOverview'
import CustomerMessages from './CustomerMessages'
import MyProfile from './MyProfile'
import AccountSettings from './AccountSettings'

const statusLabels = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  ready_for_delivery: 'Ready',
  completed: 'Completed',
  cancelled: 'Cancelled',
  refunded: 'Refunded'
}

export default function Account() {
  const router = useRouter()
  const [active, setActive] = useState('overview')
  const [userId, setUserId] = useState(null)
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(true)
  const [orders, setOrders] = useState([])
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [quotedCount, setQuotedCount] = useState(0)
  const [profile, setProfile] = useState(null)


useEffect(() => {
  let mounted = true

  async function init() {
    try {
      const authPromise = supabase.auth.getUser()

      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Authentication request timed out')), 10000)
      })

      const { data, error } = await Promise.race([
        authPromise,
        timeoutPromise
      ])

      if (error) throw error

      if (!data?.user) {
        router.replace('/login')
        return
      }

      if (!mounted) return

      const uid = data.user.id

      setUserId(uid)
      setEmail(data.user.email || '')

      const tab = new URLSearchParams(window.location.search).get('tab')

      if (['overview', 'orders', 'messages', 'profile', 'settings'].includes(tab)) {
        setActive(tab)
      }

      setLoading(false)

      const results = await Promise.allSettled([
        loadOrders(uid),
        loadUnread(uid),
        loadProfile(uid),
        loadQuoted(uid)
      ])

      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          console.error(`ACCOUNT DATA LOAD FAILED (${index}):`, result.reason)
        }
      })

    } catch (e) {
      console.error('ACCOUNT LOAD FAILED:', e)
      if (mounted) setLoading(false)
    }
  }

  init()

  return () => {
    mounted = false
  }
}, [router])

  async function loadOrders(uid) {
    const { data } = await supabase
      .from('orders')
      .select('id, status, total_amount, created_at')
      .eq('buyer_id', uid)
      .order('id', { ascending: false })
    setOrders(data || [])
  }

  async function loadUnread(uid) {
    const { count } = await supabase
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .eq('buyer_id', uid)
      .eq('sender', 'vendor')
      .eq('is_read', false)
    setUnreadMessages(count || 0)
  }

  async function loadProfile(uid) {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', uid)
      .maybeSingle()
    setProfile(data || null)
  }
    async function loadQuoted(uid) {
    const { count } = await supabase
      .from('delivery_requests')
      .select('id', { count: 'exact', head: true })
      .eq('buyer_id', uid)
      .eq('status', 'quoted')
    setQuotedCount(count || 0)
  }
  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/')
  }

  if (loading) {
    return <p className="text-muted" style={{ textAlign: 'center', marginTop: 60 }}>Loading your account...</p>
  }

  const finished = ['completed', 'cancelled', 'refunded']
  const inProgress = orders.filter((o) => !finished.includes(o.status)).length
  const completed = orders.filter((o) => o.status === 'completed').length
  const recent = orders.slice(0, 3)
  const welcomeName = profile?.full_name ? profile.full_name.split(' ')[0] : email.split('@')[0]
  const profileIncomplete = !profile || !profile.full_name || !profile.phone || !profile.delivery_address || !profile.university

  const statCards = [
    { label: 'Total Orders', value: orders.length, icon: '🧾' },
    { label: 'In Progress', value: inProgress, icon: '⏳' },
    { label: 'Completed', value: completed, icon: '✅' },
    { label: 'Unread Messages', value: unreadMessages, icon: '💬' }
  ]

  return (
    <AccountLayout
      active={active}
      setActive={setActive}
      onLogout={handleLogout}
      badges={{ messages: unreadMessages, orders: quotedCount }}
    >
      {active === 'overview' && <AccountOverview userId={userId} go={setActive} />}
      {false && (
        <div>
          <h1 style={{ color: 'var(--ink)' }}>Welcome back, {welcomeName}</h1>
          <p className="text-muted" style={{ marginBottom: 24 }}>Here's what's happening with your orders.</p>

          {profileIncomplete && (
            <div className="card" style={{ marginBottom: 20, borderLeft: '4px solid #d4a62a', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong style={{ color: 'var(--ink)' }}>Finish your profile</strong>
                <p className="text-muted" style={{ fontSize: 14, margin: '4px 0 0' }}>
                  Save your name, phone, delivery address and location so you don't have to type them each time.
                </p>
              </div>
              <button onClick={() => setActive('profile')} className="btn" style={{ padding: '8px 14px', fontSize: 13 }}>
                Complete profile
              </button>
            </div>
          )}

          <div className="grid">
            {statCards.map((card) => (
              <div key={card.label} className="card" style={{ borderTop: '4px solid #d4a62a' }}>
                <div style={{ fontSize: 26, marginBottom: 6 }}>{card.icon}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>{card.value}</div>
                <div className="text-muted" style={{ fontSize: 13 }}>{card.label}</div>
              </div>
            ))}
          </div>

          <div className="card" style={{ marginTop: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ color: 'var(--ink)', margin: 0 }}>Recent Orders</h3>
              <button onClick={() => setActive('orders')} className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 13 }}>
                View all
              </button>
            </div>

            {recent.length === 0 && (
              <p className="text-muted" style={{ fontSize: 14 }}>
                No orders yet. <a href="/store">Start shopping</a>
              </p>
            )}

            {recent.map((o) => (
              <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderTop: '1px solid var(--border)' }}>
                <div>
                  <strong>Order #{o.id}</strong>
                  <p className="text-muted" style={{ fontSize: 12, margin: '2px 0 0' }}>
                    {new Date(o.created_at).toLocaleDateString()} · ₦{o.total_amount}
                  </p>
                </div>
                <span className={o.status === 'completed' ? 'badge badge-green' : 'badge badge-orange'}>
                  {statusLabels[o.status] || o.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {active === 'orders' && <MyOrders userId={userId} onChange={() => loadQuoted(userId)} />}
      {active === 'messages' && <CustomerMessages userId={userId} onRead={() => loadUnread(userId)} />}
      {active === 'profile' && <MyProfile userId={userId} onSaved={() => loadProfile(userId)} />}
      {active === 'settings' && <AccountSettings />}
    </AccountLayout>
  )
}
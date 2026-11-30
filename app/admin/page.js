
'use client'

import { useState, useEffect, useRef } from 'react'

import { useRouter } from 'next/navigation'

import { supabase } from '../../lib/supabaseClient'

import AdminLayout from '../AdminLayout'

import Vendors from './Vendors'

import AdminOrders from './AdminOrders'

import AdminProducts from './AdminProducts'

import AdminPromotions from './AdminPromotions'

import Announcements from './Announcements'

import Inbox from './Inbox'

import PlatformSettings from './PlatformSettings'

import TwoStep from './TwoStep'

import DeliveryPayouts from './DeliveryPayouts'

import PageLoader from '../PageLoader'

import AdminReports from './AdminReports'

import AdminReviews from './AdminReviews'

import VendorPayouts from './VendorPayouts'

import Logistics from './Logistics'

import LogisticsPayouts, { MoneyOverview } from './LogisticsPayouts'

import AdminRefunds from './AdminRefunds'

import PushBroadcast from './PushBroadcast'

import AdminSales from './AdminSales'

import AccessSwitches from './AccessSwitches'


function naira(value) {

  return '₦' + Math.round(Number(value) || 0).toLocaleString()

}

export default function Admin() {

  const router = useRouter()

  const [active, setActive] = useState('overview')

  const [loading, setLoading] = useState(true)

  const [denied, setDenied] = useState(false)

  const [stepNeeded, setStepNeeded] = useState(null)

  const [stats, setStats] = useState(null)

  const [ready, setReady] = useState(false)

  const [toasts, setToasts] = useState([])

  const seenRef = useRef(null)

  useEffect(() => {

    async function init() {

      const { data: userData } = await supabase.auth.getUser()

      if (!userData?.user) {

        router.push('/login')

        return

      }

      const { data: adminRow } = await supabase

        .from('admins')

        .select('user_id')

        .eq('user_id', userData.user.id)

        .maybeSingle()

      if (!adminRow) {

        setDenied(true)

        setLoading(false)

        return

      }

      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()

      if (!aal || aal.currentLevel !== 'aal2') {

        setStepNeeded(aal && aal.nextLevel === 'aal2' ? 'verify' : 'enroll')

        setLoading(false)

        return

      }

      await loadStats()

      setReady(true)

      setLoading(false)

    }

    init()

  }, [])

  async function loadStats() {

    const head = { count: 'exact', head: true }

    const { data: vendors } = await supabase.from('vendors').select('id, is_approved, subscription_expires_at')

    const { data: orders } = await supabase.from('orders').select('id, total_amount, delivery_fee, status')

    const { data: items } = await supabase.from('order_items').select('order_id, quantity, price_at_purchase')

    const { data: promos } = await supabase.from('promotions').select('id, status, promotion_price, ends_at')

    const { count: productCount } = await supabase.from('products').select('id', head)

    const { count: owedCount } = await supabase.from('free_delivery_grants').select('id', head).eq('status', 'owed')

    const { count: reportsWaiting } = await supabase

      .from('order_reports')

      .select('id', head)

      .eq('status', 'open')

      .neq('last_sender_role', 'admin')

    const { count: failedRefunds } = await supabase.from('orders').select('id', head).eq('refund_status', 'failed')

    const { count: flaggedReviews } = await supabase.from('reviews').select('id', head).eq('flagged', true)

    const { count: deliveriesToAssign } = await supabase

      .from('deliveries')

      .select('id', head)

      .in('status', ['pending_assignment', 'failed'])

    const { data: paySummary } = await supabase.rpc('admin_vendor_payout_summary')

    const eligibleVendors = (paySummary || []).filter((v) => Number(v.eligible) + Number(v.adjustments) > 0).length

    const now = new Date()

    const soon = new Date()

    soon.setDate(soon.getDate() + 7)

    const vendorList = vendors || []

    const orderList = orders || []

    const itemList = items || []

    const promoList = promos || []

    const itemTotals = {}

    for (const i of itemList) {

      itemTotals[i.order_id] = (itemTotals[i.order_id] || 0) + Number(i.price_at_purchase) * i.quantity

    }

    let serviceFees = 0

    for (const o of orderList) {

      if (itemTotals[o.id] === undefined) continue

      const fee = Number(o.total_amount || 0) - Number(o.delivery_fee || 0) - itemTotals[o.id]

      if (fee > 0) serviceFees += fee

    }

    const subscribed = (v) => v.subscription_expires_at && new Date(v.subscription_expires_at) > now

    setStats({

      totalVendors: vendorList.length,

      pendingVendors: vendorList.filter((v) => !v.is_approved).length,

      activeShops: vendorList.filter((v) => v.is_approved && subscribed(v)).length,

      expiringSoon: vendorList.filter((v) => v.is_approved && subscribed(v) && new Date(v.subscription_expires_at) < soon).length,

      totalOrders: orderList.length,

      inProgress: orderList.filter((o) => !['completed', 'cancelled', 'refunded'].includes(o.status)).length,

      paidByCustomers: orderList.reduce((sum, o) => sum + Number(o.total_amount || 0), 0),

      serviceFees,

      promoFees: promoList.reduce((sum, p) => sum + Number(p.promotion_price || 0), 0),

      livePromos: promoList.filter((p) => p.status === 'active' && (!p.ends_at || new Date(p.ends_at) > now)).length,

      totalProducts: productCount || 0,

      owedGrants: owedCount || 0,

      reportsWaiting: reportsWaiting || 0,

      failedRefunds: failedRefunds || 0,

      flaggedReviews: flaggedReviews || 0,

      deliveriesToAssign: deliveriesToAssign || 0,

      eligibleVendors

    })

  }

  function showToast(message, target) {

    const id = Date.now() + Math.random()

    setToasts((all) => [...all, { id, message, target }])

    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), 7000)

  }

  // Listens live. Starts once the admin is fully logged in.

  useEffect(() => {

    if (!ready) return

    const channel = supabase

      .channel('admin-alerts')

      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'order_reports' }, (payload) => {

        showToast('⚠️ New problem report on order #' + payload.new.order_id, 'orders')

        loadStats()

      })

      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'report_messages' }, (payload) => {

        if (payload.new.sender_role === 'admin') return

        showToast('💬 New reply on a problem report', 'orders')

        loadStats()

      })

      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'deliveries' }, (payload) => {

        showToast('🛵 Order #' + payload.new.order_id + ' needs a rider', 'logistics')

        loadStats()

      })

      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'deliveries' }, (payload) => {

        const s = payload.new.status

        if (s === 'picked_up') showToast('🛵 Order #' + payload.new.order_id + ' was picked up', 'logistics')

        if (s === 'delivered') showToast('✅ Order #' + payload.new.order_id + ' was delivered', 'logistics')

        if (s === 'failed') showToast('⚠️ Delivery failed for order #' + payload.new.order_id, 'logistics')

        loadStats()

      })

      .subscribe()

    return () => {

      supabase.removeChannel(channel)

    }

  }, [ready])

  useEffect(() => {

    if (!ready) return

    async function checkNews() {

      const head = { count: 'exact', head: true }

      const [flags, shopsWaiting, support, failed] = await Promise.all([

        supabase.from('reviews').select('id', head).eq('flagged', true),

        supabase.from('vendors').select('id', head).eq('is_approved', false),

        supabase.from('support_messages').select('id', head).eq('sender', 'user').eq('is_read', false),

        supabase.from('orders').select('id', head).eq('refund_status', 'failed')

      ])

      const now = {

        flags: flags.count || 0,

        shops: shopsWaiting.count || 0,

        support: support.count || 0,

        failed: failed.count || 0

      }

      const before = seenRef.current

      if (before) {

        if (now.flags > before.flags) showToast('🚩 A shop flagged a review', 'reviews')

        if (now.shops > before.shops) showToast('🏪 A new shop is waiting for approval', 'vendors')

        if (now.support > before.support) showToast('💬 New message in the Inbox', 'inbox')

        if (now.failed > before.failed) showToast('⚠️ A refund failed and needs you', 'orders')

        if (now.flags !== before.flags || now.shops !== before.shops || now.support !== before.support || now.failed !== before.failed) {

          loadStats()

          window.dispatchEvent(new Event('duza-alerts-changed'))

        }

      }

      seenRef.current = now

    }

    checkNews()

    const timer = setInterval(checkNews, 15000)

    return () => clearInterval(timer)

  }, [ready])

  async function handleLogout() {

    await supabase.auth.signOut()

    router.push('/')

  }

  if (loading) {

   return <PageLoader label="Opening the admin panel" tips={[]} />

  }

  if (stepNeeded) {

    return <TwoStep mode={stepNeeded} onDone={() => window.location.reload()} onLogout={handleLogout} />

  }

  if (denied) {

    return (

      <div className="container narrow" style={{ textAlign: 'center', marginTop: 80 }}>

        <div className="card">

          <h2 style={{ color: 'var(--ink)' }}>Access denied</h2>

          <p className="text-muted">This area is for DUZA admins only.</p>

          <a href="/store" className="btn" style={{ display: 'inline-block', marginTop: 12 }}>Back to the Shop</a>

        </div>

      </div>

    )

  }

  const cardTargets = {

    'Total Vendors': 'vendors',

    'Active Shops': 'vendors',

    'Subscriptions Ending in 7 Days': 'vendors',

    'Total Products': 'products',

    'Total Orders': 'orders',

    'Orders In Progress': 'orders',

    'Paid by Customers': 'orders',

    'Service Fees Earned': 'orders',

    'Promotion Fees': 'promotions',

    'Live Promotions': 'promotions'

  }

  const shopCards = [

    { label: 'Total Vendors', value: stats.totalVendors, icon: '🏪' },

    { label: 'Active Shops', value: stats.activeShops, icon: '✅' },

    { label: 'Subscriptions Ending in 7 Days', value: stats.expiringSoon, icon: '⏳' },

    { label: 'Total Products', value: stats.totalProducts, icon: '📦' }

  ]

  const moneyCards = [

    { label: 'Total Orders', value: stats.totalOrders, icon: '🧾' },

    { label: 'Orders In Progress', value: stats.inProgress, icon: '🚚' },

    { label: 'Paid by Customers', value: naira(stats.paidByCustomers), icon: '💰' },

    { label: 'Service Fees Earned', value: naira(stats.serviceFees), icon: '🏦' },

    { label: 'Promotion Fees', value: naira(stats.promoFees), icon: '⭐' },

    { label: 'Live Promotions', value: stats.livePromos, icon: '📣' }

  ]

  return (

    <AdminLayout

      active={active}

      setActive={setActive}

      onLogout={handleLogout}

      badges={{

        vendors: stats ? stats.pendingVendors : 0,

        payouts: stats ? stats.owedGrants + stats.eligibleVendors : 0,

        orders: stats ? stats.reportsWaiting + stats.failedRefunds : 0,

        reviews: stats ? stats.flaggedReviews : 0,

        logistics: stats ? stats.deliveriesToAssign : 0,

        refunds: stats ? stats.refundsWaiting : 0,

      }}

    >

          <div style={{ position: 'fixed', top: 16, right: 16, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 8 }}>

        {toasts.map((t) => (

          <div

            key={t.id}

            onClick={() => {

              setActive(t.target)

              setToasts((all) => all.filter((x) => x.id !== t.id))

            }}

            style={{ background: '#0B5E1E', color: '#fff', padding: '12px 16px', borderRadius: 10, boxShadow: '0 4px 14px rgba(0,0,0,0.25)', cursor: 'pointer', fontSize: 14, maxWidth: 300 }}

          >

            {t.message}

            <div style={{ fontSize: 12, opacity: 0.8, marginTop: 2 }}>Tap to open</div>

          </div>

        ))}

      </div>

      {active === 'overview' && (

        <div>

          <h1 style={{ color: 'var(--ink)' }}>Admin Overview</h1>

          <p className="text-muted" style={{ marginBottom: 24 }}>How DUZA is doing right now.</p>

          {stats.pendingVendors > 0 && (

            <div className="card" style={{ marginBottom: 20, borderLeft: '4px solid #D4AF37', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>

              <div>

                <strong style={{ color: 'var(--ink)' }}>

                  {stats.pendingVendors} {stats.pendingVendors === 1 ? 'shop is' : 'shops are'} waiting for approval

                </strong>

                <p className="text-muted" style={{ fontSize: 14, margin: '4px 0 0' }}>

                  Their products stay hidden from the Shop until you approve them.

                </p>

              </div>

              <button onClick={() => setActive('vendors')} className="btn" style={{ padding: '8px 14px', fontSize: 13 }}>

                Review vendors

              </button>

            </div>

          )}

          <p className="section-label">SHOPS</p>

          <div className="grid" style={{ marginBottom: 24 }}>

            {shopCards.map((card) => (

              <div key={card.label} className="card" onClick={() => setActive(cardTargets[card.label])} style={{ borderTop: '4px solid #D4AF37', cursor: 'pointer' }}>

                <div style={{ fontSize: 26, marginBottom: 6 }}>{card.icon}</div>

                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>{card.value}</div>

                <div className="text-muted" style={{ fontSize: 13 }}>{card.label}</div>

              </div>

            ))}

          </div>

          <p className="section-label">SALES AND EARNINGS</p>

          <div className="grid">

            {moneyCards.map((card) => (

              <div key={card.label} className="card" onClick={() => setActive(cardTargets[card.label])} style={{ borderTop: '4px solid #D4AF37', cursor: 'pointer' }}>

                <div style={{ fontSize: 26, marginBottom: 6 }}>{card.icon}</div>

                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>{card.value}</div>

                <div className="text-muted" style={{ fontSize: 13 }}>{card.label}</div>

              </div>

            ))}

          </div>

          <p className="text-muted" style={{ fontSize: 12, marginTop: 14 }}>

            Service fees are worked out from each order's items. Vendor subscription payments are not recorded in the database yet, so they are not counted here. Check your Paystack dashboard for the full money picture.

          </p>

        </div>

      )}

      {active === 'vendors' && <Vendors onChange={loadStats} />}

      {active === 'orders' && (

        <>

          <AdminReports onChange={loadStats} />

          <AdminOrders onChange={loadStats} />

        </>

      )}

      {active === 'payouts' && (

        <>

          <MoneyOverview />

          <VendorPayouts onChange={loadStats} />

          <LogisticsPayouts onChange={loadStats} />

          <div style={{ height: 30 }} />

          <DeliveryPayouts onChange={loadStats} />

        </>

      )}

      {active === 'products' && <AdminProducts />}

      {active === 'promotions' && <AdminPromotions onChange={loadStats} />}

      {active === 'announcements' && <Announcements />}

      {active === 'inbox' && <Inbox />}

      {active === 'reviews' && <AdminReviews onChange={loadStats} />}

      {active === 'settings' && <PlatformSettings />}

      {active === 'logistics' && <Logistics onChange={loadStats} />}

      {active === 'refunds' && <AdminRefunds onChange={loadStats} />}

      {active === 'push' && <PushBroadcast />}

      {active === 'access' && <AccessSwitches />}

      {active === 'sales' && <AdminSales />}

          </AdminLayout>

  )

}


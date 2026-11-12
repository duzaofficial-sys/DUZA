'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabaseClient'

function money(v) {
  return '₦' + Number(v || 0).toLocaleString()
}

const statusInfo = {
  pending: { label: 'Pending', cls: 'badge-orange' },
  confirmed: { label: 'Confirmed', cls: 'badge-green' },
  processing: { label: 'Processing', cls: 'badge-orange' },
  ready_for_delivery: { label: 'Ready', cls: 'badge-green' },
  completed: { label: 'Delivered', cls: 'badge-green' },
  cancelled: { label: 'Cancelled', cls: 'badge-orange' },
  refunded: { label: 'Refunded', cls: 'badge-orange' }
}

export default function AccountOverview({ userId, go }) {
  const [name, setName] = useState('')
  const [orders, setOrders] = useState([])
  const [recent, setRecent] = useState([])
  const [fresh, setFresh] = useState([])
  const [loading, setLoading] = useState(true)
  const freshRef = useRef(null)


useEffect(() => {
  if (!userId) return

  let mounted = true

  async function load() {
    try {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('user_id', userId)
        .maybeSingle()

      if (profileError) throw profileError

      const { data: userData } = await supabase.auth.getUser()
      const email = userData?.user?.email || ''

      if (!mounted) return

      setName(profile?.full_name
        ? profile.full_name.split(' ')[0]
        : email.split('@')[0]
      )

      const { data: orderRows, error: orderError } = await supabase
        .from('orders')
        .select('id, total_amount, status, created_at')
        .eq('buyer_id', userId)
        .order('id', { ascending: false })

      if (orderError) throw orderError

      if (!mounted) return

      const rows = orderRows || []
      setOrders(rows)

      const latest = rows.slice(0, 4)

      if (latest.length > 0) {
        const { data: items, error: itemsError } = await supabase
          .from('order_items')
          .select('order_id, quantity, products(name, images)')
          .in('order_id', latest.map((o) => o.id))

        if (itemsError) throw itemsError

        if (!mounted) return

        setRecent(
          latest.map((o) => {
            const mine = (items || []).filter((i) => i.order_id === o.id)
            const first = mine[0]
            const image = first?.products?.images
              ? first.products.images.split(',').filter(Boolean)[0]
              : null

            return {
              ...o,
              itemName: first?.products?.name || 'Your order',
              extra: Math.max(0, mine.length - 1),
              image
            }
          })
        )
      }

      const { data: prods, error: productsError } = await supabase
        .from('products')
        .select('id, name, price, discount_price, images, vendors!products_vendor_id_fkey(subscription_expires_at)')
        .eq('is_active', true)
        .eq('admin_hidden', false)
        .order('id', { ascending: false })
        .limit(24)

      if (productsError) throw productsError

      if (!mounted) return

      const now = new Date()

      setFresh(
        (prods || [])
          .filter((p) => p.vendors?.subscription_expires_at &&
            new Date(p.vendors.subscription_expires_at) > now)
          .slice(0, 10)
      )

    } catch (error) {
      console.error('ACCOUNT OVERVIEW LOAD FAILED:', error)
    } finally {
      if (mounted) setLoading(false)
    }
  }

  load()

  return () => {
    mounted = false
  }
}, [userId])


  const total = orders.length
  const delivered = orders.filter((o) => o.status === 'completed').length
  const pending = orders.filter((o) => !['completed', 'cancelled', 'refunded'].includes(o.status)).length
  const spent = orders
    .filter((o) => !['cancelled', 'refunded'].includes(o.status))
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0)

  const cards = [
    { icon: '📦', label: 'Total Orders', value: total, link: 'View orders →' },
    { icon: '⏳', label: 'Pending', value: pending, link: 'View details →' },
    { icon: '✅', label: 'Delivered', value: delivered, link: 'View orders →' },
    { icon: '💰', label: 'Total Spent', value: money(spent), link: 'View history →' }
  ]

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', margin: '0 0 2px' }}>Hello, {name || 'there'}!</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Here's what's happening with your account.</p>

      <div className="grid" style={{ marginBottom: 20 }}>
        {cards.map((c) => (
          <div key={c.label} className="card stat-card" onClick={() => go('orders')} style={{ cursor: 'pointer' }}>
            <div className="stat-icon">{c.icon}</div>
            <div>
              <div className="text-muted" style={{ fontSize: 13 }}>{c.label}</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--ink)', lineHeight: 1.2 }}>{loading ? '…' : c.value}</div>
              <span style={{ fontSize: 12, color: 'var(--gold-text)', fontWeight: 600 }}>{c.link}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="ov-banner">
        <div>
          <h3>Welcome to DUZA!</h3>
          <p>Shop, sell and grow with your local community.</p>
          <a href="/store" className="btn">Explore Shop →</a>
        </div>
        <div className="ov-banner-art">🛍️</div>
      </div>

      <div className="ov-two">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <h3 style={{ color: 'var(--ink)', margin: 0 }}>Recent Orders</h3>
            <a onClick={() => go('orders')} style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>View all →</a>
          </div>

          {!loading && recent.length === 0 && (
            <p className="text-muted" style={{ margin: '14px 0 4px' }}>
              No orders yet. <a href="/store">Start shopping</a> and they'll show up here.
            </p>
          )}

          {recent.map((o) => {
            const st = statusInfo[o.status] || { label: o.status, cls: 'badge-orange' }
            return (
              <div key={o.id} className="ov-row" onClick={() => go('orders')}>
                <div style={{
                  width: 52,
                  height: 52,
                  borderRadius: 10,
                  flexShrink: 0,
                  background: o.image ? `url(${o.image}) center/cover no-repeat` : 'var(--tint)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 22
                }}>
                  {!o.image && '🛍️'}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>#{o.id}</div>
                  <div style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {o.itemName}{o.extra > 0 ? ' + ' + o.extra + ' more' : ''}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--ink)', fontWeight: 700 }}>{money(o.total_amount)}</div>
                </div>
                <span className={'badge ' + st.cls}>{st.label}</span>
              </div>
            )
          })}
        </div>

        <div>
          <div className="card" style={{ marginBottom: 20 }}>
            <h3 style={{ color: 'var(--ink)', margin: '0 0 12px' }}>Quick Links</h3>
            <div className="ov-tiles">
              <a className="ov-tile" onClick={() => go('orders')}><span className="ov-tile-icon">🚚</span>Track Orders</a>
              <a className="ov-tile" href="/wishlist"><span className="ov-tile-icon">❤️</span>Wishlist</a>
              <a className="ov-tile" onClick={() => go('profile')}><span className="ov-tile-icon">📍</span>Addresses</a>
              <a className="ov-tile" href="/support"><span className="ov-tile-icon">💬</span>Help &amp; Support</a>
            </div>
          </div>

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ color: 'var(--ink)', margin: 0 }}>Fresh in the Shop</h3>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-secondary" style={{ padding: '2px 10px' }} aria-label="Scroll left" onClick={() => freshRef.current?.scrollBy({ left: -280, behavior: 'smooth' })}>‹</button>
                <button className="btn btn-secondary" style={{ padding: '2px 10px' }} aria-label="Scroll right" onClick={() => freshRef.current?.scrollBy({ left: 280, behavior: 'smooth' })}>›</button>
              </div>
            </div>
            {fresh.length === 0 && !loading && <p className="text-muted" style={{ margin: 0 }}>Nothing new right now.</p>}
            <div ref={freshRef} className="no-scrollbar" style={{ display: 'flex', gap: 12, overflowX: 'auto' }}>
              {fresh.map((p) => {
                const img = p.images ? p.images.split(',').filter(Boolean)[0] : null
                const hasDiscount = p.discount_price && Number(p.discount_price) < Number(p.price)
                return (
                  <a key={p.id} href={'/product/' + p.id} style={{ flex: '0 0 124px', textDecoration: 'none' }}>
                    <div style={{
                      height: 92,
                      borderRadius: 12,
                      background: img ? `url(${img}) center/cover no-repeat` : 'var(--tint)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 28
                    }}>
                      {!img && '🛍️'}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', margin: '6px 0 2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)' }}>{money(hasDiscount ? p.discount_price : p.price)}</div>
                  </a>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
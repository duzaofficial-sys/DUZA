'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabaseClient'

function money(value) {
  return '₦' + Number(value || 0).toLocaleString()
}

export default function Wishlist() {
  const router = useRouter()
  const [items, setItems] = useState([])
  const [userId, setUserId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState('')

  useEffect(() => {
    async function load() {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) {
        router.push('/login')
        return
      }
      setUserId(userData.user.id)
      const { data } = await supabase
        .from('wishlist')
        .select('id, product_id, products(id, name, price, discount_price, stock, images, vendor_id, is_active, admin_hidden)')
        .eq('user_id', userData.user.id)
        .order('id', { ascending: false })
      setItems((data || []).filter((r) => r.products))
      setLoading(false)
    }
    load()
  }, [])

  function showToast(text) {
    setToast(text)
    setTimeout(() => setToast(''), 3000)
  }

  async function remove(row) {
    setItems((list) => list.filter((r) => r.id !== row.id))
    await supabase.from('wishlist').delete().eq('id', row.id).eq('user_id', userId)
  }

  function addToCart(p) {
    const hasDiscount = p.discount_price && Number(p.discount_price) < Number(p.price)
    const price = hasDiscount ? Number(p.discount_price) : Number(p.price)
    const cart = JSON.parse(localStorage.getItem('cart') || '[]')
    const existing = cart.find((i) => i.id === p.id)
    if (existing) {
      if (existing.quantity + 1 > Number(p.stock)) {
        showToast('⚠️ Only ' + p.stock + ' of this in stock')
        return
      }
      existing.quantity += 1
    } else {
      cart.push({ id: p.id, name: p.name, price, quantity: 1, vendorId: p.vendor_id })
    }
    localStorage.setItem('cart', JSON.stringify(cart))
    showToast('✅ ' + p.name + ' added to cart')
  }

  return (
    <div className="container">
      <h1 style={{ color: 'var(--ink)', margin: '0 0 2px' }}>❤️ Your Wishlist</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Things you saved for later.</p>

      {loading && <p className="text-muted">Loading...</p>}

      {!loading && items.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: 36 }}>
          <div style={{ fontSize: 40 }}>🤍</div>
          <p style={{ fontWeight: 700, color: 'var(--ink)', margin: '8px 0 4px' }}>Nothing saved yet</p>
          <p className="text-muted" style={{ marginBottom: 14 }}>Tap the heart on any product to save it here.</p>
          <a href="/store" className="btn" style={{ display: 'inline-block' }}>Browse the Shop</a>
        </div>
      )}

      <div className="grid">
        {items.map((row) => {
          const p = row.products
          const first = p.images ? p.images.split(',').filter(Boolean)[0] : null
          const hasDiscount = p.discount_price && Number(p.discount_price) < Number(p.price)
          const gone = !p.is_active || p.admin_hidden
          const out = Number(p.stock) <= 0
          return (
            <div key={row.id} className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column' }}>
              <a href={'/product/' + p.id} style={{ display: 'block', marginBottom: 10 }}>
                <div style={{
                  height: 150,
                  borderRadius: 8,
                  background: first ? `url(${first}) center/cover no-repeat` : 'var(--tint)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 40
                }}>
                  {!first && '🛍️'}
                </div>
              </a>
              <h3 style={{ fontSize: 15, marginBottom: 6 }}>
                <a href={'/product/' + p.id} style={{ color: 'var(--text)' }}>{p.name}</a>
              </h3>
              <p style={{ margin: '0 0 12px' }}>
                <strong style={{ fontSize: 18, color: 'var(--primary)' }}>{money(hasDiscount ? p.discount_price : p.price)}</strong>
                {hasDiscount && (
                  <span style={{ textDecoration: 'line-through', color: 'var(--text-muted)', fontSize: 13, marginLeft: 8 }}>{money(p.price)}</span>
                )}
              </p>
              {gone && <p style={{ color: 'var(--danger)', fontSize: 13, margin: '0 0 8px' }}>No longer available</p>}
              <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                <button
                  onClick={() => addToCart(p)}
                  disabled={gone || out}
                  className="btn"
                  style={{ flex: 1, opacity: gone || out ? 0.5 : 1 }}
                >
                  {out ? 'Out of stock' : '🛒 Add to Cart'}
                </button>
                <button onClick={() => remove(row)} className="btn btn-secondary" aria-label="Remove from wishlist">✕</button>
              </div>
            </div>
          )
        })}
      </div>

      {toast && (
        <div className="toast-top">
          <span>{toast}</span>
          {toast.startsWith('✅') && <a href="/cart">View cart →</a>}
        </div>
      )}
    </div>
  )
}
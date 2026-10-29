'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function AdminProducts() {
  const [products, setProducts] = useState([])
  const [vendorNames, setVendorNames] = useState({})
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const { data } = await supabase
      .from('products')
      .select('*')
      .order('id', { ascending: false })
      .limit(300)
    const { data: vendorRows } = await supabase.from('vendors').select('id, name')
    const names = {}
    for (const v of vendorRows || []) {
      names[v.id] = v.name
    }
    setVendorNames(names)
    setProducts(data || [])
    setLoading(false)
  }

  async function setHidden(p, hidden) {
    if (hidden) {
      const ok = confirm('Remove "' + p.name + '" from the Shop? The vendor will see it marked as removed and cannot turn it back on.')
      if (!ok) return
    }
    setBusyId(p.id)
    const { data, error } = await supabase
      .from('products')
      .update({ admin_hidden: hidden })
      .eq('id', p.id)
      .select()
    setBusyId(null)
    if (error || !data || data.length === 0) {
      alert('The update did not go through. Check the admin permission on the products table.')
      return
    }
    load()
  }

  let visible = products.filter((p) => {
    const text = [p.name, vendorNames[p.vendor_id], p.category].join(' ').toLowerCase()
    return text.includes(search.toLowerCase())
  })
  if (filter === 'live') visible = visible.filter((p) => p.is_active && !p.admin_hidden)
  if (filter === 'removed') visible = visible.filter((p) => p.admin_hidden)
  if (filter === 'off') visible = visible.filter((p) => !p.is_active)
  if (filter === 'low') visible = visible.filter((p) => p.stock <= 3)

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Products</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Remove anything that breaks your rules from the Shop.</p>

      <div className="card" style={{ marginBottom: 20, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <input
          className="input"
          style={{ marginBottom: 0, flex: 1, minWidth: 180 }}
          placeholder="Search by product, shop or category..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input" style={{ marginBottom: 0, width: 190 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All Products</option>
          <option value="live">Live in the Shop</option>
          <option value="removed">Removed by Admin</option>
          <option value="off">Switched off by Vendor</option>
          <option value="low">Low Stock (3 or fewer)</option>
        </select>
      </div>

      {loading && <p className="text-muted">Loading products...</p>}
      {!loading && visible.length === 0 && <p className="text-muted">No products match.</p>}

      {visible.map((p) => {
        const first = p.images ? p.images.split(',').filter(Boolean)[0] : null
        return (
          <div
            key={p.id}
            className="card"
            style={{
              marginBottom: 12,
              display: 'flex',
              gap: 14,
              alignItems: 'center',
              flexWrap: 'wrap',
              borderLeft: p.admin_hidden ? '4px solid #dc2626' : '4px solid transparent'
            }}
          >
            <div style={{
              width: 56,
              height: 56,
              borderRadius: 8,
              flexShrink: 0,
              background: first ? `url(${first}) center/cover` : 'var(--tint)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 24
            }}>
              {!first && '🛍️'}
            </div>

            <div style={{ flex: 1, minWidth: 180 }}>
              <strong style={{ color: 'var(--ink)' }}>{p.name}</strong>
              <p className="text-muted" style={{ fontSize: 13, margin: '2px 0 0' }}>
                {vendorNames[p.vendor_id] || 'Shop #' + p.vendor_id} · {p.category || 'No category'} · Stock {p.stock}
              </p>
              <p style={{ fontSize: 14, margin: '2px 0 0' }}>
                {p.discount_price ? (
                  <>
                    <strong>₦{p.discount_price}</strong>{' '}
                    <span style={{ textDecoration: 'line-through', color: 'var(--text-muted)' }}>₦{p.price}</span>
                  </>
                ) : (
                  <strong>₦{p.price}</strong>
                )}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {p.admin_hidden ? (
                <span className="badge badge-orange">Removed by admin</span>
              ) : p.is_active ? (
                <span className="badge badge-green">Live</span>
              ) : (
                <span className="badge badge-orange">Switched off by vendor</span>
              )}
              {p.stock <= 3 && <span className="badge badge-orange">Low stock</span>}

              {p.admin_hidden ? (
                <button onClick={() => setHidden(p, false)} disabled={busyId === p.id} className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 13 }}>
                  Put back
                </button>
              ) : (
                <button onClick={() => setHidden(p, true)} disabled={busyId === p.id} className="btn btn-danger" style={{ padding: '8px 14px', fontSize: 13 }}>
                  Remove from Shop
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
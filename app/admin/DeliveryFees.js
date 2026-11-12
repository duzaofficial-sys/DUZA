'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

function money(v) {
  return '₦' + Number(v || 0).toLocaleString()
}

export default function DeliveryFees() {
  const [products, setProducts] = useState([])
  const [vendors, setVendors] = useState({})
  const [defaults, setDefaults] = useState({ base: 800, extra: 250 })
  const [drafts, setDrafts] = useState({})
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(null)
  const [msgs, setMsgs] = useState({})

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const { data: rows } = await supabase
      .from('products')
      .select('id, name, price, vendor_id, delivery_fee, vendor_delivers, vendor_delivery_fee')
      .order('id', { ascending: false })
      .limit(500)
    const list = rows || []
    setProducts(list)
    const ids = [...new Set(list.map((p) => p.vendor_id))]
    if (ids.length > 0) {
      const { data: v } = await supabase.from('vendors').select('id, name').in('id', ids)
      const map = {}
      for (const x of v || []) map[x.id] = x.name
      setVendors(map)
    }
    const { data: s } = await supabase
      .from('platform_settings')
      .select('key, value')
      .in('key', ['default_delivery_fee', 'extra_item_delivery_fee'])
    const next = { base: 800, extra: 250 }
    for (const row of s || []) {
      if (row.key === 'default_delivery_fee') next.base = Number(row.value)
      if (row.key === 'extra_item_delivery_fee') next.extra = Number(row.value)
    }
    setDefaults(next)
    setLoading(false)
  }

  const draftOf = (p) => drafts[p.id] || { fee: p.delivery_fee === null ? '' : String(p.delivery_fee), vendor: !!p.vendor_delivers }
  const setDraft = (p, field, value) => setDrafts({ ...drafts, [p.id]: { ...draftOf(p), [field]: value } })
  const say = (id, text) => setMsgs((m) => ({ ...m, [id]: text }))

  async function save(p) {
    const d = draftOf(p)
    const fee = d.fee === '' ? null : Number(d.fee)
    if (fee !== null && (Number.isNaN(fee) || fee < 0)) return say(p.id, 'Enter a fee of 0 or more.')
    setBusy(p.id)
    const { error } = await supabase.from('products').update({ delivery_fee: fee, vendor_delivers: d.vendor }).eq('id', p.id)
    setBusy(null)
    if (error) return say(p.id, error.message)
    say(p.id, 'Saved.')
    load()
  }

  let visible = products
  if (filter === 'vendor') visible = visible.filter((p) => p.vendor_delivers)
  if (filter === 'custom') visible = visible.filter((p) => p.delivery_fee !== null)
  const q = search.trim().toLowerCase()
  if (q) visible = visible.filter((p) => (p.name + ' ' + (vendors[p.vendor_id] || '')).toLowerCase().includes(q))

  if (loading) return <p className="text-muted">Loading products...</p>

  return (
    <div>
      <div className="card" style={{ marginBottom: 14 }}>
        <p style={{ margin: 0, fontSize: 14 }}>
          Every order pays <strong>{money(defaults.base)}</strong> for delivery by a DUZA rider, plus <strong>{money(defaults.extra)}</strong> for each additional product. Change these in Settings.
          Set a fee on a product to override the default, for example for a bigger item. Tick "Vendor delivers" for a product that is too big for the logistics box. Its vendor then sets the fee and keeps it.
        </p>
      </div>
      <div className="card" style={{ marginBottom: 14, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <input className="input" style={{ marginBottom: 0, flex: 1, minWidth: 180 }} placeholder="Search by product or shop..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="input" style={{ marginBottom: 0, width: 220 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All products</option>
          <option value="custom">With a custom fee</option>
          <option value="vendor">Vendor delivers</option>
        </select>
      </div>

      {visible.length === 0 && <p className="text-muted">No products match.</p>}
      {visible.slice(0, 100).map((p) => {
        const d = draftOf(p)
        return (
          <div key={p.id} className="card" style={{ marginBottom: 10, padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <strong style={{ color: 'var(--ink)' }}>{p.name}</strong>
                <p className="text-muted" style={{ fontSize: 13, margin: '2px 0 0' }}>{vendors[p.vendor_id] || 'Shop #' + p.vendor_id} · {money(p.price)}</p>
              </div>
              {p.vendor_delivers && (
                <span className="badge badge-orange">
                  Vendor delivers{p.vendor_delivery_fee !== null ? ' · their fee ' + money(p.vendor_delivery_fee) : ' · fee not set yet'}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}>
              <input
                className="input"
                inputMode="numeric"
                style={{ marginBottom: 0, width: 190 }}
                placeholder={'Default ' + money(defaults.base)}
                disabled={d.vendor}
                value={d.fee}
                onChange={(e) => setDraft(p, 'fee', e.target.value.replace(/[^0-9.]/g, ''))}
              />
              <label style={{ fontSize: 14 }}>
                <input type="checkbox" checked={d.vendor} onChange={(e) => setDraft(p, 'vendor', e.target.checked)} /> Vendor delivers (too big for our box)
              </label>
              <button className="btn" style={{ padding: '8px 14px', fontSize: 14 }} disabled={busy === p.id} onClick={() => save(p)}>
                {busy === p.id ? 'Saving...' : 'Save'}
              </button>
              {msgs[p.id] && <span style={{ fontSize: 13, color: msgs[p.id] === 'Saved.' ? 'var(--success)' : 'var(--danger)' }}>{msgs[p.id]}</span>}
            </div>
          </div>
        )
      })}
      {visible.length > 100 && <p className="text-muted" style={{ fontSize: 13 }}>Showing the first 100. Use the search to find others.</p>}
    </div>
  )
}
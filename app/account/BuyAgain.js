'use client'
import { useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function BuyAgain({ order }) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  if (order.status !== 'completed') return null

  async function run() {
    setBusy(true)
    setNote('')
    const { data: items } = await supabase
      .from('order_items')
      .select('*, products(name, vendor_id, is_active, admin_hidden)')
      .eq('order_id', order.id)
    let cart = []
    try {
      cart = JSON.parse(localStorage.getItem('cart') || '[]')
    } catch (e) {}
    let added = 0
    let skipped = 0
    for (const it of items || []) {
      const p = it.products
      if (!p || !p.is_active || p.admin_hidden) {
        skipped++
        continue
      }
      const variantId = it.variant_id || null
      const existing = cart.find((c) => c.id === it.product_id && (c.variantId || null) === variantId)
      if (existing) existing.quantity += Number(it.quantity)
      else {
        cart.push({
          id: it.product_id, name: p.name, price: Number(it.price_at_purchase), quantity: Number(it.quantity),
          vendorId: p.vendor_id, variantId, variantLabel: it.variant_label || null
        })
      }
      added++
    }
    setBusy(false)
    if (added === 0) {
      setNote('Those products are not available right now.')
      return
    }
    // The cart page checks today's price and stock for everything
    localStorage.setItem('cart', JSON.stringify(cart))
    window.location.assign('/cart')
  }

  return (
    <div style={{ marginTop: 12 }}>
      <button className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: 14 }} onClick={run} disabled={busy}>
        {busy ? 'Adding...' : '🔁 Buy again'}
      </button>
      {note && <p style={{ color: 'var(--danger)', fontSize: 13, margin: '6px 0 0' }}>{note}</p>}
    </div>
  )
}
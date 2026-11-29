'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function Promotions({ vendorId }) {
  const [products, setProducts] = useState([])
  const [promotions, setPromotions] = useState([])
  const [loading, setLoading] = useState(true)
  const [productId, setProductId] = useState('')
  const [weeks, setWeeks] = useState(1)
  const [paying, setPaying] = useState(false)
  const [message, setMessage] = useState('')

    const [feePerWeek, setFeePerWeek] = useState(500)
  const totalFee = weeks * feePerWeek

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    const { data: productData } = await supabase.from('products').select('id, name, price').eq('vendor_id', vendorId).eq('is_active', true)
    const { data: promoData } = await supabase.from('promotions').select('*, products(name)').eq('vendor_id', vendorId).order('id', { ascending: false })
    setProducts(productData || [])
    setPromotions(promoData || [])
    const { data: priceRow } = await supabase.from('platform_settings').select('value').eq('key', 'promotion_price_per_week').maybeSingle()
    if (priceRow) setFeePerWeek(Number(priceRow.value))
    setLoading(false)
  }

  async function handlePay() {
    if (!productId) {
      setMessage('Please select a product.')
      return
    }
    setMessage('')
    setPaying(true)
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const res = await fetch('/api/platform-pay/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ kind: 'promotion', productId, weeks })
    })
    const result = await res.json().catch(() => ({}))
    if (!res.ok || !result.url) {
      setPaying(false)
      setMessage(result.error || 'Could not start the payment.')
      return
    }
    window.location.href = result.url
  }

  if (loading) return <p className="text-muted">Loading promotions...</p>

  const now = new Date()

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Promotions</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Feature a product on the Shop homepage for ₦{feePerWeek} per week.</p>

      <div className="card" style={{ borderTop: '5px solid #D4AF37', marginBottom: 24, maxWidth: 480 }}>
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>⭐ Promote a Product</h3>

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Product</label>
        <select className="input" value={productId} onChange={(e) => setProductId(e.target.value)}>
          <option value="">Select a product</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name} (₦{p.price})</option>)}
        </select>

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Duration</label>
        <select className="input" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
          <option value={1}>1 week — ₦{(feePerWeek * 1).toLocaleString()}</option>
          <option value={2}>2 weeks — ₦{(feePerWeek * 2).toLocaleString()}</option>
          <option value={4}>4 weeks — ₦{(feePerWeek * 4).toLocaleString()}</option>
        </select>

        <div className="card" style={{ background: 'var(--tint)', marginBottom: 14, padding: 12 }}>
          <p style={{ margin: 0, fontWeight: 700, color: 'var(--ink)' }}>Total: ₦{totalFee}</p>
        </div>

        {message && <p style={{ fontSize: 13, color: 'var(--danger)', marginBottom: 10 }}>{message}</p>}

        <button onClick={handlePay} disabled={paying} className="btn">
          {paying ? 'Opening Paystack...' : `Pay ₦${totalFee} & Promote`}
        </button>
      </div>

      <h3 style={{ color: 'var(--ink)', marginBottom: 10 }}>Your Promotions</h3>
      {promotions.length === 0 && <p className="text-muted">No promotions yet.</p>}
      {promotions.map((p) => {
        const expired = p.ends_at && new Date(p.ends_at) < now
        return (
          <div key={p.id} className="card" style={{ marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
            <div>
              <strong>{p.products?.name || 'Product'}</strong>
              <p className="text-muted" style={{ fontSize: 13, margin: '4px 0 0' }}>
                {p.duration_days} days · ₦{p.promotion_price} paid
                {p.ends_at && ` · Ends ${new Date(p.ends_at).toLocaleDateString()}`}
              </p>
            </div>
            <span className={`badge ${expired ? 'badge-orange' : 'badge-green'}`}>{expired ? 'Expired' : 'Active'}</span>
          </div>
        )
      })}
    </div>
  )
}
'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function Subscribe() {
  const [expires, setExpires] = useState(null)
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState(false)
  const [message, setMessage] = useState('')
  const [price, setPrice] = useState(2000)
  const [discountLeft, setDiscountLeft] = useState(0)
  const [discountPct, setDiscountPct] = useState(50)  
  useEffect(() => {
    async function loadVendor() {
      const { data: priceRow } = await supabase.from('platform_settings').select('value').eq('key', 'subscription_price').maybeSingle()
      if (priceRow) setPrice(Number(priceRow.value))
      const { data: userData } = await supabase.auth.getUser()
      if (userData?.user) {
        const { data: vendor } = await supabase
          .from('vendors')
          .select('id, subscription_expires_at')
          .eq('user_id', userData.user.id)
          .maybeSingle()
                if (vendor) {
          setExpires(vendor.subscription_expires_at)
          const { data: rw } = await supabase
            .from('vendor_rewards')
            .select('discount_months_left')
            .eq('vendor_id', vendor.id)
            .maybeSingle()
          if (rw) setDiscountLeft(rw.discount_months_left || 0)
          const { data: pctRow } = await supabase
            .from('platform_settings')
            .select('value')
            .eq('key', 'vendor_discount_percent')
            .maybeSingle()
          if (pctRow) setDiscountPct(Number(pctRow.value))
        }
      }
      setLoading(false)
    }
    loadVendor()
  }, [])

  async function payNow() {
    setMessage('')
    setPaying(true)
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const res = await fetch('/api/platform-pay/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ kind: 'subscription' })
    })
    const result = await res.json().catch(() => ({}))
    if (!res.ok || !result.url) {
      setPaying(false)
      setMessage(result.error || 'Could not start the payment.')
      return
    }
    window.location.href = result.url
  }
  const payPrice = discountLeft > 0 ? Math.round((price * (100 - discountPct)) / 100) : price
  const active = expires && new Date(expires) > new Date()

  return (
    <div style={{ maxWidth: 420, margin: '60px auto', padding: '0 16px' }}>
      <div className="card" style={{ borderTop: '5px solid #d4a62a' }}>
        <h1 style={{ color: 'var(--ink)', marginBottom: 6 }}>Vendor Subscription</h1>
        <p className="text-muted" style={{ marginBottom: 14 }}>Pay ₦{price.toLocaleString()} a month to keep your shop open.</p>
        {!loading && expires && (
          <p style={{ fontSize: 14, marginBottom: 14, color: active ? 'var(--success)' : 'var(--danger)' }}>
            {active ? 'Active until ' : 'Expired on '}{new Date(expires).toDateString()}
          </p>
        )}
        {message && <p style={{ fontSize: 13, color: 'var(--danger)', marginBottom: 10 }}>{message}</p>}
        {paying ? 'Opening Paystack...' : active ? 'Add another month — ₦' + payPrice.toLocaleString() : 'Pay ₦' + payPrice.toLocaleString()}
        <button   discountLeft > 0 && (
          <p style={{ fontSize: 14, color: 'var(--success)', marginBottom: 10 }}>
            🎉 Referral reward: {discountPct}% off your next {discountLeft} payment{discountLeft === 1 ? '' : 's'}.
          </p>
        )
        </button>
      </div>
    </div>
  )
}
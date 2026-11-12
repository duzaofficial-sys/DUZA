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
      const { data: settingRows } = await supabase
        .from('platform_settings')
        .select('key, value')
        .in('key', ['subscription_price', 'vendor_discount_percent'])
      for (const row of settingRows || []) {
        if (row.key === 'subscription_price') setPrice(Number(row.value))
        if (row.key === 'vendor_discount_percent') setDiscountPct(Number(row.value))
      }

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

  const active = expires && new Date(expires) > new Date()
  const payPrice = discountLeft > 0 ? Math.round((price * (100 - discountPct)) / 100) : price
  const endDate = expires
    ? new Date(expires).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : ''

  return (
    <div style={{ maxWidth: 420, margin: '60px auto', padding: '0 16px' }}>
      <div className="card" style={{ borderTop: '5px solid #d4a62a' }}>
        <h1 style={{ color: 'var(--ink)', marginBottom: 6 }}>Vendor Subscription</h1>
        <p className="text-muted" style={{ marginBottom: 14 }}>
          Pay{' '}
          {discountLeft > 0 && <s style={{ opacity: 0.6 }}>₦{price.toLocaleString()}</s>}{' '}
          <strong>₦{payPrice.toLocaleString()}</strong> a month to keep your shop open.
        </p>

        {!loading && expires && (
          <p style={{ fontSize: 14, marginBottom: 14, color: active ? 'var(--success)' : 'var(--danger)' }}>
            {active ? 'Active until ' : 'Expired on '}{endDate}
          </p>
        )}

        {discountLeft > 0 && (
          <p style={{ fontSize: 14, color: 'var(--success)', marginBottom: 12 }}>
            🎉 Referral reward: {discountPct}% off your next {discountLeft} payment{discountLeft === 1 ? '' : 's'}.
          </p>
        )}

        {message && <p style={{ fontSize: 13, color: 'var(--danger)', marginBottom: 10 }}>{message}</p>}

        <button onClick={payNow} disabled={paying || loading} className="btn" style={{ width: '100%' }}>
          {paying
            ? 'Opening Paystack...'
            : active
              ? 'Add another month — ₦' + payPrice.toLocaleString()
              : 'Pay ₦' + payPrice.toLocaleString()}
        </button>
      </div>
    </div>
  )
}
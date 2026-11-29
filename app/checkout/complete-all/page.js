'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../../lib/supabaseClient'
import { playSound, warmUp } from '../../sounds'

function money(value) {
  return '₦' + Number(value || 0).toLocaleString()
}

export default function CompleteAll() {
  const [state, setState] = useState('checking')
  const [message, setMessage] = useState('')
  const [orders, setOrders] = useState([])
  const [code, setCode] = useState('')
  const [partial, setPartial] = useState(false)
  const [reference, setReference] = useState('')
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true

    async function run() {
      warmUp()
      const params = new URLSearchParams(window.location.search)
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token
      if (!token) {
        setState('failed')
        setMessage('Please log in again to see your orders.')
        return
      }

      let ref = params.get('reference') || params.get('trxref') || params.get('paymentReference')
      if (!ref) {
        try {
          const res = await fetch('/api/checkout/latest?group=1', { headers: { Authorization: 'Bearer ' + token } })
          const latest = await res.json().catch(() => ({}))
          ref = latest.reference || null
        } catch (e) {}
      }
      if (!ref) {
        try {
          ref = localStorage.getItem('duzaLastRef')
        } catch (e) {}
      }
      if (!ref) {
        setState('failed')
        setMessage('We could not find your payment reference. If you paid, your orders will still appear in My Orders in a minute.')
        return
      }
      setReference(ref)

      let result = null
      for (let i = 0; i < 6; i++) {
        const res = await fetch('/api/checkout/verify-all', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ reference: ref })
        })
        result = await res.json().catch(() => ({}))
        if (result.ok) break
        if (result.status !== 'pending') break
        await new Promise((r) => setTimeout(r, 2500))
      }

      if (!result || !result.ok) {
        setState('failed')
        setMessage(
          result && result.status === 'pending'
            ? 'Your payment is still being confirmed. Please check My Orders in a minute. You will not be charged twice.'
            : (result && result.error) || 'We could not confirm your payment yet.'
        )
        return
      }

      // Take these shops' items out of the cart
      try {
        const shopIds = result.orders.map((o) => Number(o.vendorId))
        const cart = JSON.parse(localStorage.getItem('cart') || '[]')
        localStorage.setItem('cart', JSON.stringify(cart.filter((i) => !shopIds.includes(Number(i.vendorId)))))
        localStorage.removeItem('duzaLastRef')
      } catch (e) {}

      setPartial(!!result.partial)
      setState('success')
      playSound('chime')

      try {
        const orderIds = result.orders.map((o) => o.orderId)
        const { data: rows } = await supabase
          .from('orders')
          .select('id, vendor_id, total_amount, delivery_mode, delivery_method')
          .in('id', orderIds)
        const { data: shops } = await supabase.from('vendors').select('id, name').in('id', [...new Set((rows || []).map((r) => r.vendor_id))])
        const names = {}
        for (const s of shops || []) names[s.id] = s.name
        setOrders((rows || []).map((r) => ({ ...r, shop: names[r.vendor_id] || 'Shop' })))

        const needsCode = (rows || []).some((r) => r.delivery_mode === 'logistics')
        for (let i = 0; i < 8; i++) {
          const { data: codes } = await supabase.from('delivery_codes').select('code').in('order_id', orderIds).limit(1)
          if (codes && codes.length > 0) {
            setCode(codes[0].code)
            break
          }
          if (!needsCode) break
          await new Promise((r) => setTimeout(r, 1000))
        }
      } catch (e) {}
    }
    run()
  }, [])

  const card = { background: 'var(--surface, #fff)', border: '1px solid var(--border)', borderRadius: 14, padding: '14px 16px', margin: '0 0 14px', textAlign: 'left', fontSize: 14 }
  const primary = { display: 'block', width: '100%', boxSizing: 'border-box', padding: 15, borderRadius: 14, fontWeight: 800, fontSize: 16, color: '#fff', border: 'none', cursor: 'pointer', background: 'linear-gradient(135deg, #2fa862, #0f6b3a)', textAlign: 'center', textDecoration: 'none' }

  return (
    <div style={{ maxWidth: 460, margin: '0 auto', padding: '40px 20px 60px', textAlign: 'center' }}>
      {state === 'checking' && (
        <div style={{ paddingTop: 80 }}>
          <div style={{ fontSize: 44 }}>🔒</div>
          <h2 style={{ color: 'var(--ink)', margin: '10px 0 4px' }}>Confirming your payment...</h2>
          <p className="text-muted">Please don't close this page.</p>
        </div>
      )}

      {state === 'success' && (
        <>
          <div style={{ fontSize: 64 }}>✅</div>
          <h1 style={{ color: 'var(--ink)', fontSize: 26, margin: '6px 0 8px' }}>Your orders have been accepted</h1>
          <p className="text-muted" style={{ fontSize: 14, margin: '0 0 18px' }}>
            Your payment went through, and each shop has been told. We'll let you know as your orders are processed.
          </p>

          {partial && (
            <p style={{ ...card, background: '#fef3c7', color: '#92400e' }}>
              One shop's part of your payment could not be completed yet. DUZA will fix it or refund it. If you don't hear from us, contact support with reference {reference}.
            </p>
          )}

          {orders.map((o) => (
            <div key={o.id} style={card}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong style={{ color: 'var(--ink)' }}>Order #{o.id}</strong>
                <span className="text-muted">{o.shop}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
                <span>Paid</span>
                <strong>{money(o.total_amount)}</strong>
              </div>
            </div>
          ))}

          {code && (
            <div style={{ ...card, textAlign: 'center' }}>
              <div className="text-muted" style={{ fontSize: 13 }}>Your delivery code (one for all your orders)</div>
              <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '0.25em', color: 'var(--ink)' }}>{code}</div>
              <p className="text-muted" style={{ fontSize: 13, margin: '6px 0 0' }}>
                Give this code to the rider only when your order is in your hands. You can find it again in My Orders.
              </p>
            </div>
          )}

          <button type="button" style={primary} onClick={() => window.location.assign('/account?tab=orders')}>Track Orders</button>
          <a href="/store" style={{ display: 'inline-block', marginTop: 16, fontWeight: 700, color: 'var(--ink)' }}>Back to home</a>
        </>
      )}

      {state === 'failed' && (
        <div style={{ paddingTop: 60 }}>
          <div style={{ fontSize: 48 }}>⚠️</div>
          <h2 style={{ color: 'var(--ink)', margin: '10px 0 8px' }}>We couldn't confirm your payment</h2>
          <p className="text-muted" style={{ marginBottom: 20 }}>{message}</p>
          <button style={primary} onClick={() => window.location.reload()}>Try again</button>
          <button
            type="button"
            style={{ ...primary, background: 'none', color: 'var(--ink)', border: '1.5px solid var(--border)', marginTop: 10 }}
            onClick={() => window.location.assign('/account?tab=orders')}
          >
            Check My Orders
          </button>
          <a href="/support" style={{ display: 'inline-block', marginTop: 16, fontWeight: 700, color: 'var(--ink)' }}>Contact support</a>
        </div>
      )}
    </div>
  )
}
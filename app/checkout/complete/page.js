'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../../lib/supabaseClient'

export default function CheckoutComplete() {
  const [state, setState] = useState('checking')
  const [message, setMessage] = useState('')
  const [orderId, setOrderId] = useState(null)
  const [itemsLeft, setItemsLeft] = useState(false)

  useEffect(() => {
    async function run() {
      const params = new URLSearchParams(window.location.search)
      const ref = params.get('reference') || params.get('trxref') || ''
      if (!ref) {
        setState('failed')
        setMessage('We could not find your payment reference.')
        return
      }

      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token
      if (!token) {
        window.location.href = '/login'
        return
      }

      for (let attempt = 0; attempt < 5; attempt++) {
        const res = await fetch('/api/checkout/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ reference: ref })
        })
        const data = await res.json().catch(() => ({}))

        if (data.ok) {
          if (data.kind === 'cart') {
            const cart = JSON.parse(localStorage.getItem('cart') || '[]')
            const remaining = cart.filter((i) => Number(i.vendorId) !== Number(data.vendorId))
            localStorage.setItem('cart', JSON.stringify(remaining))
            setItemsLeft(remaining.length > 0)
          }
          setOrderId(data.orderId)
          setState('paid')
          return
        }

        if (data.status === 'pending') {
          await new Promise((resolve) => setTimeout(resolve, 2500))
          continue
        }

        setState('failed')
        setMessage(data.error || 'We could not confirm your payment.')
        return
      }

      setState('failed')
      setMessage(
        'We are still waiting for the bank to confirm. Check My Account → My Orders in a minute. If you were charged and no order appears, contact DUZA with this reference: ' + ref
      )
    }
    run()
  }, [])

  return (
    <div className="container" style={{ maxWidth: 520 }}>
      <div className="card" style={{ textAlign: 'center', borderTop: '5px solid #d4a62a' }}>
        {state === 'checking' && (
          <>
            <div style={{ fontSize: 40 }}>⏳</div>
            <h2 style={{ color: 'var(--ink)' }}>Confirming your payment...</h2>
            <p className="text-muted">Please don't close this page.</p>
          </>
        )}

        {state === 'paid' && (
          <>
            <div style={{ fontSize: 44 }}>🎉</div>
            <h2 style={{ color: 'var(--ink)' }}>Payment confirmed!</h2>
            <p>Your order #{orderId} has been sent to the shop.</p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 14 }}>
              <a href="/account" className="btn">View my orders</a>
              {itemsLeft && <a href="/cart" className="btn btn-secondary">Continue with my cart</a>}
              {!itemsLeft && <a href="/store" className="btn btn-secondary">Keep shopping</a>}
            </div>
          </>
        )}

        {state === 'failed' && (
          <>
            <div style={{ fontSize: 40 }}>⚠️</div>
            <h2 style={{ color: 'var(--ink)' }}>We couldn't confirm that payment</h2>
            <p className="text-muted">{message}</p>
            <a href="/cart" className="btn" style={{ display: 'inline-block', marginTop: 12 }}>Back to my cart</a>
          </>
        )}
      </div>
    </div>
  )
}
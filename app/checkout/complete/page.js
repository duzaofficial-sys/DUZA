'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../../lib/supabaseClient'
import { playSound, warmUp } from '../../sounds'
function money(value) {
  return '₦' + Number(value || 0).toLocaleString()
}

const PIECES = [
  { dx: -118, dy: -96, c: '#d4a62a', w: 12, h: 12, r: '50%', rot: '0deg', d: '0.05s' },
  { dx: 104, dy: -110, c: '#e8604c', w: 9, h: 9, r: '50%', rot: '0deg', d: '0.1s' },
  { dx: 140, dy: -30, c: '#d4a62a', w: 26, h: 5, r: '3px', rot: '40deg', d: '0.15s' },
  { dx: -140, dy: 10, c: '#4f7be8', w: 22, h: 5, r: '3px', rot: '-35deg', d: '0.12s' },
  { dx: -96, dy: 92, c: '#35b36a', w: 10, h: 10, r: '50%', rot: '0deg', d: '0.2s' },
  { dx: 116, dy: 80, c: '#4f7be8', w: 11, h: 11, r: '50%', rot: '0deg', d: '0.18s' },
  { dx: 36, dy: 112, c: '#e8604c', w: 20, h: 5, r: '3px', rot: '25deg', d: '0.22s' },
  { dx: -52, dy: -128, c: '#35b36a', w: 8, h: 8, r: '50%', rot: '0deg', d: '0.08s' },
  { dx: 70, dy: -134, c: '#d4a62a', w: 7, h: 7, r: '50%', rot: '0deg', d: '0.14s' },
  { dx: -150, dy: -52, c: '#e8604c', w: 6, h: 6, r: '50%', rot: '0deg', d: '0.25s' },
  { dx: 152, dy: 38, c: '#35b36a', w: 7, h: 7, r: '50%', rot: '0deg', d: '0.3s' },
  { dx: -22, dy: 126, c: '#d4a62a', w: 9, h: 9, r: '50%', rot: '0deg', d: '0.28s' }
]

export default function CheckoutComplete() {
  const [state, setState] = useState('checking')
  const [message, setMessage] = useState('')
  const [order, setOrder] = useState(null)
  const [itemsLeft, setItemsLeft] = useState(0)
  const started = useRef(false)
  const [deliveryCode, setDeliveryCode] = useState('')  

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
        setMessage('Please log in again to see your order.')
        return
      }

      // Monnify may not send our reference back. So: the link first, then ask the server, then our own note.
      let reference = params.get('reference') || params.get('trxref') || params.get('paymentReference')
      if (!reference) {
        try {
          const res = await fetch('/api/checkout/latest', { headers: { Authorization: 'Bearer ' + token } })
          const latest = await res.json().catch(() => ({}))
          reference = latest.reference || null
        } catch (e) {}
      }
      if (!reference) {
        try {
          reference = localStorage.getItem('duzaLastRef')
        } catch (e) {}
      }
      if (!reference) {
        setState('failed')
        setMessage('We could not find your payment reference. If you paid, your order will still appear in My Orders in a minute.')
        return
      }

      let result = null
      for (let i = 0; i < 6; i++) {
        const res = await fetch('/api/checkout/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ reference })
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

      // Take this shop's items out of the cart, and count what is left for other shops
      try {
        const cart = JSON.parse(localStorage.getItem('cart') || '[]')
        const remaining = cart.filter((i) => Number(i.vendorId) !== Number(result.vendorId))
        localStorage.setItem('cart', JSON.stringify(remaining))
        setItemsLeft(remaining.reduce((n, i) => n + Number(i.quantity || 0), 0))
      } catch (e) {}

      // Show the success screen and play the chime straight away
      setOrder({ id: result.orderId, shop: '', total: 0, method: '', freeDelivery: 0, items: [], loaded: false })
      setState('success')
      playSound('chime')

      // Then fill in the order details
      try {
        const { data: o } = await supabase
          .from('orders')
          .select('id, total_amount, delivery_method, delivery_mode, promo_delivery_fee')
          .eq('id', result.orderId)
          .maybeSingle()
        const { data: items } = await supabase
          .from('order_items')
          .select('quantity, price_at_purchase, variant_label, products(name)')
          .eq('order_id', result.orderId)
        const { data: shop } = await supabase.from('vendors').select('name').eq('id', result.vendorId).maybeSingle()
               let found = ''
        for (let i = 0; i < 8; i++) {
          const { data: codeRow } = await supabase.from('delivery_codes').select('code').eq('order_id', result.orderId).maybeSingle()
          if (codeRow) {
            found = codeRow.code
            break
          }
          if (!o || o.delivery_mode !== 'logistics') break
          await new Promise((r) => setTimeout(r, 1000))
        }
        setDeliveryCode(found)
      } catch (e) {
        setOrder((current) => ({ ...current, loaded: true }))
      }
    }
    run()
  }, [])

  return (
    <div className="oc-wrap">
      <style>{`
        .oc-wrap { max-width: 460px; margin: 0 auto; padding: 36px 20px 60px; text-align: center; }
        .oc-hero { position: relative; height: 270px; display: flex; align-items: center; justify-content: center; }
        .oc-badge { position: relative; z-index: 2; animation: oc-pop 0.65s cubic-bezier(0.2, 1.4, 0.4, 1) both; filter: drop-shadow(0 10px 24px rgba(15, 107, 58, 0.35)); }
        .oc-halo { position: absolute; width: 170px; height: 170px; border-radius: 50%; border: 2px solid #d4a62a; opacity: 0; animation: oc-halo 1.6s ease-out 0.5s infinite; }
        .oc-check { stroke-dasharray: 70; stroke-dashoffset: 70; animation: oc-draw 0.5s ease 0.45s forwards; }
        .oc-piece { position: absolute; left: 50%; top: 50%; width: var(--w); height: var(--h); background: var(--c); border-radius: var(--r); opacity: 0;
          animation: oc-burst 0.95s cubic-bezier(0.2, 0.8, 0.2, 1) var(--d) forwards, oc-float 2.6s ease-in-out calc(var(--d) + 0.95s) infinite alternate; }
        .oc-title { color: var(--ink); font-size: 26px; font-weight: 800; margin: 6px 0 8px; animation: oc-up 0.6s ease 0.55s both; }
        .oc-sub { color: var(--text-muted); font-size: 14px; margin: 0 auto 18px; max-width: 340px; animation: oc-up 0.6s ease 0.65s both; }
        .oc-card { text-align: left; background: var(--surface, #fff); border: 1px solid var(--border); border-radius: 14px; padding: 14px 16px; margin: 0 0 20px; font-size: 14px; animation: oc-up 0.6s ease 0.75s both; }
        .oc-primary { display: block; width: 100%; box-sizing: border-box; padding: 15px; border-radius: 14px; font-weight: 800; font-size: 16px; color: #fff; text-decoration: none;
          background: linear-gradient(135deg, #2fa862, #0f6b3a); box-shadow: 0 8px 20px rgba(15, 107, 58, 0.28); animation: oc-up 0.6s ease 0.85s both; }
        .oc-secondary { display: block; margin-top: 10px; padding: 13px; border-radius: 14px; font-weight: 700; color: var(--ink); text-decoration: none; border: 1.5px solid var(--border); animation: oc-up 0.6s ease 0.9s both; }
        .oc-link { display: inline-block; margin-top: 16px; font-weight: 700; color: var(--ink); animation: oc-up 0.6s ease 0.95s both; }
        .oc-dots i { font-style: normal; animation: oc-dot 1.2s infinite; }
        .oc-dots i:nth-child(2) { animation-delay: 0.2s; }
        .oc-dots i:nth-child(3) { animation-delay: 0.4s; }
        @keyframes oc-pop { 0% { transform: scale(0.2); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
        @keyframes oc-draw { to { stroke-dashoffset: 0; } }
        @keyframes oc-halo { 0% { transform: scale(0.8); opacity: 0.7; } 100% { transform: scale(1.5); opacity: 0; } }
        @keyframes oc-burst {
          0% { opacity: 0; transform: translate(-50%, -50%) scale(0.2) rotate(0deg); }
          20% { opacity: 1; }
          100% { opacity: 1; transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1) rotate(var(--rot)); }
        }
        @keyframes oc-float { from { margin-top: 0; } to { margin-top: 9px; } }
        @keyframes oc-up { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
        @keyframes oc-dot { 0%, 80%, 100% { opacity: 0.2; } 40% { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .oc-badge, .oc-halo, .oc-check, .oc-piece, .oc-title, .oc-sub, .oc-card, .oc-primary, .oc-secondary, .oc-link { animation: none !important; opacity: 1; }
          .oc-check { stroke-dashoffset: 0; }
          .oc-piece { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))); }
        }
      `}</style>

      {state === 'checking' && (
        <div style={{ paddingTop: 90 }}>
          <div style={{ fontSize: 44 }}>🔒</div>
          <h2 style={{ color: 'var(--ink)', margin: '10px 0 4px' }}>
            Confirming your payment<span className="oc-dots"><i>.</i><i>.</i><i>.</i></span>
          </h2>
          <p className="text-muted">Please don't close this page.</p>
        </div>
      )}

      {state === 'success' && order && (
        <>
          <div className="oc-hero">
            {PIECES.map((p, i) => (
              <span
                key={i}
                className="oc-piece"
                style={{ '--dx': p.dx + 'px', '--dy': p.dy + 'px', '--c': p.c, '--w': p.w + 'px', '--h': p.h + 'px', '--r': p.r, '--rot': p.rot, '--d': p.d }}
              />
            ))}
            <div className="oc-halo" />
            <svg className="oc-badge" viewBox="0 0 120 120" width="150" height="150" role="img" aria-label="Order accepted">
              <defs>
                <linearGradient id="ocg" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#3dbb74" />
                  <stop offset="1" stopColor="#0f6b3a" />
                </linearGradient>
              </defs>
              <circle cx="60" cy="60" r="56" fill="url(#ocg)" />
              <circle cx="60" cy="60" r="49" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" />
              <path className="oc-check" d="M38 62 L54 77 L84 45" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          <h1 className="oc-title">Your order has been accepted</h1>
          <p className="oc-sub">
            Your payment went through{order.shop ? ' and ' + order.shop + ' has been told' : ''}. We'll let you know as your order is processed.
          </p>

                    <div className="oc-card" style={{ display: order.loaded ? 'block' : 'none' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <strong style={{ color: 'var(--ink)' }}>Order #{order.id}</strong>
              {order.shop && <span className="text-muted">{order.shop}</span>}
            </div>
            {order.items.map((it, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, margin: '3px 0' }}>
                <span>
                  {(it.products && it.products.name) || 'Product'}
                  {it.variant_label ? ' (' + it.variant_label + ')' : ''} × {it.quantity}
                </span>
                <span>{money(Number(it.price_at_purchase) * Number(it.quantity))}</span>
              </div>
            ))}
            {order.freeDelivery > 0 && (
              <div style={{ margin: '8px 0 0', color: 'var(--success)', fontWeight: 600 }}>
                🎁 Delivery <s style={{ opacity: 0.6 }}>{money(order.freeDelivery)}</s> FREE, paid by DUZA
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border)', marginTop: 10, paddingTop: 10 }}>
              <strong>Total paid</strong>
              <strong style={{ color: 'var(--ink)' }}>{money(order.total)}</strong>
            </div>
          </div>

          {deliveryCode && (
            <div className="oc-card" style={{ display: 'block', textAlign: 'center' }}>
              <div className="text-muted" style={{ fontSize: 13 }}>Your delivery code</div>
              <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '0.25em', color: 'var(--ink)' }}>{deliveryCode}</div>
              <p className="text-muted" style={{ fontSize: 13, margin: '6px 0 0' }}>
                Give this code to the rider only when your order is in your hands. You can find it again in My Orders.
              </p>
            </div>
          )}

          <button
            type="button"
            className="oc-primary"
            style={{ border: 'none', cursor: 'pointer' }}
            onClick={() => window.location.assign('/account?tab=orders')}
          >
            Track Order
          </button>
          {itemsLeft > 0 && (
            <a href="/cart" className="oc-secondary">
              Check out your other {itemsLeft} item{itemsLeft === 1 ? '' : 's'}
            </a>
          )}
          <a href="/store" className="oc-link">Back to home</a>
        </>
      )}

      {state === 'failed' && (
        <div style={{ paddingTop: 70 }}>
          <div style={{ fontSize: 48 }}>⚠️</div>
          <h2 style={{ color: 'var(--ink)', margin: '10px 0 8px' }}>We couldn't confirm your payment</h2>
          <p className="text-muted" style={{ marginBottom: 20 }}>{message}</p>
          <button onClick={() => window.location.reload()} className="oc-primary" style={{ border: 'none', cursor: 'pointer' }}>Try again</button>
          <button
            type="button"
            className="oc-secondary"
            style={{ cursor: 'pointer', background: 'none', width: '100%' }}
            onClick={() => window.location.assign('/account?tab=orders')}
          >
            Check My Orders
          </button>
          <a href="/support" className="oc-link">Contact support</a>
        </div>
      )}
    </div>
  )
}
'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'

const order = ['pending_assignment', 'assigned', 'ready_for_pickup', 'picked_up', 'delivered']
const buyerText = ['Finding a rider', 'Rider assigned', 'Your rider is collecting your order', 'On the way to you', 'Delivered']
const vendorText = ['Waiting for a rider', 'Rider assigned', 'Ready for the rider', 'Picked up', 'Delivered']

function fmtTime(t) {
  if (!t) return ''
  const [h, m] = String(t).split(':')
  const hour = Number(h)
  return (hour % 12 === 0 ? 12 : hour % 12) + ':' + m + ' ' + (hour >= 12 ? 'PM' : 'AM')
}

export default function DeliveryTracker({ orderId, role = 'buyer' }) {
  const [d, setD] = useState(null)
  const [code, setCode] = useState('')
  const [rider, setRider] = useState(null)

  useEffect(() => {
    let alive = true
    async function load() {
      const { data } = await supabase
        .from('deliveries')
        .select('status, eta_from, eta_to, failed_reason, cash_to_collect')
        .eq('order_id', orderId)
        .maybeSingle()
      if (!alive) return
      setD(data || null)
      if (!data) return
      if (role === 'buyer') {
        const { data: c } = await supabase.from('delivery_codes').select('code').eq('order_id', orderId).maybeSingle()
        if (alive) setCode(c ? c.code : '')
      }
      const { data: info } = await supabase.rpc('delivery_rider_info', { p_order: orderId })
      if (alive) setRider(info || null)
    }
    load()
    const channel = supabase
      .channel('delivery-' + orderId + '-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries', filter: 'order_id=eq.' + orderId }, () => load())
      .subscribe()
    return () => {
      alive = false
      supabase.removeChannel(channel)
    }
  }, [orderId])

  if (!d) return null
  const texts = role === 'buyer' ? buyerText : vendorText
  const index = Math.max(0, order.indexOf(d.status))
  const finished = d.status === 'delivered' || d.status === 'cancelled'

  return (
    <div style={{ background: 'var(--tint)', borderRadius: 10, padding: 12, marginTop: 14, fontSize: 14 }}>
      <strong style={{ color: 'var(--ink)' }}>🛵 Delivery</strong>
      {d.status === 'cancelled' ? (
        <p style={{ margin: '6px 0 0' }}>This delivery was cancelled.</p>
      ) : d.status === 'failed' ? (
        <p style={{ margin: '6px 0 0', color: '#b45309' }}>
          {role === 'buyer' ? 'We could not deliver yet. DUZA will contact you.' : 'The rider could not deliver. DUZA is sorting it out.'}
        </p>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 4, margin: '8px 0' }}>
            {order.map((s, i) => (
              <div key={s} style={{ flex: 1, height: 6, borderRadius: 3, background: i < index ? '#0B5E1E' : i === index ? '#D4AF37' : '#e2e8f0' }} />
            ))}
          </div>
          <p style={{ margin: 0, fontWeight: 600 }}>{texts[index]}</p>
          {rider && (
            <p style={{ margin: '4px 0 0' }}>
              Rider: <strong>{rider.rider_name}</strong>
              {rider.company ? ' (' + rider.company + ')' : ''}
              {rider.rider_phone && (
                <> · <a href={'tel:' + rider.rider_phone}>📞 {rider.rider_phone}</a></>
              )}
            </p>
          )}
          {d.eta_from && !finished && (
            <p style={{ margin: '4px 0 0' }}>
              Expected between <strong>{fmtTime(d.eta_from)}</strong>{d.eta_to ? ' and ' + fmtTime(d.eta_to) : ''}
            </p>
          )}
        </>
      )}
      {role === 'buyer' && Number(d.cash_to_collect) > 0 && !finished && d.status !== 'failed' && (
        <p style={{ margin: '8px 0 0', background: '#fef3c7', color: '#92400e', padding: 8, borderRadius: 8 }}>
          💵 You chose to pay the rider on arrival. Have {'₦' + Number(d.cash_to_collect).toLocaleString()} ready.
        </p>
      )}
      {role === 'buyer' && code && !finished && d.status !== 'failed' && (
        <div style={{ marginTop: 10, textAlign: 'center', background: 'var(--surface, #fff)', borderRadius: 10, padding: 10 }}>
          <div className="text-muted" style={{ fontSize: 12 }}>Your delivery code</div>
          <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: '0.25em', color: 'var(--ink)' }}>{code}</div>
          <div className="text-muted" style={{ fontSize: 12 }}>Give this to the rider only when your order is in your hands.</div>
        </div>
      )}
      {role === 'vendor' && !finished && d.status !== 'failed' && index < 2 && (
        <p className="text-muted" style={{ fontSize: 13, margin: '6px 0 0' }}>
          Mark the order "Ready for delivery" when it is packed. A DUZA rider will collect it.
        </p>
      )}
    </div>
  )
}
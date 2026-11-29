'use client'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { supabase } from '../lib/supabaseClient'
import { playSound } from './sounds'

const vendorSection = { order: 'orders', message: 'messages', review: 'reviews', promotion: 'promotions', report: 'orders', payout: 'payouts', stock: 'products' }

export default function UserAlerts() {
  const pathname = usePathname()
  const [toasts, setToasts] = useState([])
  const userRef = useRef(null)
  const channelsRef = useRef([])

  function push(item) {
    setToasts((all) => [...all, item])
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== item.id)), 9000)
  }

  useEffect(() => {
    let alive = true

    function stop() {
      for (const c of channelsRef.current) supabase.removeChannel(c)
      channelsRef.current = []
    }

    async function start(userId) {
      if (!userId || !alive) return
      if (userRef.current === userId && channelsRef.current.length > 0) return
      stop()
      userRef.current = userId
      const suffix = Math.random().toString(36).slice(2)

      // Customer and rider updates
      const mine = supabase
        .channel('user-alerts-' + userId + '-' + suffix)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'user_notifications', filter: 'user_id=eq.' + userId },
          (payload) => {
            const n = payload.new
            window.dispatchEvent(new Event('duza-alerts-changed'))
            if (window.location.pathname.startsWith('/rider')) return
            push({ id: 'u' + n.id, message: n.message, target: n.link, readId: n.id })
            playSound(n.kind === 'delivered' ? 'chime' : 'pop')
          }
        )
        .subscribe()
      channelsRef.current.push(mine)

      // Shop updates, if this person has a shop
      const { data: vendor } = await supabase.from('vendors').select('id').eq('user_id', userId).maybeSingle()
      if (!alive || !vendor || userRef.current !== userId) return
      const shop = supabase
        .channel('vendor-alerts-' + vendor.id + '-' + suffix)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'vendor_id=eq.' + vendor.id },
          (payload) => {
            const n = payload.new
            window.dispatchEvent(new Event('duza-notifs-changed'))
            const section = vendorSection[n.type]
            push({
              id: 'v' + n.id,
              message: n.message,
              target: n.type === 'subscription' ? '/subscribe' : '/dashboard' + (section ? '?go=' + section : '')
            })
            playSound(n.type === 'order' ? 'chime' : 'pop')
          }
        )
        .subscribe()
      channelsRef.current.push(shop)
    }

    supabase.auth.getSession().then(({ data }) => start(data?.session?.user?.id))
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        stop()
        userRef.current = null
      } else if (session?.user) {
        setTimeout(() => start(session.user.id), 0)
      }
    })
    return () => {
      alive = false
      stop()
      listener?.subscription?.unsubscribe()
    }
  }, [])

  // Opening My Account counts as seeing the updates
  useEffect(() => {
    if (!pathname.startsWith('/account')) return
    supabase.auth.getUser().then(({ data }) => {
      if (!data?.user) return
      supabase
        .from('user_notifications')
        .update({ is_read: true })
        .eq('user_id', data.user.id)
        .eq('is_read', false)
        .then(() => window.dispatchEvent(new Event('duza-alerts-changed')))
    })
  }, [pathname])

  async function open(t) {
    setToasts((all) => all.filter((x) => x.id !== t.id))
    if (t.readId) {
      await supabase.from('user_notifications').update({ is_read: true }).eq('id', t.readId)
      window.dispatchEvent(new Event('duza-alerts-changed'))
    }
    if (t.target) window.location.assign(t.target)
  }

  if (toasts.length === 0) return null
  return (
    <div style={{ position: 'fixed', top: 72, right: 12, zIndex: 9998, display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 'calc(100vw - 24px)' }}>
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => open(t)}
          style={{ background: '#0B5E1E', color: '#fff', padding: '12px 16px', borderRadius: 12, boxShadow: '0 6px 18px rgba(0,0,0,0.3)', cursor: 'pointer', fontSize: 14, maxWidth: 320 }}
        >
          🔔 {t.message}
          <div style={{ fontSize: 12, opacity: 0.8, marginTop: 3 }}>Tap to see</div>
        </div>
      ))}
    </div>
  )
}
'use client'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { supabase } from '../lib/supabaseClient'
import { playSound } from './sounds'

export default function UserAlerts() {
  const pathname = usePathname()
  const [toasts, setToasts] = useState([])
  const userRef = useRef(null)
  const channelRef = useRef(null)

  function push(n) {
    setToasts((all) => [...all, n])
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== n.id)), 9000)
  }

  useEffect(() => {
    let alive = true

    function stop() {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }

    function start(userId) {
      if (!userId || !alive) return
      if (userRef.current === userId && channelRef.current) return
      stop()
      userRef.current = userId
      channelRef.current = supabase
        .channel('user-alerts-' + userId + '-' + Math.random().toString(36).slice(2))
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'user_notifications', filter: 'user_id=eq.' + userId },
          (payload) => {
            window.dispatchEvent(new Event('duza-alerts-changed'))
            // Riders get their own pop-ups on their dashboard
            if (window.location.pathname.startsWith('/rider')) return
            push(payload.new)
            playSound(payload.new.kind === 'delivered' ? 'chime' : 'pop')
          }
        )
        .subscribe()
    }

    supabase.auth.getSession().then(({ data }) => start(data?.session?.user?.id))
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        stop()
        userRef.current = null
      } else if (session?.user) {
        start(session.user.id)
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

  async function open(n) {
    setToasts((all) => all.filter((t) => t.id !== n.id))
    await supabase.from('user_notifications').update({ is_read: true }).eq('id', n.id)
    window.dispatchEvent(new Event('duza-alerts-changed'))
    if (n.link) window.location.assign(n.link)
  }

  if (toasts.length === 0) return null
  return (
    <div style={{ position: 'fixed', top: 72, right: 12, zIndex: 9998, display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 'calc(100vw - 24px)' }}>
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => open(t)}
          style={{ background: '#0f3d2e', color: '#fff', padding: '12px 16px', borderRadius: 12, boxShadow: '0 6px 18px rgba(0,0,0,0.3)', cursor: 'pointer', fontSize: 14, maxWidth: 320 }}
        >
          🛵 {t.message}
          <div style={{ fontSize: 12, opacity: 0.8, marginTop: 3 }}>Tap to see</div>
        </div>
      ))}
    </div>
  )
}
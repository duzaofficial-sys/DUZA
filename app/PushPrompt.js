'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { supabase } from '../lib/supabaseClient'
import { roleOf } from './access'

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
const CLOSED = 'duzaPushClosedAt'
const DAY = 24 * 60 * 60 * 1000
const HIDE_ON = ['/login', '/terms', '/checkout', '/slip', '/auth', '/reset-password', '/vendor-signup', '/become-vendor', '/subscribe']

const copy = {
  admin: 'New shops to approve, support messages and anything else that needs you, even when DUZA is closed.',
  vendor: 'New orders, messages, reviews and low-stock warnings for your shop, even when DUZA is closed.',
  rider: 'New delivery jobs and updates, even when DUZA is closed.',
  customer: 'Order updates, delivery news, messages and new arrivals, even when DUZA is closed.'
}

function toKey(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)))
}

async function token() {
  const { data } = await supabase.auth.getSession()
  return data?.session?.access_token
}

async function saveSub(sub) {
  const t = await token()
  if (!t) return false
  const res = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t },
    body: JSON.stringify({ subscription: sub.toJSON() })
  })
  return res.ok
}

const supported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
const hiddenHere = (p) => p === '/' || HIDE_ON.some((h) => p === h || p.startsWith(h + '/'))

export default function PushPrompt() {
  const pathname = usePathname()
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [needInstall, setNeedInstall] = useState(false)
  const [role, setRole] = useState('customer')

  // If it is already allowed, quietly keep this phone linked to whoever is logged in
  async function sync() {
    if (!KEY || !supported() || Notification.permission !== 'granted') return
    try {
      const reg = await navigator.serviceWorker.ready
      let sub = await reg.pushManager.getSubscription()
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(KEY) })
      if (sub) await saveSub(sub)
    } catch (e) {}
  }

  // Shows the banner to people who are logged in, finished registering, and have not decided yet
  async function maybeShow() {
    if (!KEY || !supported()) return
    if (hiddenHere(window.location.pathname)) return
    if (Notification.permission !== 'default') return
    if (isIos() && !isStandalone()) return
    let closedAt = 0
    try {
      closedAt = Number(localStorage.getItem(CLOSED) || 0)
    } catch (e) {}
    if (Date.now() - closedAt < DAY) return
    const { data } = await supabase.auth.getUser()
    const uid = data && data.user && data.user.id
    if (!uid) return
    const who = await roleOf(uid)
    let registered = who !== 'customer'
    if (!registered) {
      const { data: t } = await supabase.from('terms_acceptances').select('role').eq('user_id', uid).limit(1)
      registered = !!(t && t.length > 0)
    }
    if (!registered) return
    setRole(who)
    setMsg('')
    setShow(true)
  }

  useEffect(() => {
    sync()
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') {
        setTimeout(sync, 800)
        setTimeout(maybeShow, 1800)
      }
    })
    // The menu can open the banner, and logging out unlinks this phone
    function onOpen() {
      setMsg('')
      setShow(true)
    }
    async function onOff() {
      try {
        const reg = await navigator.serviceWorker.ready
        const sub = await reg.pushManager.getSubscription()
        const t = await token()
        if (sub && t) {
          await fetch('/api/push/subscribe', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t },
            body: JSON.stringify({ endpoint: sub.endpoint })
          })
        }
      } catch (e) {}
    }
    window.addEventListener('duza-push-open', onOpen)
    window.addEventListener('duza-push-off', onOff)
    return () => {
      listener?.subscription?.unsubscribe()
      window.removeEventListener('duza-push-open', onOpen)
      window.removeEventListener('duza-push-off', onOff)
    }
  }, [])

  // Check again on every page, a moment after it opens
  useEffect(() => {
    const timer = setTimeout(maybeShow, 2500)
    return () => clearTimeout(timer)
  }, [pathname])

  function close() {
    setShow(false)
    try {
      localStorage.setItem(CLOSED, String(Date.now()))
    } catch (e) {}
  }

  async function enable() {
    setBusy(true)
    setMsg('')
    if (isIos() && !isStandalone()) {
      setNeedInstall(true)
      setBusy(false)
      return
    }
    if (!supported()) {
      setMsg('This browser cannot receive phone alerts. On iPhone, open DUZA from its Home Screen icon (iOS 16.4 or newer). Try Chrome on Android.')
      setBusy(false)
      return
    }
    if (!KEY) {
      setMsg('Phone alerts are not set up on the server yet. (The alert key is missing from this build.)')
      setBusy(false)
      return
    }
    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        setMsg('Notifications are off. You can turn them on in your phone settings for DUZA.')
        setBusy(false)
        return
      }
      const reg = await navigator.serviceWorker.ready
      let sub = await reg.pushManager.getSubscription()
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(KEY) })
      const ok = await saveSub(sub)
      setMsg(ok ? 'Done! You will now get DUZA updates on this phone. 🎉' : 'Could not save. Please log in and try again.')
      if (ok) setTimeout(() => setShow(false), 2500)
    } catch (e) {
      setMsg('Something went wrong. Please try again.')
    }
    setBusy(false)
  }

  if (!show || hiddenHere(pathname)) return null

  return (
    <div
      style={{
        position: 'fixed', top: 'calc(62px + env(safe-area-inset-top))', left: 12, right: 12, maxWidth: 440, margin: '0 auto', zIndex: 8700,
        background: '#0B5E1E', color: '#fff', padding: 14, borderRadius: 16, border: '1px solid rgba(212,175,55,0.6)',
        boxShadow: '0 10px 26px rgba(0,0,0,0.3)', display: 'flex', gap: 12, alignItems: 'center'
      }}
    >
      <div style={{ fontSize: 26 }}>🔔</div>
      <div style={{ flex: 1 }}>
        <strong style={{ fontSize: 14 }}>Turn on notifications</strong>
        <p style={{ margin: '3px 0 0', fontSize: 12.5, color: '#dcfce7', lineHeight: 1.4 }}>
          {needInstall
            ? 'On iPhone, first add DUZA to your Home Screen (Share, then Add to Home Screen), open it from there, and tap this again.'
            : msg || copy[role] || copy.customer}
        </p>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
        {!needInstall && !msg.startsWith('Done') && (
          <button
            onClick={enable}
            disabled={busy}
            style={{ background: '#D4AF37', color: '#0B5E1E', border: 'none', borderRadius: 999, padding: '8px 14px', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
          >
            {busy ? '...' : 'Turn on'}
          </button>
        )}
        <button onClick={close} style={{ background: 'none', border: 'none', color: '#bbf7d0', cursor: 'pointer', fontSize: 12 }}>
          Not now
        </button>
      </div>
    </div>
  )
}
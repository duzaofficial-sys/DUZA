'use client'
import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { supabase } from '../lib/supabaseClient'
import { getSetupStatus, TOUR_VERSION } from './setupStatus'

// Pages that need a finished profile. The dashboard, account, login and support pages are never blocked.
const GATED = ['/store', '/cart', '/product', '/shop', '/wishlist', '/rewards']

// Finds a side-menu item by its words and clicks it
function clickMenuItem(label) {
  const wanted = label.toLowerCase()
  const nodes = Array.from(document.querySelectorAll('.vp-item, .acct-item, aside *, nav *, [class*="sidebar"] *'))
  const el = nodes.find((n) => {
    const text = (n.textContent || '').replace(/[^\p{L}\p{N}\s]/gu, '').trim().toLowerCase()
    return text.length < 40 && text.startsWith(wanted)
  })
  if (!el) return false
  el.click()
  return true
}

export default function SetupGate() {
  const pathname = usePathname()
  const router = useRouter()
  const [status, setStatus] = useState(null)
  const [wide, setWide] = useState(false)
  const autoOpened = useRef(false)

  async function refresh() {
    const { data } = await supabase.auth.getUser()
    if (!data?.user) {
      setStatus(null)
      return
    }
    const s = await getSetupStatus(supabase, data.user.id)
    setStatus({ ...s, uid: data.user.id })
  }

  useEffect(() => {
    refresh()
  }, [pathname])

  useEffect(() => {
    function check() {
      setWide(window.innerWidth >= 900)
    }
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  // While the profile is unfinished, check again every few seconds so the banner clears the moment they save
  useEffect(() => {
    if (!status || status.complete || status.role === 'other') return
    const timer = setInterval(refresh, 5000)
    return () => clearInterval(timer)
  }, [status && status.complete, status && status.role])

  // Block the shop until the profile is finished
  useEffect(() => {
    if (!status || status.complete || status.role === 'other') return
    let seen = status.tourSeen
    try {
      seen = seen || localStorage.getItem('duzaTour_' + TOUR_VERSION + '_welcome_' + status.uid) === '1'
    } catch (e) {}
    if (!seen) return
    if (!GATED.some((p) => pathname === p || pathname.startsWith(p + '/'))) return
    router.replace(status.role === 'vendor' ? '/dashboard?go=store' : '/account?tab=profile')
  }, [status, pathname])

  // A vendor arriving on the dashboard with an unfinished shop is taken straight to My Store
  useEffect(() => {
    if (!status || status.complete || status.role !== 'vendor') return
    if (pathname !== '/dashboard' || autoOpened.current) return
    let tries = 0
    const timer = setInterval(() => {
      tries++
      if (clickMenuItem('My Store') || tries > 12) {
        autoOpened.current = true
        clearInterval(timer)
      }
    }, 400)
    return () => clearInterval(timer)
  }, [status, pathname])

  function openSetup() {
    if (status.role === 'vendor') {
      if (pathname === '/dashboard' && clickMenuItem('My Store')) return
      router.push('/dashboard?go=store')
    } else {
      window.location.assign('/account?tab=profile')
    }
  }

  if (!status || status.complete || status.role === 'other') return null
  const onPanel = pathname.startsWith('/dashboard') || pathname.startsWith('/account')
  if (!onPanel) return null

  return (
    <div
      style={{
        background: '#fef3c7',
        color: '#92400e',
        padding: '10px 16px',
        paddingLeft: wide ? 236 : 16,
        fontSize: 14,
        borderBottom: '1px solid #fde68a',
        display: 'flex',
        gap: 12,
        alignItems: 'center',
        justifyContent: 'center',
        flexWrap: 'wrap',
        textAlign: 'center'
      }}
    >
      <span>
        <strong>Step 1: finish setting up your {status.role === 'vendor' ? 'shop' : 'account'} to continue.</strong>{' '}
        Still missing: {status.missing.join(', ')}.
      </span>
      <button
        onClick={openSetup}
        style={{ background: '#92400e', color: '#fff', border: 'none', borderRadius: 8, padding: '6px 14px', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}
      >
        Go to {status.role === 'vendor' ? 'My Store' : 'My Profile'} →
      </button>
    </div>
  )
}
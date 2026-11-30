'use client'
import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { supabase } from '../lib/supabaseClient'
import { BECOME_VENDOR_PATH } from './setupStatus'

// True when this browser still holds a login (Supabase keeps it until the person logs out)
function hasStoredLogin() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        const value = JSON.parse(localStorage.getItem(key) || 'null')
        if (value && value.refresh_token) return true
      }
    }
  } catch (e) {}
  return false
}

export default function SplashSkip() {
  const pathname = usePathname()
  const router = useRouter()
  const [cover, setCover] = useState(false)

  useEffect(() => {
    if (pathname !== '/') {
      setCover(false)
      return
    }
    // New visitors and logged-out people see the animation as usual
    if (!hasStoredLogin()) return
    setCover(true)

    async function go() {
      let dest = '/store'
      try {
        const { data } = await supabase.auth.getSession()
        const uid = data && data.session && data.session.user && data.session.user.id
        if (!uid) {
          // The saved login has expired, so this person needs to log in again
          router.replace('/login')
          return
        }
        const [{ data: adminRow }, { data: rider }, { data: shop }, { data: terms }] = await Promise.all([
          supabase.from('admins').select('user_id').eq('user_id', uid).maybeSingle(),
          supabase.from('riders').select('id').eq('user_id', uid).maybeSingle(),
          supabase.from('vendors').select('id').eq('user_id', uid).maybeSingle(),
          supabase.from('terms_acceptances').select('role').eq('user_id', uid)
        ])
        const accepted = (terms || []).map((t) => t.role)
        if (adminRow) dest = '/admin'
        else if (rider) dest = '/rider'
        else if (shop) dest = accepted.length ? '/dashboard' : '/terms?role=vendor'
        else if (accepted.includes('vendor')) dest = BECOME_VENDOR_PATH
        else dest = accepted.length ? '/store' : '/terms?role=customer'
      } catch (e) {
        dest = '/store'
      }
      router.replace(dest)
    }
    go()
  }, [pathname])

  if (!cover || pathname !== '/') return null
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100000, background: 'var(--bg, #F8FAF6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <style>{'@keyframes dzspin { to { transform: rotate(360deg); } }'}</style>
      <div style={{ width: 34, height: 34, borderRadius: '50%', border: '3px solid rgba(11,94,30,0.2)', borderTopColor: '#0B5E1E', animation: 'dzspin 0.8s linear infinite' }} />
    </div>
  )
}
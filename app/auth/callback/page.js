'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../../lib/supabaseClient'
import { BECOME_VENDOR_PATH } from '../../setupStatus'
import { getSwitches, roleOf } from '../../access'
function friendly(text) {
  const t = String(text || '').toLowerCase()
  if (t.includes('expired') || t.includes('invalid')) return 'This link has expired or was already used. Please log in, or ask for a new link.'
  return 'We could not sign you in from this link. Please log in.'
}

async function whereTo(uid, role) {
  const [{ data: rider }, { data: adminRow }, { data: vendor }, { data: terms }] = await Promise.all([
    supabase.from('riders').select('id').eq('user_id', uid).maybeSingle(),
    supabase.from('admins').select('user_id').eq('user_id', uid).maybeSingle(),
    supabase.from('vendors').select('id').eq('user_id', uid).maybeSingle(),
    supabase.from('terms_acceptances').select('role').eq('user_id', uid)
  ])
  if (rider) return '/rider'
  if (adminRow) return '/admin'
  const accepted = (terms || []).map((t) => t.role)
  if (vendor) return accepted.length ? '/dashboard' : '/terms?role=vendor'
  if (role === 'vendor') return accepted.includes('vendor') ? BECOME_VENDOR_PATH : '/terms?role=vendor'
  return accepted.length ? '/store' : '/terms?role=customer'
}

export default function AuthCallback() {
  const router = useRouter()
  const [message, setMessage] = useState('Signing you in...')
  const [failed, setFailed] = useState(false)
  const ran = useRef(false)

  useEffect(() => {
    if (ran.current) return
    ran.current = true

    function stop(text) {
      setMessage(text)
      setFailed(true)
    }

    async function run() {
      const query = new URLSearchParams(window.location.search)
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      const problem = query.get('error_description') || hash.get('error_description')
      if (problem) return stop(friendly(problem))

      const role = query.get('role') === 'vendor' ? 'vendor' : 'customer'
      const next = query.get('next')
      const type = query.get('type') || hash.get('type')

      // 1. The login library may already have read the link by itself
      let { data } = await supabase.auth.getSession()
      let session = data && data.session

      // 2. A code in the link
      if (!session && query.get('code')) {
        const { data: ex } = await supabase.auth.exchangeCodeForSession(query.get('code'))
        session = ex && ex.session
        if (!session) {
          const again = await supabase.auth.getSession()
          session = again.data && again.data.session
        }
      }
      // 3. Tokens in the link
      if (!session && hash.get('access_token') && hash.get('refresh_token')) {
        const { data: set } = await supabase.auth.setSession({ access_token: hash.get('access_token'), refresh_token: hash.get('refresh_token') })
        session = set && set.session
      }
      // 4. A token hash in the link
      if (!session && query.get('token_hash') && query.get('type')) {
        const { data: v } = await supabase.auth.verifyOtp({ token_hash: query.get('token_hash'), type: query.get('type') })
        session = v && v.session
      }
      if (!session) return stop(friendly('expired'))

      try {
        localStorage.setItem('duzaHasAccount', '1')
      } catch (e) {}
      window.history.replaceState({}, '', '/auth/callback')
            const sw = await getSwitches(true)
      const claimed = query.get('role') === 'vendor' ? 'vendor' : await roleOf(session.user.id)
      if ((claimed === 'customer' && !sw.login_customers) || (claimed === 'vendor' && !sw.login_vendors)) {
        await supabase.auth.signOut()
        return stop(claimed === 'customer' ? 'Your email is confirmed. DUZA is opening to shops first, so customers can log in soon.' : 'Shop log in is paused for a short while. Please try again later.')
      }

      if (type === 'recovery' || next === '/reset-password') {
        router.replace('/reset-password')
        return
      }
      setMessage('Welcome to DUZA! Taking you in...')
      router.replace(await whereTo(session.user.id, role))
    }
    run()
  }, [])

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="card" style={{ maxWidth: 380, textAlign: 'center', padding: 28 }}>
        <div style={{ fontSize: 40 }}>{failed ? '⚠️' : '🌿'}</div>
        <p style={{ margin: '10px 0 14px', fontWeight: 600, color: 'var(--ink)' }}>{message}</p>
        {failed && <a href="/login" className="btn" style={{ display: 'inline-block' }}>Go to login</a>}
      </div>
    </div>
  )
}
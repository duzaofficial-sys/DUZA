'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function ResetPassword() {
  const [ready, setReady] = useState(false)
  const [expired, setExpired] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    let alive = true
    async function check() {
      for (let i = 0; i < 6; i++) {
        const { data } = await supabase.auth.getSession()
        if (data && data.session) {
          if (alive) setReady(true)
          return
        }
        await new Promise((r) => setTimeout(r, 500))
      }
      if (alive) setExpired(true)
    }
    check()
    return () => {
      alive = false
    }
  }, [])

  async function save() {
    setMessage('')
    if (password.length < 8) return setMessage('Your password must be at least 8 characters.')
    if (password !== confirm) return setMessage('The two passwords do not match.')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) return setMessage(error.message)
    setDone(true)
    const { data: userData } = await supabase.auth.getUser()
    const { data: vendor } = await supabase.from('vendors').select('id').eq('user_id', userData?.user?.id).maybeSingle()
    setTimeout(() => window.location.assign(vendor ? '/dashboard' : '/store'), 1500)
  }

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="card" style={{ maxWidth: 400, width: '100%', padding: 24 }}>
        <h1 style={{ color: 'var(--ink)', fontSize: 22, marginBottom: 4 }}>Choose a new password</h1>
        {expired ? (
          <>
            <p className="text-muted">This link has expired or was already used. Please ask for a new one on the login page.</p>
            <a href="/login" className="btn" style={{ display: 'inline-block' }}>Go to login</a>
          </>
        ) : done ? (
          <p style={{ color: 'var(--success)' }}>Password changed. Taking you in...</p>
        ) : !ready ? (
          <p className="text-muted">Checking your link...</p>
        ) : (
          <>
            <input className="input" type="password" autoComplete="new-password" placeholder="New password (8+ characters)" value={password} onChange={(e) => setPassword(e.target.value)} />
            <input className="input" type="password" autoComplete="new-password" placeholder="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
            {message && <p style={{ color: 'var(--danger)', fontSize: 14, margin: '0 0 10px' }}>{message}</p>}
            <button className="btn" style={{ width: '100%' }} onClick={save} disabled={busy}>{busy ? 'Saving...' : 'Save new password'}</button>
          </>
        )}
      </div>
    </div>
  )
}
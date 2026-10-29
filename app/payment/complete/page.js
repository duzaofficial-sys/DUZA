'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../../lib/supabaseClient'

export default function PaymentComplete() {
  const [state, setState] = useState('checking')
  const [message, setMessage] = useState('')
  const [kind, setKind] = useState('')

  useEffect(() => {
    async function run() {
      const params = new URLSearchParams(window.location.search)
      const reference = params.get('reference') || params.get('trxref')
      if (!reference) {
        setState('failed')
        setMessage('No payment reference found.')
        return
      }
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token
      const res = await fetch('/api/platform-pay/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ reference })
      })
      const result = await res.json().catch(() => ({}))
      if (res.ok && result.success) {
        setKind(result.kind)
        setState('success')
      } else {
        setState('failed')
        setMessage(result.error || 'We could not confirm your payment.')
      }
    }
    run()
  }, [])

  return (
    <div style={{ maxWidth: 440, margin: '70px auto', padding: '0 16px' }}>
      <div className="card" style={{ textAlign: 'center', padding: 28 }}>
        {state === 'checking' && <p className="text-muted">Confirming your payment...</p>}
        {state === 'success' && (
          <>
            <div style={{ fontSize: 44 }}>✅</div>
            <h2 style={{ color: 'var(--ink)' }}>Payment successful</h2>
            <p className="text-muted">
              {kind === 'promotion' ? 'Your product is now featured on the Shop homepage.' : 'Your subscription has been renewed.'}
            </p>
            <a href="/dashboard" className="btn" style={{ display: 'inline-block', marginTop: 12 }}>Go to dashboard</a>
          </>
        )}
        {state === 'failed' && (
          <>
            <div style={{ fontSize: 44 }}>⚠️</div>
            <h2 style={{ color: 'var(--ink)' }}>Payment not confirmed</h2>
            <p className="text-muted">{message}</p>
            <a href="/dashboard" className="btn" style={{ display: 'inline-block', marginTop: 12 }}>Back to dashboard</a>
          </>
        )}
      </div>
    </div>
  )
}
'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function TwoStep({ mode, onDone, onLogout }) {
  const [factorId, setFactorId] = useState(null)
  const [qr, setQr] = useState('')
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true

    async function prepare() {
      const { data: factors } = await supabase.auth.mfa.listFactors()

      if (mode === 'verify') {
        const verified = factors && factors.totp ? factors.totp[0] : null
        if (verified) {
          setFactorId(verified.id)
        } else {
          setMessage('No authenticator was found for this account.')
        }
        return
      }

      for (const f of (factors && factors.all) || []) {
        if (f.status === 'unverified') {
          await supabase.auth.mfa.unenroll({ factorId: f.id })
        }
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'DUZA admin ' + Date.now()
      })
      if (error) {
        setMessage(error.message)
        return
      }
      setFactorId(data.id)
      setQr(data.totp.qr_code)
      setSecret(data.totp.secret)
    }
    prepare()
  }, [mode])

  async function confirm() {
    setMessage('')
    const clean = code.replace(/\s/g, '')
    if (clean.length !== 6 || !factorId) {
      setMessage('Enter the 6-digit code from your app.')
      return
    }
    setBusy(true)
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: clean })
    setBusy(false)
    if (error) {
      setMessage('That code did not work. Use the newest code, and check the time on your phone is automatic.')
      return
    }
    onDone()
  }

  return (
    <div className="container" style={{ maxWidth: 460 }}>
      <div className="card" style={{ textAlign: 'center', borderTop: '5px solid #d4a62a' }}>
        <div style={{ fontSize: 36 }}>🔐</div>
        <h2 style={{ color: 'var(--ink)', margin: '6px 0 10px' }}>
          {mode === 'enroll' ? 'Set up two-step login' : 'Two-step login'}
        </h2>

        {mode === 'enroll' ? (
          <>
            <p className="text-muted" style={{ fontSize: 14, marginBottom: 12, textAlign: 'left' }}>
              1. Install an authenticator app on your phone (Google Authenticator, Microsoft Authenticator or Authy).
              <br />2. Scan this code with the app.
              <br />3. Type the 6-digit number the app shows.
            </p>
            {qr ? (
              <img src={qr} alt="Scan with your authenticator app" width={190} height={190} style={{ display: 'block', margin: '0 auto 8px' }} />
            ) : (
              !message && <p className="text-muted">Preparing...</p>
            )}
            {secret && (
              <p style={{ fontSize: 12, wordBreak: 'break-all', marginBottom: 14 }}>
                Can't scan? Type this key into the app:
                <br />
                <strong style={{ fontFamily: 'monospace' }}>{secret}</strong>
                <br />
                <span className="text-muted">Keep this key somewhere safe, like a password manager. You'll need it if you lose your phone.</span>
              </p>
            )}
          </>
        ) : (
          <p className="text-muted" style={{ fontSize: 14, marginBottom: 14 }}>
            Open your authenticator app and enter the 6-digit code for DUZA.
          </p>
        )}

        <input
          inputMode="numeric"
          autoFocus
          maxLength={6}
          placeholder="000000"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') confirm()
          }}
          className="input"
          style={{ textAlign: 'center', fontSize: 22, letterSpacing: 6, fontWeight: 700 }}
        />
        <button onClick={confirm} disabled={busy || !factorId} className="btn" style={{ width: '100%', padding: 14, opacity: busy || !factorId ? 0.6 : 1 }}>
          {busy ? 'Checking...' : mode === 'enroll' ? 'Turn on two-step login' : 'Verify and continue'}
        </button>

        {message && <p style={{ color: 'var(--danger)', fontSize: 14, marginTop: 12 }}>{message}</p>}

        <p style={{ marginTop: 14, fontSize: 14 }}>
          <a onClick={onLogout} style={{ cursor: 'pointer' }}>Log out</a>
        </p>
      </div>
    </div>
  )
}
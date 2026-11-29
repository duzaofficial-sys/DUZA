'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabaseClient'
import { playSound } from '../sounds'
import LegalDocument from '../legal/LegalDocument'
import { docs } from '../legal/content'

const customerTerms = [
  { title: '1. Your Account', text: 'You must give accurate information when you sign up and keep your password safe. You are responsible for everything that happens under your account.' },
  { title: '2. Buying From Vendors', text: 'DUZA is a marketplace. Products are sold by independent vendors, not by DUZA. Vendors set their own product descriptions, prices and stock.' },
  { title: '3. Payments and Service Fee', text: 'Payments are processed securely by Paystack. A small service fee, shown at checkout, is added to each vendor\'s part of your order. If your cart has items from more than one vendor, each vendor is paid separately and you will see the full amount before you pay.' },
  { title: '4. Delivery and Pickup', text: 'You choose delivery or pickup for each vendor at checkout. Delivery fees are set by the vendor. Please be available to receive or collect your order as agreed with the vendor.' },
  { title: '5. Problems With Orders', text: 'If something goes wrong, contact the vendor first. If it is not resolved, report it to DUZA and we will review the issue. Refunds are handled case by case.' },
  { title: '6. Acceptable Use', text: 'Do not place fake orders, commit fraud, abuse vendors, or misuse the platform. We may suspend accounts that break these rules.' },
  { title: '7. Privacy', text: 'We collect your email and order details only to run the service. We do not sell your information. Your card details are handled by Paystack and are never stored by DUZA.' },
  { title: '8. Changes', text: 'We may update these terms from time to time. Continuing to use DUZA means you accept the updated terms.' }
]

const vendorTerms = [
  { title: '1. Eligibility and Approval', text: 'You must give accurate details about yourself and your shop. Your shop must be approved by DUZA before it appears in the store, and we may reject or suspend a shop that breaks these terms.' },
  { title: '2. Free Trial and Subscription', text: 'Your first month is free. After that, you must pay the monthly subscription fee (shown on the Subscribe page) to keep your shop active. If your subscription lapses, your products are hidden from the store until you renew.' },
  { title: '3. Fees and Payouts', text: 'You receive the full product price you set. Buyers pay a service fee on top, which goes to DUZA. Payments are sent to the bank account you provide through Paystack, so you must enter your bank details correctly. DUZA is not responsible for delays caused by wrong details or by Paystack or your bank.' },
  { title: '4. Your Listings', text: 'Product names, descriptions, prices and stock must be accurate. You must not sell illegal, counterfeit or prohibited items. Keep your stock up to date.' },
  { title: '5. Orders and Fulfilment', text: 'Fulfil orders promptly and honour the delivery or pickup method the buyer chose. The delivery fee you set is charged to the buyer at checkout.' },
  { title: '6. Disputes and Refunds', text: 'Respond to buyer complaints quickly and work with DUZA to resolve disputes. Shops with repeated complaints may be suspended.' },
  { title: '7. Fair Conduct', text: 'Do not ask buyers to pay outside DUZA to avoid fees. Do not commit fraud or misuse the platform.' },
  { title: '8. Taxes and Legal Compliance', text: 'You are responsible for your own taxes and for following any laws that apply to what you sell.' },
  { title: '9. Changes and Termination', text: 'We may update these terms, and we may suspend or close shops that break them. Continuing to sell on DUZA means you accept the updated terms.' }
]

export default function Terms() {
  const router = useRouter()
  const [role, setRole] = useState('customer')
  const [pending, setPending] = useState(null)
  const [userId, setUserId] = useState(null)
  const [checking, setChecking] = useState(true)
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    async function init() {
      const params = new URLSearchParams(window.location.search)
      const r = params.get('role') === 'vendor' ? 'vendor' : 'customer'
      setRole(r)

      // A new signup is in progress, so the account does not exist yet
      const saved = sessionStorage.getItem('pendingSignup')
      if (saved) {
        const creds = JSON.parse(saved)
        // Someone who already has an account and has accepted the terms goes straight in
        const { data: tryLogin } = await supabase.auth.signInWithPassword({ email: creds.email, password: creds.password })
        if (tryLogin?.user) {
          const { data: already } = await supabase
            .from('terms_acceptances')
            .select('id')
            .eq('user_id', tryLogin.user.id)
            .limit(1)
          if (already && already.length > 0) {
            sessionStorage.removeItem('pendingSignup')
            localStorage.setItem('duzaHasAccount', '1')
            goNext(tryLogin.user.id, r)
            return
          }
        }
        setPending(creds)
        setChecking(false)
        return
      }

      // Otherwise this is someone who logged in
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) {
        router.replace('/login')
        return
      }
      setUserId(userData.user.id)

      const { data: existing } = await supabase
        .from('terms_acceptances')
        .select('id')
        .eq('user_id', userData.user.id)
        .eq('role', r)
        .maybeSingle()

      if (existing) {
        goNext(userData.user.id, r)
        return
      }
      setChecking(false)
    }
    init()
  }, [])

  async function goNext(uid, r) {
    router.push('/store')
  }

  async function handleAccept() {
    setBusy(true)
    setMessage('')
    let uid = userId

    if (pending) {
      // The account is created only now, after the terms are accepted
      const { error: signUpError } = await supabase.auth.signUp({
        email: pending.email,
        password: pending.password,
        options:
       { emailRedirectTo: window.location.origin + '/auth/callback?role=' + role }       
      })
      const exists = signUpError && signUpError.message.toLowerCase().includes('already')
      if (signUpError && !exists) {
        setMessage(signUpError.message)
        setBusy(false)
        return
      }

      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: pending.email,
        password: pending.password
      })
      if (signInError) {
        const reason = (signInError.message || '').toLowerCase()
        if (reason.includes('not confirmed')) {
          setMessage('Your account was created, but its email is not confirmed yet. Please contact the DUZA team.')
        } else if (exists || reason.includes('invalid login credentials')) {
          setMessage('This email may already be registered with a different password. Go back and log in, or use a different email.')
        } else {
          setMessage(signInError.message)
        }
        setBusy(false)
        return
      }
      uid = signInData.user.id
    }

    const { error } = await supabase.from('terms_acceptances').insert({ user_id: uid, role })
    if (error) {
      setMessage('Error: ' + error.message)
      setBusy(false)
      return
    }

    sessionStorage.removeItem('pendingSignup')
        try {
      const stored = JSON.parse(localStorage.getItem('duzaRef') || 'null')
      if (stored && stored.code && Date.now() - stored.at < 30 * 24 * 60 * 60 * 1000) {
        const { data: sessionData } = await supabase.auth.getSession()
        await fetch('/api/referral/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sessionData?.session?.access_token },
          body: JSON.stringify({ code: stored.code })
        })
      }
      localStorage.removeItem('duzaRef')
    } catch (e) {}
    playSound('click')
    goNext(uid, role)
  }

  function handleBack() {
    sessionStorage.removeItem('pendingSignup')
    router.push('/login')
  }

  if (checking) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(160deg, #0B5E1E 0%, #0a2820 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <p style={{ color: '#D4AF37', fontWeight: 700 }}>Loading...</p>
      </div>
    )
  }

  const terms = role === 'vendor' ? vendorTerms : customerTerms

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(160deg, #0B5E1E 0%, #0a2820 100%)',
      padding: '40px 20px',
      position: 'relative',
      overflow: 'hidden'
    }}>
      <div style={{
        position: 'absolute', top: -60, right: -60, width: 220, height: 220,
        borderRadius: '50%', background: '#D4AF37', opacity: 0.9
      }} />
      <div style={{
        position: 'absolute', bottom: -80, left: -80, width: 260, height: 260,
        borderRadius: '50%', background: '#D4AF37', opacity: 0.15
      }} />

      <div style={{ maxWidth: 700, margin: '0 auto', position: 'relative', zIndex: 1 }}>
        <h2 style={{ color: '#D4AF37', textAlign: 'center', letterSpacing: 2, fontWeight: 800, marginBottom: 20 }}>
          DUZA
        </h2>

        <div className="card" style={{ borderTop: '5px solid #D4AF37' }}>
          <p style={{ fontSize: 12, fontWeight: 700, color: '#D4AF37', letterSpacing: 1, marginBottom: 4 }}>
            {role === 'vendor' ? 'VENDOR AGREEMENT' : 'CUSTOMER AGREEMENT'}
          </p>
          <h1 style={{ marginBottom: 6, color: 'var(--ink)' }}>Terms and Conditions</h1>
          <p className="text-muted" style={{ marginBottom: 16 }}>
            Please read and accept these terms to continue to DUZA.
          </p>

  <div style={{ maxHeight: 380, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 12, padding: 16, marginBottom: 12 }}>
  <LegalDocument doc={role === 'vendor' ? docs['vendor-terms'] : docs.terms} compact />
</div>

<p className="text-muted" style={{ fontSize: 13, marginBottom: 12 }}>
  Also read:{' '}
  <a href="/legal/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a> ·{' '}
  <a href="/legal/refunds-delivery" target="_blank" rel="noopener noreferrer">Refund and Delivery Policy</a>
</p>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, fontSize: 14 }}>
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              style={{ accentColor: '#D4AF37', width: 18, height: 18 }}
            />
            I have read and agree to the {role === 'vendor' ? 'Vendor' : 'Customer'} Terms and Conditions
          </label>

          <button
            onClick={handleAccept}
            disabled={!agreed || busy}
            className="btn"
            style={{ width: '100%', padding: 14, opacity: agreed && !busy ? 1 : 0.5, cursor: agreed && !busy ? 'pointer' : 'not-allowed' }}
          >
            {busy ? 'Please wait...' : 'Accept and Continue'}
          </button>

          <p style={{ textAlign: 'center', marginTop: 14, fontSize: 14 }}>
            <a onClick={handleBack} style={{ cursor: 'pointer', color: 'var(--ink)' }}>Cancel and go back</a>
          </p>

          {message && <p style={{ color: 'var(--danger)', marginTop: 12 }}>{message}</p>}
        </div>
      </div>
    </div>
  )
}
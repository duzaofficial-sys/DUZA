'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabaseClient'
import { playSound } from '../sounds'
import { getSwitches, roleOf } from '../access'

function Icon({ name }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round'
  }
  if (name === 'mail') {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3 7l9 6 9-6" />
      </svg>
    )
  }
  if (name === 'lock') {
    return (
      <svg {...common}>
        <rect x="5" y="11" width="14" height="9" rx="2" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      </svg>
    )
  }
  if (name === 'user') {
    return (
      <svg {...common}>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
      </svg>
    )
  }
  if (name === 'store') {
    return (
      <svg {...common}>
        <path d="M3 9l1-5h16l1 5" />
        <path d="M4 9v11h16V9" />
        <path d="M9 20v-6h6v6" />
      </svg>
    )
  }
  if (name === 'eye') {
    return (
      <svg {...common}>
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  )
}

export default function LoginPage() {
  const router = useRouter()
  const [role, setRole] = useState('customer')
  const [mode, setMode] = useState('signup')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [rememberEmail, setRememberEmail] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [sw, setSw] = useState(null)
  const [sent, setSent] = useState('')
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const roleParam = params.get('role')
    if (roleParam === 'vendor' || roleParam === 'customer') setRole(roleParam)

    const savedEmail = localStorage.getItem('rememberedEmail')
    if (savedEmail) {
      setEmail(savedEmail)
      setRememberEmail(true)
      setMode('login')
    }
    getSwitches().then((s) => {
      setSw(s)
      const rp = new URLSearchParams(window.location.search).get('role')
      if (!rp && !s.signup_customers) setRole('vendor')
    }) 
  }, [])
    useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  function saveRememberedEmail(value) {
    if (rememberEmail) {
      localStorage.setItem('rememberedEmail', value)
    } else {
      localStorage.removeItem('rememberedEmail')
    }
  }

  function friendlyError(text) {
    const lower = (text || '').toLowerCase()
    if (lower.includes('invalid login credentials')) return 'Email or password is not correct.'
    if (lower.includes('rate limit') || lower.includes('security purposes') || lower.includes('too many')) {
      return 'Too many attempts. Please wait a minute and try again.'
    }
    if (lower.includes('email not confirmed')) {
      return 'Please confirm your email first. Open the link we sent you (check spam too). If you cannot find it, tap Create Account again with the same email, and we will send a new link.'
    }
    return text
  }

  function onEnter(e, action) {
    if (e.key === 'Enter') action()
  }

  function goMode(next) {
    setMode(next)
    setPassword('')
    setConfirmPassword('')
    setMessage('')
  }

  async function handleSignUp() {
    setMessage('')
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setMessage('Please enter a valid email address.')
      return
    }
    if (password.length < 8) {
      setMessage('Your password must be at least 8 characters.')
      return
    }
    if (password !== confirmPassword) {
      setMessage('The two passwords do not match.')
      return
    }
    if (sw && ((role === 'customer' && !sw.signup_customers) || (role === 'vendor' && !sw.signup_vendors))) {
      setMessage(role === 'customer' ? 'Customer sign-up opens soon. DUZA is launching with shops first.' : 'New shop registration is paused for now. Please try again later.')
      return
    }
    setBusy(true)
    sessionStorage.removeItem('pendingSignup')
    saveRememberedEmail(cleanEmail)
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: { emailRedirectTo: window.location.origin + '/auth/callback?role=' + role, data: { signup_role: role } }
    })
    setBusy(false)
    if (error) {
      const text = (error.message || '').toLowerCase()
      if (text.includes('database error saving new user')) setMessage('Sign-up is closed right now. Please try again later.')
      else if (text.includes('already')) setMessage('This email already has a DUZA account. Please log in instead.')
      else setMessage(friendlyError(error.message))
      return
    }
    // Supabase hides whether an email is already registered. It answers with a user that has no identities.
    if (data && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setMessage('This email already has a DUZA account. Please log in instead.')
      return
    }
    // If a session came back, confirmation is off, so go straight on to the terms
    if (data && data.session) {
      router.push('/terms?role=' + role)
      return
    }
    setSent(cleanEmail)
    setCooldown(60)
  }

  async function handleResend() {
    if (cooldown > 0) return
    setMessage('')
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: sent,
      options: { emailRedirectTo: window.location.origin + '/auth/callback?role=' + role }
    })
    setMessage(error ? friendlyError(error.message) : 'We sent the email again. Please check your inbox and your spam folder.')
    setCooldown(60)
  }

  async function handleLogin() {
    setMessage('')
    sessionStorage.removeItem('pendingSignup')
    const cleanEmail = email.trim()
    if (!cleanEmail || !password) {
      setMessage('Please enter your email and password.')
      return
    }
    setBusy(true)
    const { data: signInData, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password })
    if (error || !signInData?.user) {
      setBusy(false)
      setMessage(friendlyError(error ? error.message : 'Could not log in.'))
      return
    }
        const switches = await getSwitches(true)
    let who = await roleOf(signInData.user.id)
    if (who === 'customer' && role === 'vendor') who = 'vendor' // a new shop owner who has not finished registering yet
    if ((who === 'customer' && !switches.login_customers) || (who === 'vendor' && !switches.login_vendors)) {
      await supabase.auth.signOut()
      setBusy(false)
      setMessage(
        who === 'customer'
          ? 'DUZA is opening to shops first, so customer log in is closed for now. ' + (switches.opening_note || 'We will announce the opening soon.')
          : 'Shop log in is paused for a short while. Please try again later.'
      )
      return
    }
    saveRememberedEmail(cleanEmail)
    localStorage.setItem('duzaHasAccount', '1')
    playSound('login')
    const { data: riderRow } = await supabase.from('riders').select('id').eq('user_id', signInData.user.id).maybeSingle()
    if (riderRow) {
      setBusy(false)
      router.push('/rider')
      return
    }
    // Anyone who has already accepted the terms goes straight in
    const { data: accepted, error: acceptError } = await supabase
      .from('terms_acceptances')
      .select('role')
      .eq('user_id', signInData.user.id)
      .limit(1)
    setBusy(false)
    if (accepted && accepted.length > 0) {
      router.push(role === 'vendor' ? '/dashboard' : '/store')
    } else {
      router.push('/terms?role=' + role)
    }
  }
  async function handleForgot(e) {
    if (e) e.preventDefault()
    setMessage('')
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setMessage('Please enter your email address first, then click Forgot password.')
      return
    }
    setBusy(true)
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`
    })
    setBusy(false)
    if (error) {
      setMessage(friendlyError(error.message))
    } else {
      setMessage('Password reset link sent! Check your email inbox (and spam folder).')
    }
  }

  async function handleGoogle() {
    setMessage('')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?role=${role}`
      }
    })
    if (error) {
      setMessage(friendlyError(error.message))
    }
  }

  const googleOpen = !sw || (mode === 'signup'
    ? (role === 'vendor' ? sw.signup_vendors : sw.signup_customers)
    : (role === 'vendor' ? sw.login_vendors : sw.login_customers))
  if (sent) {
    return (
      <div className="auth-page">
        <div className="auth-swoosh a" />
        <div className="auth-swoosh b" />
        <div className="auth-wrap">
          <div className="auth-logo">
            <img src="/logo/logo-light.png" alt="DUZA" style={{ height: 64, width: 'auto', display: 'block', margin: '0 auto' }} />
          </div>
          <div className="auth-card" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 44 }}>✉️</div>
            <h1>Check your email</h1>
            <p className="auth-lead">
              We sent a confirmation link to <strong>{sent}</strong>. Open it to confirm your email address. After that you will accept the terms, and you are in.
            </p>
            <p className="auth-hint">Can't see it? Check your spam folder.</p>
            <button type="button" className="auth-btn" onClick={handleResend} disabled={cooldown > 0}>
              {cooldown > 0 ? 'Send again in ' + cooldown + 's' : 'Send the email again'}
            </button>
            {message && <p className="auth-msg">{message}</p>}
            <div className="auth-links">
              <p><a onClick={() => { setSent(''); setMessage('') }}>Use a different email</a></p>
              <p>Already confirmed? <a onClick={() => { setSent(''); goMode('login') }}>Log in</a></p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <div className="auth-swoosh a" />
      <div className="auth-swoosh b" />

      <div className="auth-wrap">
        <div className="auth-logo">
        <img src="/logo/logo-light.png" alt="DUZA" style={{ height: 110, width: 'auto', display: 'block', margin: '0 auto' }} />
        </div>
        <div className="auth-tag">Your Local Marketplace</div>
        <div className="auth-sub">SHOP · SELL · GROW</div>

        <div className="auth-card">
          <div className="auth-top">
            {mode === 'login' ? (
              <>New here? <a onClick={() => goMode('signup')}>Create an account</a></>
            ) : (
              <>Already have an account? <a onClick={() => goMode('login')}>Log in</a></>
            )}
          </div>
          <div className="auth-seg">
            <button
              type="button"
              className={(role === 'customer' ? 'on' : '') + (sw && (mode === 'signup' ? !sw.signup_customers : !sw.login_customers) ? ' locked' : '')}
              onClick={() => {
                if (sw && (mode === 'signup' ? !sw.signup_customers : !sw.login_customers)) {
                  setRole('vendor')
                  setMessage(mode === 'signup' ? 'Customer registration is coming soon. Shops can join now.' : 'Customer log in is coming soon. Shops can log in now.')
                  return
                }
                setRole('customer')
              }}
            >
              <Icon name="user" /> Customer{sw && (mode === 'signup' ? !sw.signup_customers : !sw.login_customers) ? ' 🔒' : ''}
            </button>
            <button type="button" className={role === 'vendor' ? 'on' : ''} onClick={() => setRole('vendor')}>
              <Icon name="store" /> Vendor
            </button>
          </div>
                  {sw && mode === 'signup' && ((role === 'customer' && !sw.signup_customers) || (role === 'vendor' && !sw.signup_vendors)) && (
            <p className="auth-closed">
              {role === 'customer' ? 'Customer sign-up opens soon. DUZA is launching with shops first. Shop owners can join now.' : 'New shop registration is paused for now.'}
            </p>
          )}  

          <h1>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h1>
          <p className="auth-lead">
            {mode === 'signup'
              ? role === 'vendor'
                ? 'Start selling to customers in your location'
                : 'Join your local marketplace'
              : 'Log in to your marketplace'}
          </p>

          <div className="auth-field">
            <span className="auth-field-icon"><Icon name="mail" /></span>
            <input
              type="email"
              autoComplete="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="auth-field">
            <span className="auth-field-icon"><Icon name="lock" /></span>
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              placeholder={mode === 'signup' ? 'Create a password (8+ characters)' : 'Password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => onEnter(e, mode === 'login' ? handleLogin : handleSignUp)}
            />
            <button
              type="button"
              className="auth-eye"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword(!showPassword)}
            >
              <Icon name={showPassword ? 'eyeOff' : 'eye'} />
            </button>
          </div>

          {mode === 'signup' && (
            <div className="auth-field">
              <span className="auth-field-icon"><Icon name="lock" /></span>
              <input
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Confirm password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onKeyDown={(e) => onEnter(e, handleSignUp)}
              />
              <button
                type="button"
                className="auth-eye"
                aria-label={showConfirm ? 'Hide password' : 'Show password'}
                onClick={() => setShowConfirm(!showConfirm)}
              >
                <Icon name={showConfirm ? 'eyeOff' : 'eye'} />
              </button>
            </div>
          )}

          <div className="auth-row">
            <label className="auth-check">
              <input type="checkbox" checked={rememberEmail} onChange={(e) => setRememberEmail(e.target.checked)} />
              Remember me
            </label>
            {mode === 'login' && (
              <a onClick={handleForgot}>Forgot password?</a>
            )}
          </div>

          {mode === 'signup' ? (
            <>
              <button type="button" className="auth-btn" onClick={handleSignUp}>Create Account</button>
              <p className="auth-hint">We'll email you a link to confirm your address. After that you'll accept the terms.</p>
            </>
          ) : (
            <button type="button" className="auth-btn" onClick={handleLogin} disabled={busy}>
              {busy ? 'Logging in...' : 'Log In'}
            </button>
                  )}
        {googleOpen && (
          <>
            <div className="auth-or"><span>or continue with</span></div>

            <button type="button" className="auth-ghost" onClick={handleGoogle}>
              <span className="g-mark">G</span> Continue with Google
            </button>
          </>
        )}
   {message && <p className="auth-msg">{message}</p>}

          <div className="auth-links">
            <p>
              {role === 'vendor' ? 'Shopping instead? ' : 'Are you a vendor? '}
              <a onClick={() => setRole(role === 'vendor' ? 'customer' : 'vendor')}>
                {role === 'vendor' ? 'Continue as customer' : mode === 'login' ? 'Sign in as vendor' : 'Sign up as vendor'}
              </a>
            </p>
          </div>

          {mode === 'signup' && (
            <p className="auth-terms">
              {role === 'vendor' ? 'By creating a vendor account you agree to our ' : 'By creating an account you agree to our '}
            <a href="/legal/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>
            {' · '}
            <a href="/legal/terms" target="_blank" rel="noopener noreferrer">Terms of Service</a>  
              <a href="/legal" target="_blank" rel="noopener noreferrer">Terms and Policies</a>
              {role === 'vendor' && (
                <> and <a href="/legal/vendor-terms" target="_blank" rel="noopener noreferrer">Vendor Terms</a></>
              )}
              .
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
'use client'
import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'

const css = `
.cs { min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 20px 16px; background: radial-gradient(ellipse at top, #0f3d2e 0%, #0a2820 55%, #06170f 100%); color: #fff; }
.cs-box { width: 100%; max-width: 520px; text-align: center; padding: 34px 24px 26px; border-radius: 28px; background: rgba(255,255,255,0.06); border: 1px solid rgba(212,175,55,0.55); box-shadow: 0 24px 60px rgba(0,0,0,0.4); }
.cs-lock { width: 64px; height: 64px; margin: 0 auto 14px; border-radius: 50%; background: rgba(212,175,55,0.16); border: 1px solid rgba(212,175,55,0.6); display: flex; align-items: center; justify-content: center; font-size: 28px; }
.cs-logo { display: inline-block; padding: 7px 20px; border-radius: 999px; font-weight: 800; font-size: 20px; letter-spacing: 1px; color: #0B5E1E; background: linear-gradient(180deg, #E8CB63, #D4AF37 55%, #C29B22); }
.cs h1 { margin: 18px 0 10px; font-size: clamp(23px, 6vw, 30px); font-weight: 800; line-height: 1.2; color: #fff; }
.cs h1 span { color: #D4AF37; }
.cs-lead { margin: 0 auto 14px; max-width: 420px; font-size: 14.5px; line-height: 1.6; color: rgba(255,255,255,0.85); }
.cs-date { display: inline-block; padding: 9px 16px; border-radius: 999px; background: rgba(212,175,55,0.16); border: 1px solid rgba(212,175,55,0.55); color: #F3D77A; font-weight: 600; font-size: 14px; margin-bottom: 16px; }
.cs-cta { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
.cs-btn { padding: 12px 24px; border-radius: 999px; font-weight: 700; font-size: 14.5px; text-decoration: none; cursor: pointer; border: 1.5px solid #D4AF37; font-family: inherit; }
.cs-btn.gold { background: linear-gradient(180deg, #E8CB63, #D4AF37 55%, #C29B22); color: #0B5E1E; }
.cs-btn.line { background: transparent; color: #E6C65C; }
.cs-form { margin: 20px auto 0; max-width: 420px; }
.cs-form p { margin: 0 0 8px; font-size: 13.5px; color: rgba(255,255,255,0.9); }
.cs-form div { display: flex; gap: 8px; }
.cs-form input { flex: 1; min-width: 0; padding: 11px 16px; border-radius: 999px; border: 1.5px solid rgba(255,255,255,0.25); background: rgba(255,255,255,0.1); color: #fff; font-size: 14.5px; font-family: inherit; }
.cs-form input::placeholder { color: rgba(255,255,255,0.5); }
.cs-form input:focus { outline: none; border-color: #D4AF37; }
.cs-form .cs-btn { padding: 11px 18px; white-space: nowrap; }
.cs-form small { display: block; margin-top: 8px; font-size: 12px; color: rgba(255,255,255,0.7); }
.cs-form small.ok { color: #9be39f; font-weight: 600; }
.cs-foot { margin-top: 22px; font-size: 12px; color: rgba(255,255,255,0.6); display: flex; gap: 14px; flex-wrap: wrap; justify-content: center; }
.cs-foot a { color: #E6C65C; text-decoration: none; }
`

export default function ComingSoon({ role, sw }) {
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [wl, setWl] = useState('')

  async function logout() {
    setBusy(true)
    await supabase.auth.signOut()
    window.location.href = '/'
  }

  async function join(e) {
    e.preventDefault()
    setWl('')
    const { data } = await supabase.rpc('join_waitlist', { p_email: email })
    if (data === 'ok') {
      setWl('done')
      setEmail('')
    } else if (data === 'busy') setWl('Lots of people are joining right now. Please try again in a few minutes.')
    else setWl('Please enter a valid email address.')
  }

  const loggedIn = role === 'customer' || role === 'vendor' || role === 'rider'

  return (
    <div className="cs">
      <style>{css}</style>
      <div className="cs-box">
        <div className="cs-lock">🔒</div>
        <span className="cs-logo">DUZA</span>
        <h1>Customer shopping and shop display are <span>coming soon</span></h1>
        <div className="cs-date">🗓️ {sw.opening_note || 'We will announce the opening date soon.'}</div>

        {role === 'vendor' && (
          <>
            <p className="cs-lead">Your shop is registered. Use this time to add your products and finish your shop profile.</p>
            <div className="cs-cta"><a className="cs-btn gold" href="/dashboard">Go to my dashboard</a></div>
          </>
        )}
        {role === 'rider' && <div className="cs-cta"><a className="cs-btn gold" href="/rider">Go to my rider page</a></div>}
        {role !== 'vendor' && role !== 'rider' && (
          <>
            <p className="cs-lead">DUZA is opening to shops first, so that everything is ready when customers arrive.</p>
            <div className="cs-cta">
              {(sw.signup_vendors || sw.login_vendors) && <a className="cs-btn gold" href="/login?role=vendor">Own a shop? Join or log in</a>}
            </div>
            <form className="cs-form" onSubmit={join}>
              <p>Want to know the moment we open? Leave your email.</p>
              <div>
                <input type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                <button type="submit" className="cs-btn gold">Notify me</button>
              </div>
              {wl === 'done' ? <small className="ok">Thank you! We will email you when DUZA opens. 🎉</small> : wl ? <small>{wl}</small> : <small>We only use your email to tell you when DUZA opens.</small>}
            </form>
          </>
        )}

        {loggedIn && (
          <div className="cs-cta" style={{ marginTop: 14 }}>
            <button className="cs-btn line" onClick={logout} disabled={busy}>{busy ? 'Logging out...' : 'Log out'}</button>
          </div>
        )}
        <div className="cs-foot">
          <a href="/legal">Terms &amp; Policies</a>
          <a href="/legal/privacy">Privacy Policy</a>
          <span>© 2026 DUZA</span>
        </div>
      </div>
    </div>
  )
}
'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { supabase } from '../lib/supabaseClient'
import OlufunkeAvatar from './OlufunkeAvatar'
import { getSetupStatus, TOUR_VERSION, seenLocal, markLocal } from './setupStatus'

export default function ShoppingQuestion() {
  const pathname = usePathname()
  const [uid, setUid] = useState(null)
  const [show, setShow] = useState(false)
  const [step, setStep] = useState('ask')

  useEffect(() => {
    if (!pathname.startsWith('/dashboard')) return
    let cancelled = false
    async function check() {
      const { data } = await supabase.auth.getUser()
      if (!data?.user || cancelled) return
      const s = await getSetupStatus(supabase, data.user.id)
      if (cancelled || s.role !== 'vendor' || !s.complete) return
      const tourDone = s.tours.includes('vendor-dash:' + TOUR_VERSION) || seenLocal('vendor-dash', data.user.id)
      const answered = s.tours.includes('shopq:' + TOUR_VERSION) || seenLocal('shopq', data.user.id)
      if (tourDone && !answered) {
        setUid(data.user.id)
        setShow(true)
      }
    }
    check()
    const timer = setInterval(check, 5000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [pathname])

  async function answer(yes) {
    markLocal('shopq', uid)
    const { data: profile } = await supabase.from('profiles').select('tours_seen').eq('user_id', uid).maybeSingle()
    const seen = Array.from(new Set([...((profile && profile.tours_seen) || []), 'shopq:' + TOUR_VERSION]))
    await supabase.from('profiles').upsert({ user_id: uid, tours_seen: seen }, { onConflict: 'user_id' })
    if (yes) {
      try {
        localStorage.setItem('duzaForceCustomerTour', '1')
      } catch (e) {}
      setShow(false)
      window.location.assign('/store')
    } else {
      setStep('later')
    }
  }

  if (!show) return null
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 10003, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: 'var(--surface, #fff)', color: 'var(--text, #1a1a1a)', borderRadius: 18, padding: 22, maxWidth: 380, width: '100%', boxShadow: '0 12px 40px rgba(0,0,0,0.4)' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
          <OlufunkeAvatar size={52} />
          <strong style={{ color: 'var(--ink, #0B5E1E)', fontSize: 18 }}>
            {step === 'ask' ? 'Your shop is ready! 🎉' : 'No problem!'}
          </strong>
        </div>

        {step === 'ask' ? (
          <>
            <p style={{ fontSize: 15, lineHeight: 1.6, margin: '0 0 16px' }}>
              Are you also interested in creating your own <strong>shopping account</strong>, so you can buy from other shops on DUZA? I can show you how, and it takes a minute.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn" style={{ flex: 1, padding: 12 }} onClick={() => answer(true)}>Yes, show me</button>
              <button className="btn btn-secondary" style={{ flex: 1, padding: 12 }} onClick={() => answer(false)}>No, thanks</button>
            </div>
          </>
        ) : (
          <>
            <p style={{ fontSize: 15, lineHeight: 1.6, margin: '0 0 12px' }}>
              You can create your shopping account any time. Tap the <strong>person icon</strong> at the top of the page, open <strong>My Profile</strong>, and fill in your details.
            </p>
            <p style={{ fontSize: 14, lineHeight: 1.6, margin: '0 0 16px' }} className="text-muted">
              Want to see the tour again later? Open the menu (your letter at the top right) and choose <strong>Take a tour</strong>.
            </p>
            <button className="btn" style={{ width: '100%', padding: 12 }} onClick={() => setShow(false)}>Got it</button>
          </>
        )}
      </div>
    </div>
  )
}
'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import AnimatedLogo from './AnimatedLogo'
import LoginPage from './login/page'

export default function Splash() {
  const router = useRouter()
  const [phase, setPhase] = useState('form')
  const timers = useRef([])
  const reduced = useRef(false)

  function goLogin(replace) {
    document.documentElement.classList.add('no-page-fade')
    setTimeout(() => document.documentElement.classList.remove('no-page-fade'), 1500)
    if (replace) {
      router.replace('/login')
    } else {
      router.push('/login')
    }
  }

  // Runs when the logo animation has finished: zoom out, open the circle, show the login page
  function startExit() {
    if (reduced.current) return
    setPhase('zoom')
    timers.current.push(setTimeout(() => setPhase('open'), 500))
    timers.current.push(setTimeout(() => goLogin(true), 1500))
  }

  useEffect(() => {
    router.prefetch('/login')
    fetch('/login').catch(() => {})

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      reduced.current = true
      const quick = setTimeout(() => goLogin(false), 1000)
      return () => clearTimeout(quick)
    }
    return () => timers.current.forEach(clearTimeout)
  }, [])

  return (
    <div
      onClick={() => goLogin(false)}
      style={{
        position: 'relative',
        overflow: 'hidden',
        minHeight: '100vh',
        background: 'linear-gradient(160deg, #0b3a2c 0%, #061f17 100%)',
        color: 'white',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer'
      }}
    >
      <div className={phase === 'form' ? 'splash-stage' : 'splash-stage shrink'}>
        <AnimatedLogo on="dark" size="min(72vw, 440px)" holdMs={600} onDone={startExit} />
        <p className="splash-tag" style={{ color: '#cbd5e1', fontSize: 15, margin: '6px 0 0' }}>
          Shop Smarter, Live Better
        </p>
      </div>

      <div className={phase === 'form' ? 'splash-bubble' : 'splash-bubble ' + phase} />
      <div className={phase === 'open' ? 'splash-reveal orange open' : 'splash-reveal orange'} />
      <div className={phase === 'open' ? 'splash-login open' : 'splash-login'} aria-hidden={phase !== 'open'}>
        <LoginPage />
      </div>
    </div>
  )
}
'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import DuzaLogo from './DuzaLogo'
import LoginPage from './login/page'

export default function Splash() {
  const router = useRouter()
  const [phase, setPhase] = useState('form')

  function goLogin(replace) {
    document.documentElement.classList.add('no-page-fade')
    setTimeout(() => document.documentElement.classList.remove('no-page-fade'), 1500)
    if (replace) {
      router.replace('/login')
    } else {
      router.push('/login')
    }
  }

  useEffect(() => {
    router.prefetch('/login')
    fetch('/login').catch(() => {})

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const quick = setTimeout(() => goLogin(false), 1000)
      return () => clearTimeout(quick)
    }

    const toZoom = setTimeout(() => setPhase('zoom'), 2600)
    const toOpen = setTimeout(() => setPhase('open'), 3100)
    const toLogin = setTimeout(() => goLogin(true), 4100)
    return () => {
      clearTimeout(toZoom)
      clearTimeout(toOpen)
      clearTimeout(toLogin)
    }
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
        <DuzaLogo size={76} tone="light" />
        <p className="splash-tag" style={{ color: '#cbd5e1', fontSize: 15, margin: 0 }}>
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
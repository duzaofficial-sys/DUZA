'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { BECOME_VENDOR_PATH } from './setupStatus'

export default function SiteFooter() {
  const pathname = usePathname()
  const [ready, setReady] = useState(false)

  // Hidden while the page loads, so it never flashes in the middle of the screen
  useEffect(() => {
    setReady(false)
    if (pathname !== '/store') return
    let stopped = false
    const started = Date.now()
    let quietSince = 0
    function stillLoading() {
      if (document.readyState !== 'complete') return true
      const main = document.querySelector('main')
      if (!main) return false
      if (main.querySelector('[aria-busy="true"], [class*="skeleton" i], [class*="spinner" i], [class*="loader" i], [class*="loading" i]')) return true
      return (main.innerText || '').trim().length < 40
    }
    const timer = setInterval(() => {
      if (stopped) return
      if (Date.now() - started > 5000) {
        setReady(true)
        clearInterval(timer)
        return
      }
      if (stillLoading()) {
        quietSince = 0
        return
      }
      if (!quietSince) quietSince = Date.now()
      if (Date.now() - quietSince > 500) {
        setReady(true)
        clearInterval(timer)
      }
    }, 200)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [pathname])

  if (pathname !== '/store' || !ready) return null

  const links = [
    ['Shop', '/store'],
    ['Cart', '/cart'],
    ['My Account', '/account'],
    ['Sell on DUZA', BECOME_VENDOR_PATH],
    ['Terms & Policies', '/legal']
  ]

  return (
    <footer className="dz-foot">
      <style>{`
        .dz-foot { margin-top: auto; background: #0A2820; border-top: 3px solid #D4AF37; border-radius: 22px 22px 0 0; color: #fff; }
        :root[data-theme="dark"] .dz-foot { background: #05110B; }
        .dz-foot-in { max-width: 1180px; margin: 0 auto; padding: 14px 20px; display: flex; align-items: center; justify-content: space-between; gap: 8px 24px; flex-wrap: wrap; }
        .dz-foot-brand { font-weight: 800; font-size: 18px; color: #D4AF37; letter-spacing: 0.6px; }
        .dz-foot-links { display: flex; flex-wrap: wrap; gap: 6px 18px; flex: 1; justify-content: center; }
        .dz-foot-links a { color: #E6C65C; font-size: 13px; font-weight: 500; text-decoration: none; }
        .dz-foot-links a:hover { color: #fff; text-decoration: underline; }
        .dz-foot-copy { font-size: 12px; color: rgba(255,255,255,0.75); }
        @media (max-width: 800px) { .dz-foot-in { flex-direction: column; text-align: center; padding: 14px 16px; } }
      `}</style>
      <div className="dz-foot-in">
        <span className="dz-foot-brand">DUZA</span>
        <nav className="dz-foot-links">
          {links.map(([label, href]) => <a key={label} href={href}>{label}</a>)}
        </nav>
        <span className="dz-foot-copy">© 2026 DUZA · Akanbid7 LABS</span>
      </div>
    </footer>
  )
}
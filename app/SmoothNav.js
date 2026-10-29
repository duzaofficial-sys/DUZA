'use client'
import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'

export default function SmoothNav() {
  const router = useRouter()
  const pathname = usePathname()
  const [progress, setProgress] = useState(0)
  const [visible, setVisible] = useState(false)
  const navigating = useRef(false)
  const ticker = useRef(null)
  const failSafe = useRef(null)
  const prefetched = useRef(new Set())

  function start() {
    navigating.current = true
    clearInterval(ticker.current)
    clearTimeout(failSafe.current)
    setVisible(true)
    setProgress(12)
    ticker.current = setInterval(() => {
      setProgress((p) => (p < 85 ? p + (90 - p) * 0.12 : p))
    }, 180)
    failSafe.current = setTimeout(finish, 8000)
  }

  function finish() {
    if (!navigating.current) return
    navigating.current = false
    clearInterval(ticker.current)
    clearTimeout(failSafe.current)
    setProgress(100)
    setTimeout(() => {
      setVisible(false)
      setProgress(0)
    }, 280)
  }

  useEffect(() => {
    finish()
  }, [pathname])

  useEffect(() => {
    function onClick(e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const link = e.target && e.target.closest ? e.target.closest('a') : null
      if (!link) return
      const href = link.getAttribute('href')
      if (!href || link.target === '_blank' || link.hasAttribute('download')) return
      if (href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return

      const url = new URL(link.href, window.location.href)
      if (url.origin !== window.location.origin) return

      e.preventDefault()
      const samePath = url.pathname === window.location.pathname
      if (samePath && url.search === window.location.search) {
        window.scrollTo({ top: 0, behavior: 'smooth' })
        return
      }
      if (!samePath) start()
      router.push(url.pathname + url.search + url.hash)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  useEffect(() => {
    function onOver(e) {
      const link = e.target && e.target.closest ? e.target.closest('a') : null
      if (!link) return
      const href = link.getAttribute('href')
      if (!href || !href.startsWith('/') || prefetched.current.has(href)) return
      prefetched.current.add(href)
      router.prefetch(href)
    }
    document.addEventListener('pointerover', onOver)
    return () => document.removeEventListener('pointerover', onOver)
  }, [])

  return (
    <div className={visible ? 'route-bar visible' : 'route-bar'} aria-hidden="true">
      <div className="route-bar-fill" style={{ transform: 'scaleX(' + progress / 100 + ')' }} />
    </div>
  )
}
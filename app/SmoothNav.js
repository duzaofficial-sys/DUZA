'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'

export default function SmoothNav() {
  const pathname = usePathname()
  const [progress, setProgress] = useState(0)
  const [visible, setVisible] = useState(false)
  const ticker = useRef(null)
  const hideTimer = useRef(null)

  useEffect(() => {
    setVisible(false)
    setProgress(0)
    clearInterval(ticker.current)
    clearTimeout(hideTimer.current)
  }, [pathname])

  useEffect(() => {
    function onClick(e) {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey || e.ctrlKey || e.shiftKey || e.altKey
      ) return

      const link = e.target.closest?.('a')
      if (!link) return

      const href = link.getAttribute('href')
      if (
        !href ||
        link.target === '_blank' ||
        link.hasAttribute('download') ||
        href.startsWith('#') ||
        href.startsWith('mailto:') ||
        href.startsWith('tel:')
      ) return

      const url = new URL(link.href, window.location.href)

      if (url.origin !== window.location.origin) return
      if (url.pathname === pathname) return

      setVisible(true)
      setProgress(12)

      clearInterval(ticker.current)
      clearTimeout(hideTimer.current)

      ticker.current = setInterval(() => {
        setProgress(p => p < 85 ? p + (90 - p) * 0.12 : p)
      }, 180)

      hideTimer.current = setTimeout(() => {
        clearInterval(ticker.current)
        setVisible(false)
        setProgress(0)
      }, 8000)
    }

    document.addEventListener('click', onClick)

    return () => {
      document.removeEventListener('click', onClick)
      clearInterval(ticker.current)
      clearTimeout(hideTimer.current)
    }
  }, [pathname])

  return (
    <div
      className={visible ? 'route-bar visible' : 'route-bar'}
      aria-hidden="true"
    >
      <div
        className="route-bar-fill"
        style={{ transform: `scaleX(${progress / 100})` }}
      />
    </div>
  )
}

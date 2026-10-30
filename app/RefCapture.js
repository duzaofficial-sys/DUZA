'use client'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

export default function RefCapture() {
  const pathname = usePathname()
  useEffect(() => {
    try {
      const ref = new URLSearchParams(window.location.search).get('ref')
      if (!ref || !/^[A-Za-z0-9]{2,20}$/.test(ref)) return
      const existing = JSON.parse(localStorage.getItem('duzaRef') || 'null')
      const fresh = existing && Date.now() - existing.at < 30 * 24 * 60 * 60 * 1000
      if (!fresh) localStorage.setItem('duzaRef', JSON.stringify({ code: ref.toUpperCase(), at: Date.now() }))
    } catch (e) {}
  }, [pathname])
  return null
}
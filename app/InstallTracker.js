'use client'
import { useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'

function platform() {
  const ua = navigator.userAgent || ''
  if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios'
  if (/android/i.test(ua)) return 'android'
  return 'desktop'
}

// Counts the app only when it is opened from the home screen icon
export default function InstallTracker() {
  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
    if (!standalone) return

    async function ping() {
      try {
        let id = localStorage.getItem('duzaDeviceId')
        if (!id) {
          id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2) + '00000000'
          localStorage.setItem('duzaDeviceId', id)
        }
        const { data } = await supabase.auth.getSession()
        const linked = !!(data && data.session)
        const today = new Date().toISOString().slice(0, 10)
        const last = localStorage.getItem('duzaInstallPing') || ''
        const wasLinked = localStorage.getItem('duzaInstallLinked') === '1'
        if (last === today && (wasLinked || !linked)) return
        await supabase.rpc('record_app_open', { p_device: id, p_platform: platform() })
        localStorage.setItem('duzaInstallPing', today)
        if (linked) localStorage.setItem('duzaInstallLinked', '1')
      } catch (e) {}
    }

    ping()
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') setTimeout(ping, 1500)
    })
    return () => listener?.subscription?.unsubscribe()
  }, [])

  return null
}
'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { supabase } from '../lib/supabaseClient'
import { getSwitches, roleOf } from './access'
import ComingSoon from './ComingSoon'
import PageLoader from './PageLoader'

const CLOSED = ['/store', '/product', '/shop', '/cart', '/wishlist', '/rewards', '/account', '/checkout']
const isClosedPath = (p) => CLOSED.some((c) => p === c || p.startsWith(c + '/'))

export default function AccessGate({ children }) {
  const pathname = usePathname()
  const guarded = isClosedPath(pathname)
  const [state, setState] = useState(null)

  useEffect(() => {
    if (!guarded) return
    let alive = true
    async function check() {
      const sw = await getSwitches()
      let role = 'visitor'
      if (!sw.marketplace_open) {
        const { data } = await supabase.auth.getUser()
        role = await roleOf(data?.user?.id)
      }
      if (alive) setState({ sw, role })
    }
    check()
    const timer = setInterval(check, 60000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [pathname, guarded])

  const blocked = !!(guarded && state && !state.sw.marketplace_open && state.role !== 'admin')
  useEffect(() => {
    document.body.classList.toggle('dz-closed', blocked)
    return () => document.body.classList.remove('dz-closed')
  }, [blocked])

  if (!guarded) return children
  if (!state) return <PageLoader label="Opening DUZA" />
  if (state.sw.marketplace_open) return children
  if (state.role === 'admin') {
    return (
      <>
        <div className="dz-gate"><div><strong>🚦 Admin view.</strong> The marketplace is closed to everyone else. Change this in Admin, Access.</div></div>
        {children}
      </>
    )
  }
  return <ComingSoon role={state.role} sw={state.sw} />
}
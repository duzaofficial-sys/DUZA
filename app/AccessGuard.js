'use client'
import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { supabase } from '../lib/supabaseClient'

const customerPaths = ['/store', '/cart', '/product', '/account']
const vendorOnlyPaths = ['/dashboard', '/subscribe']
const becomeVendorPaths = ['/vendor-signup']

function match(list, pathname) {
  return list.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

export default function AccessGuard({ children }) {
  const pathname = usePathname()
  const router = useRouter()
  const isProtected = match(customerPaths, pathname) || match(vendorOnlyPaths, pathname) || match(becomeVendorPaths, pathname)
  const [passedPath, setPassedPath] = useState(null)

  useEffect(() => {
    if (!isProtected) return

    async function check() {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) {
        router.replace('/login')
        return
      }
      const uid = userData.user.id

  if (match(vendorOnlyPaths, pathname)) {
        const { data: vendorRow } = await supabase
          .from('vendors')
          .select('id')
          .eq('user_id', uid)
          .maybeSingle()

        if (!vendorRow) {
          router.replace('/vendor-signup')
          return
        }

        const { data: accepted } = await supabase
          .from('terms_acceptances')
          .select('id')
          .eq('user_id', uid)
          .eq('role', 'vendor')
          .maybeSingle()

        if (!accepted) {
          router.replace('/terms?role=vendor')
          return
        }
        setPassedPath(pathname)
        return
      }

      if (match(becomeVendorPaths, pathname)) {
        // Anyone who has accepted the vendor terms may reach the vendor sign-up form
        const { data: accepted } = await supabase
          .from('terms_acceptances')
          .select('id')
          .eq('user_id', uid)
          .eq('role', 'vendor')
          .maybeSingle()

        if (!accepted) {
          router.replace('/terms?role=vendor')
          return
        }
        setPassedPath(pathname)
        return
      }

      if (match(customerPaths, pathname)) {
        const { data: accepted } = await supabase
          .from('terms_acceptances')
          .select('id')
          .eq('user_id', uid)
          .limit(1)

        if (!accepted || accepted.length === 0) {
          router.replace('/terms?role=customer')
          return
        }
        setPassedPath(pathname)
      }
    }
    check()
  }, [pathname])

  if (isProtected && passedPath !== pathname) {
    return (
      <p className="text-muted" style={{ textAlign: 'center', marginTop: 60 }}>
        Checking access...
      </p>
    )
  }

  return children
}
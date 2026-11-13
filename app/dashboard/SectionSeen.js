'use client'
import { useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

// Opening a section counts as having seen its notifications
const sectionTypes = {
  orders: ['order', 'report'],
  messages: ['message'],
  reviews: ['review'],
  promotions: ['promotion'],
  payouts: ['payout']
}

export default function SectionSeen({ active }) {
  useEffect(() => {
    const types = sectionTypes[active]
    if (!types) return
    let cancelled = false
    let timer = null

    async function mark() {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user || cancelled) return
      const { data: vendor } = await supabase.from('vendors').select('id').eq('user_id', userData.user.id).maybeSingle()
      if (!vendor || cancelled) return
      const { data: changed } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('vendor_id', vendor.id)
        .in('type', types)
        .eq('is_read', false)
        .select('id')
      if (changed && changed.length > 0) window.dispatchEvent(new Event('duza-notifs-changed'))
    }

    // A moment after opening, so the person really sees them
    timer = setTimeout(mark, 1200)
    // And again if something new arrives while this section is open
    function onNew() {
      clearTimeout(timer)
      timer = setTimeout(mark, 2500)
    }
    window.addEventListener('duza-notifs-changed', onNew)
    return () => {
      cancelled = true
      clearTimeout(timer)
      window.removeEventListener('duza-notifs-changed', onNew)
    }
  }, [active])

  return null
}
'use client'
import { useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'

function readCart(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(value) ? value : []
  } catch (e) {
    return []
  }
}

function itemKey(item) {
  const id = item.productId ?? item.product_id ?? item.id
  return id === undefined || id === null ? null : String(id)
}

function swapCart(userId) {
  try {
    const owner = localStorage.getItem('cartOwner') || ''
    const current = readCart('cart')

    if (userId) {
      if (owner === userId) return

      // Keep the previous person's basket safe under their own ID
      if (owner) localStorage.setItem('cart_' + owner, JSON.stringify(current))

      const saved = readCart('cart_' + userId)
      // If nobody owned the basket, it was filled while logged out, so it joins this person's cart
      const guestItems = owner ? [] : current
      const have = {}
      for (const item of saved) {
        const key = itemKey(item)
        if (key) have[key] = true
      }
      const merged = [...saved]
      for (const item of guestItems) {
        const key = itemKey(item)
        if (!key || !have[key]) merged.push(item)
      }

      localStorage.setItem('cart', JSON.stringify(merged))
      localStorage.setItem('cartOwner', userId)
      localStorage.removeItem('cart_' + userId)
    } else if (owner) {
      // Logged out: put this person's basket away and leave the shelf empty
      localStorage.setItem('cart_' + owner, JSON.stringify(current))
      localStorage.removeItem('cart')
      localStorage.removeItem('cartOwner')
    } else {
      return
    }

    window.dispatchEvent(new Event('storage'))
    window.dispatchEvent(new Event('cart-changed'))
  } catch (e) {}
}

export default function CartGuard() {
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      swapCart(data?.session?.user?.id || '')
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') swapCart('')
      else if (session?.user) swapCart(session.user.id)
    })

    return () => {
      listener?.subscription?.unsubscribe()
    }
  }, [])

  return null
}
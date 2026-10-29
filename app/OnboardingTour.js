'use client'
import { useState, useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { supabase } from '../lib/supabaseClient'

const customerTour = [
  { title: 'Welcome to DUZA! 👋', text: "Let's take a quick tour so you know where everything is. It takes about 30 seconds, and you can skip it any time.", page: '/store' },
  { target: '.topbar-search', title: 'Choose your place, then search', text: 'Pick your university or state on the left, then type what you want. Your choice is saved as your default, and you can widen it to your whole state any time.', page: '/store' },
  { target: '.cat-marquee', title: 'Browse by category', text: 'Tap a category to see only those products. The round icons keep drifting, and pause when you touch them.', page: '/store' },
  { target: '.heart-btn', title: 'Save things you like', text: 'Tap the heart on a product to save it. You will find everything you saved in your Wishlist, in the profile menu.', page: '/store' },
  { target: 'a[aria-label="Cart"]', title: 'Your cart', text: 'Add items with the Add to Cart button. You check out one shop at a time, so you always see exactly what you owe.', page: '/store' },
  { target: 'a[aria-label="Notifications"]', title: 'Notifications', text: 'This shows replies from shops and delivery fees that are waiting for you to pay.', page: '/store' },
  { target: 'button[aria-label^="Switch to"]', title: 'Dark or light', text: 'Switch the whole site between dark and light mode. We remember your choice.', page: '/store' },
  { target: '.topbar-avatar', title: 'Your profile menu', text: 'Open this to find My Account (orders, messages, profile), your Wishlist, Help & Support, and to take this tour again.', page: '/store' },
  { title: 'Checking out', text: 'Choose pickup or delivery. If you are in the same university as the shop, delivery has a fixed fee. For other places, the shop sets the fee after you send a request. You can pay the delivery fee now, or hand it to the rider.', page: '/store' },
  { title: "You're all set! 🎉", text: 'Need a hand later? Open the profile menu and choose Help & Support, or Take a tour to see this again. Happy shopping!', page: '/store' }
]

function vendorTourFor(name) {
  return [
    { title: 'Welcome' + (name ? ', ' + name : '') + '! 🏪', text: "Let's set up your shop. We'll open your dashboard next and show you the key places. You can skip any time." },
    { target: '.vp-content > .card', title: 'Your store link', text: "This is your shop's own web address. Copy it, or share it on WhatsApp and Instagram. It starts working once DUZA approves your shop.", page: '/dashboard' },
    { selector: '.vp-item', match: 'My Store', sidebar: true, title: 'My Store', text: 'Add your logo, banner, description, opening hours and social links. Customers see this on your store page.', page: '/dashboard' },
    { selector: '.vp-item', match: 'Store Settings', sidebar: true, title: 'Store Settings', text: 'Add your bank details here so you can get paid. You also set your delivery fee, the places you deliver to, and how long delivery takes.', page: '/dashboard' },
    { selector: '.vp-item', match: 'Products', sidebar: true, title: 'Products', text: 'Add your products with photos, prices and stock. They appear in the Shop once your shop is approved.', page: '/dashboard' },
    { selector: '.vp-item', match: 'Orders', sidebar: true, title: 'Orders', text: "New orders and delivery requests arrive here. When someone from another place asks for delivery, you set the fee. Update each order's status as you go.", page: '/dashboard' },
    { target: 'a[href="/dashboard/design"]', title: 'Customise your store', text: 'Pick your colours, fonts, button shapes and layout for your store page.', page: '/dashboard' },
    { selector: '.vp-item', match: 'Promotions', sidebar: true, title: 'Promotions', text: 'Pay to feature a product in the Sponsored row at the top of the Shop.', page: '/dashboard' },
    { target: 'a[aria-label="Notifications"]', title: 'Notifications', text: 'New orders, messages and reviews show up here with a number.', page: '/dashboard' },
    { target: '.topbar-avatar', title: 'Your profile menu', text: 'Open this to see the Shop as a customer, find My Shopping, Help & Support, and to take this tour again.', page: '/dashboard' },
    { title: 'Before customers can buy 🚀', text: '1. Fill in My Store.  2. Add your bank details in Store Settings.  3. Add your first product.  4. Wait for DUZA to approve your shop.  5. Share your store link. Good luck!', page: '/dashboard' }
  ]
}

const mobileMenuStep = {
  target: '.vp-topbar',
  title: 'Your menu',
  text: 'Tap ☰ Menu to open your sections: My Store, Store Settings, Products, Orders, Promotions and more. Start with My Store, then Store Settings, then add a product.',
  page: '/dashboard'
}

function buildSteps(role, name) {
  const base = role === 'vendor' ? vendorTourFor(name) : customerTour
  if (role === 'vendor' && window.innerWidth <= 900) {
    const out = []
    let added = false
    for (const s of base) {
      if (s.sidebar) {
        if (!added) {
          out.push(mobileMenuStep)
          added = true
        }
      } else {
        out.push(s)
      }
    }
    return out
  }
  return base
}

function resolveTarget(step) {
  if (step.selector && step.match) {
    return Array.from(document.querySelectorAll(step.selector)).find((el) => el.textContent.includes(step.match)) || null
  }
  if (step.target) return document.querySelector(step.target)
  return null
}

function isVisible(el) {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
}

function measure(el) {
  const r = el.getBoundingClientRect()
  return { top: r.top, left: r.left, width: r.width, height: r.height }
}

export default function OnboardingTour() {
  const router = useRouter()
  const pathname = usePathname()
  const pathRef = useRef(pathname)
  pathRef.current = pathname

  const [steps, setSteps] = useState(null)
  const [index, setIndex] = useState(0)
  const [rect, setRect] = useState(null)
  const targetRef = useRef(null)
  const whoRef = useRef({ id: '', role: '', name: '' })
  const skipCheck = useRef(false)

  function begin(role, name) {
    setIndex(0)
    setRect(null)
    setSteps(buildSteps(role, name))
  }

  async function whoAmI() {
    const { data: userData } = await supabase.auth.getUser()
    const user = userData?.user
    if (!user) return null
    const { data: admin } = await supabase.from('admins').select('user_id').eq('user_id', user.id).maybeSingle()
    if (admin) return null
    const { data: vendor } = await supabase.from('vendors').select('id, name').eq('user_id', user.id).maybeSingle()
    const who = { id: user.id, role: vendor ? 'vendor' : 'customer', name: vendor?.name || '' }
    whoRef.current = who
    return who
  }

  useEffect(() => {
    if (steps || skipCheck.current) return
    if (pathname === '/' || pathname === '/login' || pathname === '/terms') return
    if (pathname !== '/store' && pathname !== '/dashboard') return
    let cancelled = false
    async function check() {
      const who = await whoAmI()
      if (!who || cancelled) return
      if (who.role === 'customer' && pathname !== '/store') return
      if (localStorage.getItem('duzaTour_' + who.role + '_' + who.id) === '1') {
        skipCheck.current = true
        return
      }
      const { data: profile } = await supabase.from('profiles').select('tours_seen').eq('user_id', who.id).maybeSingle()
      if ((profile?.tours_seen || []).includes(who.role)) {
        localStorage.setItem('duzaTour_' + who.role + '_' + who.id, '1')
        skipCheck.current = true
        return
      }
      if (cancelled) return
      setTimeout(() => {
        if (!cancelled) begin(who.role, who.name)
      }, 1200)
    }
    check()
    return () => {
      cancelled = true
    }
  }, [pathname, steps])

  useEffect(() => {
    async function onStart() {
      const who = await whoAmI()
      if (!who) return
      const home = who.role === 'vendor' ? '/dashboard' : '/store'
      if (pathRef.current !== home) {
        router.push(home)
        setTimeout(() => begin(who.role, who.name), 1000)
      } else {
        begin(who.role, who.name)
      }
    }
    window.addEventListener('duza-start-tour', onStart)
    return () => window.removeEventListener('duza-start-tour', onStart)
  }, [])

  useEffect(() => {
    if (!steps) return
    const step = steps[index]
    if (!step) return
    if (step.page && pathname !== step.page) {
      router.push(step.page)
      return
    }
    let cancelled = false
    let tries = 0
    function find() {
      if (cancelled) return
      const el = resolveTarget(step)
      if (el && isVisible(el)) {
        targetRef.current = el
        el.scrollIntoView({ block: 'center', behavior: 'smooth' })
        setTimeout(() => {
          if (!cancelled) setRect(measure(el))
        }, 380)
      } else if ((step.target || step.selector) && tries < 20) {
        tries += 1
        setTimeout(find, 150)
      } else {
        targetRef.current = null
        setRect(null)
      }
    }
    if (step.target || step.selector) {
      find()
    } else {
      targetRef.current = null
      setRect(null)
    }
    return () => {
      cancelled = true
    }
  }, [steps, index, pathname])

  useEffect(() => {
    if (!steps) return
    function update() {
      const el = targetRef.current
      if (el && document.contains(el)) setRect(measure(el))
    }
    function onKey(e) {
      if (e.key === 'Escape') finish()
      if (e.key === 'ArrowRight' || e.key === 'Enter') next()
      if (e.key === 'ArrowLeft') back()
    }
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [steps, index])

  async function finish() {
    const { id, role } = whoRef.current
    skipCheck.current = true
    setSteps(null)
    setRect(null)
    targetRef.current = null
    if (!id) return
    localStorage.setItem('duzaTour_' + role + '_' + id, '1')
    const { data: profile } = await supabase.from('profiles').select('tours_seen').eq('user_id', id).maybeSingle()
    const seen = Array.from(new Set([...(profile?.tours_seen || []), role]))
    await supabase.from('profiles').upsert({ user_id: id, tours_seen: seen }, { onConflict: 'user_id' })
  }

  function next() {
    if (!steps) return
    if (index >= steps.length - 1) {
      finish()
    } else {
      setIndex(index + 1)
    }
  }

  function back() {
    if (index > 0) setIndex(index - 1)
  }

  if (!steps || !steps[index]) return null

  const step = steps[index]
  const isLast = index === steps.length - 1
  const small = window.innerWidth < 640

  let cardStyle = null
  if (rect) {
    if (small) {
      const targetLow = rect.top + rect.height / 2 > window.innerHeight * 0.55
      cardStyle = targetLow
        ? { left: 12, right: 12, top: 76, width: 'auto' }
        : { left: 12, right: 12, bottom: 12, width: 'auto' }
    } else if (rect.left + rect.width < 300 && window.innerWidth > 900) {
      cardStyle = {
        left: rect.left + rect.width + 18,
        top: Math.max(76, Math.min(rect.top - 10, window.innerHeight - 280))
      }
    } else {
      const cardW = 360
      const below = window.innerHeight - (rect.top + rect.height) > 260
      const left = Math.max(12, Math.min(window.innerWidth - cardW - 12, rect.left + rect.width / 2 - cardW / 2))
      cardStyle = below
        ? { left, top: rect.top + rect.height + 16 }
        : { left, bottom: window.innerHeight - rect.top + 16 }
    }
  }

  const content = (
    <>
      <div className="tour-step">STEP {index + 1} OF {steps.length}</div>
      <h3>{step.title}</h3>
      <p>{step.text}</p>
      <div className="tour-dots">
        {steps.map((s, i) => (
          <span key={i} className={i === index ? 'on' : undefined} />
        ))}
      </div>
      <div className="tour-actions">
        <button type="button" className="tour-skip" onClick={finish}>Skip tour</button>
        <span className="grow" />
        {index > 0 && (
          <button type="button" className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 14 }} onClick={back}>Back</button>
        )}
        <button type="button" className="btn" style={{ padding: '8px 16px', fontSize: 14 }} onClick={next}>
          {index === 0 ? 'Start tour →' : isLast ? 'Finish' : 'Next →'}
        </button>
      </div>
    </>
  )

  return (
    <div className="tour-layer" role="dialog" aria-label="Website tour">
      <div className="tour-dim" style={{ background: rect ? 'transparent' : undefined }} />
      {rect && (
        <div
          className="tour-spot"
          style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12 }}
        />
      )}
      {rect ? (
        <div className="tour-card" style={cardStyle}>{content}</div>
      ) : (
        <div className="tour-center">
          <div className="tour-card static">{content}</div>
        </div>
      )}
    </div>
  )
}
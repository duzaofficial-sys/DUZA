'use client'
import { useState, useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { supabase } from '../lib/supabaseClient'
import OlufunkeAvatar from './OlufunkeAvatar'
import { getSetupStatus, TOUR_VERSION, seenLocal, markLocal } from './setupStatus'

const isPhone = () => typeof window !== 'undefined' && window.innerWidth < 900

// The light/dark button: found by what it says or does, so its class name does not matter
function findThemeButton() {
  const top = Array.from(document.querySelectorAll('button, a')).filter((el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && r.top < 130
  })
  const byWords = top.find((el) =>
    /theme|dark|light|mode/i.test((el.getAttribute('aria-label') || '') + ' ' + (el.getAttribute('title') || '') + ' ' + String(el.className || ''))
  )
  if (byWords) return byWords
  return top.find((el) => el.tagName === 'BUTTON' && !el.closest('form') && !String(el.className || '').includes('avatar')) || null
}

// ---------- Tour A: the shopping tour ----------
function welcomeSteps(name, alsoVendor) {
  const hi = name ? ', ' + name.split(' ')[0] : ''
  return [
    {
      page: '/store',
      title: 'Hello' + hi + '! I am Olufunke 👋',
      text: alsoVendor
        ? 'Your shop is ready. Now let me show you DUZA as a shopper, so you can buy from other shops too.'
        : 'Welcome to DUZA. I will show you around the shop in under a minute, then help you set up your account.'
    },
    { selector: '.topbar-search', title: 'Search', text: 'Looking for something? Type it here and the shop finds it for you.', placement: 'bottom' },
    { selector: '.cat-scroll-wrap', title: 'Categories', text: 'Swipe or drag this row to browse by category: clothes, shoes, perfumes, decor and more.', placement: 'bottom' },
    { selector: '.heart-btn', title: 'Save for later', text: 'Tap the heart on a product to save it. Find your saved items later.', placement: 'bottom' },
    {
      selector: 'a[aria-label="Cart"]',
      title: 'Your cart 🛒',
      text: 'Add products, then open your cart to choose pickup or delivery. Delivery is set up right there, so there is nothing to do in advance. You see the fee before you pay, and you can pay the rider in cash on arrival if you prefer.',
      placement: 'bottom'
    },
    {
      selector: 'a[aria-label="My account"]',
      title: 'Your account 👤',
      text: 'Your orders, delivery codes, messages and profile live here. A number pops up on this icon whenever there is news about your order.',
      placement: 'bottom'
    },
    { selector: '.topbar-avatar', title: 'Light or dark ☀️', text: 'Open your menu (the last button at the bottom) and choose Light mode or Dark mode, whichever is easier on your eyes.', placement: 'top' },
    { selector: '.topbar-avatar', title: 'Your menu', text: 'Rewards, help and support, terms and policies, and logging out are in here.', placement: 'bottom' },
    { title: 'Sizes and colours', text: 'Some products have sizes or colours. Pick yours on the product page before adding to your cart.' },
    { title: 'Checking out', text: 'Payment is safe and online. If a DUZA rider delivers, you get a delivery code. Give it to the rider only when your order is in your hands, then check everything is right and confirm.' },
    {
      title: 'Last step: set up your account 🧩',
      text: 'Tell us your name, phone number, delivery address and location. It takes a minute and makes checkout faster. I will show you around your account afterwards.',
      finishLabel: 'Set up my account →',
      finishHref: '/account?tab=profile'
    }
  ]
}

// ---------- Tour B: the customer dashboard ----------
function customerDashSteps() {
  return [
    { page: '/account', title: 'Welcome to your account 👤', text: 'Everything about your shopping lives here. Let me show you where things are.' },
    { sidebar: true, selector: '.vp-item', match: 'Overview', title: 'Overview', text: 'A quick look at your recent orders and anything that needs you.', placement: 'right' },
    { sidebar: true, selector: '.vp-item', match: 'Orders', title: 'My Orders 🧾', text: "Track every order here. You will see your delivery code, the rider's name and number, and the time they expect to arrive. When your package arrives, confirm it or report a problem.", placement: 'right' },
    { sidebar: true, selector: '.vp-item', match: 'Messages', title: 'Messages 💬', text: 'Replies from shops appear here, with a number on the icon at the top.', placement: 'right' },
    { sidebar: true, selector: '.vp-item', match: 'Profile', title: 'My Profile', text: 'Your name, phone and delivery address are saved here and used at checkout. You can change them any time.', placement: 'right' },
    { sidebar: true, selector: '.vp-item', match: 'Settings', title: 'Settings', text: 'Change your email or password here.', placement: 'right' },
    { title: 'Delivery is chosen in your cart', text: 'You pick pickup or delivery in your cart, and you see the fee before you pay. You can pay the delivery fee online or give it to the rider in cash on arrival.' },
    { title: 'You are all set! 🎉', text: 'Go back to the shop and enjoy. Open "Take a tour" in your menu any time to see me again.', finishLabel: 'Start shopping →', finishHref: '/store' }
  ]
}

// ---------- The vendor tour: it starts the moment a new vendor reaches the dashboard ----------
function vendorDashSteps(name) {
  const hi = name ? ', ' + name.split(' ')[0] : ''
  return [
    { page: '/dashboard', title: 'Welcome' + hi + '! 🏪', text: 'Your shop has been created. I am Olufunke, and I will show you around your dashboard. Then you finish setting up your shop.' },
    { sidebar: true, selector: '.vp-item', match: 'My Store', title: 'Start here: My Store', text: 'Add your logo, description, WhatsApp number, opening hours and address. Customers cannot see your shop properly until these are filled in.', placement: 'right' },
    { sidebar: true, selector: '.vp-item', match: 'Products', title: 'Products 📦', text: "Add products with photos, sizes and colours. DUZA sets the delivery fee for each product. If a product is too big for DUZA riders, DUZA marks it 'vendor delivers', and then you set that product's delivery fee and keep it.", placement: 'right' },
    { sidebar: true, selector: '.vp-item', match: 'Orders', title: 'Orders 🧾', text: "New orders pop up here with a sound. Mark an order 'Ready for delivery' when it is packed. A DUZA rider collects it and delivers it with the customer's code. For big items you deliver yourself, mark the order Completed. After the customer confirms, you are paid.", placement: 'right' },
    { sidebar: true, selector: '.vp-item', match: 'Messages', title: 'Messages 💬', text: "Customers' questions appear here. Quick replies win sales.", placement: 'right' },
    { sidebar: true, selector: '.vp-item', match: 'Reviews', title: 'Reviews ⭐', text: 'Only customers with a completed order can review you. Your rating shows once you have 3 reviews. You can reply to reviews, or flag an unfair one for DUZA to check.', placement: 'right' },
    { sidebar: true, selector: '.vp-item', match: 'Promotions', title: 'Promotions 📣', text: 'Feature your products at the top of the shop for ₦500 a week.', placement: 'right' },
    { sidebar: true, selector: '.vp-item', match: 'Settings', title: 'Store Settings ⚙️', text: 'Add your bank details here so DUZA can pay you. Without them, customers cannot buy from you. You can also choose whether to show how many orders you have completed.', placement: 'right' },
    { title: 'Subscription', text: 'Your shop stays live with a ₦2,000 monthly subscription. Your first month is free, and you can earn discounts by bringing new customers.' },
    {
      title: 'Now finish your shop 🎯',
      text: 'I will open My Store for you. Fill in the missing details and press Save. When your shop is complete, I will have one more question for you.',
      finishLabel: 'Open My Store →'
    }
  ]
}
    const dash = {
      selector: '.topbar-dash-mobile',
      title: 'Your shop dashboard 🏪',
      text: 'This opens your shop dashboard: orders, products, messages and settings. A number pops up here whenever something needs you.',
      placement: 'top'
    }
function buildSteps(kind, who, alsoVendor) {
  if (kind === 'welcome') return welcomeSteps(who.name, alsoVendor)
  if (kind === 'customer-dash') return customerDashSteps()
  return vendorDashSteps(who.name)
}

// On a phone the side menu is hidden, so the menu steps become one summary
function collapseSidebar(list) {
  const out = []
  let added = false
  for (const s of list) {
    if (!s.sidebar) {
      out.push(s)
      continue
    }
    if (!added) {
      out.push({
        title: 'Your menu',
        text: 'Use the menu to reach every part of your dashboard: ' + list.filter((x) => x.sidebar).map((x) => x.title.replace(/[^\w\s]/g, '').trim()).join(', ') + '.'
      })
      added = true
    }
  }
  return out
}

function kindFor(role, pathname) {
  if (pathname === '/store') return role === 'vendor' ? null : 'welcome'
  if (role === 'customer' && (pathname === '/account' || pathname.startsWith('/account/'))) return 'customer-dash'
  if (role === 'vendor' && pathname === '/dashboard') return 'vendor-dash'
  return null
}

function findTarget(step) {
  if (!step) return null
  if (step.find) return step.find()
  if (!step.selector) return null
  const nodes = Array.from(document.querySelectorAll(step.selector)).filter((el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  })
  if (step.match) return nodes.find((el) => (el.textContent || '').toLowerCase().includes(step.match.toLowerCase())) || null
  return nodes[0] || null
}

async function whoAmI() {
  const { data } = await supabase.auth.getUser()
  const user = data?.user
  if (!user) return null
  const status = await getSetupStatus(supabase, user.id)
  if (status.role === 'other') return null
  return { id: user.id, role: status.role, name: status.name, complete: status.complete, tourSeen: status.tourSeen, tours: status.tours }
}

export default function GuideTour() {
  const pathname = usePathname()
  const router = useRouter()
  const [steps, setSteps] = useState(null)
  const [index, setIndex] = useState(0)
  const [rect, setRect] = useState(null)
  const whoRef = useRef(null)
  const kindRef = useRef(null)
  const pathRef = useRef(pathname)
  pathRef.current = pathname

  function begin(kind, who, alsoVendor) {
    kindRef.current = kind
    whoRef.current = who
    let list = buildSteps(kind, who, !!alsoVendor)
    if (isPhone()) list = collapseSidebar(list)
    setIndex(0)
    setRect(null)
    setSteps(list)
  }

  // Start by itself, the first time someone reaches the right page
  useEffect(() => {
    if (steps) return
    if (pathname === '/' || pathname === '/login' || pathname === '/terms' || pathname.startsWith('/rider') || pathname.startsWith('/admin')) return
    let cancelled = false
    let timer = null

    async function check() {
      const who = await whoAmI()
      if (!who || cancelled) return

      let kind = kindFor(who.role, pathname)
      let alsoVendor = false
      let forced = false

      // A vendor who said "yes" to a shopping account gets the shopping tour, then the account tour
      if (who.role === 'vendor' && pathname === '/store') {
        try {
          forced = localStorage.getItem('duzaForceCustomerTour') === '1'
        } catch (e) {}
        if (!forced) return
        kind = 'welcome'
        alsoVendor = true
      }
      if (who.role === 'vendor' && (pathname === '/account' || pathname.startsWith('/account/'))) {
        try {
          forced = localStorage.getItem('duzaForceCustomerDash') === '1'
        } catch (e) {}
        if (!forced) return
        kind = 'customer-dash'
      }
      if (!kind) return

      if (!forced) {
        if (seenLocal(kind, who.id)) return
        if (who.tours.includes(kind + ':' + TOUR_VERSION)) {
          markLocal(kind, who.id)
          return
        }
        // A customer finishes their profile before the account tour. The vendor tour comes first.
        if (kind === 'customer-dash' && !who.complete) return
      }
      if (cancelled) return
      setTimeout(() => {
        if (cancelled) return
        if (kind === 'welcome' && forced) {
          try {
            localStorage.removeItem('duzaForceCustomerTour')
          } catch (e) {}
        }
        begin(kind, who, alsoVendor)
      }, 900)
    }

    check()
    if (pathname === '/dashboard' || pathname.startsWith('/account')) timer = setInterval(check, 5000)
    return () => {
      cancelled = true
      if (timer) clearInterval(timer)
    }
  }, [pathname, steps])

  // "Take a tour" in the menu
  useEffect(() => {
    async function onStart() {
      const who = await whoAmI()
      if (!who) return
      const kind = kindFor(who.role, pathRef.current) || 'welcome'
      if (kind === 'welcome' && pathRef.current !== '/store') {
        router.push('/store')
        setTimeout(() => begin(kind, who, who.role === 'vendor'), 1200)
      } else {
        begin(kind, who, who.role === 'vendor' && kind === 'welcome')
      }
    }
    window.addEventListener('duza-start-tour', onStart)
    return () => window.removeEventListener('duza-start-tour', onStart)
  }, [])

  // Find what the current step is pointing at
  useEffect(() => {
    if (!steps) return
    const step = steps[index]
    if (!step) return
    if (step.page && pathname !== step.page && !(step.page === '/account' && pathname.startsWith('/account'))) {
      router.push(step.page)
      return
    }
    let cancelled = false
    let tries = 0
    function locate() {
      if (cancelled) return
      const el = findTarget(step)
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' })
        setTimeout(() => {
          if (!cancelled) setRect(el.getBoundingClientRect())
        }, 350)
      } else if ((step.selector || step.find) && tries < 8) {
        tries++
        setTimeout(locate, 250)
      } else {
        setRect(null)
      }
    }
    setRect(null)
    locate()
    function onMove() {
      const el = findTarget(step)
      if (el) setRect(el.getBoundingClientRect())
    }
    window.addEventListener('resize', onMove)
    window.addEventListener('scroll', onMove, true)
    return () => {
      cancelled = true
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    }
  }, [steps, index, pathname])

  useEffect(() => {
    if (!steps) return
    function onKey(e) {
      if (e.key === 'Escape') finish()
      if (e.key === 'ArrowRight') next()
      if (e.key === 'ArrowLeft') back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  async function finish() {
    const who = whoRef.current
    const kind = kindRef.current
    setSteps(null)
    setRect(null)
    if (!who || !kind) return
    markLocal(kind, who.id)
    try {
      if (kind === 'welcome' && who.role === 'vendor') localStorage.setItem('duzaForceCustomerDash', '1')
      if (kind === 'customer-dash' && who.role === 'vendor') localStorage.removeItem('duzaForceCustomerDash')
    } catch (e) {}
    window.dispatchEvent(new CustomEvent('duza-tour-finished', { detail: { kind } }))
    const { data: profile } = await supabase.from('profiles').select('tours_seen').eq('user_id', who.id).maybeSingle()
    const seen = Array.from(new Set([...((profile && profile.tours_seen) || []), kind + ':' + TOUR_VERSION]))
    await supabase.from('profiles').upsert({ user_id: who.id, tours_seen: seen }, { onConflict: 'user_id' })
  }

  async function next() {
    if (!steps) return
    const step = steps[index]
    if (index >= steps.length - 1) {
      const href = step.finishHref
      await finish()
      if (href) window.location.assign(href)
      return
    }
    setIndex(index + 1)
  }

  function back() {
    if (index > 0) setIndex(index - 1)
  }

  if (!steps) return null
  const step = steps[index]
  if (!step) return null
  const isLast = index === steps.length - 1

  const pad = 6
  const hole = rect ? { top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 } : null
  const vw = typeof window !== 'undefined' ? window.innerWidth : 360
  const vh = typeof window !== 'undefined' ? window.innerHeight : 640
  const cardW = Math.min(340, vw - 24)
  let place
  if (hole) {
    const below = hole.top + hole.height + 14
    const top = below + 220 < vh ? below : Math.max(12, hole.top - 14 - 220)
    const left = Math.min(Math.max(12, hole.left + hole.width / 2 - cardW / 2), vw - cardW - 12)
    place = { top, left }
  } else {
    place = { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }
  }

  return (
    <div>
      <div style={{ position: 'fixed', inset: 0, zIndex: 10000, background: hole ? 'transparent' : 'rgba(0,0,0,0.6)' }} />
      {hole && (
        <div
          style={{
            position: 'fixed', zIndex: 10001, pointerEvents: 'none', borderRadius: 12,
            top: hole.top, left: hole.left, width: hole.width, height: hole.height,
            boxShadow: '0 0 0 9999px rgba(0,0,0,0.6), 0 0 0 3px #D4AF37',
            transition: 'all 0.25s ease'
          }}
        />
      )}
      <div
        style={{
          position: 'fixed', zIndex: 10002, width: cardW, background: 'var(--surface, #fff)', color: 'var(--text, #1a1a1a)',
          borderRadius: 16, padding: 16, boxShadow: '0 12px 40px rgba(0,0,0,0.35)', ...place
        }}
      >
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <OlufunkeAvatar size={52} />
          <div style={{ flex: 1 }}>
            <strong style={{ color: 'var(--ink, #0B5E1E)', fontSize: 16 }}>{step.title}</strong>
            <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.5 }}>{step.text}</p>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 5, margin: '12px 0 10px' }}>
          {steps.map((_, i) => (
            <span key={i} style={{ width: i === index ? 16 : 6, height: 6, borderRadius: 3, background: i === index ? '#D4AF37' : '#cbd5e1', transition: 'width 0.2s' }} />
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <button onClick={finish} style={{ background: 'none', border: 'none', color: 'var(--text-muted, #64748b)', cursor: 'pointer', fontSize: 13 }}>
            Skip tour
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            {index > 0 && !isLast && (
              <button onClick={back} className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 14 }}>Back</button>
            )}
            <button onClick={next} className="btn" style={{ padding: '8px 16px', fontSize: 14 }}>
              {step.finishLabel || (isLast ? 'Finish' : 'Next →')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
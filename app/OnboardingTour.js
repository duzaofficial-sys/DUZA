'use client'
import { useState, useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { supabase } from '../lib/supabaseClient'
import { LAUNCH_LOCATIONS } from './launch'
const TOUR_VERSION = 'v2'

function OlufunkeAvatar({ size = 56 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Olufunke, your DUZA guide">
      <circle cx="50" cy="50" r="50" fill="#fdf3d6" />
      {/* long hair behind */}
      <path d="M22 52 C18 24 34 8 50 8 C66 8 82 24 78 52 C80 70 84 84 86 97 L14 97 C16 84 20 70 22 52 Z" fill="#120d0b" />
      {/* dress */}
      <path d="M18 100 C18 80 33 72 50 72 C67 72 82 80 82 100 Z" fill="#0f3d2e" />
      <path d="M37 74 Q50 86 63 74" stroke="#d4a62a" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {/* neck and necklace */}
      <rect x="43" y="57" width="14" height="19" rx="6" fill="#52301f" />
      <path d="M41.5 76 Q50 82 58.5 76" stroke="#e6c35a" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <circle cx="50" cy="81.2" r="1.3" fill="#e6c35a" />
      {/* face */}
      <ellipse cx="50" cy="44" rx="18" ry="21" fill="#6d4231" />
      <ellipse cx="45" cy="34" rx="7" ry="3.2" fill="#9a6247" opacity="0.35" />
      <circle cx="36" cy="52" r="4.6" fill="#b0654d" opacity="0.28" />
      <circle cx="64" cy="52" r="4.6" fill="#b0654d" opacity="0.28" />
      {/* brows */}
      <path d="M36.5 37.8 Q42 34.6 47.5 37" stroke="#120d0b" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      <path d="M52.5 37 Q58 34.6 63.5 37.8" stroke="#120d0b" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      {/* eyes */}
      <path d="M37.5 43.2 Q42 40 46.5 43.2 Q42 46.4 37.5 43.2 Z" fill="#f7efe6" />
      <path d="M53.5 43.2 Q58 40 62.5 43.2 Q58 46.4 53.5 43.2 Z" fill="#f7efe6" />
      <circle cx="42" cy="43.2" r="2" fill="#1a0f0a" />
      <circle cx="58" cy="43.2" r="2" fill="#1a0f0a" />
      <circle cx="42.7" cy="42.5" r="0.7" fill="#ffffff" />
      <circle cx="58.7" cy="42.5" r="0.7" fill="#ffffff" />
      <path d="M37 43.4 Q42 39 47 43.4" stroke="#120d0b" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <path d="M53 43.4 Q58 39 63 43.4" stroke="#120d0b" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      {/* nose and smile */}
      <path d="M48.3 50 Q50 52.4 51.7 50" stroke="#3d2216" strokeWidth="1.4" fill="none" strokeLinecap="round" opacity="0.8" />
      <path d="M43 56 Q50 62.4 57 56 Q50 58.8 43 56 Z" fill="#8a3340" />
      {/* hair on top, side-parted */}
      <path d="M29 47 C24 22 39 9 52 10 C67 11 77 24 71 47 C68 35 62 28 54 24 C46 28 36 35 29 47 Z" fill="#120d0b" />
      <path d="M36 20 C46 12 60 14 67 24" stroke="#4a3a33" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity="0.7" />
      {/* long hair falling over the shoulders */}
      <path d="M27 46 C21 62 21 80 25 95 C32 87 34 68 33 50 Z" fill="#1b1411" />
      <path d="M73 46 C79 62 79 80 75 95 C68 87 66 68 67 50 Z" fill="#1b1411" />
      <path d="M26 66 C25 76 26 86 28 92" stroke="#4a3a33" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.6" />
      <path d="M74 66 C75 76 74 86 72 92" stroke="#4a3a33" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.6" />
      {/* earrings */}
      <circle cx="31.5" cy="53" r="2.3" fill="#d4a62a" />
      <circle cx="68.5" cy="53" r="2.3" fill="#d4a62a" />
      <circle cx="31.5" cy="57" r="1.4" fill="#e6c35a" />
      <circle cx="68.5" cy="57" r="1.4" fill="#e6c35a" />
    </svg>
  )
}

function buildCustomerTour() {
  const oneCampus = LAUNCH_LOCATIONS.length === 1
  return [
    { title: "Hi, I'm Olufunke! 👋", text: "I'm your DUZA guide. We have added some new things, so let me show you around again. It takes about 30 seconds, and you can skip any time.", page: '/store' },
    {
      target: '.topbar-search',
      title: oneCampus ? 'Search for anything' : 'Choose your place, then search',
      text: oneCampus
        ? 'Type what you want here, like shoes, perfume or home decor. DUZA is open on your campus right now.'
        : 'Pick your university or state on the left, then type what you want. Your choice is saved as your default, and you can widen it to your whole state any time.',
      page: '/store'
    },
    { target: '.cat-scroll-wrap', title: 'Browse by category', text: 'Drag or swipe the round icons to see more. They drift by themselves when you let go. Tap one to see only those products.', page: '/store' },
    { target: '.heart-btn', title: 'Save things you like', text: 'Tap the heart on a product to save it. You will find everything you saved in your Wishlist, in the profile menu.', page: '/store' },
    { target: 'a[aria-label="Cart"]', title: 'Your cart', text: 'Add items with Add to Cart. Products with sizes or colours say Choose options, so you pick yours first. You check out one shop at a time, so you always see exactly what you owe.', page: '/store' },
    { target: 'button[aria-label^="Switch to"]', title: 'Dark or light', text: 'Switch the whole site between dark and light mode. We remember your choice.', page: '/store' },
    { target: '.topbar-avatar', title: 'Your profile menu', text: 'A small number on your letter means something new is waiting, like a reply from a shop or a delivery fee for you to pay. Open it to find My Account, your Wishlist, 🎁 Rewards, Help & Support, and to take this tour again.', page: '/store' },
    { title: 'Sizes and colours 👟', text: 'Open a product to choose its size or colour before you add it to your cart. A size that is crossed out is sold out.', page: '/store' },
    { title: 'Checking out 💳', text: "Choose pickup or delivery for each shop. Everyone pays online, safely through Paystack, so there is no cash on delivery. Delivery within a shop's own university has a fixed fee. Your first delivery order may even be FREE, paid by DUZA. You will see the fee crossed out.", page: '/store' },
    { title: 'Orders and messages 📦', text: 'Follow every order in My Account. You can cancel an order that is still pending, and message the shop from any order if you need help.', page: '/store' },
    { title: 'Rewards 🎁', text: 'Open 🎁 Rewards in the profile menu to get your own link. When a friend signs up with it and their first order is completed, you earn credit that takes money off your DUZA service fee.', page: '/store' },
    { title: "You're all set! 🎉", text: 'Need a hand later? Open the profile menu and choose Help & Support, or Take a tour to meet me again. Happy shopping!', page: '/store' }
  ]
}

function vendorTourFor(name) {
  const phone = window.innerWidth <= 900
  return [
    { title: 'Hi' + (name ? ' ' + name : '') + ", I'm Olufunke! 🏪", text: "I'm your DUZA guide. We have added some new things, so let me show you around again. I'll open your dashboard next. You can skip any time." },
    {
      target: phone ? '.topbar-dash-mobile' : '.topbar-links a[href="/dashboard"]',
      title: 'Your dashboard button',
      text: 'This takes you to your shop from anywhere on DUZA. A number pops up on it whenever something new arrives, like an order or a message.',
      page: '/dashboard'
    },
    { target: '.vp-content > .card', title: 'Your store link', text: "This is your shop's own web address. Copy it, or share it on WhatsApp and Instagram. It starts working once DUZA approves your shop.", page: '/dashboard' },
    { selector: '.vp-item', match: 'My Store', sidebar: true, title: 'My Store', text: 'Add your logo, banner, description, opening hours and social links. Customers see this on your store page.', page: '/dashboard' },
    { selector: '.vp-item', match: 'Store Settings', sidebar: true, title: 'Store Settings', text: 'Pick your bank from the list and add your account number, so you can get paid. You also set your delivery fee, how long delivery takes, and whether you offer pickup.', page: '/dashboard' },
    { selector: '.vp-item', match: 'Products', sidebar: true, title: 'Products', text: 'Add products with photos, prices and stock. Selling shoes, clothes or perfume? Add sizes and colours too, each with its own stock and even its own price.', page: '/dashboard' },
    { selector: '.vp-item', match: 'Orders', sidebar: true, title: 'Orders', text: "New orders and delivery requests arrive here. Update each order's status, message the customer, or cancel an order if something goes wrong, and the customer's refund is sent for you. On a free delivery order, DUZA pays you the delivery fee.", page: '/dashboard' },
    { target: 'a[href="/dashboard/design"]', title: 'Customise your store', text: 'Pick your colours, fonts, button shapes and layout for your store page.', page: '/dashboard' },
    { selector: '.vp-item', match: 'Promotions', sidebar: true, title: 'Promotions', text: 'Pay to feature a product in the Sponsored row at the top of the Shop.', page: '/dashboard' },
    { selector: '.vp-item', match: 'Notifications', sidebar: true, title: 'Notifications', text: 'New orders, messages and reviews appear here. The number on your dashboard button tells you how many you have not seen yet.', page: '/dashboard' },
    { selector: '.vp-item', match: 'Subscription', sidebar: true, title: 'Subscription', text: 'See when your subscription ends and renew here. Your first month is free and starts when DUZA opens.', page: '/dashboard' },
    { target: '.topbar-avatar', title: 'Your profile menu', text: 'Open this to see the Shop as a customer, find My Shopping, 🎁 Rewards (your referral link and your subscription reward), Help & Support, and to take this tour again.', page: '/dashboard' },
    { title: 'Bring customers, earn rewards 🎁', text: 'Share your shop link from 🎁 Rewards. Every month you bring 10 new customers, you earn a subscription payment at a discount, for up to 3 months.', page: '/dashboard' },
    { title: 'Before customers can buy 🚀', text: '1. Fill in My Store.  2. Add your bank details in Store Settings.  3. Add your first product, with sizes if it needs them.  4. Wait for DUZA to approve your shop.  5. Share your store link and your Rewards link. Good luck!', page: '/dashboard' }
  ]
}

const mobileMenuStep = {
  target: '.vp-topbar',
  title: 'Your menu',
  text: 'Tap ☰ Menu to open your sections: My Store, Store Settings, Products, Orders, Promotions, Notifications, Subscription and more. Start with My Store, then Store Settings, then add a product.',
  page: '/dashboard'
}

function buildSteps(role, name) {
  const base = role === 'vendor' ? vendorTourFor(name) : buildCustomerTour()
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
      if (localStorage.getItem('duzaTour_' + TOUR_VERSION + '_' + who.role + '_' + who.id) === '1') {
        skipCheck.current = true
        return
      }
      const { data: profile } = await supabase.from('profiles').select('tours_seen').eq('user_id', who.id).maybeSingle()
      if ((profile?.tours_seen || []).includes(who.role + ':' + TOUR_VERSION)) {
        localStorage.setItem('duzaTour_' + TOUR_VERSION + '_' + who.role + '_' + who.id, '1')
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
    localStorage.setItem('duzaTour_' + TOUR_VERSION + '_' + role + '_' + id, '1')
    const { data: profile } = await supabase.from('profiles').select('tours_seen').eq('user_id', id).maybeSingle()
    const seen = Array.from(new Set([...(profile?.tours_seen || []), role + ':' + TOUR_VERSION]))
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
        top: Math.max(76, Math.min(rect.top - 10, window.innerHeight - 350))
      }
    } else {
      const cardW = 360
      const below = window.innerHeight - (rect.top + rect.height) > 340
      const left = Math.max(12, Math.min(window.innerWidth - cardW - 12, rect.left + rect.width / 2 - cardW / 2))
      cardStyle = below
        ? { left, top: rect.top + rect.height + 16 }
        : { left, bottom: window.innerHeight - rect.top + 16 }
    }
  }

  const content = (
    <>
      <div className="olu-head">
        <div className="olu-avatar"><OlufunkeAvatar size={56} /></div>
        <div>
          <div className="olu-name">Olufunke</div>
          <div className="olu-role">Your DUZA guide</div>
        </div>
      </div>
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
      <style>{`
        .olu-head { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
        .olu-avatar { width: 56px; height: 56px; border-radius: 50%; flex-shrink: 0; overflow: hidden; background: #fdf3d6; box-shadow: 0 0 0 3px #d4a62a; animation: oluBob 3.2s ease-in-out infinite; }
        .olu-name { font-weight: 800; color: var(--ink); line-height: 1.1; }
        .olu-role { font-size: 12px; color: var(--text-muted); }
        @keyframes oluBob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
        @media (prefers-reduced-motion: reduce) { .olu-avatar { animation: none; } }
      `}</style>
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
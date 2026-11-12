'use client'
import { useEffect, useState } from 'react'

// When your new logo is ready, put its path here, for example '/logo.png'.
// While this is empty, the loader shows the DUZA letters.
const LOGO_SRC = ''

export const customerTips = [
  'Tap the heart on any product to save it for later.',
  'A size that is crossed out is sold out. Pick another one.',
  'Your first delivery order may be free, paid by DUZA.',
  'Open 🎁 Rewards in your profile menu to get your invite link.',
  'Need help with an order? Message the shop from My Orders.',
  'You pay safely online. DUZA never sees your card details.'
]

export const vendorTips = [
  'Add sizes and colours to products like shoes, clothes and perfume.',
  'Share your store link on WhatsApp and Instagram.',
  'Keep your stock numbers up to date so customers never order what you do not have.',
  'Check Notifications for new orders and messages.',
  'Bring new customers with your link in 🎁 Rewards and earn discounted months.'
]

export default function PageLoader({ label = 'Loading', compact = false, tips = customerTips }) {
  const [tip, setTip] = useState('')

  useEffect(() => {
    if (!tips || tips.length === 0) return
    setTip(tips[Math.floor(Math.random() * tips.length)])
  }, [])

  return (
    <div className={compact ? 'dz-loader compact' : 'dz-loader'} role="status" aria-live="polite">
      <style>{`
        .dz-loader { min-height: 70vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: 24px; text-align: center; }
        .dz-loader.compact { min-height: 180px; gap: 10px; }
        .dz-mark { font-weight: 800; font-size: 36px; letter-spacing: 0.35em; padding-left: 0.35em; color: #d4a62a; animation: dzPulse 1.3s ease-in-out infinite; }
        .dz-loader.compact .dz-mark { font-size: 22px; }
        .dz-mark-img { height: 56px; width: auto; animation: dzPulse 1.3s ease-in-out infinite; }
        .dz-loader.compact .dz-mark-img { height: 34px; }
        .dz-bar { width: 150px; height: 4px; border-radius: 999px; background: rgba(212, 166, 42, 0.25); overflow: hidden; }
        .dz-bar span { display: block; width: 45%; height: 100%; border-radius: 999px; background: #d4a62a; animation: dzSlide 1.1s ease-in-out infinite; }
        .dz-label { margin: 0; color: var(--text-muted); font-weight: 600; font-size: 15px; }
        .dz-dots i { font-style: normal; animation: dzDot 1.2s infinite; }
        .dz-dots i:nth-child(2) { animation-delay: 0.2s; }
        .dz-dots i:nth-child(3) { animation-delay: 0.4s; }
        .dz-tip { max-width: 320px; margin: 8px 0 0; font-size: 13px; color: var(--text-muted); }
        @keyframes dzPulse { 0%, 100% { opacity: 0.45; transform: scale(0.97); } 50% { opacity: 1; transform: scale(1); } }
        @keyframes dzSlide { 0% { transform: translateX(-110%); } 100% { transform: translateX(300%); } }
        @keyframes dzDot { 0%, 80%, 100% { opacity: 0.2; } 40% { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .dz-mark, .dz-mark-img, .dz-bar span, .dz-dots i { animation: none; } }
      `}</style>
      {LOGO_SRC ? <img className="dz-mark-img" src={LOGO_SRC} alt="DUZA" /> : <div className="dz-mark">DUZA</div>}
      <div className="dz-bar"><span /></div>
      <p className="dz-label">
        {label}
        <span className="dz-dots"><i>.</i><i>.</i><i>.</i></span>
      </p>
      {!compact && tip && <p className="dz-tip">💡 {tip}</p>}
    </div>
  )
}
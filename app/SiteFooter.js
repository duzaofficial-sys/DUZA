'use client'
import { usePathname } from 'next/navigation'

const SHOW_ON = ['/store', '/shop', '/product', '/cart', '/legal', '/support', '/wishlist', '/rewards']

export default function SiteFooter() {
  const pathname = usePathname()
  if (!SHOW_ON.some((p) => pathname === p || pathname.startsWith(p + '/'))) return null
  return (
    <footer style={{ borderTop: '1px solid var(--border)', padding: '20px 16px 28px', textAlign: 'center', fontSize: 13 }}>
      <div style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
        <a href="/legal/terms">Terms</a>
        <a href="/legal/vendor-terms">Vendor Terms</a>
        <a href="/legal/privacy">Privacy</a>
        <a href="/legal/refunds-delivery">Refunds and Delivery</a>
      </div>
      <span className="text-muted">© DUZA</span>
    </footer>
  )
}
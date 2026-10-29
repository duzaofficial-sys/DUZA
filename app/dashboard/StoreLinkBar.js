'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

export default function StoreLinkBar() {
  const [vendor, setVendor] = useState(null)
  const [origin, setOrigin] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setOrigin(window.location.origin)
    async function load() {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) return
      const { data } = await supabase
        .from('vendors')
        .select('id, name, is_approved')
        .eq('user_id', userData.user.id)
        .maybeSingle()
      setVendor(data)
    }
    load()
  }, [])

  if (!vendor) return null

  const slug = slugify(vendor.name)
  const link = origin + '/shop/' + vendor.id + (slug ? '-' + slug : '')

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (e) {
      window.prompt('Copy your store link:', link)
    }
  }

  const shareText = 'Shop ' + vendor.name + ' on DUZA: ' + link

  return (
    <div className="card" style={{ marginBottom: 20, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', borderLeft: '4px solid #d4a62a' }}>
      <div style={{ flex: 1, minWidth: 220 }}>
        <strong style={{ color: 'var(--ink)', fontSize: 14 }}>🔗 Your store link</strong>
        <p style={{ margin: '2px 0 0', fontSize: 13, wordBreak: 'break-all' }} className="text-muted">{link}</p>
        {!vendor.is_approved && (
          <p style={{ margin: '4px 0 0', fontSize: 12, color: '#b45309' }}>
            The link starts working once your shop is approved.
          </p>
        )}
      </div>
      <a href="/dashboard/design" className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 13 }}>🎨 Customise store</a>
      <button onClick={copy} className="btn" style={{ padding: '8px 14px', fontSize: 13 }}>
        {copied ? '✅ Copied' : 'Copy link'}
      </button>
      <a
        href={'https://wa.me/?text=' + encodeURIComponent(shareText)}
        target="_blank"
        rel="noreferrer"
        className="btn btn-secondary"
        style={{ padding: '8px 14px', fontSize: 13 }}
      >
        Share on WhatsApp
      </a>
      <a href={link} target="_blank" rel="noreferrer" className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 13 }}>
        Preview
      </a>
    </div>
  )
}
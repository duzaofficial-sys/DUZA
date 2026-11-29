'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../../lib/supabaseClient'
import { palettes, fonts, defaultTheme, resolveTheme, buildUi, rgba } from '../../storeTheme'

function slugify(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
}

export default function StoreDesign() {
  const [vendor, setVendor] = useState(null)
  const [theme, setTheme] = useState(resolveTheme({}))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    async function load() {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) {
        setLoading(false)
        return
      }
      const { data } = await supabase
        .from('vendors')
        .select('id, name, theme, banner_url')
        .eq('user_id', userData.user.id)
        .maybeSingle()
      if (data) {
        setVendor(data)
        setTheme(resolveTheme(data.theme))
      }
      setLoading(false)
    }
    load()
  }, [])

  function set(key, value) {
    setMessage('')
    setTheme({ ...theme, [key]: value })
  }

  async function save() {
    setSaving(true)
    setMessage('')
    const { error } = await supabase.from('vendors').update({ theme }).eq('id', vendor.id)
    setSaving(false)
    setMessage(error ? 'Error: ' + error.message : 'Saved! Your store page now looks like this.')
  }

  if (loading) return <p className="text-muted" style={{ textAlign: 'center', marginTop: 60 }}>Loading...</p>

  if (!vendor) {
    return (
      <div className="container" style={{ maxWidth: 520 }}>
        <div className="card" style={{ textAlign: 'center' }}>
          <p>Only vendors can design a store.</p>
          <a href="/store" className="btn" style={{ display: 'inline-block' }}>Back to the Shop</a>
        </div>
      </div>
    )
  }

  const ui = buildUi(theme)
  const slug = slugify(vendor.name)
  const storePath = '/shop/' + vendor.id + (slug ? '-' + slug : '')
  const label = { fontSize: 13, fontWeight: 600, display: 'block', margin: '16px 0 6px' }
  const chip = (on) => ({
    cursor: 'pointer',
    padding: '8px 14px',
    borderRadius: 999,
    fontSize: 13,
    fontWeight: 600,
    border: on ? '2px solid #D4AF37' : '2px solid var(--border)',
    background: on ? 'var(--gold-tint)' : 'white',
    color: 'var(--ink)'
  })

  return (
    <div className="container" style={{ maxWidth: 1000 }}>
      <a href="/dashboard">← Back to dashboard</a>
      <h1 style={{ color: 'var(--ink)', margin: '8px 0 4px' }}>🎨 Customise your store</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>
        Make your store page yours. Your logo and banner picture are set in My Store.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: 24, alignItems: 'start' }}>
        {/* Controls */}
        <div className="card">
          <p className="section-label">COLOURS</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            {palettes.map((p) => {
              const on = p.primary === theme.primary && p.accent === theme.accent
              return (
                <button
                  key={p.name}
                  type="button"
                  title={p.name}
                  onClick={() => setTheme({ ...theme, primary: p.primary, accent: p.accent })}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    cursor: 'pointer',
                    border: on ? '3px solid #D4AF37' : '3px solid white',
                    boxShadow: '0 0 0 1px #cbd5d0',
                    background: 'linear-gradient(135deg, ' + p.primary + ' 50%, ' + p.accent + ' 50%)'
                  }}
                />
              )
            })}
          </div>
          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
            <label style={{ fontSize: 13, fontWeight: 600 }}>
              Main colour<br />
              <input type="color" value={theme.primary} onChange={(e) => set('primary', e.target.value)} style={{ width: 60, height: 38, border: 'none', background: 'none', cursor: 'pointer' }} />
            </label>
            <label style={{ fontSize: 13, fontWeight: 600 }}>
              Accent colour<br />
              <input type="color" value={theme.accent} onChange={(e) => set('accent', e.target.value)} style={{ width: 60, height: 38, border: 'none', background: 'none', cursor: 'pointer' }} />
            </label>
          </div>

          <label style={label}>Page style</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[['light', 'Light'], ['tint', 'Soft tint'], ['dark', 'Dark']].map(([key, name]) => (
              <span key={key} onClick={() => set('style', key)} style={chip(theme.style === key)}>{name}</span>
            ))}
          </div>

          <label style={label}>Button shape</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[['rounded', 'Rounded'], ['pill', 'Pill'], ['square', 'Square']].map(([key, name]) => (
              <span key={key} onClick={() => set('buttons', key)} style={chip(theme.buttons === key)}>{name}</span>
            ))}
          </div>

          <label style={label}>Font</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {Object.keys(fonts).map((key) => (
              <span key={key} onClick={() => set('font', key)} style={{ ...chip(theme.font === key), fontFamily: fonts[key].stack }}>
                {fonts[key].label}
              </span>
            ))}
          </div>

          <label style={label}>Products per row (on a computer)</label>
          <div style={{ display: 'flex', gap: 8 }}>
            {[2, 3, 4].map((n) => (
              <span key={n} onClick={() => set('columns', n)} style={chip(theme.columns === n)}>{n}</span>
            ))}
          </div>

          <p className="section-label" style={{ marginTop: 22 }}>WORDS</p>
          <label style={{ ...label, marginTop: 0 }}>Tagline (shown under your shop name)</label>
          <input className="input" maxLength={80} placeholder="e.g. Fresh snacks, delivered fast" value={theme.tagline} onChange={(e) => set('tagline', e.target.value)} />
          <label style={{ ...label, marginTop: 0 }}>Announcement bar (leave empty to hide)</label>
          <input className="input" maxLength={120} placeholder="e.g. Free delivery on orders this week!" value={theme.announcement} onChange={(e) => set('announcement', e.target.value)} />

          <p className="section-label" style={{ marginTop: 10 }}>SHOW ON MY STORE</p>
          {[['showHours', 'Opening hours'], ['showSocials', 'WhatsApp, Instagram and TikTok buttons'], ['showRating', 'Star rating']].map(([key, name]) => (
            <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, marginBottom: 8 }}>
              <input type="checkbox" checked={theme[key]} onChange={(e) => set(key, e.target.checked)} />
              {name}
            </label>
          ))}

          {message && (
            <p style={{ color: message.startsWith('Saved') ? 'var(--success)' : 'var(--danger)', fontSize: 14, marginTop: 14 }}>{message}</p>
          )}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
            <button onClick={save} disabled={saving} className="btn" style={{ opacity: saving ? 0.6 : 1 }}>
              {saving ? 'Saving...' : 'Save design'}
            </button>
            <button onClick={() => setTheme(resolveTheme(defaultTheme))} className="btn btn-secondary">Reset to DUZA colours</button>
            <a href={storePath} target="_blank" rel="noreferrer" className="btn btn-secondary">View my store</a>
          </div>
        </div>

        {/* Live preview */}
        <div style={{ position: 'sticky', top: 90 }}>
          <p className="section-label">LIVE PREVIEW</p>
          <div style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid #e2e8f0', fontFamily: fonts[theme.font].stack, background: ui.pageBg, color: ui.text }}>
            {theme.announcement && (
              <div style={{ background: theme.accent, color: ui.onAccent, textAlign: 'center', padding: '6px 10px', fontSize: 12, fontWeight: 600 }}>
                {theme.announcement}
              </div>
            )}
            <div style={{
              height: 80,
              background: vendor.banner_url
                ? 'url(' + vendor.banner_url + ') center/cover no-repeat'
                : 'linear-gradient(135deg, ' + theme.primary + ' 0%, ' + theme.primary + ' 55%, ' + theme.accent + ' 150%)'
            }} />
            <div style={{ padding: 16 }}>
              <div style={{ fontWeight: 800, fontSize: 20, color: ui.heading }}>{vendor.name}</div>
              {theme.tagline && <div style={{ color: ui.muted, fontSize: 13 }}>{theme.tagline}</div>}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(' + Math.min(theme.columns, 3) + ', 1fr)', gap: 10, marginTop: 14 }}>
                {[1, 2, 3].map((n) => (
                  <div key={n} style={{ background: ui.cardBg, border: '1px solid ' + ui.border, borderRadius: 12, padding: 10 }}>
                    <div style={{ height: 50, borderRadius: 8, background: rgba(theme.primary, 0.14) }} />
                    <div style={{ fontSize: 12, margin: '6px 0 2px' }}>Sample product</div>
                    <div style={{ fontWeight: 700, color: ui.price, fontSize: 14, marginBottom: 6 }}>₦5,000</div>
                    <div style={{ background: theme.accent, color: ui.onAccent, borderRadius: ui.radius, textAlign: 'center', fontSize: 11, fontWeight: 700, padding: '6px 4px' }}>
                      Add to Cart
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabaseClient'

import { locations as universities } from '../locations'
import LocationSelect from '../LocationSelect'
import { LAUNCH_LOCATIONS } from '../launch'

import { categories } from '../categories'

const hourPresets = ['Mon–Sat, 9am–7pm', 'Every day, 8am–8pm', 'Mon–Fri, 9am–5pm', 'Open 24 hours']

const css = `
.ms-wrap { max-width: 1040px; padding-bottom: 20px; }
.ms-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
.ms-head h1 { margin: 0 0 2px; }
.ms-hero { border-radius: 22px; overflow: hidden; background: var(--surface); border: 1px solid var(--border); box-shadow: 0 10px 28px rgba(11,94,30,0.1); margin-bottom: 16px; }
.ms-banner { position: relative; height: 170px; background-size: cover; background-position: center; }
.ms-pill { position: absolute; display: inline-flex; align-items: center; gap: 6px; padding: 7px 13px; border-radius: 999px; border: none; background: rgba(0,0,0,0.55); color: #fff; font-size: 13px; font-weight: 600; cursor: pointer; backdrop-filter: blur(4px); }
.ms-pill:hover { background: rgba(0,0,0,0.75); }
.ms-logo { position: absolute; left: 22px; bottom: -44px; width: 94px; height: 94px; border-radius: 24px; border: 4px solid var(--surface); background-color: var(--tint); background-size: cover; background-position: center; display: flex; align-items: center; justify-content: center; font-size: 34px; box-shadow: 0 8px 20px rgba(0,0,0,0.2); cursor: pointer; overflow: hidden; }
.ms-logo-cam { position: absolute; right: 0; bottom: 0; left: 0; padding: 3px 0; text-align: center; background: rgba(0,0,0,0.55); color: #fff; font-size: 11px; font-weight: 600; }
.ms-hero-body { padding: 54px 22px 18px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
.ms-name { margin: 0; font-size: 22px; font-weight: 800; color: var(--ink); }
.ms-chips { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
.ms-chip { padding: 4px 12px; border-radius: 999px; font-size: 12.5px; font-weight: 600; background: var(--tint); color: var(--primary); border: 1px solid var(--border); }
.ms-progress { display: flex; align-items: center; gap: 14px; min-width: 240px; }
.ms-ring { --p: 0; width: 66px; height: 66px; border-radius: 50%; flex-shrink: 0; background: conic-gradient(#D4AF37 calc(var(--p) * 1%), var(--border) 0); display: flex; align-items: center; justify-content: center; }
.ms-ring span { width: 50px; height: 50px; border-radius: 50%; background: var(--surface); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 14px; color: var(--ink); }
.ms-todo { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
.ms-todo button { border: 1px dashed #D4AF37; background: var(--gold-tint); color: var(--gold-text); border-radius: 999px; padding: 3px 10px; font-size: 12px; font-weight: 600; cursor: pointer; }
.ms-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
.ms-card { background: var(--surface); border: 1px solid var(--border); border-radius: 20px; padding: 18px; box-shadow: 0 4px 16px rgba(15,23,42,0.05); }
.ms-card-head { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
.ms-ico { width: 40px; height: 40px; border-radius: 13px; background: linear-gradient(135deg, #0B5E1E, #2E7D32); display: flex; align-items: center; justify-content: center; font-size: 19px; flex-shrink: 0; }
.ms-card-head h3 { margin: 0; font-size: 16px; color: var(--ink); }
.ms-card-head p { margin: 1px 0 0; font-size: 12.5px; color: var(--text-muted); }
.ms-field { margin-bottom: 12px; }
.ms-field label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 5px; color: var(--text); }
.ms-field label.req::after { content: ' *'; color: #D4AF37; }
.ms-field .input { margin-bottom: 0; }
.ms-hint { font-size: 12px; color: var(--text-muted); margin: 4px 0 0; display: flex; justify-content: space-between; }
.ms-presets { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
.ms-presets button { border: 1px solid var(--border); background: var(--tint); color: var(--text); border-radius: 999px; padding: 4px 11px; font-size: 12px; cursor: pointer; }
.ms-presets button:hover { border-color: #D4AF37; }
.ms-prefix { display: flex; align-items: center; border: 1.5px solid var(--border); border-radius: 12px; background: var(--surface); overflow: hidden; }
.ms-prefix span { padding: 0 11px; font-size: 16px; background: var(--tint); align-self: stretch; display: flex; align-items: center; }
.ms-prefix input { border: none !important; box-shadow: none !important; margin: 0 !important; flex: 1; border-radius: 0 !important; }
.ms-save { position: sticky; bottom: calc(96px + env(safe-area-inset-bottom)); z-index: 60; margin-top: 18px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px 10px 18px; border-radius: 999px; background: #0B5E1E; color: #fff; border: 1px solid rgba(212,175,55,0.7); box-shadow: 0 12px 30px rgba(0,0,0,0.3); }
.ms-save .btn { background: #D4AF37; color: #0B5E1E; border-color: #D4AF37; padding: 10px 22px; }
.ms-msg { padding: 10px 14px; border-radius: 12px; margin-bottom: 14px; font-size: 14px; font-weight: 600; }
.ms-msg.ok { background: var(--tint); color: var(--success); }
.ms-msg.bad { background: #fee2e2; color: #b91c1c; }
@media (max-width: 900px) {
  .ms-grid { grid-template-columns: 1fr; }
  .ms-banner { height: 130px; }
  .ms-progress { min-width: 0; width: 100%; }
}
`

export default function MyStore({ vendorId }) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const [f, setF] = useState({
    name: '', description: '', category: '', phone: '', email: '', university: '', area: '', address: '',
    hours: '', instagram: '', tiktok: '', whatsapp: ''
  })
  const set = (key, value) => setF((prev) => ({ ...prev, [key]: value }))

  const [logoUrl, setLogoUrl] = useState(null)
  const [logoFile, setLogoFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)
  const [bannerUrl, setBannerUrl] = useState(null)
  const [bannerFile, setBannerFile] = useState(null)
  const [bannerPreview, setBannerPreview] = useState(null)
  const [savedSnap, setSavedSnap] = useState('')

  const logoInput = useRef(null)
  const bannerInput = useRef(null)

  const snap = (values, lf, bf, lu, bu) =>
    JSON.stringify(values) + '|' + (lf ? lf.name + lf.size : lu || '') + '|' + (bf ? bf.name + bf.size : bu || '')

  useEffect(() => {
    async function load() {
      const { data } = await supabase.from('vendors').select('*').eq('id', vendorId).single()
      const values = {
        name: '', description: '', category: '', phone: '', email: '', university: '', area: '', address: '',
        hours: '', instagram: '', tiktok: '', whatsapp: ''
      }
      let lu = null
      let bu = null
      if (data) {
        values.name = data.name || ''
        values.description = data.description || ''
        values.category = data.business_category || ''
        values.phone = data.phone || ''
        values.email = data.email || ''
        values.university = data.university || ''
        values.area = data.business_area || ''
        values.address = data.business_address || ''
        values.hours = data.opening_hours || ''
        values.instagram = data.instagram_url || ''
        values.tiktok = data.tiktok_url || ''
        values.whatsapp = data.whatsapp_number || ''
        lu = data.logo_url
        bu = data.banner_url
      }
      const { data: priv } = await supabase.from('vendor_private').select('*').eq('vendor_id', vendorId).maybeSingle()
      if (priv) {
        values.phone = priv.phone || ''
        values.email = priv.email || ''
        values.address = priv.business_address || ''
      }
      setF(values)
      setLogoUrl(lu)
      setBannerUrl(bu)
      setSavedSnap(snap(values, null, null, lu, bu))
      setLoading(false)
    }
    load()
  }, [vendorId])

  function pickImage(e, kind) {
    const file = e.target.files && e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setMessage('Error: Please choose a photo (JPG or PNG).')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage('Error: That photo is too big. Please choose one under 5MB.')
      return
    }
    setMessage('')
    if (kind === 'logo') {
      setLogoFile(file)
      setLogoPreview(URL.createObjectURL(file))
    } else {
      setBannerFile(file)
      setBannerPreview(URL.createObjectURL(file))
    }
  }

  async function uploadFile(file) {
    const fileExt = file.name.split('.').pop()
    const filePath = `${vendorId}-${Date.now()}.${fileExt}`
    const { error } = await supabase.storage.from('vendor-logos').upload(filePath, file)
    if (error) throw error
    const { data } = supabase.storage.from('vendor-logos').getPublicUrl(filePath)
    return data.publicUrl
  }

  async function handleSave() {
    setMessage('')
    if (!f.name.trim()) {
      setMessage('Error: Please enter your store name.')
      return
    }
    setSaving(true)

    let finalLogoUrl = logoUrl
    let finalBannerUrl = bannerUrl
    try {
      if (logoFile) finalLogoUrl = await uploadFile(logoFile)
      if (bannerFile) finalBannerUrl = await uploadFile(bannerFile)
    } catch (err) {
      setMessage('Error: Image upload failed: ' + err.message)
      setSaving(false)
      return
    }

    const uni = universities.find((u) => u.name === f.university)

    const { error } = await supabase
      .from('vendors')
      .update({
        name: f.name,
        description: f.description,
        business_category: f.category,
        university: uni ? uni.name : f.university,
        university_town: uni ? uni.town : null,
        university_state: uni ? uni.state : null,
        business_area: f.area,
        opening_hours: f.hours,
        instagram_url: f.instagram,
        tiktok_url: f.tiktok,
        whatsapp_number: f.whatsapp,
        logo_url: finalLogoUrl,
        banner_url: finalBannerUrl
      })
      .eq('id', vendorId)

    if (error) {
      setSaving(false)
      setMessage('Error: ' + error.message)
      return
    }
    const { error: privateError } = await supabase.from('vendor_private').upsert(
      {
        vendor_id: vendorId,
        email: f.email,
        phone: f.phone,
        business_address: f.address,
        updated_at: new Date().toISOString()
      },
      { onConflict: 'vendor_id' }
    )
    setSaving(false)
    if (privateError) {
      setMessage('Error: ' + privateError.message)
      return
    }
    setLogoUrl(finalLogoUrl)
    setBannerUrl(finalBannerUrl)
    setLogoFile(null)
    setBannerFile(null)
    setSavedSnap(snap(f, null, null, finalLogoUrl, finalBannerUrl))
    setMessage('Store updated successfully!')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (loading) return <p className="text-muted">Loading your store...</p>

  const dirty = snap(f, logoFile, bannerFile, logoUrl, bannerUrl) !== savedSnap
  const selectedUni = universities.find((u) => u.name === f.university)
  const logoShown = logoPreview || logoUrl
  const bannerShown = bannerPreview || bannerUrl

  // The same eight things the setup banner asks for
  const checklist = [
    { label: 'Logo', done: !!logoShown, id: 'ms-logo' },
    { label: 'Description', done: !!f.description.trim(), id: 'ms-description' },
    { label: 'Category', done: !!f.category.trim(), id: 'ms-category' },
    { label: 'WhatsApp', done: !!f.whatsapp.trim(), id: 'ms-whatsapp' },
    { label: 'Opening hours', done: !!f.hours.trim(), id: 'ms-hours' },
    { label: 'Business area', done: !!f.area.trim(), id: 'ms-area' },
    { label: 'Phone', done: !!f.phone.trim(), id: 'ms-phone' },
    { label: 'Address', done: !!f.address.trim(), id: 'ms-address' }
  ]
  const doneCount = checklist.filter((c) => c.done).length
  const percent = Math.round((doneCount / checklist.length) * 100)
  const missing = checklist.filter((c) => !c.done)

  function jump(id) {
    const el = document.getElementById(id)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => el.focus && el.focus(), 400)
  }

  return (
    <div className="ms-wrap">
      <style>{css}</style>

      <div className="ms-head">
        <div>
          <h1 style={{ color: 'var(--ink)' }}>My Store</h1>
          <p className="text-muted">This is how customers see your shop. Keep it fresh and complete.</p>
        </div>
        <a href={'/shop/' + vendorId} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
          View My Store ↗
        </a>
      </div>

      {message && <div className={'ms-msg ' + (message.startsWith('Error') ? 'bad' : 'ok')}>{message}</div>}

      {/* Storefront preview */}
      <div className="ms-hero">
        <div
          className="ms-banner"
          style={{
            backgroundImage: bannerShown ? 'url(' + bannerShown + ')' : 'linear-gradient(135deg, #0B5E1E 0%, #084A18 60%, #2E7D32 140%)'
          }}
        >
          <button type="button" className="ms-pill" style={{ right: 14, top: 14 }} onClick={() => bannerInput.current && bannerInput.current.click()}>
            📷 {bannerShown ? 'Change banner' : 'Add a banner'}
          </button>
          <input ref={bannerInput} type="file" accept="image/*" hidden onChange={(e) => pickImage(e, 'banner')} />

          <div
            id="ms-logo"
            className="ms-logo"
            tabIndex={0}
            style={logoShown ? { backgroundImage: 'url(' + logoShown + ')' } : undefined}
            onClick={() => logoInput.current && logoInput.current.click()}
          >
            {!logoShown && '🏪'}
            <span className="ms-logo-cam">📷 {logoShown ? 'Change' : 'Add logo'}</span>
          </div>
          <input ref={logoInput} type="file" accept="image/*" hidden onChange={(e) => pickImage(e, 'logo')} />
        </div>

        <div className="ms-hero-body">
          <div style={{ minWidth: 0 }}>
            <h2 className="ms-name">{f.name || 'Your Store Name'}</h2>
            <div className="ms-chips">
              {f.category && <span className="ms-chip">🏷️ {f.category}</span>}
              {f.university && <span className="ms-chip">📍 {f.university}</span>}
              {f.hours && <span className="ms-chip">🕒 {f.hours}</span>}
            </div>
          </div>

          <div className="ms-progress">
            <div className="ms-ring" style={{ '--p': percent }}>
              <span>{percent}%</span>
            </div>
            <div>
              <strong style={{ color: 'var(--ink)', fontSize: 14 }}>
                {percent === 100 ? 'Your shop is complete 🎉' : 'Shop profile ' + doneCount + ' of ' + checklist.length}
              </strong>
              {missing.length > 0 && (
                <div className="ms-todo">
                  {missing.map((m) => (
                    <button key={m.id} type="button" onClick={() => jump(m.id)}>+ {m.label}</button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="ms-grid">
        {/* Identity */}
        <div className="ms-card">
          <div className="ms-card-head">
            <div className="ms-ico">🏷️</div>
            <div>
              <h3>Store Identity</h3>
              <p>Your name and what you sell</p>
            </div>
          </div>

          <div className="ms-field">
            <label className="req" htmlFor="ms-name">Store Name</label>
            <input id="ms-name" className="input" value={f.name} onChange={(e) => set('name', e.target.value)} />
          </div>
          <div className="ms-field">
            <label className="req" htmlFor="ms-description">Store Description</label>
            <textarea id="ms-description" className="input" rows={4} maxLength={300} value={f.description} onChange={(e) => set('description', e.target.value)} placeholder="Tell customers what makes your shop special" />
            <p className="ms-hint"><span>Short and friendly works best.</span><span>{f.description.length}/300</span></p>
          </div>
          <div className="ms-field">
            <label className="req" htmlFor="ms-category">Business Category</label>
            <select id="ms-category" className="input" value={f.category} onChange={(e) => set('category', e.target.value)}>
              <option value="">Select Category</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        {/* Contact */}
        <div className="ms-card">
          <div className="ms-card-head">
            <div className="ms-ico">📞</div>
            <div>
              <h3>Contact</h3>
              <p>Only DUZA and your customers' orders use these</p>
            </div>
          </div>

          <div className="ms-field">
            <label className="req" htmlFor="ms-phone">Phone Number</label>
            <div className="ms-prefix">
              <span>📱</span>
              <input id="ms-phone" className="input" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="0801 234 5678" />
            </div>
          </div>
          <div className="ms-field">
            <label htmlFor="ms-email">Email</label>
            <div className="ms-prefix">
              <span>✉️</span>
              <input id="ms-email" className="input" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} placeholder="shop@example.com" />
            </div>
          </div>
          <div className="ms-field">
            <label className="req" htmlFor="ms-whatsapp">WhatsApp Number</label>
            <div className="ms-prefix">
              <span>💬</span>
              <input id="ms-whatsapp" className="input" inputMode="tel" value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} placeholder="0801 234 5678" />
            </div>
            <p className="ms-hint">Customers can tap this to chat with you.</p>
          </div>
        </div>

        {/* Location */}
        <div className="ms-card">
          <div className="ms-card-head">
            <div className="ms-ico">📍</div>
            <div>
              <h3>Location</h3>
              <p>Where customers can find you</p>
            </div>
          </div>

          {LAUNCH_LOCATIONS.length !== 1 && (
            <div className="ms-field">
              <label>Location</label>
              <LocationSelect value={f.university} onChange={(v) => set('university', v)} />
            </div>
          )}
          {selectedUni && (
            <p className="ms-hint" style={{ margin: '0 0 12px' }}>
              <span>📍 {[selectedUni.town, selectedUni.state + ' State'].filter(Boolean).join(', ')}</span>
            </p>
          )}
          <div className="ms-field">
            <label className="req" htmlFor="ms-area">Business Area</label>
            <input id="ms-area" className="input" value={f.area} onChange={(e) => set('area', e.target.value)} placeholder="For example: Malete Gate, Block C" />
          </div>
          <div className="ms-field">
            <label className="req" htmlFor="ms-address">Business Address</label>
            <input id="ms-address" className="input" value={f.address} onChange={(e) => set('address', e.target.value)} placeholder="Street, landmark" />
            <p className="ms-hint">Riders use this to collect your orders.</p>
          </div>
        </div>

        {/* Hours and social */}
        <div className="ms-card">
          <div className="ms-card-head">
            <div className="ms-ico">🕒</div>
            <div>
              <h3>Hours and Social</h3>
              <p>When you are open, and where to follow you</p>
            </div>
          </div>

          <div className="ms-field">
            <label className="req" htmlFor="ms-hours">Opening Hours</label>
            <input id="ms-hours" className="input" placeholder="e.g. Mon–Sat, 9am–7pm" value={f.hours} onChange={(e) => set('hours', e.target.value)} />
            <div className="ms-presets">
              {hourPresets.map((p) => (
                <button key={p} type="button" onClick={() => set('hours', p)}>{p}</button>
              ))}
            </div>
          </div>
          <div className="ms-field">
            <label htmlFor="ms-instagram">Instagram</label>
            <div className="ms-prefix">
              <span>📸</span>
              <input id="ms-instagram" className="input" placeholder="https://instagram.com/yourstore" value={f.instagram} onChange={(e) => set('instagram', e.target.value)} />
            </div>
          </div>
          <div className="ms-field">
            <label htmlFor="ms-tiktok">TikTok</label>
            <div className="ms-prefix">
              <span>🎵</span>
              <input id="ms-tiktok" className="input" placeholder="https://tiktok.com/@yourstore" value={f.tiktok} onChange={(e) => set('tiktok', e.target.value)} />
            </div>
          </div>
        </div>
      </div>

      {dirty && (
        <div className="ms-save">
          <span style={{ fontSize: 14, fontWeight: 600 }}>You have unsaved changes</span>
          <button onClick={handleSave} disabled={saving} className="btn" style={{ opacity: saving ? 0.6 : 1 }}>
            {saving ? 'Saving...' : 'Save Store Settings'}
          </button>
        </div>
      )}
    </div>
  )
}
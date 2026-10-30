'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

import { locations as universities } from '../locations'
import LocationSelect from '../LocationSelect'
import { LAUNCH_LOCATIONS } from '../launch'

import { categories } from '../categories'

export default function MyStore({ vendorId }) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [universityName, setUniversityName] = useState('')
  const [businessArea, setBusinessArea] = useState('')
  const [businessAddress, setBusinessAddress] = useState('')
  const [openingHours, setOpeningHours] = useState('')
  const [instagram, setInstagram] = useState('')
  const [TikTok, setTikTok] = useState('')
  const [whatsapp, setWhatsapp] = useState('')

  const [logoUrl, setLogoUrl] = useState(null)
  const [logoFile, setLogoFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)

  const [bannerUrl, setBannerUrl] = useState(null)
  const [bannerFile, setBannerFile] = useState(null)
  const [bannerPreview, setBannerPreview] = useState(null)

  useEffect(() => {
    async function load() {
      const { data } = await supabase.from('vendors').select('*').eq('id', vendorId).single()
      if (data) {
        setName(data.name || '')
        setDescription(data.description || '')
        setCategory(data.business_category || '')
        setPhone(data.phone || '')
        setEmail(data.email || '')
        setUniversityName(data.university || '')
        setBusinessArea(data.business_area || '')
        setBusinessAddress(data.business_address || '')
        setOpeningHours(data.opening_hours || '')
        setInstagram(data.instagram_url || '')
        setTikTok(data.tiktok_url || '')
        setWhatsapp(data.whatsapp_number || '')
        setLogoUrl(data.logo_url)
        setBannerUrl(data.banner_url)
      }
      const { data: priv } = await supabase
        .from('vendor_private')
        .select('*')
        .eq('vendor_id', vendorId)
        .maybeSingle()
      if (priv) {
        setPhone(priv.phone || '')
        setEmail(priv.email || '')
        setBusinessAddress(priv.business_address || '')
      }
      setLoading(false)
    }
    load()
  }, [vendorId])

  function handleLogoChange(e) {
    const file = e.target.files[0]
    if (!file) return
    setLogoFile(file)
    setLogoPreview(URL.createObjectURL(file))
  }

  function handleBannerChange(e) {
    const file = e.target.files[0]
    if (!file) return
    setBannerFile(file)
    setBannerPreview(URL.createObjectURL(file))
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
    setSaving(true)
    setMessage('')

    let finalLogoUrl = logoUrl
    let finalBannerUrl = bannerUrl

    try {
      if (logoFile) finalLogoUrl = await uploadFile(logoFile)
      if (bannerFile) finalBannerUrl = await uploadFile(bannerFile)
    } catch (err) {
      setMessage('Image upload failed: ' + err.message)
      setSaving(false)
      return
    }

    const uni = universities.find((u) => u.name === universityName)

    const { error } = await supabase
      .from('vendors')
      .update({
        name,
        description,
        business_category: category,
        university: uni ? uni.name : universityName,
        university_town: uni ? uni.town : null,
        university_state: uni ? uni.state : null,
        business_area: businessArea,
        opening_hours: openingHours,
        instagram_url: instagram,
        tiktok_url: TikTok,
        whatsapp_number: whatsapp,
        logo_url: finalLogoUrl,
        banner_url: finalBannerUrl
      })
      .eq('id', vendorId)

    setSaving(false)
    if (error) {
      setMessage('Error: ' + error.message)
      return
    }
      await supabase.from('vendor_private').upsert(
      {
        vendor_id: vendorId,
        email,
        phone,
        business_address: businessAddress,
        updated_at: new Date().toISOString()
      },
      { onConflict: 'vendor_id' }
    )
    setLogoUrl(finalLogoUrl)
    setBannerUrl(finalBannerUrl)
    setLogoFile(null)
    setBannerFile(null)
    setMessage('Store updated successfully!')
  }

  if (loading) return <p className="text-muted">Loading your store...</p>

  const selectedUni = universities.find((u) => u.name === universityName)

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>My Store</h1>
          <p className="text-muted">Manage how your storefront looks and where customers find you.</p>
        </div>
        <a href={'/shop/' + vendorId} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
          View My Store ↗
        </a>
      </div>

      {/* Banner preview */}
      <div className="card" style={{ marginBottom: 20, padding: 0, overflow: 'hidden' }}>
        <div style={{
          height: 140,
          background: bannerPreview || bannerUrl ? `url(${bannerPreview || bannerUrl}) center/cover` : 'linear-gradient(160deg, #0f3d2e 0%, #0a2820 100%)',
          position: 'relative'
        }}>
          <div style={{
            position: 'absolute', bottom: -30, left: 24,
            width: 70, height: 70, borderRadius: 14,
            background: logoPreview || logoUrl ? `url(${logoPreview || logoUrl}) center/cover` : '#d4a62a',
            border: '3px solid white',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26
          }}>
            {!(logoPreview || logoUrl) && '🏪'}
          </div>
        </div>
        <div style={{ padding: '40px 24px 16px' }}>
          <strong style={{ fontSize: 18, color: 'var(--ink)' }}>{name || 'Your Store Name'}</strong>
        </div>
      </div>

      <div className="card" style={{ borderTop: '5px solid #d4a62a' }}>
        <p className="section-label">SECTION 1</p>
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>🏷️ Store Identity</h3>

        <div style={{ display: 'flex', gap: 20, marginBottom: 16, flexWrap: 'wrap' }}>
          <div>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Store Logo</label>
            <input type="file" accept="image/*" onChange={handleLogoChange} />
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Store Banner</label>
            <input type="file" accept="image/*" onChange={handleBannerChange} />
          </div>
        </div>

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Store Name</label>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Store Description</label>
        <textarea className="input" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Business Category</label>
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Select Category</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>

        <div className="dash-section-divider" />
        <p className="section-label">SECTION 2</p>
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>📞 Contact</h3>

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Phone Number</label>
        <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Email</label>
        <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} />

        <div className="dash-section-divider" />
        <p className="section-label">SECTION 3</p>
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>📍 Location</h3>

        {LAUNCH_LOCATIONS.length !== 1 && (
          <>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Location</label>
            <LocationSelect value={universityName} onChange={setUniversityName} />
          </>
        )}
        {selectedUni && (
          <p className="text-muted" style={{ fontSize: 13, marginTop: -10, marginBottom: 14 }}>
            📍 {[selectedUni.town, selectedUni.state + ' State'].filter(Boolean).join(', ')}
          </p>
        )}

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Business Area</label>
        <input className="input" value={businessArea} onChange={(e) => setBusinessArea(e.target.value)} />

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Business Address</label>
        <input className="input" value={businessAddress} onChange={(e) => setBusinessAddress(e.target.value)} />

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Opening Hours</label>
        <input className="input" placeholder="e.g. Mon–Sat, 9am–7pm" value={openingHours} onChange={(e) => setOpeningHours(e.target.value)} />

        <div className="dash-section-divider" />
        <p className="section-label">SECTION 4</p>
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>🔗 Social Media</h3>

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Instagram</label>
        <input className="input" placeholder="https://instagram.com/yourstore" value={instagram} onChange={(e) => setInstagram(e.target.value)} />

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>TikTok</label>
        <input className="input" placeholder="https://tiktok.com/@yourstore" value={TikTok} onChange={(e) => setTikTok(e.target.value)} />

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>WhatsApp Number</label>
        <input className="input" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />

        {message && <p style={{ color: message.startsWith('Error') ? 'var(--danger)' : 'var(--success)', marginBottom: 12 }}>{message}</p>}

        <button onClick={handleSave} disabled={saving} className="btn" style={{ padding: 14, opacity: saving ? 0.6 : 1 }}>
          {saving ? 'Saving...' : 'Save Store Settings'}
        </button>
      </div>
    </div>
  )
}
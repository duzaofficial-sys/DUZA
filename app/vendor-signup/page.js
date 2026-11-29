'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabaseClient'

import { locations as universities } from '../locations'
import LocationSelect from '../LocationSelect'
import { LAUNCH_LOCATIONS, isLaunchOpen } from '../launch'
import { categories } from '../categories'

export default function VendorSignup() {
  const router = useRouter()
  const [userId, setUserId] = useState(null)
  const [email, setEmail] = useState('')

  const [businessName, setBusinessName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [universityName, setUniversityName] = useState(LAUNCH_LOCATIONS.length === 1 ? LAUNCH_LOCATIONS[0] : '')
  const [businessArea, setBusinessArea] = useState('')
  const [businessAddress, setBusinessAddress] = useState('')
  const [logoFile, setLogoFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)

  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [serverError, setServerError] = useState('')

  useEffect(() => {
    async function loadUser() {
      const { data } = await supabase.auth.getUser()
      if (!data?.user) {
        router.push('/login?role=vendor')
        return
      }
      setUserId(data.user.id)
      setEmail(data.user.email)
    }
    loadUser()
  }, [])

  function handleLogoChange(e) {
    const file = e.target.files[0]
    if (!file) return
    setLogoFile(file)
    setLogoPreview(URL.createObjectURL(file))
  }

  function validate() {
    const e = {}
    if (!businessName.trim()) e.businessName = 'Business name is required.'
    if (!description.trim()) e.description = 'Business description is required.'
    if (!category) e.category = 'Please select a category.'
    if (!fullName.trim()) e.fullName = 'Your full name is required.'
    if (!phone.trim()) e.phone = 'Phone number is required.'
    if (!universityName) e.universityName = 'Please select your location.'
    else if (!isLaunchOpen(universityName)) e.universityName = 'DUZA is not open in that location yet.'
    if (!businessArea.trim()) e.businessArea = 'Business area is required.'
    if (!businessAddress.trim()) e.businessAddress = 'Business address is required.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handleSubmit() {
    setServerError('')
    if (!validate()) return
    setSubmitting(true)

    let logoUrl = null
    if (logoFile) {
      const fileExt = logoFile.name.split('.').pop()
      const filePath = `${userId}-${Date.now()}.${fileExt}`
      const { error: uploadError } = await supabase.storage
        .from('vendor-logos')
        .upload(filePath, logoFile)

      if (uploadError) {
        setServerError('Logo upload failed: ' + uploadError.message)
        setSubmitting(false)
        return
      }
      const { data: publicUrlData } = supabase.storage.from('vendor-logos').getPublicUrl(filePath)
      logoUrl = publicUrlData.publicUrl
    }

    const uni = universities.find((u) => u.name === universityName)
    const trialEnd = new Date()
    trialEnd.setMonth(trialEnd.getMonth() + 1)

    const { data: created, error } = await supabase
      .from('vendors')
      .insert({
        user_id: userId,
        name: businessName,
        description,
        business_category: category,
        university: uni.name,
        university_town: uni.town,
        university_state: uni.state,
        business_area: businessArea,
        logo_url: logoUrl,
        is_approved: false,
        subscription_expires_at: trialEnd.toISOString()
      })
      .select('id')
      .single()

    if (!error && created) {
      const { error: privateError } = await supabase.from('vendor_private').insert({
        vendor_id: created.id,
        email,
        phone,
        full_name: fullName,
        business_address: businessAddress
      })
      if (privateError) console.error('PRIVATE SAVE FAILED:', privateError)
    }

    setSubmitting(false)
    if (error) {
      setServerError(error.message)
      return
    }
    setSuccess(true)
  }

  const selectedUni = universities.find((u) => u.name === universityName)

  if (success) {
    return (
      <div className="container narrow" style={{ textAlign: 'center', marginTop: 80 }}>
        <div className="card" style={{ borderTop: '5px solid #D4AF37' }}>
          <div style={{ fontSize: 44, marginBottom: 10 }}>🎉</div>
          <h1 style={{ color: 'var(--ink)', marginBottom: 8 }}>You're all set!</h1>
          <p className="text-muted" style={{ marginBottom: 24 }}>
            Your vendor account has been created successfully.
          </p>
          <button onClick={() => router.push('/dashboard')} className="btn" style={{ width: '100%', padding: 14 }}>
            Go to Vendor Dashboard →
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="container narrow" style={{ maxWidth: 560 }}>
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <p style={{ fontSize: 12, fontWeight: 700, color: '#D4AF37', letterSpacing: 1, marginBottom: 4 }}>DUZA VENDORS</p>
        <h1 style={{ color: 'var(--ink)', marginBottom: 6 }}>Become a Vendor</h1>
        <p className="text-muted">Start selling to customers in your location.</p>
      </div>

      <div className="card" style={{ borderTop: '5px solid #D4AF37' }}>
        {/* Business Information */}
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>Business Information</h3>

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Business Name</label>
        <input className="input" placeholder="Enter your business name" value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
        {errors.businessName && <p style={{ color: 'var(--danger)', fontSize: 13, marginTop: -10, marginBottom: 10 }}>{errors.businessName}</p>}

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Business Description</label>
        <textarea className="input" placeholder="Describe your business" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
        {errors.description && <p style={{ color: 'var(--danger)', fontSize: 13, marginTop: -10, marginBottom: 10 }}>{errors.description}</p>}

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Business Category</label>
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Select Category</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {errors.category && <p style={{ color: 'var(--danger)', fontSize: 13, marginTop: -10, marginBottom: 10 }}>{errors.category}</p>}

        {/* Vendor Information */}
        <h3 style={{ color: 'var(--ink)', margin: '24px 0 14px' }}>Vendor Information</h3>

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Full Name</label>
        <input className="input" placeholder="Enter your full name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        {errors.fullName && <p style={{ color: 'var(--danger)', fontSize: 13, marginTop: -10, marginBottom: 10 }}>{errors.fullName}</p>}

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Email Address</label>
        <input className="input" value={email} disabled style={{ background: '#f1f5f9', color: 'var(--text-muted)' }} />

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Phone Number</label>
        <input className="input" placeholder="Enter your phone number" value={phone} onChange={(e) => setPhone(e.target.value)} />
        {errors.phone && <p style={{ color: 'var(--danger)', fontSize: 13, marginTop: -10, marginBottom: 10 }}>{errors.phone}</p>}

        {/* University Location */}
        <h3 style={{ color: 'var(--ink)', margin: '24px 0 14px' }}>Your Location</h3>

        {LAUNCH_LOCATIONS.length !== 1 && (
          <>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Location</label>
            <LocationSelect value={universityName} onChange={setUniversityName} style={{ borderColor: '#D4AF37', borderWidth: 2 }} />
            {errors.universityName && <p style={{ color: 'var(--danger)', fontSize: 13, marginTop: -10, marginBottom: 10 }}>{errors.universityName}</p>}
          </>
        )}
        {selectedUni && (
          <p className="text-muted" style={{ fontSize: 13, marginTop: -10, marginBottom: 14 }}>
            📍 {[selectedUni.town, selectedUni.state + ' State'].filter(Boolean).join(', ')}
          </p>
        )}

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Business Area</label>
        <input className="input" placeholder="e.g. Opposite the main gate, Shop 12" value={businessArea} onChange={(e) => setBusinessArea(e.target.value)} />
        {errors.businessArea && <p style={{ color: 'var(--danger)', fontSize: 13, marginTop: -10, marginBottom: 10 }}>{errors.businessArea}</p>}

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Business Address</label>
        <input className="input" placeholder="Enter your business address" value={businessAddress} onChange={(e) => setBusinessAddress(e.target.value)} />
        {errors.businessAddress && <p style={{ color: 'var(--danger)', fontSize: 13, marginTop: -10, marginBottom: 10 }}>{errors.businessAddress}</p>}

        {/* Logo */}
        <h3 style={{ color: 'var(--ink)', margin: '24px 0 14px' }}>Business Logo</h3>
        {logoPreview && (
          <img src={logoPreview} alt="Logo preview" style={{ width: 80, height: 80, borderRadius: 10, objectFit: 'cover', marginBottom: 10, border: '2px solid #D4AF37' }} />
        )}
        <input type="file" accept="image/*" onChange={handleLogoChange} style={{ marginBottom: 20 }} />

        {/* Verification (placeholder) */}
        <h3 style={{ color: 'var(--ink)', margin: '24px 0 10px' }}>Verification <span className="text-muted" style={{ fontWeight: 400, fontSize: 13 }}>(optional, coming soon)</span></h3>
        <p className="text-muted" style={{ fontSize: 13, marginBottom: 20 }}>
          You'll be able to upload ID or business documents here in a future update to get a verified badge.
        </p>

        {serverError && <p style={{ color: 'var(--danger)', marginBottom: 14 }}>{serverError}</p>}

        <button onClick={handleSubmit} disabled={submitting} className="btn" style={{ width: '100%', padding: 14, opacity: submitting ? 0.6 : 1 }}>
          {submitting ? 'Creating your account...' : 'Create Vendor Account'}
        </button>
      </div>
    </div>
  )
}
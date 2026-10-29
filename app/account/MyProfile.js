'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

import { locations as universities } from '../locations'
import LocationSelect from '../LocationSelect'

export default function MyProfile({ userId, onSaved }) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [university, setUniversity] = useState('')
  const [useAtCheckout, setUseAtCheckout] = useState(true)

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle()
      if (data) {
        setFullName(data.full_name || '')
        setPhone(data.phone || '')
        setAddress(data.delivery_address || '')
        setUniversity(data.university || '')
        setUseAtCheckout(data.use_at_checkout !== false)
      }
      setLoading(false)
    }
    load()
  }, [])

  async function handleSave() {
    setSaving(true)
    setMessage('')
    const { error } = await supabase.from('profiles').upsert(
      {
        user_id: userId,
        full_name: fullName.trim(),
        phone: phone.trim(),
        delivery_address: address.trim(),
        university,
        use_at_checkout: useAtCheckout
      },
      { onConflict: 'user_id' }
    )
    setSaving(false)
    if (error) {
      setMessage('Error: ' + error.message)
      return
    }
    setMessage('Your details have been saved.')
    onSaved?.()
  }

  const selectedUni = universities.find((u) => u.name === university)

  if (loading) return <p className="text-muted">Loading your profile...</p>

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>My Profile</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Save your details once so you don't have to type them again.</p>

      <div className="card" style={{ borderTop: '5px solid #d4a62a', maxWidth: 560 }}>
        <p className="section-label">YOUR DETAILS</p>
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>👤 Contact and delivery</h3>

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Full Name</label>
        <input className="input" placeholder="Enter your full name" value={fullName} onChange={(e) => setFullName(e.target.value)} />

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Phone Number</label>
        <input className="input" placeholder="Enter your phone number" value={phone} onChange={(e) => setPhone(e.target.value)} />

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Delivery Address</label>
        <textarea className="input" rows={3} placeholder="Hostel, room number, or where you want deliveries" value={address} onChange={(e) => setAddress(e.target.value)} />

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>My Location</label>
        <LocationSelect value={university} onChange={setUniversity} />
        {selectedUni && (
          <p className="text-muted" style={{ fontSize: 13, marginTop: -10, marginBottom: 14 }}>
            📍 {[selectedUni.town, selectedUni.state + ' State'].filter(Boolean).join(', ')}
          </p>
        )}

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, fontSize: 14 }}>
          <input
            type="checkbox"
            checked={useAtCheckout}
            onChange={(e) => setUseAtCheckout(e.target.checked)}
            style={{ accentColor: '#d4a62a', width: 18, height: 18 }}
          />
          Save these details for faster checkout
        </label>

        {message && (
          <p style={{ fontSize: 13, color: message.startsWith('Error') ? 'var(--danger)' : 'var(--success)', marginBottom: 12 }}>
            {message}
          </p>
        )}

        <button onClick={handleSave} disabled={saving} className="btn" style={{ padding: 14, opacity: saving ? 0.6 : 1 }}>
          {saving ? 'Saving...' : 'Save Details'}
        </button>
      </div>
    </div>
  )
}
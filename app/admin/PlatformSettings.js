'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

const FIELDS = [
  { key: 'service_fee_step', label: 'Service fee (naira per step)', hint: 'DUZA keeps this for every step of the order total. In naira.' },
  { key: 'service_fee_tier', label: 'Service fee step size (naira)', hint: 'Example: ₦50 per ₦5,000 means a ₦7,000 order pays ₦100.' },
  { key: 'subscription_price', label: 'Vendor subscription (per month)', hint: 'What a shop pays each month to stay open. In naira.' },
  { key: 'promotion_price_per_week', label: 'Promotion price (per week)', hint: 'What a shop pays to feature a product for a week. In naira.' },
  { key: 'free_delivery_slots', label: 'Free delivery: number of customers', hint: 'The first customers get free delivery on their first order. Set 0 to switch it off.' },
  { key: 'promo_min_order', label: 'Free delivery: minimum items total', hint: 'An order needs at least this much in items to qualify. In naira.' },
    { key: 'referrals_enabled', label: 'Referral rewards (1 = on, 0 = off)', hint: 'Keep this at 0 until email confirmation is switched on.' },
  { key: 'referral_credit', label: 'Referral credit per friend (naira)', hint: 'Added when the friend completes their first order.' },
  { key: 'referral_min_order', label: 'Referral: minimum first order (naira)', hint: 'The friend needs at least this much in items.' },
  { key: 'vendor_referral_target', label: 'Vendor reward: customers needed in a month', hint: 'Brings the 50% subscription discount.' }
]

export default function PlatformSettings() {
  const [values, setValues] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    async function load() {
      const { data } = await supabase.from('platform_settings').select('key, value')
      const next = {}
      for (const row of data || []) next[row.key] = String(row.value)
      setValues(next)
      setLoading(false)
    }
    load()
  }, [])

  async function save() {
    setMessage('')
    setSaving(true)
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const body = {}
    for (const f of FIELDS) body[f.key] = values[f.key]
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ values: body })
    })
    const result = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok || result.error) {
      setMessage('Error: ' + (result.error || 'Could not save.'))
      return
    }
    setMessage('Saved. New payments will use these amounts.')
  }

  if (loading) return <p className="text-muted">Loading settings...</p>

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Settings</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>
        Prices and fees. Changes apply to new payments only. Payments already made keep their amounts.
      </p>

      <div className="card" style={{ borderTop: '5px solid #d4a62a', maxWidth: 480 }}>
        {FIELDS.map((f) => (
          <div key={f.key} style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>{f.label}</label>
            <input
              className="input"
              inputMode="numeric"
              value={values[f.key] ?? ''}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value.replace(/[^0-9]/g, '') })}
              style={{ marginBottom: 4 }}
            />
            <p className="text-muted" style={{ fontSize: 12, margin: 0 }}>{f.hint}</p>
          </div>
        ))}

        {message && (
          <p style={{ fontSize: 13, marginBottom: 10, color: message.startsWith('Error') ? 'var(--danger)' : 'var(--success)' }}>
            {message}
          </p>
        )}
        <button onClick={save} disabled={saving} className="btn">
          {saving ? 'Saving...' : 'Save settings'}
        </button>
      </div>
    </div>
  )
}
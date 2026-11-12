'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'
import ServiceAreaPicker from '../ServiceAreaPicker'
import { LAUNCH_LOCATIONS } from '../launch'
export default function StoreSettings({ vendorId }) {
  const [loading, setLoading] = useState(true)

  const [email, setEmail] = useState('')
  const [emailMessage, setEmailMessage] = useState('')
  const [emailSaving, setEmailSaving] = useState(false)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)

  const [bankCode, setBankCode] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [bankMessage, setBankMessage] = useState('')
  const [bankSaving, setBankSaving] = useState(false)
  const [savedLast4, setSavedLast4] = useState('')
  const [banks, setBanks] = useState([])
  const [banksError, setBanksError] = useState('')

  useEffect(() => {
    async function loadBanks() {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token
      const res = await fetch('/api/banks', { headers: { Authorization: 'Bearer ' + token } })
      const result = await res.json().catch(() => ({}))
      if (res.ok && result.banks) setBanks(result.banks)
      else setBanksError('Could not load the bank list. Please refresh the page.')
    }
    loadBanks()
  }, [])
  const [offersPickup, setOffersPickup] = useState(true)
  const [offersDelivery, setOffersDelivery] = useState(false)
  const [deliveryFee, setDeliveryFee] = useState('')
  const [deliveryMode, setDeliveryMode] = useState('fixed')
  const [serviceLocs, setServiceLocs] = useState([])
  const [servesAll, setServesAll] = useState(false)
  const [mainLocation, setMainLocation] = useState('')
  const [daysMin, setDaysMin] = useState('')
  const [daysMax, setDaysMax] = useState('')
  const [deliveryMessage, setDeliveryMessage] = useState('')
  const [deliverySaving, setDeliverySaving] = useState(false)
  const [showCompleted, setShowCompleted] = useState(true)
  const [pageMessage, setPageMessage] = useState('')  


  const [notifyOrders, setNotifyOrders] = useState(true)
  const [notifyMessages, setNotifyMessages] = useState(true)
  const [notifyReviews, setNotifyReviews] = useState(true)
  const [notifyPromotions, setNotifyPromotions] = useState(true)
  const [notifMessage, setNotifMessage] = useState('')

  useEffect(() => {
    async function load() {
      const { data: userData } = await supabase.auth.getUser()
      if (userData?.user) setEmail(userData.user.email)

      const { data } = await supabase.from('vendors').select('*').eq('id', vendorId).single()
      if (data) {
        setOffersPickup(data.offers_pickup)
        setOffersDelivery(data.offers_delivery)
        setDeliveryFee(data.delivery_fee || '')
        setDeliveryMode(data.delivery_fee_mode || 'fixed')
        setServiceLocs(data.service_locations || [])
        setServesAll(!!data.serves_all_locations)
        setMainLocation(data.university || '')
        setDaysMin(data.delivery_days_min ?? '')
        setDaysMax(data.delivery_days_max ?? '')
        setShowCompleted(data.show_completed_orders !== false)        
      }
      const { data: payout } = await supabase
        .from('vendor_payouts')
        .select('bank_code, account_number')
        .eq('vendor_id', vendorId)
        .maybeSingle()
      if (payout) {
        setBankCode(payout.bank_code || '')
        setSavedLast4(payout.account_number ? String(payout.account_number).slice(-4) : '')
      }
      setLoading(false)
    }
    load()
  }, [vendorId])

  async function handleUpdateEmail() {
    setEmailSaving(true)
    setEmailMessage('')
    const { error } = await supabase.auth.updateUser({ email })
    setEmailSaving(false)
    setEmailMessage(error ? 'Error: ' + error.message : 'Confirmation sent to your new email address.')
  }

  async function handleUpdatePassword() {
    setPasswordMessage('')
    if (newPassword.length < 6) {
      setPasswordMessage('Password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage('Passwords do not match.')
      return
    }
    setPasswordSaving(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setPasswordSaving(false)
    if (error) {
      setPasswordMessage('Error: ' + error.message)
      return
    }
    setPasswordMessage('Password updated successfully.')
    setNewPassword('')
    setConfirmPassword('')
  }

  async function handleSaveBank() {
    setBankMessage('')
    const digits = accountNumber.replace(/\s/g, '')
    if (!bankCode.trim() || !/^\d{10}$/.test(digits)) {
      setBankMessage('Error: Enter your bank code and your full 10-digit account number.')
      return
    }
    setBankSaving(true)
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const res = await fetch('/api/create-subaccount', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ vendorId, bankCode: bankCode.trim(), accountNumber: digits })
    })
    const result = await res.json().catch(() => ({}))
    setBankSaving(false)
    if (!res.ok || result.error) {
      setBankMessage('Error: ' + (result.error || 'Could not save your payment details.'))
      return
    }
    setSavedLast4(digits.slice(-4))
    setAccountNumber('')
        setBankMessage(
      'Payment details saved.' +
        (result.accountName ? ' Account name: ' + result.accountName + '. If this is not your name, change your details.' : '')
    )
  }

  async function handleSaveDelivery() {
    setDeliverySaving(true)
    setDeliveryMessage('')
    const { error } = await supabase
      .from('vendors')
      .update({
        offers_pickup: offersPickup,
        offers_delivery: offersDelivery,
        delivery_fee: offersDelivery && deliveryMode === 'fixed' ? parseFloat(deliveryFee || 0) : 0,
        delivery_fee_mode: deliveryMode,
        service_locations: servesAll ? [] : serviceLocs.filter((n) => n !== mainLocation),
        serves_all_locations: servesAll,
        delivery_days_min: daysMin === '' ? null : parseInt(daysMin),
        delivery_days_max: daysMax === '' ? null : parseInt(daysMax)
      })
      .eq('id', vendorId)
    setDeliverySaving(false)
    setDeliveryMessage(error ? 'Error: ' + error.message : 'Delivery settings saved.')
  }
  async function handleSavePage() {
    setPageMessage('')
    const { error } = await supabase.from('vendors').update({ show_completed_orders: showCompleted }).eq('id', vendorId)
    setPageMessage(error ? 'Error: ' + error.message : 'Saved.')
  }
  function handleSaveNotifications() {
    setNotifMessage('Notification preferences saved.')
  }

  if (loading) return <p className="text-muted">Loading settings...</p>

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Store Settings</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Manage your account, payments, and preferences.</p>

      {/* Account */}
      <div className="card" style={{ borderTop: '5px solid #d4a62a', marginBottom: 20 }}>
        <p className="section-label">ACCOUNT</p>
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>👤 Account Information</h3>

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Email Address</label>
        <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        {emailMessage && <p style={{ fontSize: 13, color: emailMessage.startsWith('Error') ? 'var(--danger)' : 'var(--success)', marginTop: -8, marginBottom: 10 }}>{emailMessage}</p>}
        <button onClick={handleUpdateEmail} disabled={emailSaving} className="btn btn-secondary" style={{ marginBottom: 20 }}>
          {emailSaving ? 'Saving...' : 'Update Email'}
        </button>

        <div className="dash-section-divider" />

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>New Password</label>
        <input className="input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Confirm New Password</label>
        <input className="input" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        {passwordMessage && <p style={{ fontSize: 13, color: passwordMessage.includes('successfully') ? 'var(--success)' : 'var(--danger)', marginTop: -8, marginBottom: 10 }}>{passwordMessage}</p>}
        <button onClick={handleUpdatePassword} disabled={passwordSaving} className="btn btn-secondary">
          {passwordSaving ? 'Saving...' : 'Update Password'}
        </button>
      </div>

      {/* Payment */}
      <div className="card" style={{ borderTop: '5px solid #d4a62a', marginBottom: 20 }}>
        <p className="section-label">PAYMENT</p>
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>💳 Payment Information</h3>

        {savedLast4 && (
          <p style={{ fontSize: 13, color: 'var(--success)', marginBottom: 12 }}>
            ✅ Saved: {(banks.find((b) => b.code === bankCode) || {}).name || 'bank code ' + bankCode}, account ending {savedLast4}. To change them, pick your bank and enter the full account number again.
          </p>
        )}
        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Bank</label>
        <select className="input" value={bankCode} onChange={(e) => setBankCode(e.target.value)}>
          <option value="">Select your bank</option>
          {banks.map((b) => (
            <option key={b.code + b.name} value={b.code}>{b.name}</option>
          ))}
        </select>
        {banksError && <p style={{ fontSize: 13, color: 'var(--danger)', marginBottom: 8 }}>{banksError}</p>}

        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Account Number</label>
        <input
          className="input"
          inputMode="numeric"
          maxLength={10}
          placeholder={savedLast4 ? '••••••' + savedLast4 : '10-digit account number'}
          value={accountNumber}
          onChange={(e) => setAccountNumber(e.target.value.replace(/[^0-9]/g, ''))}
        />

        {bankMessage && <p style={{ fontSize: 13, color: bankMessage.startsWith('Error') ? 'var(--danger)' : 'var(--success)', marginTop: -8, marginBottom: 10 }}>{bankMessage}</p>}
        <button onClick={handleSaveBank} disabled={bankSaving} className="btn btn-secondary">
          {bankSaving ? 'Saving...' : 'Save Payment Details'}
        </button>
      </div>

      {/* Delivery */}
      <div className="card" style={{ borderTop: '5px solid #d4a62a', marginBottom: 20 }}>
        <p className="section-label">DELIVERY</p>
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>🚚 Delivery Settings</h3>

        <label style={{ display: 'block', marginBottom: 8 }}>
                    <input type="checkbox" checked={!!offersPickup} onChange={(e) => setOffersPickup(e.target.checked)} /> Offer Pickup
        </label>
        <label style={{ display: 'block', marginBottom: 8 }}>
                    <input type="checkbox" checked={!!offersDelivery} onChange={(e) => setOffersDelivery(e.target.checked)} /> Offer Delivery
        </label>
        {offersDelivery && (
          <>
            {LAUNCH_LOCATIONS.length !== 1 && (
              <ServiceAreaPicker
                selected={serviceLocs}
                onChange={setServiceLocs}
                servesAll={servesAll}
                onServesAllChange={setServesAll}
                mainLocation={mainLocation}
              />
            )}
            <p style={{ fontSize: 13, fontWeight: 600, margin: '10px 0 6px' }}>How do you charge for delivery?</p>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 14 }}>
              <input type="radio" name="deliveryMode" checked={deliveryMode === 'fixed'} onChange={() => setDeliveryMode('fixed')} />
              {' '}Fixed fee for customers in my own university (others send a request)
            </label>
            <label style={{ display: 'block', marginBottom: 12, fontSize: 14 }}>
              <input type="radio" name="deliveryMode" checked={deliveryMode === 'quote'} onChange={() => setDeliveryMode('quote')} />
              {' '}I set the fee for every order (customers always send a request)
            </label>
            <p style={{ fontSize: 13, fontWeight: 600, margin: '4px 0 6px' }}>Usual delivery time (optional)</p>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 14 }}>
              <input className="input" type="number" min="0" style={{ marginBottom: 0, width: 90 }} placeholder="From" value={daysMin} onChange={(e) => setDaysMin(e.target.value)} />
              <span className="text-muted">to</span>
              <input className="input" type="number" min="0" style={{ marginBottom: 0, width: 90 }} placeholder="To" value={daysMax} onChange={(e) => setDaysMax(e.target.value)} />
              <span className="text-muted">days</span>
            </div>
            {deliveryMode === 'fixed' && (
              <>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Delivery fee for big items I deliver myself, when I have not set a fee on the product (₦)</label>
                <input className="input" type="number" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} />
              </>
            )}
            {deliveryMode === 'quote' && (
              <p className="text-muted" style={{ fontSize: 13, marginBottom: 12 }}>
                Delivery orders appear at the top of your Orders screen. Type the fee for each one, and the customer pays after that. DUZA takes nothing from delivery.
              </p>
            )}
          </>
        )}
        {deliveryMessage && <p style={{ fontSize: 13, color: deliveryMessage.startsWith('Error') ? 'var(--danger)' : 'var(--success)', marginTop: -8, marginBottom: 10 }}>{deliveryMessage}</p>}
        <button onClick={handleSaveDelivery} disabled={deliverySaving} className="btn btn-secondary">
          {deliverySaving ? 'Saving...' : 'Save Delivery Settings'}
        </button>
      </div>
      {/* Store page */}
      <div className="card" style={{ borderTop: '5px solid #d4a62a', marginBottom: 20 }}>
        <p className="section-label">STORE PAGE</p>
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>🏪 What customers see</h3>
        <label style={{ display: 'block', marginBottom: 8 }}>
          <input type="checkbox" checked={showCompleted} onChange={(e) => setShowCompleted(e.target.checked)} />
          {' '}Show how many orders I have completed on my store page
        </label>
        <p className="text-muted" style={{ fontSize: 13, marginBottom: 12 }}>
          Your rating always shows once you have 3 reviews, and only customers with a completed order can review.
        </p>
        {pageMessage && <p style={{ fontSize: 13, color: pageMessage.startsWith('Error') ? 'var(--danger)' : 'var(--success)', marginBottom: 10 }}>{pageMessage}</p>}
        <button onClick={handleSavePage} className="btn btn-secondary">Save</button>
      </div>
      {/* Notifications */}
      <div className="card" style={{ borderTop: '5px solid #d4a62a', marginBottom: 20 }}>
        <p className="section-label">NOTIFICATIONS</p>
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>🔔 Notification Preferences</h3>

        <label style={{ display: 'block', marginBottom: 8 }}>
          <input type="checkbox" checked={notifyOrders} onChange={(e) => setNotifyOrders(e.target.checked)} /> New orders and order updates
        </label>
        <label style={{ display: 'block', marginBottom: 8 }}>
          <input type="checkbox" checked={notifyMessages} onChange={(e) => setNotifyMessages(e.target.checked)} /> New messages
        </label>
        <label style={{ display: 'block', marginBottom: 8 }}>
          <input type="checkbox" checked={notifyReviews} onChange={(e) => setNotifyReviews(e.target.checked)} /> New reviews
        </label>
        <label style={{ display: 'block', marginBottom: 8 }}>
          <input type="checkbox" checked={notifyPromotions} onChange={(e) => setNotifyPromotions(e.target.checked)} /> Promotion approvals
        </label>
        {notifMessage && <p style={{ fontSize: 13, color: 'var(--success)', marginTop: 8, marginBottom: 10 }}>{notifMessage}</p>}
        <button onClick={handleSaveNotifications} className="btn btn-secondary">Save Preferences</button>
      </div>

      {/* Return/Refund */}
      <div className="card" style={{ borderTop: '5px solid #d4a62a' }}>
        <p className="section-label">POLICIES</p>
        <h3 style={{ color: 'var(--ink)', marginBottom: 10 }}>↩️ Return & Refund Information</h3>
        <p className="text-muted" style={{ fontSize: 14 }}>
          Refunds on DUZA are handled case by case between you, the buyer, and admin if needed, as set out in your Vendor Terms. A dedicated policy editor for vendors is planned for a future update.
        </p>
      </div>
    </div>
  )
}
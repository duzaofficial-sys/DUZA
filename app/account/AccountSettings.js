'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'
import DataAndPrivacy from './DataAndPrivacy'

export default function AccountSettings() {
  const [email, setEmail] = useState('')
  const [emailMessage, setEmailMessage] = useState('')
  const [emailSaving, setEmailSaving] = useState(false)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)

  useEffect(() => {
    async function load() {
      const { data } = await supabase.auth.getUser()
      if (data?.user) setEmail(data.user.email)
    }
    load()
  }, [])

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

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Account Settings</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Manage your sign-in details.</p>

      <div className="card" style={{ borderTop: '5px solid #D4AF37', maxWidth: 560, marginBottom: 20 }}>
        <p className="section-label">EMAIL</p>
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>✉️ Email Address</h3>
        <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        {emailMessage && (
          <p style={{ fontSize: 13, color: emailMessage.startsWith('Error') ? 'var(--danger)' : 'var(--success)', marginTop: -8, marginBottom: 10 }}>
            {emailMessage}
          </p>
        )}
        <button onClick={handleUpdateEmail} disabled={emailSaving} className="btn btn-secondary">
          {emailSaving ? 'Saving...' : 'Update Email'}
        </button>
      </div>

      <div className="card" style={{ borderTop: '5px solid #D4AF37', maxWidth: 560 }}>
        <p className="section-label">PASSWORD</p>
        <h3 style={{ color: 'var(--ink)', marginBottom: 14 }}>🔒 Change Password</h3>
        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>New Password</label>
        <input className="input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Confirm New Password</label>
        <input className="input" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        {passwordMessage && (
          <p style={{ fontSize: 13, color: passwordMessage.includes('successfully') ? 'var(--success)' : 'var(--danger)', marginTop: -8, marginBottom: 10 }}>
            {passwordMessage}
          </p>
        )}
        <button onClick={handleUpdatePassword} disabled={passwordSaving} className="btn btn-secondary">
          {passwordSaving ? 'Saving...' : 'Update Password'}
        </button>
      </div>
      <DataAndPrivacy />
    </div>
  )
}
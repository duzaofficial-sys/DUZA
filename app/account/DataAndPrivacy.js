'use client'
import { useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function DataAndPrivacy() {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [msg, setMsg] = useState('')

  async function token() {
    const { data } = await supabase.auth.getSession()
    return data?.session?.access_token
  }

  async function download() {
    setExporting(true)
    setMsg('')
    const res = await fetch('/api/account/export', { headers: { Authorization: 'Bearer ' + (await token()) } })
    setExporting(false)
    if (!res.ok) return setMsg('Could not prepare your data. Please try again.')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'duza-my-data.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function remove() {
    setMsg('')
    if (confirm.trim().toUpperCase() !== 'DELETE') return setMsg('Please type DELETE to confirm.')
    if (!window.confirm('This permanently deletes your DUZA account. Are you sure?')) return
    setBusy(true)
    const res = await fetch('/api/account/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (await token()) },
      body: JSON.stringify({ password, confirm })
    })
    const result = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) return setMsg(result.error || 'Something went wrong.')
    window.dispatchEvent(new Event('duza-push-off'))
    try {
      await supabase.auth.signOut()
      localStorage.clear()
    } catch (e) {}
    window.location.href = '/'
  }

  return (
    <div style={{ marginTop: 24 }}>
      <div className="card" style={{ marginBottom: 14 }}>
        <h3 style={{ color: 'var(--ink)', marginBottom: 4 }}>📥 Download my data</h3>
        <p className="text-muted" style={{ fontSize: 14, marginBottom: 12 }}>Get a copy of the information DUZA holds about you, as a file.</p>
        <button className="btn btn-secondary" onClick={download} disabled={exporting}>{exporting ? 'Preparing...' : 'Download my data'}</button>
      </div>

      <div className="card" style={{ borderTop: '4px solid #b91c1c' }}>
        <h3 style={{ color: '#b91c1c', marginBottom: 4 }}>🗑️ Delete my account</h3>
        <p className="text-muted" style={{ fontSize: 14, marginBottom: 10 }}>
          This removes your login, profile, addresses and messages for good. Order and payment records are kept without your name, phone number or address, because the law requires it. You can't delete while an order, refund or report is still open.
        </p>
        {!open ? (
          <button className="btn btn-secondary" style={{ borderColor: '#b91c1c', color: '#b91c1c' }} onClick={() => setOpen(true)}>I want to delete my account</button>
        ) : (
          <>
            <input className="input" type="password" autoComplete="current-password" placeholder="Your password (leave empty if you use Google)" value={password} onChange={(e) => setPassword(e.target.value)} />
            <input className="input" placeholder="Type DELETE to confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn" style={{ background: '#b91c1c', borderColor: '#b91c1c', color: '#fff' }} onClick={remove} disabled={busy}>{busy ? 'Deleting...' : 'Delete my account'}</button>
              <button className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            </div>
          </>
        )}
        {msg && <p style={{ color: 'var(--danger)', fontSize: 14, margin: '10px 0 0' }}>{msg}</p>}
      </div>
    </div>
  )
}
'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import WaitlistCard from './WaitlistCard'
import HandoverCard from './HandoverCard'
import InstallsCard from './InstallsCard'


const rows = [
  { key: 'marketplace_open', icon: '🛍️', title: 'Marketplace open to customers', hint: 'Off: customers and visitors see the Coming soon page and nobody can place an order. Shops see a preview banner.' },
  { key: 'signup_customers', icon: '🧑‍🎓', title: 'Customer sign-up', hint: 'Off: nobody can create a new customer account.' },
  { key: 'signup_vendors', icon: '🏪', title: 'Vendor sign-up', hint: 'Off: no new shops can register.' },
  { key: 'login_customers', icon: '🔑', title: 'Customer log in', hint: 'Off: customer accounts cannot log in.' },
  { key: 'login_vendors', icon: '🔑', title: 'Vendor log in', hint: 'Off: shop owners cannot log in. Use this only for maintenance.' }
]

const presets = [
  { label: 'Shops first', icon: '🏪', values: { marketplace_open: false, signup_customers: false, signup_vendors: true, login_customers: false, login_vendors: true } },
  { label: 'Open to everyone', icon: '🌍', values: { marketplace_open: true, signup_customers: true, signup_vendors: true, login_customers: true, login_vendors: true } },
  { label: 'Pause everything', icon: '🛠️', values: { marketplace_open: false, signup_customers: false, signup_vendors: false, login_customers: false, login_vendors: false } }
]

function Switch({ on, onClick, disabled, label, color }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      style={{
        width: 54, height: 30, borderRadius: 999, border: 'none', cursor: disabled ? 'not-allowed' : 'pointer', position: 'relative', flexShrink: 0,
        background: on ? color || '#2E7D32' : '#9CA3AF', transition: 'background 0.2s'
      }}
    >
      <span style={{ position: 'absolute', top: 3, left: on ? 27 : 3, width: 24, height: 24, borderRadius: '50%', background: '#fff', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.3)' }} />
    </button>
  )
}

export default function AccessSwitches() {
  const [sw, setSw] = useState(null)
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [ask, setAsk] = useState(null)

  useEffect(() => {
    supabase.rpc('access_switches').then(({ data }) => {
      if (data) {
        setSw(data)
        setNote(data.opening_note || '')
      }
    })
  }, [])

  async function save(patch, okText) {
    setBusy(true)
    setMsg('')
    const { data, error } = await supabase.rpc('set_access_switches', { p: patch })
    setBusy(false)
    if (error) return setMsg('Could not save: ' + error.message)
    setSw(data)
    setMsg(okText || 'Saved.')
    setTimeout(() => setMsg(''), 2500)
  }

  async function confirmAsk() {
    const a = ask
    setAsk(null)
    if (a.kind === 'lock') await save({ locked: true }, 'Locked.')
    else if (a.kind === 'unlock') await save({ locked: false }, 'Unlocked.')
    else if (a.kind === 'preset') await save(a.values, 'Applied: ' + a.label + '.')
  }

  if (!sw) return <p className="text-muted">Loading... If this stays empty, run the Access database script first.</p>
  const locked = !!sw.locked

  const askTitle = !ask ? '' : ask.kind === 'lock' ? 'Lock all access settings?' : ask.kind === 'unlock' ? 'Unlock the access settings?' : 'Apply "' + ask.label + '"?'
  const askText = !ask
    ? ''
    : ask.kind === 'lock'
      ? 'Nothing below can be changed until you switch the lock off again.'
      : ask.kind === 'unlock'
        ? 'You will be able to change who can sign up, log in and shop.'
        : 'This changes all five switches at once.'

  return (
    <div style={{ maxWidth: 640 }}>
      <h1 style={{ color: 'var(--ink)', marginBottom: 2 }}>Access</h1>
      <p className="text-muted" style={{ marginBottom: 14 }}>Who can sign up, log in and shop. Admins and riders can always log in, whatever these are set to.</p>

      {/* The lock is a switch like the others */}
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 14, marginBottom: 10, borderLeft: '5px solid ' + (locked ? '#b91c1c' : '#D4AF37') }}>
        <div style={{ fontSize: 24 }}>{locked ? '🔒' : '🔓'}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <strong style={{ color: 'var(--ink)' }}>Lock all settings</strong>
          <div className="text-muted" style={{ fontSize: 12.5 }}>
            {locked ? 'Locked. Nothing below can be changed.' : 'Unlocked (testing). Switch this on at launch, so nothing changes by accident.'}
          </div>
        </div>
        <Switch on={locked} color="#b91c1c" label="Lock all settings" disabled={busy} onClick={() => setAsk({ kind: locked ? 'unlock' : 'lock' })} />
        <span style={{ width: 62, fontSize: 12, fontWeight: 700, color: locked ? '#b91c1c' : 'var(--text-muted)' }}>{locked ? 'LOCKED' : 'UNLOCKED'}</span>
      </div>

      {ask && (
        <div className="card" style={{ padding: 14, marginBottom: 12, border: '2px solid #D4AF37' }}>
          <strong style={{ color: 'var(--ink)' }}>{askTitle}</strong>
          <p className="text-muted" style={{ fontSize: 13, margin: '4px 0 10px' }}>{askText}</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={confirmAsk} disabled={busy}>Yes</button>
            <button className="btn btn-secondary" onClick={() => setAsk(null)}>Cancel</button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '14px 0 16px' }}>
        {presets.map((p) => (
          <button
            key={p.label}
            className="btn btn-secondary"
            style={{ padding: '7px 14px', fontSize: 13 }}
            disabled={busy || locked}
            onClick={() => setAsk({ kind: 'preset', label: p.label, values: p.values })}
          >
            {p.icon} {p.label}
          </button>
        ))}
      </div>

      {rows.map((r) => (
        <div key={r.key} className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 14, marginBottom: 10, opacity: locked ? 0.6 : 1 }}>
          <div style={{ fontSize: 24 }}>{r.icon}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong style={{ color: 'var(--ink)' }}>{r.title}</strong>
            <div className="text-muted" style={{ fontSize: 12.5 }}>{r.hint}</div>
          </div>
          <Switch on={!!sw[r.key]} label={r.title} disabled={busy || locked} onClick={() => save({ [r.key]: !sw[r.key] })} />
          <span style={{ width: 28, fontSize: 12, fontWeight: 700, color: sw[r.key] ? 'var(--success)' : 'var(--text-muted)' }}>{sw[r.key] ? 'ON' : 'OFF'}</span>
        </div>
      ))}

      <div className="card" style={{ padding: 14, opacity: locked ? 0.6 : 1 }}>
        <strong style={{ color: 'var(--ink)' }}>Opening note</strong>
        <div className="text-muted" style={{ fontSize: 12.5, marginBottom: 6 }}>Shown on the Coming soon page and to shops. For example: "Customers join on 6 December 2026".</div>
        <input className="input" maxLength={200} value={note} disabled={locked} onChange={(e) => setNote(e.target.value)} />
        <button className="btn" onClick={() => save({ opening_note: note }, 'Note saved.')} disabled={busy || locked}>Save note</button>
      </div>
<HandoverCard />
<InstallsCard />
<WaitlistCard />
      {msg && <p style={{ marginTop: 10, fontWeight: 600, color: msg.startsWith('Could') ? 'var(--danger)' : 'var(--success)' }}>{msg}</p>}
    </div>
  )
}
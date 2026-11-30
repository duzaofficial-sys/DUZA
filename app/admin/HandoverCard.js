'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function HandoverCard() {
  const [on, setOn] = useState(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    supabase.rpc('handover_required').then(({ data }) => setOn(!!data))
  }, [])

  async function toggle() {
    const next = !on
    const { error } = await supabase.rpc('set_handover_required', { p: next })
    if (error) return setMsg('Could not save: ' + error.message)
    setOn(next)
    setMsg(next ? 'Handover photos are now required before pickup.' : 'Handover photos are no longer required.')
  }

  if (on === null) return null
  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 14, marginTop: 14 }}>
      <div style={{ fontSize: 24 }}>📸</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <strong style={{ color: 'var(--ink)' }}>Require handover photos</strong>
        <div className="text-muted" style={{ fontSize: 12.5 }}>On: a rider can't pick up an order until the shop uploads 2 photos and the rider accepts the package.{msg ? ' ' + msg : ''}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Require handover photos"
        onClick={toggle}
        style={{ width: 54, height: 30, borderRadius: 999, border: 'none', cursor: 'pointer', position: 'relative', flexShrink: 0, background: on ? '#2E7D32' : '#9CA3AF', transition: 'background 0.2s' }}
      >
        <span style={{ position: 'absolute', top: 3, left: on ? 27 : 3, width: 24, height: 24, borderRadius: '50%', background: '#fff', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.3)' }} />
      </button>
    </div>
  )
}
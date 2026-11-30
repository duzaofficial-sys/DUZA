'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function WeeklyEmailCard({ vendorId }) {
  const [on, setOn] = useState(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    supabase.from('vendors').select('weekly_email_enabled').eq('id', vendorId).maybeSingle().then(({ data }) => {
      setOn(data ? data.weekly_email_enabled !== false : true)
    })
  }, [vendorId])

  async function toggle() {
    const next = !on
    setOn(next)
    const { error } = await supabase.from('vendors').update({ weekly_email_enabled: next }).eq('id', vendorId)
    if (error) {
      setOn(!next)
      setMsg('Could not save. Please try again.')
    } else {
      setMsg(next ? 'Weekly summary is on.' : 'Weekly summary is off.')
    }
  }

  if (on === null) return null
  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 14, marginTop: 14 }}>
      <div style={{ fontSize: 24 }}>📧</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <strong style={{ color: 'var(--ink)' }}>Weekly summary email</strong>
        <div className="text-muted" style={{ fontSize: 12.5 }}>
          Every Monday: your sales, best seller, orders waiting and low stock.{msg ? ' ' + msg : ''}
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Weekly summary email"
        onClick={toggle}
        style={{ width: 54, height: 30, borderRadius: 999, border: 'none', cursor: 'pointer', position: 'relative', flexShrink: 0, background: on ? '#2E7D32' : '#9CA3AF', transition: 'background 0.2s' }}
      >
        <span style={{ position: 'absolute', top: 3, left: on ? 27 : 3, width: 24, height: 24, borderRadius: '50%', background: '#fff', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.3)' }} />
      </button>
    </div>
  )
}
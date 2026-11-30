'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export function useHandover(orderId) {
  const [state, setState] = useState(undefined)
  const [urls, setUrls] = useState({})
  const lastKey = useRef('')

  async function load() {
    const { data } = await supabase.rpc('handover_state', { p_order: orderId })
    setState(data || null)
    const h = data && data.handover
    if (!h) return
    const paths = [h.before_photo, h.package_photo, h.rider_photo].filter(Boolean)
    const key = paths.join('|')
    if (key === lastKey.current) return
    lastKey.current = key
    const out = {}
    for (const p of paths) {
      const { data: signed } = await supabase.storage.from('handover-photos').createSignedUrl(p, 3600)
      if (signed) out[p] = signed.signedUrl
    }
    setUrls(out)
  }

  useEffect(() => {
    if (!orderId) return
    load()
    const timer = setInterval(load, 20000)
    return () => clearInterval(timer)
  }, [orderId])

  return { state, urls, reload: load }
}

export const when = (t) => (t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')

export function Photos({ h, urls }) {
  const items = [
    ['Before packing', h.before_photo],
    ['Packed package', h.package_photo],
    ['Rider: problem photo', h.rider_photo]
  ].filter((x) => x[1])
  if (items.length === 0) return null
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '8px 0' }}>
      {items.map(([label, path]) => (
        <div key={path} style={{ width: 110 }}>
          {urls[path] ? (
            <a href={urls[path]} target="_blank" rel="noopener noreferrer">
              <img src={urls[path]} alt={label} style={{ width: 110, height: 110, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--border)' }} />
            </a>
          ) : (
            <div style={{ width: 110, height: 110, borderRadius: 10, background: 'var(--tint)' }} />
          )}
          <div className="text-muted" style={{ fontSize: 11 }}>{label}</div>
        </div>
      ))}
    </div>
  )
}

export default function HandoverEvidence({ orderId }) {
  const { state, urls, reload } = useHandover(orderId)
  const [busy, setBusy] = useState(false)
  if (!state || !state.handover) {
    if (!state || !state.is_admin || !state.required) return null
    return null
  }
  const h = state.handover

  async function waive() {
    if (!window.confirm('Approve this pickup without photos?')) return
    setBusy(true)
    await supabase.rpc('admin_waive_handover', { p_order: orderId })
    setBusy(false)
    reload()
  }

  return (
    <div className="card" style={{ padding: 12, marginTop: 10, fontSize: 13.5 }}>
      <strong style={{ color: 'var(--ink)' }}>📸 Pickup evidence</strong>
      <Photos h={h} urls={urls} />
      <div className="text-muted" style={{ lineHeight: 1.6 }}>
        {h.photos_uploaded_at && <div>Photos uploaded: {when(h.photos_uploaded_at)}</div>}
        {h.status === 'accepted' && <div style={{ color: 'var(--success)' }}>✅ Rider accepted the package: {when(h.rider_accepted_at)}{h.rider_note ? ' (' + h.rider_note + ')' : ''}</div>}
        {h.status === 'rejected' && <div style={{ color: 'var(--danger)' }}>⚠️ Rider reported a problem {when(h.rejected_at)}: {h.rider_note}</div>}
        {h.status === 'awaiting_rider' && <div>Waiting for the rider to inspect and accept.</div>}
      </div>
      {state.is_admin && h.status !== 'accepted' && (
        <button className="btn btn-secondary" style={{ marginTop: 8, padding: '5px 12px', fontSize: 12 }} onClick={waive} disabled={busy}>Admin: approve without photos</button>
      )}
    </div>
  )
}
'use client'
import { useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import CameraShot from '../CameraShot'
import { useHandover, Photos, when } from '../HandoverEvidence'

export default function HandoverUpload({ orderId }) {
  const { state, urls, reload } = useHandover(orderId)
  const [shots, setShots] = useState({ before: null, pack: null })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  if (!state || !state.required || !state.ready) return null
  const h = state.handover
  const status = h ? h.status : 'awaiting_photos'
  const stamp = 'DUZA order #' + orderId

  function take(kind, blob) {
    setShots((s) => ({ ...s, [kind]: { blob, url: URL.createObjectURL(blob) } }))
  }

  async function submit() {
    setBusy(true)
    setMsg('')
    try {
      const { data: u } = await supabase.auth.getUser()
      const base = u.user.id + '/' + state.delivery_id + '/'
      const up = async (blob, name) => {
        const path = base + name + '-' + Date.now() + '.jpg'
        const { error } = await supabase.storage.from('handover-photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false })
        if (error) throw error
        return path
      }
      const before = await up(shots.before.blob, 'before')
      const pack = await up(shots.pack.blob, 'package')
      const { error } = await supabase.rpc('vendor_submit_handover', { p_order: orderId, p_before: before, p_package: pack })
      if (error) throw error
      setShots({ before: null, pack: null })
      await reload()
    } catch (e) {
      setMsg(e.message || 'Could not send the photos. Please try again.')
    }
    setBusy(false)
  }

  return (
    <div className="card" style={{ padding: 12, marginTop: 10, borderLeft: '4px solid #D4AF37' }}>
      <strong style={{ color: 'var(--ink)' }}>📸 Handover photos</strong>

      {status === 'awaiting_rider' && h && (
        <>
          <p className="text-muted" style={{ fontSize: 13, margin: '6px 0 0' }}>Photos sent {when(h.photos_uploaded_at)}. Waiting for the rider to inspect and accept the package.</p>
          <Photos h={h} urls={urls} />
        </>
      )}
      {status === 'accepted' && h && (
        <>
          <p style={{ fontSize: 13, margin: '6px 0 0', color: 'var(--success)' }}>✅ The rider accepted the package {when(h.rider_accepted_at)}.</p>
          <Photos h={h} urls={urls} />
        </>
      )}

      {(status === 'awaiting_photos' || status === 'rejected') && (
        <>
          {status === 'rejected' && h && (
            <div style={{ background: '#fee2e2', color: '#991b1b', borderRadius: 10, padding: 10, margin: '8px 0', fontSize: 13 }}>
              The rider reported a problem: {h.rider_note}. Please fix it, then take new photos.
              <Photos h={{ rider_photo: h.rider_photo }} urls={urls} />
            </div>
          )}
          <p className="text-muted" style={{ fontSize: 13, margin: '6px 0 10px' }}>
            The rider can't collect this order until you take these two photos with your camera. Take them just before you hand the package over.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <CameraShot label="1. Product before packing" stamp={stamp} preview={shots.before && shots.before.url} onCapture={(b) => take('before', b)} disabled={busy} />
            <CameraShot label="2. Packed package" stamp={stamp} preview={shots.pack && shots.pack.url} onCapture={(b) => take('pack', b)} disabled={busy} />
          </div>
          <button className="btn" style={{ width: '100%', marginTop: 10 }} onClick={submit} disabled={busy || !shots.before || !shots.pack}>
            {busy ? 'Sending...' : 'Send photos to the rider'}
          </button>
        </>
      )}
      {msg && <p style={{ color: 'var(--danger)', fontSize: 13, margin: '8px 0 0' }}>{msg}</p>}
    </div>
  )
}
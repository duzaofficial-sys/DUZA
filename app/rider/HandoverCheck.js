'use client'
import { useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import CameraShot from '../CameraShot'
import { useHandover, Photos, when } from '../HandoverEvidence'

export default function HandoverCheck({ delivery, onChanged }) {
  const { state, urls, reload } = useHandover(delivery.order_id)
  const [reporting, setReporting] = useState(false)
  const [note, setNote] = useState('')
  const [shot, setShot] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  if (!state || !state.required) return null
  const h = state.handover
  const status = h ? h.status : 'awaiting_photos'

  async function decide(accept) {
    setBusy(true)
    setMsg('')
    try {
      let photoPath = null
      if (!accept && shot) {
        const { data: u } = await supabase.auth.getUser()
        photoPath = u.user.id + '/' + delivery.id + '/problem-' + Date.now() + '.jpg'
        const { error: upError } = await supabase.storage.from('handover-photos').upload(photoPath, shot.blob, { contentType: 'image/jpeg', upsert: false })
        if (upError) throw upError
      }
      const { error } = await supabase.rpc('rider_handover_decision', { p_order: delivery.order_id, p_accept: accept, p_note: accept ? null : note, p_photo: photoPath })
      if (error) throw error
      setReporting(false)
      setNote('')
      setShot(null)
      await reload()
      if (onChanged) onChanged()
    } catch (e) {
      setMsg(e.message || 'Something went wrong. Please try again.')
    }
    setBusy(false)
  }

  return (
    <div style={{ background: 'var(--tint)', borderRadius: 10, padding: 12, marginTop: 12, fontSize: 14 }}>
      <strong>📸 Check the package before you take it</strong>

      {(status === 'awaiting_photos' || !h) && (
        <p className="text-muted" style={{ margin: '6px 0 0' }}>The shop has not uploaded the package photos yet. You can't pick this up until they do.</p>
      )}

      {status === 'awaiting_rider' && h && (
        <>
          <Photos h={h} urls={urls} />
          <p className="text-muted" style={{ fontSize: 13, margin: '0 0 8px' }}>Photos sent {when(h.photos_uploaded_at)}. Check that the package in your hands matches the photos, and that nothing is damaged.</p>
          {!reporting ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn" style={{ flex: 1 }} onClick={() => decide(true)} disabled={busy}>✅ Package is fine, accept it</button>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setReporting(true)} disabled={busy}>⚠️ Report a problem</button>
            </div>
          ) : (
            <>
              <textarea className="input" rows={3} placeholder="What is wrong? (for example: box is torn, item looks different)" value={note} onChange={(e) => setNote(e.target.value)} />
              <CameraShot label="Photo of the problem (optional)" stamp={'DUZA order #' + delivery.order_id} preview={shot && shot.url} onCapture={(b) => setShot({ blob: b, url: URL.createObjectURL(b) })} disabled={busy} />
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button className="btn" onClick={() => decide(false)} disabled={busy || note.trim().length < 5}>Send report to the shop</button>
                <button className="btn btn-secondary" onClick={() => setReporting(false)} disabled={busy}>Cancel</button>
              </div>
            </>
          )}
        </>
      )}

      {status === 'accepted' && h && (
        <>
          <Photos h={h} urls={urls} />
          <p style={{ margin: 0, color: 'var(--success)' }}>✅ You accepted this package {when(h.rider_accepted_at)}. You can pick it up now.</p>
        </>
      )}
      {status === 'rejected' && h && (
        <p style={{ margin: '6px 0 0', color: 'var(--danger)' }}>You reported a problem {when(h.rejected_at)}. We told the shop to fix it and upload new photos.</p>
      )}
      {msg && <p style={{ color: 'var(--danger)', fontSize: 13, margin: '8px 0 0' }}>{msg}</p>}
    </div>
  )
}
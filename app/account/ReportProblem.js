'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'
import ReportThread from '../ReportThread'

const reasons = [
  { value: 'wrong_item', label: 'I received the wrong item' },
  { value: 'damaged', label: 'The item is damaged' },
  { value: 'not_delivered', label: 'My order did not arrive' },
  { value: 'not_as_described', label: 'The item is not as described' },
  { value: 'changed_mind', label: 'I changed my mind' },
  { value: 'other', label: 'Something else' }
]

const decisionText = {
  full_refund: 'DUZA decided: full refund (item and delivery).',
  partial_refund: 'DUZA decided: refund of the item cost only.',
  rejected: 'DUZA reviewed this and did not approve a refund.'
}

export default function ReportProblem({ order, userId }) {
  const [report, setReport] = useState(null)
  const [checking, setChecking] = useState(true)
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('wrong_item')
  const [message, setMessage] = useState('')
  const [files, setFiles] = useState([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    loadReport()
  }, [order.id])

  async function loadReport() {
    const { data } = await supabase
      .from('order_reports')
      .select('*')
      .eq('order_id', order.id)
      .maybeSingle()
    setReport(data)
    setChecking(false)
  }

  function pickFiles(e) {
    const picked = Array.from(e.target.files || [])
    if (picked.length > 3) { setError('You can add up to 3 photos.'); return }
    if (picked.some((f) => !f.type.startsWith('image/'))) { setError('Please choose photos only.'); return }
    if (picked.some((f) => f.size > 5 * 1024 * 1024)) { setError('Each photo must be under 5MB.'); return }
    setError('')
    setFiles(picked)
  }

  async function submit() {
    if (message.trim().length < 10) {
      setError('Please describe the problem in a few words.')
      return
    }
    setSending(true)
    setError('')

    // 1. Create the report
    const { data: created, error: reportError } = await supabase
      .from('order_reports')
      .insert({ order_id: order.id, customer_id: userId, vendor_id: order.vendor_id, reason })
      .select()
      .single()
    if (reportError) {
      setSending(false)
      setError('Could not send your report. Please try again.')
      return
    }

    // 2. Upload the photos
    const urls = []
    for (const file of files) {
      const ext = file.name.split('.').pop()
      const path = created.id + '/' + crypto.randomUUID() + '.' + ext
      const { error: uploadError } = await supabase.storage.from('report-photos').upload(path, file)
      if (!uploadError) {
        const { data } = supabase.storage.from('report-photos').getPublicUrl(path)
        urls.push(data.publicUrl)
      }
    }

    // 3. Save your message as the first message in the thread
    const { error: msgError } = await supabase.from('report_messages').insert({
      report_id: created.id,
      sender_id: userId,
      sender_role: 'customer',
      message: message.trim(),
      photo_urls: urls
    })

    setSending(false)
    if (msgError) {
      setError('Your report was created but the message did not save. Please contact Help.')
    }
    setOpen(false)
    setMessage('')
    setFiles([])
    await loadReport()
  }

  if (checking) return null

  // Already reported: show its status instead of the button
  if (report) {
    return (
      <div style={{ marginTop: 14 }}>
        <div style={{ background: 'var(--tint)', borderRadius: 10, padding: 12, fontSize: 14 }}>
          ⚠️ You reported a problem on this order.{' '}
          {report.status === 'resolved'
            ? decisionText[report.admin_decision] || 'This report is resolved.'
            : 'The shop and DUZA have been told, and we are looking into it.'}
        </div>
        <ReportThread report={report} role="customer" userId={userId} onChange={loadReport} />
      </div>
    )
  }

  return (
    <div style={{ marginTop: 14 }}>
      {!open && (
        <button className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: 14 }} onClick={() => setOpen(true)}>
          ⚠️ Report a problem
        </button>
      )}
      {open && (
        <div className="card" style={{ marginTop: 8 }}>
          <strong style={{ color: 'var(--ink)' }}>Report a problem with order #{order.id}</strong>
          <select className="input" style={{ marginTop: 10 }} value={reason} onChange={(e) => setReason(e.target.value)}>
            {reasons.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
          <textarea
            className="input"
            rows={4}
            placeholder="Tell us what went wrong..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <p className="text-muted" style={{ fontSize: 13, margin: '0 0 6px' }}>Add up to 3 photos (optional):</p>
          <input type="file" accept="image/*" multiple onChange={pickFiles} />
          {error && <p style={{ color: '#b91c1c', fontSize: 13, marginTop: 8 }}>{error}</p>}
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button className="btn" style={{ padding: '8px 16px', fontSize: 14 }} onClick={submit} disabled={sending}>
              {sending ? 'Sending...' : 'Send report'}
            </button>
            <button className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: 14 }} onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
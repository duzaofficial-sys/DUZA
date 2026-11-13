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
  full_refund: 'DUZA decided: refund of the product and delivery.',
  partial_refund: 'DUZA decided: refund of the product.',
  rejected: 'DUZA reviewed this and did not approve a refund.'
}

export default function ReportProblem({ order, userId }) {
  const [reports, setReports] = useState([])
  const [items, setItems] = useState([])
  const [checking, setChecking] = useState(true)
  const [open, setOpen] = useState(false)
  const [openThread, setOpenThread] = useState(null)
  const [target, setTarget] = useState('')
  const [reason, setReason] = useState('wrong_item')
  const [message, setMessage] = useState('')
  const [wantsRefund, setWantsRefund] = useState(false)
  const [files, setFiles] = useState([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    load()
  }, [order.id])

  async function load() {
    const { data: rows } = await supabase
      .from('order_reports')
      .select('*')
      .eq('order_id', order.id)
      .order('created_at', { ascending: true })
    setReports(rows || [])
    const { data: its } = await supabase
      .from('order_items')
      .select('id, quantity, price_at_purchase, variant_label, products(name)')
      .eq('order_id', order.id)
    setItems(its || [])
    setChecking(false)
  }

  const itemName = (id) => {
    const it = items.find((x) => x.id === id)
    return it ? ((it.products && it.products.name) || 'Product') + (it.variant_label ? ' (' + it.variant_label + ')' : '') : 'Product'
  }
  const options = [
    ...items.filter((it) => !reports.some((r) => r.order_item_id === it.id)).map((it) => ({ value: String(it.id), label: itemName(it.id) })),
    ...(reports.some((r) => !r.order_item_id) ? [] : [{ value: 'order', label: 'The whole order' }])
  ]
  const canRefund = order.status === 'completed'

  function pickFiles(e) {
    const picked = Array.from(e.target.files || [])
    if (picked.length > 3) { setError('You can add up to 3 photos.'); return }
    if (picked.some((f) => !f.type.startsWith('image/'))) { setError('Please choose photos only.'); return }
    if (picked.some((f) => f.size > 5 * 1024 * 1024)) { setError('Each photo must be under 5MB.'); return }
    setError('')
    setFiles(picked)
  }

  function openForm() {
    setTarget(options.length ? options[0].value : '')
    setWantsRefund(false)
    setOpen(true)
  }

  async function submit() {
    if (!target) { setError('Choose what the problem is about.'); return }
    if (message.trim().length < 10) {
      setError('Please describe the problem in a few words.')
      return
    }
    setSending(true)
    setError('')

    const { data: reportId, error: reportError } = await supabase.rpc('create_report', {
      p_order: order.id,
      p_item: target === 'order' ? null : Number(target),
      p_reason: reason,
      p_wants_refund: wantsRefund
    })
    if (reportError || !reportId) {
      setSending(false)
      setError((reportError && reportError.message) || 'Could not send your report. Please try again.')
      return
    }

    const urls = []
    for (const file of files) {
      const ext = file.name.split('.').pop()
      const path = reportId + '/' + crypto.randomUUID() + '.' + ext
      const { error: uploadError } = await supabase.storage.from('report-photos').upload(path, file)
      if (!uploadError) {
        const { data } = supabase.storage.from('report-photos').getPublicUrl(path)
        urls.push(data.publicUrl)
      }
    }

    const { error: msgError } = await supabase.from('report_messages').insert({
      report_id: reportId,
      sender_id: userId,
      sender_role: 'customer',
      message: message.trim(),
      photo_urls: urls
    })

    setSending(false)
    if (msgError) setError('Your report was created but the message did not save. Please contact Help.')
    setOpen(false)
    setMessage('')
    setFiles([])
    await load()
    setOpenThread(reportId)
  }

  if (checking) return null

  return (
    <div style={{ marginTop: 14 }}>
      {reports.map((report) => (
        <div key={report.id} style={{ marginBottom: 10 }}>
          <div
            onClick={() => setOpenThread(openThread === report.id ? null : report.id)}
            style={{ background: 'var(--tint)', borderRadius: 10, padding: 12, fontSize: 14, cursor: 'pointer' }}
          >
            ⚠️ <strong>{report.order_item_id ? itemName(report.order_item_id) : 'Whole order'}</strong>
            {report.wants_refund ? ' · refund requested' : ''}
            <br />
            {report.status === 'resolved'
              ? (decisionText[report.admin_decision] || 'This report is resolved.') +
                (report.refund_amount ? ' ₦' + Number(report.refund_amount).toLocaleString() + ' refunded.' : '')
              : 'The shop and DUZA have been told, and we are looking into it.'}
          </div>
          {openThread === report.id && <ReportThread report={report} role="customer" userId={userId} onChange={load} />}
        </div>
      ))}

      {!open && options.length > 0 && (
        <button className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: 14 }} onClick={openForm}>
          ⚠️ Report a problem
        </button>
      )}

      {open && (
        <div className="card" style={{ marginTop: 8 }}>
          <strong style={{ color: 'var(--ink)' }}>Report a problem with order #{order.id}</strong>
          <label style={{ fontSize: 13, fontWeight: 600, display: 'block', margin: '10px 0 4px' }}>What is it about?</label>
          <select className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
            {reasons.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <textarea className="input" rows={4} placeholder="Tell us what went wrong..." value={message} onChange={(e) => setMessage(e.target.value)} />
          <p className="text-muted" style={{ fontSize: 13, margin: '0 0 6px' }}>Add up to 3 photos (optional, but they help):</p>
          <input type="file" accept="image/*" multiple onChange={pickFiles} />
          {canRefund ? (
            <label style={{ display: 'block', fontSize: 14, margin: '12px 0 0' }}>
              <input type="checkbox" checked={wantsRefund} onChange={(e) => setWantsRefund(e.target.checked)} /> I would like a refund for this
            </label>
          ) : (
            <p className="text-muted" style={{ fontSize: 12, margin: '12px 0 0' }}>
              You can ask for a refund once your order has been delivered.
            </p>
          )}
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
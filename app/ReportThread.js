'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'

const roleLabel = { customer: 'Customer', vendor: 'Shop', admin: 'DUZA' }

const reasonLabel = {
  wrong_item: 'Wrong item received',
  damaged: 'Item is damaged',
  not_delivered: 'Order did not arrive',
  not_as_described: 'Not as described',
  changed_mind: 'Changed their mind',
  other: 'Something else'
}

const decisionLabel = {
  full_refund: 'Full refund (item and delivery)',
  partial_refund: 'Partial refund (item cost only)',
  rejected: 'No refund'
}

export default function ReportThread({ report, role, userId, onChange }) {
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [files, setFiles] = useState([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [decision, setDecision] = useState(report.admin_decision || 'full_refund')
  const [note, setNote] = useState(report.admin_note || '')
  const [saving, setSaving] = useState(false)
  const resolved = report.status === 'resolved'

  useEffect(() => {
    loadMessages()
  }, [report.id])

  async function loadMessages() {
    const { data } = await supabase
      .from('report_messages')
      .select('*')
      .eq('report_id', report.id)
      .order('created_at', { ascending: true })
    setMessages(data || [])
  }

  function pickFiles(e) {
    const picked = Array.from(e.target.files || [])
    if (picked.length > 3) { setError('You can add up to 3 photos.'); return }
    if (picked.some((f) => !f.type.startsWith('image/'))) { setError('Please choose photos only.'); return }
    if (picked.some((f) => f.size > 5 * 1024 * 1024)) { setError('Each photo must be under 5MB.'); return }
    setError('')
    setFiles(picked)
  }

  async function send() {
    if (text.trim().length < 2) { setError('Please type a message.'); return }
    setSending(true)
    setError('')

    const urls = []
    for (const file of files) {
      const ext = file.name.split('.').pop()
      const path = report.id + '/' + crypto.randomUUID() + '.' + ext
      const { error: uploadError } = await supabase.storage.from('report-photos').upload(path, file)
      if (!uploadError) {
        const { data } = supabase.storage.from('report-photos').getPublicUrl(path)
        urls.push(data.publicUrl)
      }
    }

    const { error: msgError } = await supabase.from('report_messages').insert({
      report_id: report.id,
      sender_id: userId,
      sender_role: role,
      message: text.trim(),
      photo_urls: urls
    })
    setSending(false)
    if (msgError) { setError('Could not send. Please try again.'); return }
    setText('')
    setFiles([])
    await loadMessages()
    onChange?.()
  }

  async function saveDecision() {
    const sure = confirm('Save this decision: ' + decisionLabel[decision] + '? This closes the report.')
    if (!sure) return
    setSaving(true)
    const { data, error: decisionError } = await supabase
      .from('order_reports')
      .update({
        admin_decision: decision,
        admin_note: note.trim() || null,
        status: 'resolved',
        decided_at: new Date().toISOString()
      })
      .eq('id', report.id)
      .select()
    setSaving(false)
    if (decisionError || !data || data.length === 0) {
      alert('Could not save. Make sure you are logged in with two-step login.')
      return
    }
    onChange?.()
  }

  return (
    <div className="card" style={{ marginTop: 10 }}>
      <strong style={{ color: 'var(--ink)' }}>
        Problem report: {reasonLabel[report.reason] || report.reason}
      </strong>

      <div style={{ marginTop: 12 }}>
        {messages.map((m) => (
          <div
            key={m.id}
            style={{
              background: m.sender_role === role ? 'var(--tint)' : '#f8fafc',
              borderRadius: 10,
              padding: 10,
              marginBottom: 8,
              fontSize: 14
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink)', marginBottom: 4 }}>
              {roleLabel[m.sender_role]} · {new Date(m.created_at).toLocaleString()}
            </div>
            <div style={{ whiteSpace: 'pre-wrap' }}>{m.message}</div>
            {m.photo_urls?.length > 0 && (
              <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                {m.photo_urls.map((url) => (
                  <a key={url} href={url} target="_blank" rel="noreferrer">
                    <img src={url} alt="Report photo" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 8 }} />
                  </a>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {resolved ? (
        <div style={{ background: 'var(--tint)', borderRadius: 10, padding: 10, fontSize: 14 }}>
          ✅ Resolved: <strong>{decisionLabel[report.admin_decision]}</strong>
          {report.admin_note ? <div style={{ marginTop: 4 }}>Note from DUZA: {report.admin_note}</div> : null}
        </div>
      ) : (
        <>
          <textarea
            className="input"
            rows={3}
            placeholder="Write a reply..."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <input type="file" accept="image/*" multiple onChange={pickFiles} />
          {error && <p style={{ color: '#b91c1c', fontSize: 13, marginTop: 8 }}>{error}</p>}
          <div style={{ marginTop: 10 }}>
            <button className="btn" style={{ padding: '8px 16px', fontSize: 14 }} onClick={send} disabled={sending}>
              {sending ? 'Sending...' : 'Send reply'}
            </button>
          </div>

          {role === 'admin' && (
            <div style={{ borderTop: '1px solid #e2e8f0', marginTop: 16, paddingTop: 14 }}>
              <strong style={{ color: 'var(--ink)' }}>Admin decision</strong>
              <select className="input" style={{ marginTop: 8 }} value={decision} onChange={(e) => setDecision(e.target.value)}>
                <option value="full_refund">Full refund (vendor's fault: item and delivery)</option>
                <option value="partial_refund">Partial refund (buyer remorse: item cost only)</option>
                <option value="rejected">No refund</option>
              </select>
              <textarea
                className="input"
                rows={2}
                placeholder="Note to the customer and shop (optional)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <button className="btn" style={{ padding: '8px 16px', fontSize: 14 }} onClick={saveDecision} disabled={saving}>
                {saving ? 'Saving...' : 'Save decision and close report'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
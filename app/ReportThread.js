'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'
import HandoverEvidence from './HandoverEvidence'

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
  full_refund: 'Refund of the product and delivery',
  partial_refund: 'Refund of the product',
  rejected: 'No refund'
}

function money(v) {
  return '₦' + Number(v || 0).toLocaleString()
}

export default function ReportThread({ report, role, userId, onChange }) {
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [files, setFiles] = useState([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [item, setItem] = useState(null)
  const [cash, setCash] = useState(null)
  const [decision, setDecision] = useState(report.admin_decision || (report.wants_refund ? 'partial_refund' : 'rejected'))
  const [amount, setAmount] = useState('')
  const [shopShare, setShopShare] = useState('')
  const [note, setNote] = useState(report.admin_note || '')
  const [selfRefunded, setSelfRefunded] = useState(false)
  const [manualRef, setManualRef] = useState('')
  const [saving, setSaving] = useState(false)
  const [decisionError, setDecisionError] = useState('')
  const resolved = report.status === 'resolved'

  useEffect(() => {
    loadMessages()
    loadItem()
  }, [report.id])

  useEffect(() => {
    if (role === 'admin' && !resolved) {
      supabase.rpc('admin_report_money', { p_report: report.id }).then(({ data }) => setCash(data || null))
    }
  }, [report.id])

  // Suggest amounts when the admin changes the decision
  useEffect(() => {
    if (!cash) return
    if (decision === 'rejected') {
      setAmount('')
      setShopShare('')
      return
    }
    const base = Number(cash.item_amount || 0)
    setAmount(String(decision === 'full_refund' ? base + Number(cash.delivery_paid || 0) : base))
    setShopShare(String(base))
  }, [decision, cash])

  async function loadMessages() {
    const { data } = await supabase
      .from('report_messages')
      .select('*')
      .eq('report_id', report.id)
      .order('created_at', { ascending: true })
    setMessages(data || [])
  }

  async function loadItem() {
    if (!report.order_item_id) return
    const { data } = await supabase
      .from('order_items')
      .select('quantity, price_at_purchase, variant_label, products(name)')
      .eq('id', report.order_item_id)
      .maybeSingle()
    setItem(data || null)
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
    setDecisionError('')
    const refunding = decision !== 'rejected'
    if (refunding && !(Number(amount) > 0)) {
      setDecisionError('Enter the refund amount.')
      return
    }
    if (refunding && selfRefunded && manualRef.trim().length < 3) {
      setDecisionError('Enter the reference of the refund you sent.')
      return
    }
    const summary = refunding
      ? (selfRefunded ? 'Record a refund of ' : 'Send a refund of ') + money(amount) + ' to the customer, taking ' + money(shopShare || 0) + ' from the shop?'
      : 'Close this report with no refund?'
    if (!confirm(summary)) return

    setSaving(true)
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const res = await fetch('/api/admin/reports/decide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({
        reportId: report.id,
        decision,
        amount: Number(amount || 0),
        vendorShare: Number(shopShare || 0),
        note,
        manualReference: selfRefunded ? manualRef.trim() : ''
      })
    })
    const result = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok || result.error) {
      setDecisionError(result.error || 'Could not save. Make sure you are logged in with two-step login.')
      return
    }
    onChange?.()
  }

  return (
    <div className="card" style={{ marginTop: 10 }}>
      <strong style={{ color: 'var(--ink)' }}>
        Problem report: {reasonLabel[report.reason] || report.reason}
      </strong>
      <p className="text-muted" style={{ fontSize: 13, margin: '4px 0 0' }}>
        {report.order_item_id
          ? 'Product: ' + (item && item.products ? item.products.name : '...') + (item && item.variant_label ? ' (' + item.variant_label + ')' : '')
          : 'About the whole order'}
        {report.wants_refund && <span className="badge badge-orange" style={{ marginLeft: 8 }}>Customer asked for a refund</span>}
      </p>

      <div style={{ marginTop: 12 }}>
        {messages.map((m) => (
          <div
            key={m.id}
            style={{ background: m.sender_role === role ? 'var(--tint)' : '#f8fafc', borderRadius: 10, padding: 10, marginBottom: 8, fontSize: 14 }}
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
          {report.refund_amount ? <div style={{ marginTop: 4 }}>Refunded: {money(report.refund_amount)}</div> : null}
          {report.admin_note ? <div style={{ marginTop: 4 }}>Note from DUZA: {report.admin_note}</div> : null}
        </div>
      ) : (
        <>
          <textarea className="input" rows={3} placeholder="Write a reply..." value={text} onChange={(e) => setText(e.target.value)} />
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
              {cash && (
                <p className="text-muted" style={{ fontSize: 13, margin: '6px 0 0' }}>
                  Product {money(cash.item_amount)} · delivery paid {money(cash.delivery_paid)} · customer paid {money(cash.customer_paid)} · already refunded {money(cash.refunded_so_far)} · paid out to the shop {money(cash.paid_out_to_shop)}
                  {!cash.tracked && ' · This order has no money record (it was paid before the new system), so use "I refunded it myself".'}
                </p>
              )}
              <select className="input" style={{ marginTop: 8 }} value={decision} onChange={(e) => setDecision(e.target.value)}>
                <option value="partial_refund">Refund the product</option>
                <option value="full_refund">Refund the product and the delivery</option>
                <option value="rejected">No refund</option>
              </select>
              {decision !== 'rejected' && (
                <>
                  <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Refund to the customer (₦)</label>
                  <input className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
                  <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Taken from the shop (₦). Use 0 if it was DUZA's fault.</label>
                  <input className="input" type="number" value={shopShare} onChange={(e) => setShopShare(e.target.value)} />
                  <label style={{ display: 'block', fontSize: 14, marginBottom: 8 }}>
                    <input type="checkbox" checked={selfRefunded} onChange={(e) => setSelfRefunded(e.target.checked)} /> I refunded it myself
                  </label>
                  {selfRefunded && (
                    <input className="input" placeholder="Reference of the refund you sent" value={manualRef} onChange={(e) => setManualRef(e.target.value)} />
                  )}
                </>
              )}
              <textarea className="input" rows={2} placeholder="Note to the customer and shop (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
              {decisionError && <p style={{ color: '#b91c1c', fontSize: 13, margin: '0 0 8px' }}>{decisionError}</p>}
              <button className="btn" style={{ padding: '8px 16px', fontSize: 14 }} onClick={saveDecision} disabled={saving}>
                {saving ? 'Saving...' : decision === 'rejected' ? 'Close report, no refund' : selfRefunded ? 'Record refund and close report' : 'Send refund and close report'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
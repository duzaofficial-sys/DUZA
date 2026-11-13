'use client'
import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { supabase } from '../../../lib/supabaseClient'
import { company } from '../../legal/company'

function money(v) {
  return '₦' + Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })
}

export default function PayoutSlip() {
  const params = useParams()
  const [slip, setSlip] = useState(null)
  const [bankName, setBankName] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) {
        sessionStorage.setItem('afterLogin', window.location.pathname)
        window.location.href = '/login'
        return
      }
      const { data, error: err } = await supabase.rpc('payout_slip', { p_payout: Number(params.id) })
      if (err || !data) {
        setError('This slip could not be found, or it is not yours to see.')
        return
      }
      setSlip(data)
      try {
        const { data: sessionData } = await supabase.auth.getSession()
        const res = await fetch('/api/banks', { headers: { Authorization: 'Bearer ' + sessionData?.session?.access_token } })
        const result = await res.json().catch(() => ({}))
        const match = (result.banks || []).find((b) => b.code === (data.bank && data.bank.bank_code))
        if (match) setBankName(match.name)
      } catch (e) {}
    }
    if (params.id) load()
  }, [params.id])

  if (error) return <p style={{ textAlign: 'center', marginTop: 60, color: 'var(--danger)' }}>{error}</p>
  if (!slip) return <p className="text-muted" style={{ textAlign: 'center', marginTop: 60 }}>Loading slip...</p>

  const bank = slip.bank || {}
  const row = { display: 'flex', justifyContent: 'space-between', gap: 12, padding: '6px 0', fontSize: 14 }

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', padding: '24px 16px 60px' }}>
      <style>{`
        @media print {
          .topbar, header, nav, footer, .no-print, .acct-sidebar { display: none !important; }
          body { background: #fff !important; }
          .slip-paper { box-shadow: none !important; border: none !important; }
        }
      `}</style>

      <div className="no-print" style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        <button className="btn" style={{ padding: '8px 16px', fontSize: 14 }} onClick={() => window.print()}>🖨️ Print or save as PDF</button>
        <button className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: 14 }} onClick={() => history.back()}>Back</button>
      </div>

      <div className="slip-paper card" style={{ padding: 28, borderTop: '6px solid #d4a62a' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
          <div>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--ink)' }}>{company.legalName || company.name}</div>
            <div className="text-muted" style={{ fontSize: 13 }}>Payment slip</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 800, color: 'var(--ink)' }}>{slip.slip_no}</div>
            <div className="text-muted" style={{ fontSize: 13 }}>{slip.paid_on ? new Date(slip.paid_on).toLocaleDateString() : ''}</div>
          </div>
        </div>

        <div style={{ background: 'var(--tint)', borderRadius: 12, padding: 16, textAlign: 'center', marginBottom: 18 }}>
          <div className="text-muted" style={{ fontSize: 13 }}>Amount paid to {slip.vendor_name}</div>
          <div style={{ fontSize: 34, fontWeight: 800, color: 'var(--ink)' }}>{money(slip.amount)}</div>
          <div style={{ fontSize: 13, color: slip.status === 'paid' ? 'var(--success)' : '#b45309', fontWeight: 600 }}>
            {slip.status === 'paid' ? '✅ Paid' : slip.status}
          </div>
        </div>

        <div style={row}><span className="text-muted">Shop</span><strong>{slip.vendor_name}</strong></div>
        <div style={row}><span className="text-muted">Paid by</span><strong>Bank transfer</strong></div>
        <div style={row}><span className="text-muted">Bank</span><strong>{bankName || (bank.bank_code ? 'Bank code ' + bank.bank_code : '')}</strong></div>
        <div style={row}><span className="text-muted">Account</span><strong>{bank.account_name ? bank.account_name + ' · ' : ''}ending {bank.account_last4 || '----'}</strong></div>
        <div style={row}><span className="text-muted">Bank reference</span><strong>{slip.reference}</strong></div>

        <h3 style={{ color: 'var(--ink)', margin: '20px 0 6px', fontSize: 16 }}>Orders covered</h3>
        {slip.items.length === 0 && <p className="text-muted" style={{ fontSize: 13 }}>No orders are listed for this payment.</p>}
        {slip.items.map((i) => (
          <div key={i.order_id} style={{ ...row, borderBottom: '1px solid var(--border)' }}>
            <span>Order #{i.order_id} <span className="text-muted">· {new Date(i.order_date).toLocaleDateString()}</span></span>
            <strong>{money(i.amount)}</strong>
          </div>
        ))}

        <div style={{ ...row, marginTop: 6 }}><span className="text-muted">Orders total</span><strong>{money(slip.items_total)}</strong></div>
        {slip.adjustments.map((a, idx) => (
          <div key={idx} style={row}>
            <span className="text-muted">{a.reason}</span>
            <strong style={{ color: Number(a.amount) < 0 ? '#b45309' : 'var(--success)' }}>{(Number(a.amount) < 0 ? '−' : '+') + money(Math.abs(a.amount))}</strong>
          </div>
        ))}
        <div style={{ ...row, borderTop: '2px solid var(--ink)', marginTop: 8, paddingTop: 10, fontSize: 16 }}>
          <strong>Amount transferred</strong><strong>{money(slip.amount)}</strong>
        </div>

        <p className="text-muted" style={{ fontSize: 12, marginTop: 20, lineHeight: 1.6 }}>
          This slip confirms that {company.name} sent the amount above to the bank account shown. Keep it for your records.
          Recorded on {new Date(slip.recorded_at).toLocaleString()}.
        </p>
      </div>
    </div>
  )
}
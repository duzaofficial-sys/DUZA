'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'

function money(value) {
  return '₦' + Number(value || 0).toLocaleString()
}

function whatsappLink(number) {
  let digits = String(number || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('0')) digits = '234' + digits.slice(1)
  return 'https://wa.me/' + digits
}

export default function DeliveryPayouts({ onChange }) {
  const [loading, setLoading] = useState(true)
  const [groups, setGroups] = useState([])
  const [history, setHistory] = useState([])
  const [bankNames, setBankNames] = useState({})
  const [busyId, setBusyId] = useState(null)
  const [copiedId, setCopiedId] = useState(null)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const { data: grants } = await supabase
      .from('free_delivery_grants')
      .select('*')
      .in('status', ['owed', 'paid'])
      .order('id', { ascending: false })
      .limit(500)
    const rows = grants || []

    const vendorIds = [...new Set(rows.map((g) => g.vendor_id))]
    const vendors = {}
    const payouts = {}
    if (vendorIds.length > 0) {
      const { data: vendorRows } = await supabase
        .from('vendors')
        .select('id, name, whatsapp_number')
        .in('id', vendorIds)
      for (const v of vendorRows || []) vendors[v.id] = v
            const { data: privRows } = await supabase
        .from('vendor_private')
        .select('vendor_id, phone')
        .in('vendor_id', vendorIds)
      for (const p of privRows || []) {
        if (vendors[p.vendor_id]) vendors[p.vendor_id].phone = p.phone
      }
      const { data: payoutRows } = await supabase
        .from('vendor_payouts')
        .select('vendor_id, bank_code, account_number')
        .in('vendor_id', vendorIds)
      for (const p of payoutRows || []) payouts[p.vendor_id] = p
    }

    let names = {}
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token
      const res = await fetch('/api/banks', { headers: { Authorization: 'Bearer ' + token } })
      const result = await res.json().catch(() => ({}))
      if (res.ok && result.banks) {
        for (const b of result.banks) names[b.code] = b.name
      }
    } catch (e) {}
    setBankNames(names)

    const byVendor = {}
    for (const g of rows.filter((x) => x.status === 'owed')) {
      if (!byVendor[g.vendor_id]) {
        byVendor[g.vendor_id] = { vendorId: g.vendor_id, total: 0, orders: [], grantIds: [] }
      }
      byVendor[g.vendor_id].total += Number(g.amount)
      byVendor[g.vendor_id].orders.push(g.order_id)
      byVendor[g.vendor_id].grantIds.push(g.id)
    }
    setGroups(
      Object.values(byVendor).map((g) => ({
        ...g,
        vendor: vendors[g.vendorId],
        payout: payouts[g.vendorId]
      }))
    )

    setHistory(
      rows
        .filter((x) => x.status === 'paid')
        .slice(0, 30)
        .map((g) => ({ ...g, vendorName: (vendors[g.vendor_id] && vendors[g.vendor_id].name) || 'Shop #' + g.vendor_id }))
    )
    setLoading(false)
  }

  async function copyDetails(group) {
    const code = group.payout && group.payout.bank_code
    const text =
      (group.vendor ? group.vendor.name : 'Shop') + '\n' +
      (bankNames[code] || code || '') + '\n' +
      (group.payout ? group.payout.account_number : '') + '\n' +
      money(group.total)
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(group.vendorId)
      setTimeout(() => setCopiedId(null), 2000)
    } catch (e) {
      window.prompt('Copy these details:', text)
    }
  }

  async function markPaid(group) {
    const name = group.vendor ? group.vendor.name : 'this shop'
    if (!confirm('Mark ' + money(group.total) + ' as paid to ' + name + '? Only do this after you have sent the money.')) return
    setBusyId(group.vendorId)
    const { data, error } = await supabase
      .from('free_delivery_grants')
      .update({ status: 'paid', paid_at: new Date().toISOString() })
      .in('id', group.grantIds)
      .eq('status', 'owed')
      .select()
    setBusyId(null)
    if (error || !data || data.length === 0) {
      alert('Could not update this. Please try again.')
      return
    }
    await load()
    onChange?.()
  }

  if (loading) return <p className="text-muted">Loading payouts...</p>

  const totalOwed = groups.reduce((sum, g) => sum + g.total, 0)

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Delivery Payouts</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>
        Free delivery orders, where DUZA pays the shop the delivery fee. Send the money, then press Mark as paid.
      </p>

      <div className="card" style={{ borderTop: '5px solid #d4a62a', marginBottom: 20, maxWidth: 360 }}>
        <div className="text-muted" style={{ fontSize: 13 }}>DUZA owes shops right now</div>
        <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--ink)' }}>{money(totalOwed)}</div>
      </div>

      {groups.length === 0 && <p className="text-muted">Nothing owed. All caught up. 🎉</p>}

      {groups.map((g) => {
        const code = g.payout && g.payout.bank_code
        const wa = whatsappLink(g.vendor && (g.vendor.whatsapp_number || g.vendor.phone))
        return (
          <div key={g.vendorId} className="card" style={{ marginBottom: 14, borderLeft: '4px solid #d4a62a' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong style={{ color: 'var(--ink)', fontSize: 16 }}>{g.vendor ? g.vendor.name : 'Shop #' + g.vendorId}</strong>
                <p className="text-muted" style={{ fontSize: 13, margin: '4px 0 0' }}>
                  {g.orders.length} order{g.orders.length === 1 ? '' : 's'}: {g.orders.map((o) => '#' + o).join(', ')}
                </p>
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>{money(g.total)}</div>
            </div>

            <div style={{ background: 'var(--tint)', borderRadius: 8, padding: 10, marginTop: 10, fontSize: 14 }}>
              {g.payout ? (
                <>
                  <strong>Bank:</strong> {bankNames[code] || 'Bank code ' + code}
                  <br />
                  <strong>Account number:</strong> {g.payout.account_number}
                </>
              ) : (
                <span style={{ color: 'var(--danger)' }}>
                  This shop has not saved payment details yet. Ask them to add them in Store Settings.
                </span>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              {g.payout && (
                <button onClick={() => copyDetails(g)} className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 14 }}>
                  {copiedId === g.vendorId ? '✅ Copied' : '📋 Copy details'}
                </button>
              )}
              {wa && (
                <a href={wa} target="_blank" rel="noreferrer" className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 14 }}>
                  💬 WhatsApp the shop
                </a>
              )}
              <button
                onClick={() => markPaid(g)}
                disabled={busyId === g.vendorId}
                className="btn"
                style={{ padding: '8px 14px', fontSize: 14 }}
              >
                {busyId === g.vendorId ? 'Saving...' : 'Mark as paid'}
              </button>
            </div>
          </div>
        )
      })}

      {history.length > 0 && (
        <>
          <h3 style={{ color: 'var(--ink)', margin: '28px 0 10px' }}>Recently paid</h3>
          {history.map((h) => (
            <div key={h.id} className="card" style={{ marginBottom: 8, padding: 12, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <span>
                <strong>{h.vendorName}</strong>
                <span className="text-muted" style={{ fontSize: 13 }}> · order #{h.order_id}</span>
              </span>
              <span style={{ fontSize: 14 }}>
                {money(h.amount)}
                <span className="text-muted" style={{ fontSize: 12 }}>
                  {h.paid_at ? ' · paid ' + new Date(h.paid_at).toLocaleDateString() : ''}
                </span>
              </span>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
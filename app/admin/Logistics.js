'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'
import DeliveryFees from './DeliveryFees'
import HandoverEvidence from '../HandoverEvidence'
function money(v) {
  return '₦' + Number(v || 0).toLocaleString()
}

function fmtTime(t) {
  if (!t) return ''
  const [h, m] = String(t).split(':')
  const hour = Number(h)
  return (hour % 12 === 0 ? 12 : hour % 12) + ':' + m + ' ' + (hour >= 12 ? 'PM' : 'AM')
}

const labels = {
  pending_assignment: 'Needs a rider',
  assigned: 'Rider assigned',
  ready_for_pickup: 'Ready for pickup',
  picked_up: 'On the way',
  delivered: 'Delivered',
  failed: 'Could not deliver',
  cancelled: 'Cancelled'
}

export default function Logistics({ onChange }) {
  const [tab, setTab] = useState('deliveries')
  const [partners, setPartners] = useState([])
  const [riders, setRiders] = useState([])
  const [deliveries, setDeliveries] = useState([])
  const [filter, setFilter] = useState('needs')
  const [loading, setLoading] = useState(true)
  const [pick, setPick] = useState({})
  const [busy, setBusy] = useState(null)
  const [msg, setMsg] = useState('')
  const [pForm, setPForm] = useState({ name: '', contact: '', phone: '', email: '', percent: '', bankName: '', accountNumber: '', accountName: '' }) 
  const [rForm, setRForm] = useState({ partnerId: '', fullName: '', phone: '', email: '', password: '' })

  useEffect(() => {
    load()
    const channel = supabase
      .channel('admin-logistics-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, () => load())
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [])

  async function load() {
    const [p, r, d] = await Promise.all([
      supabase.from('logistics_partners').select('*').order('id'),
      supabase.from('riders').select('*').order('id'),
      supabase.from('deliveries').select('*').order('id', { ascending: false }).limit(200)
    ])
    setPartners(p.data || [])
    setRiders(r.data || [])
    setDeliveries(d.data || [])
    setLoading(false)
  }

  const riderName = (id) => {
    const r = riders.find((x) => x.id === id)
    return r ? r.full_name : ''
  }
  const partnerName = (id) => {
    const p = partners.find((x) => x.id === id)
    return p ? p.name : ''
  }
  const activeRiders = riders.filter((r) => r.active && partners.find((p) => p.id === r.partner_id && p.active))

  async function assign(d) {
    const riderId = Number(pick[d.id])
    if (!riderId) return setMsg('Choose a rider first.')
    setBusy(d.id)
    setMsg('')
    const { error } = await supabase.rpc('admin_assign_delivery', { p_delivery: d.id, p_rider: riderId })
    setBusy(null)
    if (error) return setMsg(error.message)
    await load()
    onChange?.()
  }

  async function confirmManually(d) {
    const reason = prompt('Why are you confirming this delivery yourself? (for example: wrong code locked, customer confirmed by phone)')
    if (reason === null) return
    setBusy(d.id)
    const { error } = await supabase.rpc('admin_confirm_delivery', { p_delivery: d.id, p_reason: reason })
    setBusy(null)
    if (error) return setMsg(error.message)
    await load()
    onChange?.()
  }

  async function addPartner() {
    setMsg('')
    if (!pForm.name.trim()) return setMsg('Enter the company name.')
    const { error } = await supabase.from('logistics_partners').insert({
      name: pForm.name.trim(),
      contact_name: pForm.contact.trim() || null,
      phone: pForm.phone.trim() || null,
      email: pForm.email.trim() || null,
      duza_percent: pForm.percent === '' ? null : Number(pForm.percent),
      bank_name: pForm.bankName.trim() || null,
      account_number: pForm.accountNumber.trim() || null,
      account_name: pForm.accountName.trim() || null,  
    })
    if (error) return setMsg(error.message)
    setPForm({ name: '', contact: '', phone: '', email: '', percent: '', bankName: '', accountNumber: '', accountName: '' })
    load()
  }

  async function addRider() {
    setMsg('')
    setBusy('rider')
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const res = await fetch('/api/admin/riders/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(rForm)
    })
    const result = await res.json().catch(() => ({}))
    setBusy(null)
    if (!res.ok || result.error) return setMsg(result.error || 'Could not add the rider.')
    setMsg('Rider added. Give them their email and password. They log in on the normal login page.')
    setRForm({ partnerId: rForm.partnerId, fullName: '', phone: '', email: '', password: '' })
    load()
  }

  async function toggle(table, row, field) {
    await supabase.from(table).update({ [field]: !row[field] }).eq('id', row.id)
    load()
  }

  const needs = ['pending_assignment', 'failed']
  const active = ['assigned', 'ready_for_pickup', 'picked_up']
  let visible = deliveries
  if (filter === 'needs') visible = deliveries.filter((d) => needs.includes(d.status))
  if (filter === 'active') visible = deliveries.filter((d) => active.includes(d.status))
  if (filter === 'done') visible = deliveries.filter((d) => d.status === 'delivered')

  const owed = {}
  for (const d of deliveries) {
    if (d.status === 'delivered' && d.partner_id) owed[d.partner_id] = (owed[d.partner_id] || 0) + Number(d.rider_amount || 0)
  }

  if (loading) return <p className="text-muted">Loading logistics...</p>

  return (
    <div>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>Logistics</h1>
      <p className="text-muted" style={{ marginBottom: 16 }}>
        Delivery partners, their riders, and every delivery. Turn riders on in Settings ("DUZA riders deliver").
      </p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button className={tab === 'deliveries' ? 'btn' : 'btn btn-secondary'} style={{ padding: '8px 14px', fontSize: 14 }} onClick={() => setTab('deliveries')}>Deliveries</button>
        <button className={tab === 'partners' ? 'btn' : 'btn btn-secondary'} style={{ padding: '8px 14px', fontSize: 14 }} onClick={() => setTab('partners')}>Partners and riders</button>
        <button className={tab === 'fees' ? 'btn' : 'btn btn-secondary'} style={{ padding: '8px 14px', fontSize: 14 }} onClick={() => setTab('fees')}>Delivery fees</button>      
      </div>
      {tab === 'fees' && <DeliveryFees />}
      {msg && <p style={{ fontSize: 14, color: 'var(--danger)', marginBottom: 12 }}>{msg}</p>}

      {tab === 'deliveries' && (
        <>
          <div className="card" style={{ marginBottom: 14 }}>
            <select className="input" style={{ marginBottom: 0, maxWidth: 240 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="needs">Needs a rider ({deliveries.filter((d) => needs.includes(d.status)).length})</option>
              <option value="active">In progress ({deliveries.filter((d) => active.includes(d.status)).length})</option>
              <option value="done">Delivered</option>
              <option value="all">All deliveries</option>
            </select>
          </div>
          {visible.length === 0 && <p className="text-muted">Nothing here.</p>}
          {visible.map((d) => (
            <div key={d.id} className="card" style={{ marginBottom: 12, borderLeft: d.status === 'failed' ? '4px solid #b91c1c' : '4px solid #D4AF37' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <strong style={{ color: 'var(--ink)' }}>Order #{d.order_id}</strong>
                <span className={d.status === 'delivered' ? 'badge badge-green' : 'badge badge-orange'}>{labels[d.status] || d.status}</span>
              </div>
              <HandoverEvidence orderId={d.order_id} />
              <div style={{ fontSize: 14, marginTop: 8, display: 'grid', gap: 3 }}>
                <span><span className="text-muted">Pickup: </span>{d.vendor_name || 'Shop'} · {d.pickup_address || 'no address saved'}{d.vendor_phone ? ' · ' + d.vendor_phone : ''}</span>
                <span><span className="text-muted">Deliver to: </span>{d.customer_name || 'Customer'} · {d.dropoff_address || ''}{d.dropoff_location ? ' · ' + d.dropoff_location : ''}{d.customer_phone ? ' · ' + d.customer_phone : ''}</span>
                {d.rider_id && <span><span className="text-muted">Rider: </span>{riderName(d.rider_id)} ({partnerName(d.partner_id)})</span>}
                {d.eta_from && <span><span className="text-muted">Delivery time: </span>{fmtTime(d.eta_from)}{d.eta_to ? ' to ' + fmtTime(d.eta_to) : ''}</span>}
                <span>
                <span className="text-muted">Rider payment owed by DUZA: </span>{money(d.rider_amount)}
                {Number(d.cash_to_collect) > 0 && <span style={{ color: '#b45309' }}> · Customer pays the rider {money(d.cash_to_collect)} in cash (not owed by DUZA)</span>}
                </span>
                {d.failed_reason && <span style={{ color: '#b45309' }}>Note: {d.failed_reason}</span>}
              </div>
              {['pending_assignment', 'assigned', 'ready_for_pickup', 'failed'].includes(d.status) && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  <select className="input" style={{ marginBottom: 0, width: 240 }} value={pick[d.id] || ''} onChange={(e) => setPick({ ...pick, [d.id]: e.target.value })}>
                    <option value="">{d.rider_id ? 'Change rider...' : 'Choose a rider...'}</option>
                    {activeRiders.map((r) => (
                      <option key={r.id} value={r.id}>{r.full_name} ({partnerName(r.partner_id)}){r.available ? '' : ' · busy'}</option>
                    ))}
                  </select>
                  <button className="btn" style={{ padding: '8px 14px', fontSize: 14 }} disabled={busy === d.id} onClick={() => assign(d)}>
                    {d.rider_id ? 'Reassign' : 'Assign rider'}
                  </button>
                </div>
              )}
              {['ready_for_pickup', 'picked_up', 'failed'].includes(d.status) && (
                <div style={{ marginTop: 8 }}>
                  <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 13 }} disabled={busy === d.id} onClick={() => confirmManually(d)}>
                    Confirm delivery myself
                  </button>
                </div>
              )}
            </div>
          ))}
        </>
      )}

      {tab === 'partners' && (
        <>
          <div className="card" style={{ marginBottom: 16, maxWidth: 520 }}>
            <h3 style={{ color: 'var(--ink)', marginBottom: 10 }}>Add a logistics company</h3>
            <input className="input" placeholder="Company name" value={pForm.name} onChange={(e) => setPForm({ ...pForm, name: e.target.value })} />
            <input className="input" placeholder="Contact person" value={pForm.contact} onChange={(e) => setPForm({ ...pForm, contact: e.target.value })} />
            <input className="input" placeholder="Phone" value={pForm.phone} onChange={(e) => setPForm({ ...pForm, phone: e.target.value })} />
            <input className="input" placeholder="Email" value={pForm.email} onChange={(e) => setPForm({ ...pForm, email: e.target.value })} />
            <input className="input" inputMode="decimal" placeholder="DUZA's share of the delivery fee, % (optional, not used yet)" value={pForm.percent} onChange={(e) => setPForm({ ...pForm, percent: e.target.value.replace(/[^0-9.]/g, '') })} />
            <input className="input" placeholder="Company bank name (for paying them)" value={pForm.bankName} onChange={(e) => setPForm({ ...pForm, bankName: e.target.value })} />
            <input className="input" placeholder="Company account number" value={pForm.accountNumber} onChange={(e) => setPForm({ ...pForm, accountNumber: e.target.value })} />
            <input className="input" placeholder="Account name" value={pForm.accountName} onChange={(e) => setPForm({ ...pForm, accountName: e.target.value })} />  
            <button className="btn" onClick={addPartner}>Add company</button>
          </div>

          {partners.map((p) => (
            <div key={p.id} className="card" style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong style={{ color: 'var(--ink)' }}>{p.name}</strong>
                  <p className="text-muted" style={{ fontSize: 13, margin: '2px 0 0' }}>
                    {[p.contact_name, p.phone, p.email].filter(Boolean).join(' · ')}
                    {p.duza_percent !== null ? ' · DUZA share ' + p.duza_percent + '% (saved, not applied yet)' : ''}
                  </p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 13 }} onClick={() => toggle('logistics_partners', p, 'active')}>
                    {p.active ? 'Deactivate' : 'Activate'}
                  </button>
                  <div className="text-muted" style={{ fontSize: 12, marginTop: 4 }}>Rider payments owed: {money(owed[p.id] || 0)}</div>
                </div>
              </div>
              {riders.filter((r) => r.partner_id === p.id).map((r) => (
                <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, padding: '8px 0', borderTop: '1px solid var(--border)', marginTop: 8, fontSize: 14 }}>
                  <span>
                    🛵 {r.full_name} <span className="text-muted">{[r.phone, r.email].filter(Boolean).join(' · ')}</span>
                    {!r.active && <span className="badge badge-orange" style={{ marginLeft: 6 }}>inactive</span>}
                    {r.active && !r.available && <span className="badge badge-orange" style={{ marginLeft: 6 }}>busy</span>}
                  </span>
                  <span style={{ display: 'flex', gap: 6 }}>
                    <button className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => toggle('riders', r, 'available')}>{r.available ? 'Mark busy' : 'Mark available'}</button>
                    <button className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => toggle('riders', r, 'active')}>{r.active ? 'Deactivate' : 'Activate'}</button>
                  </span>
                </div>
              ))}
            </div>
          ))}

          <div className="card" style={{ maxWidth: 520 }}>
            <h3 style={{ color: 'var(--ink)', marginBottom: 10 }}>Add a rider</h3>
            <select className="input" value={rForm.partnerId} onChange={(e) => setRForm({ ...rForm, partnerId: e.target.value })}>
              <option value="">Which company?</option>
              {partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <input className="input" placeholder="Full name" value={rForm.fullName} onChange={(e) => setRForm({ ...rForm, fullName: e.target.value })} />
            <input className="input" placeholder="Phone" value={rForm.phone} onChange={(e) => setRForm({ ...rForm, phone: e.target.value })} />
            <input className="input" type="email" placeholder="Email (their login)" value={rForm.email} onChange={(e) => setRForm({ ...rForm, email: e.target.value })} />
            <input className="input" type="text" placeholder="Password for them (8+ characters)" value={rForm.password} onChange={(e) => setRForm({ ...rForm, password: e.target.value })} />
            <button className="btn" disabled={busy === 'rider'} onClick={addRider}>{busy === 'rider' ? 'Adding...' : 'Add rider'}</button>
          </div>
        </>
      )}
    </div>
  )
}
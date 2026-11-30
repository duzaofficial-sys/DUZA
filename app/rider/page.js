'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabaseClient'
import { playSound } from '../sounds'
import HandoverCheck from './HandoverCheck'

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
  assigned: 'Waiting for the vendor',
  ready_for_pickup: 'Ready for pickup',
  picked_up: 'On the way',
  delivered: 'Delivered',
  failed: 'Could not deliver',
  cancelled: 'Cancelled'
}

export default function RiderPage() {
  const router = useRouter()
  const [rider, setRider] = useState(null)
  const [uid, setUid] = useState(null)
  const [deliveries, setDeliveries] = useState([])
  const [loading, setLoading] = useState(true)
  const [denied, setDenied] = useState(false)
  const [tab, setTab] = useState('todo')
  const [drafts, setDrafts] = useState({})
  const [busy, setBusy] = useState(null)
  const [notes, setNotes] = useState({})
  const [toasts, setToasts] = useState([])
  const [earnings, setEarnings] = useState([])  

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const { data: userData } = await supabase.auth.getUser()
    if (!userData?.user) {
      router.replace('/login')
      return
    }
    setUid(userData.user.id)
    const { data: riderRow } = await supabase.from('riders').select('*').eq('user_id', userData.user.id).maybeSingle()
    if (!riderRow) {
      setDenied(true)
      setLoading(false)
      return
    }
    setRider(riderRow)
    const { data } = await supabase.from('deliveries').select('*').order('id', { ascending: false }).limit(150)
    setDeliveries(data || [])
    const { data: earn } = await supabase.rpc('rider_my_earnings')
    setEarnings(earn || [])  
    setLoading(false)
  }

  useEffect(() => {
    if (!rider || !uid) return
    const channel = supabase
      .channel('rider-' + rider.id + '-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries', filter: 'rider_id=eq.' + rider.id }, () => load())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'user_notifications', filter: 'user_id=eq.' + uid }, (payload) => {
        const id = Date.now() + Math.random()
        setToasts((all) => [...all, { id, text: payload.new.message }])
        setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), 8000)
        playSound('pop')
      })
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [rider?.id, uid])

  function setDraft(id, field, value) {
    setDrafts((d) => ({ ...d, [id]: { ...d[id], [field]: value } }))
  }
  function note(id, text) {
    setNotes((n) => ({ ...n, [id]: text }))
  }

  async function act(d, status, extra) {
    const draft = drafts[d.id] || {}
    note(d.id, '')
    setBusy(d.id)
    const { data, error } = await supabase.rpc('rider_set_status', {
      p_delivery: d.id,
      p_status: status,
      p_code: (extra && extra.code) || null,
      p_reason: (extra && extra.reason) || null,
      p_eta_from: draft.from || null,
      p_eta_to: draft.to || null
    })
    setBusy(null)
    if (error) return note(d.id, error.message)
    if (data && data.ok === false) return note(d.id, data.error)
    if (status === 'delivered') playSound('chime')
    setDrafts((all) => ({ ...all, [d.id]: { ...all[d.id], code: '' } }))
    await load()
  }

  if (loading) return <p className="text-muted" style={{ textAlign: 'center', marginTop: 60 }}>Loading...</p>
  if (denied) {
    return (
      <div className="container" style={{ maxWidth: 480, textAlign: 'center', marginTop: 60 }}>
        <div className="card">
          <h2 style={{ color: 'var(--ink)' }}>This page is for DUZA riders</h2>
          <p className="text-muted">Your account is not set up as a rider.</p>
          <a href="/store" className="btn" style={{ display: 'inline-block', marginTop: 10 }}>Go to the Shop</a>
        </div>
      </div>
    )
  }

  const todo = deliveries.filter((d) => ['assigned', 'ready_for_pickup', 'picked_up'].includes(d.status))
  const done = deliveries.filter((d) => ['delivered', 'failed', 'cancelled'].includes(d.status))
  const delivered = deliveries.filter((d) => d.status === 'delivered')
  const earned = delivered.reduce((sum, d) => sum + Number(d.rider_amount || 0), 0)
  const cashCollected = delivered.reduce((sum, d) => sum + Number(d.cash_to_collect || 0), 0)  
  const list = tab === 'todo' ? todo : done

  function card(d) {
    const draft = drafts[d.id] || {}
    return (
      <div key={d.id} className="card" style={{ marginBottom: 14, borderLeft: d.status === 'ready_for_pickup' ? '4px solid #0B5E1E' : '4px solid #D4AF37' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <strong style={{ color: 'var(--ink)', fontSize: 16 }}>Order #{d.order_id}</strong>
          <span className={d.status === 'ready_for_pickup' ? 'badge badge-green' : 'badge badge-orange'}>{labels[d.status] || d.status}</span>
        </div>

        <div style={{ background: 'var(--tint)', borderRadius: 8, padding: 10, marginTop: 10, fontSize: 14 }}>
          <strong>🏪 Pick up from {d.vendor_name || 'the shop'}</strong>
          <br />
          {d.pickup_address || 'No address saved'}
          {d.vendor_phone && (<><br /><a href={'tel:' + d.vendor_phone}>📞 {d.vendor_phone}</a></>)}
        </div>
        <div style={{ background: 'var(--tint)', borderRadius: 8, padding: 10, marginTop: 8, fontSize: 14 }}>
          <strong>📍 Deliver to {d.customer_name || 'the customer'}</strong>
          <br />
          {d.dropoff_address}{d.dropoff_location ? ' · ' + d.dropoff_location : ''}
          {d.customer_phone && (<><br /><a href={'tel:' + d.customer_phone}>📞 {d.customer_phone}</a></>)}
        </div>

        <p style={{ fontSize: 14, margin: '10px 0 0' }}>
          {Number(d.rider_amount) > 0 ? (
            <>DUZA pays you <strong>{money(d.rider_amount)}</strong></>
          ) : (
            <>Paid in cash by the customer</>
          )}
          {d.eta_from ? ' · Delivery time ' + fmtTime(d.eta_from) + (d.eta_to ? ' to ' + fmtTime(d.eta_to) : '') : ''}
        </p>
        {Number(d.cash_to_collect) > 0 && (
          <p style={{ fontSize: 14, margin: '6px 0 0', background: '#fef3c7', color: '#92400e', padding: 8, borderRadius: 8 }}>
            💵 Collect <strong>{money(d.cash_to_collect)}</strong> in cash from the customer on arrival. It is yours. DUZA does not owe it.
          </p>
        )}

        {['assigned', 'ready_for_pickup', 'picked_up'].includes(d.status) && (
          <div style={{ marginTop: 10 }}>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Your delivery time (clock time)</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <input className="input" type="time" style={{ marginBottom: 0, width: 140 }} value={draft.from ?? (d.eta_from ? String(d.eta_from).slice(0, 5) : '')} onChange={(e) => setDraft(d.id, 'from', e.target.value)} />
              <span className="text-muted">to</span>
              <input className="input" type="time" style={{ marginBottom: 0, width: 140 }} value={draft.to ?? (d.eta_to ? String(d.eta_to).slice(0, 5) : '')} onChange={(e) => setDraft(d.id, 'to', e.target.value)} />
              <button className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 13 }} disabled={busy === d.id} onClick={() => act(d, 'eta')}>Save time</button>
            </div>
          </div>
        )}

        {d.status === 'assigned' && (
          <p className="text-muted" style={{ fontSize: 13, margin: '10px 0 0' }}>The vendor is still preparing this order. We'll tell you the moment it's ready.</p>
        )}
        {d.status === 'ready_for_pickup' && (
          <>
            <HandoverCheck delivery={d} onChanged={load} />
            <button className="btn" style={{ width: '100%', marginTop: 12, padding: 14 }} disabled={busy === d.id} onClick={() => act(d, 'picked_up')}>
              ✅ I have picked it up
            </button>
          </>
        )}
        {d.status === 'picked_up' && (
          <div style={{ marginTop: 12 }}>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Ask the customer for their delivery code</label>
            <input
              className="input"
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit code"
              style={{ fontSize: 22, letterSpacing: '0.3em', textAlign: 'center' }}
              value={draft.code || ''}
              onChange={(e) => setDraft(d.id, 'code', e.target.value.replace(/[^0-9]/g, ''))}
            />
            <button className="btn" style={{ width: '100%', padding: 14 }} disabled={busy === d.id || (draft.code || '').length !== 6} onClick={() => act(d, 'delivered', { code: draft.code })}>
              📦 Confirm delivery
            </button>
          </div>
        )}
        {['ready_for_pickup', 'picked_up'].includes(d.status) && (
          <button
            className="btn btn-secondary"
            style={{ marginTop: 8, padding: '6px 12px', fontSize: 13 }}
            disabled={busy === d.id}
            onClick={() => {
              const reason = prompt('What went wrong? (for example: customer not answering)')
              if (reason) act(d, 'failed', { reason })
            }}
          >
            I could not deliver this
          </button>
        )}
        {d.status === 'failed' && d.failed_reason && <p style={{ fontSize: 13, color: '#b45309', margin: '8px 0 0' }}>You reported: {d.failed_reason}</p>}
        {notes[d.id] && <p style={{ fontSize: 14, color: 'var(--danger)', margin: '8px 0 0' }}>{notes[d.id]}</p>}
      </div>
    )
  }

  return (
    <div className="container" style={{ maxWidth: 640, paddingTop: 20 }}>
      <div style={{ position: 'fixed', top: 12, right: 12, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {toasts.map((t) => (
          <div key={t.id} style={{ background: '#0B5E1E', color: '#fff', padding: '12px 16px', borderRadius: 10, maxWidth: 300, fontSize: 14, boxShadow: '0 4px 14px rgba(0,0,0,0.25)' }}>
            {t.text}
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div>
          <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: '#D4AF37', letterSpacing: 1 }}>DUZA RIDER</p>
          <h1 style={{ color: 'var(--ink)', margin: '2px 0 0', fontSize: 24 }}>Hello, {rider.full_name.split(' ')[0]}</h1>
        </div>
        <button
          className="btn btn-secondary"
          style={{ padding: '8px 14px', fontSize: 13 }}
          onClick={async () => {
            await supabase.auth.signOut()
            window.location.href = '/'
          }}
        >
          Log out
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 14 }}>
        <div className="card" style={{ padding: 12 }}><div style={{ fontSize: 20, fontWeight: 800, color: 'var(--ink)' }}>{todo.length}</div><div className="text-muted" style={{ fontSize: 12 }}>To do</div></div>
        <div className="card" style={{ padding: 12 }}><div style={{ fontSize: 20, fontWeight: 800, color: 'var(--ink)' }}>{delivered.length}</div><div className="text-muted" style={{ fontSize: 12 }}>Delivered</div></div>
        <div className="card" style={{ padding: 12 }}><div style={{ fontSize: 20, fontWeight: 800, color: 'var(--ink)' }}>{money(earned)}</div><div className="text-muted" style={{ fontSize: 12 }}>Earned</div></div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <button className={tab === 'todo' ? 'btn' : 'btn btn-secondary'} style={{ padding: '8px 14px', fontSize: 14 }} onClick={() => setTab('todo')}>To do ({todo.length})</button>
        <button className={tab === 'done' ? 'btn' : 'btn btn-secondary'} style={{ padding: '8px 14px', fontSize: 14 }} onClick={() => setTab('done')}>Completed</button>
        <button className={tab === 'earn' ? 'btn' : 'btn btn-secondary'} style={{ padding: '8px 14px', fontSize: 14 }} onClick={() => setTab('earn')}>Earnings</button>
      </div>

      {tab !== 'earn' && list.length === 0 && <p className="text-muted">{tab === 'todo' ? 'No deliveries waiting. New ones appear here.' : 'No completed deliveries yet.'}</p>}
      {tab !== 'earn' && list.map(card)}

      {tab === 'earn' && (() => {
        const owedNow = earnings.filter((e) => ['pending', 'ready'].includes(e.settlement)).reduce((s, e) => s + Number(e.rider_amount), 0)
        const settled = earnings.filter((e) => e.settlement === 'paid').reduce((s, e) => s + Number(e.rider_amount), 0)
        const cash = earnings.reduce((s, e) => s + Number(e.cash_to_collect || 0), 0)
        const chip = { pending: 'Waiting', ready: 'Ready to be paid', paid: 'Paid by DUZA', cash: 'Cash from customer', cancelled: 'Cancelled' }
        return (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 12 }}>
              <div className="card" style={{ padding: 12 }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--ink)' }}>{money(owedNow)}</div>
                <div className="text-muted" style={{ fontSize: 12 }}>DUZA still has to settle</div>
              </div>
              <div className="card" style={{ padding: 12 }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--success)' }}>{money(settled)}</div>
                <div className="text-muted" style={{ fontSize: 12 }}>Already paid by DUZA</div>
              </div>
              <div className="card" style={{ padding: 12 }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--ink)' }}>{money(cash)}</div>
                <div className="text-muted" style={{ fontSize: 12 }}>Cash you collected (yours)</div>
              </div>
            </div>
            <p className="text-muted" style={{ fontSize: 12, marginBottom: 12 }}>
              DUZA pays your logistics company. "Paid by DUZA" means the company has been paid for that delivery. How your company then pays you is between you and them.
            </p>
            {earnings.length === 0 && <p className="text-muted">No completed deliveries yet.</p>}
            {earnings.map((e) => (
              <div key={e.delivery_id} className="card" style={{ marginBottom: 8, padding: 12, display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', fontSize: 14 }}>
                <span>
                  Order #{e.order_id} <span className="text-muted">· {e.delivered_at ? new Date(e.delivered_at).toLocaleDateString() : ''}</span>
                </span>
                <span className={e.settlement === 'paid' ? 'badge badge-green' : 'badge badge-orange'}>
                  {chip[e.settlement] || e.settlement}
                  {e.settlement === 'paid' && e.settled_on ? ' · ' + new Date(e.settled_on).toLocaleDateString() : ''}
                </span>
                <strong>{Number(e.rider_amount) > 0 ? money(e.rider_amount) : money(e.cash_to_collect)}</strong>
              </div>
            ))}
          </div>
        )
      })()}
    </div>
  )
}
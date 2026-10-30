'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabaseClient'

function money(value) {
  return '₦' + Number(value || 0).toLocaleString()
}

export default function Rewards() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [origin, setOrigin] = useState('')
  const [code, setCode] = useState('')
  const [ledger, setLedger] = useState([])
  const [balance, setBalance] = useState(0)
  const [refs, setRefs] = useState([])
  const [vendor, setVendor] = useState(null)
  const [reward, setReward] = useState(null)
  const [rules, setRules] = useState({ enabled: false, credit: 50, min: 2000, target: 10, maxMonths: 3, percent: 50 })
  const [copied, setCopied] = useState('')

  useEffect(() => {
    setOrigin(window.location.origin)
    async function load() {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) {
        router.replace('/login')
        return
      }
      const uid = userData.user.id
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token

      const res = await fetch('/api/referral/me', { headers: { Authorization: 'Bearer ' + token } })
      const result = await res.json().catch(() => ({}))
      if (res.ok && result.code) setCode(result.code)

      const { data: ledgerRows } = await supabase
        .from('credit_ledger')
        .select('*')
        .eq('user_id', uid)
        .order('id', { ascending: false })
      const rows = ledgerRows || []
      setBalance(rows.reduce((sum, r) => sum + Number(r.amount), 0))
      setLedger(rows.slice(0, 15))

      const { data: refRows } = await supabase
        .from('referrals')
        .select('*')
        .eq('referrer_user_id', uid)
        .order('id', { ascending: false })
      setRefs(refRows || [])

      const { data: settingRows } = await supabase
        .from('platform_settings')
        .select('key, value')
                .in('key', ['referrals_enabled', 'referral_credit', 'referral_min_order', 'vendor_referral_target', 'vendor_reward_max_months', 'vendor_discount_percent'])
      const s = {}
      for (const row of settingRows || []) s[row.key] = Number(row.value)
      setRules({
        enabled: s.referrals_enabled >= 1,
        credit: s.referral_credit ?? 50,
        min: s.referral_min_order ?? 2000,
        target: s.vendor_referral_target ?? 10,
        maxMonths: s.vendor_reward_max_months ?? 3,
        percent: s.vendor_discount_percent ?? 50 
      })

      const { data: v } = await supabase.from('vendors').select('id, name').eq('user_id', uid).maybeSingle()
      if (v) {
        setVendor(v)
        const { data: rw } = await supabase.from('vendor_rewards').select('*').eq('vendor_id', v.id).maybeSingle()
        setReward(rw || null)
      }
      setLoading(false)
    }
    load()
  }, [])

  async function copy(text, key) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      setTimeout(() => setCopied(''), 2000)
    } catch (e) {
      window.prompt('Copy this link:', text)
    }
  }

  function shareWhatsApp(text) {
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank')
  }

  if (loading) return <p className="text-muted" style={{ textAlign: 'center', marginTop: 60 }}>Loading your rewards...</p>

  const customerLink = origin + '/login?ref=' + code
  const customerRefs = refs.filter((r) => r.kind === 'customer')
  const vendorRefs = refs.filter((r) => r.kind === 'vendor')
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const monthCount = vendorRefs.filter(
    (r) => r.status === 'qualified' && r.qualified_at && new Date(r.qualified_at) >= monthStart
  ).length
  const vendorLink = vendor ? origin + '/shop/' + vendor.id + '?ref=V' + vendor.id : ''
  const progress = Math.min(100, Math.round((monthCount / rules.target) * 100))
  const kindLabel = { referral: 'Referral reward', spent: 'Used on an order', refund: 'Returned credit', adjustment: 'Adjustment' }

  return (
    <div className="container" style={{ maxWidth: 720 }}>
      <h1 style={{ color: 'var(--ink)', marginBottom: 4 }}>🎁 Rewards</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>Invite friends to DUZA and earn.</p>

      {!rules.enabled && (
        <div className="card" style={{ marginBottom: 16, borderLeft: '4px solid #d4a62a' }}>
          Referral rewards open soon. You can already copy your link below.
        </div>
      )}

      <div className="card" style={{ borderTop: '5px solid #d4a62a', marginBottom: 20 }}>
        <div className="text-muted" style={{ fontSize: 13 }}>Your DUZA credit</div>
        <div style={{ fontSize: 30, fontWeight: 800, color: 'var(--ink)' }}>{money(balance)}</div>
        <p className="text-muted" style={{ fontSize: 13, margin: '6px 0 0' }}>
          Credit is taken off your DUZA service fee automatically at checkout. It can't be withdrawn as cash or used for delivery fees.
        </p>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <h3 style={{ color: 'var(--ink)', marginBottom: 6 }}>Refer a friend, earn {money(rules.credit)}</h3>
        <p className="text-muted" style={{ fontSize: 14, marginBottom: 12 }}>
          When a friend signs up with your link and their first order of {money(rules.min)} or more is completed, you get {money(rules.credit)} credit.
        </p>
        <input className="input" readOnly value={code ? customerLink : 'Making your link...'} onFocus={(e) => e.target.select()} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={() => copy(customerLink, 'customer')} disabled={!code} className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 14 }}>
            {copied === 'customer' ? '✅ Copied' : '📋 Copy link'}
          </button>
          <button
            onClick={() => shareWhatsApp('Shop on DUZA, the campus marketplace! Sign up with my link: ' + customerLink)}
            disabled={!code}
            className="btn"
            style={{ padding: '8px 14px', fontSize: 14 }}
          >
            💬 Share on WhatsApp
          </button>
        </div>
        <p className="text-muted" style={{ fontSize: 13, margin: '12px 0 0' }}>
          Friends invited: {customerRefs.length} · Rewarded: {customerRefs.filter((r) => r.status === 'qualified').length}
        </p>
      </div>

      {vendor && (
        <div className="card" style={{ marginBottom: 20, borderTop: '5px solid #0f3d2e' }}>
          <h3 style={{ color: 'var(--ink)', marginBottom: 6 }}>🏪 Shop reward: {rules.percent}% off your subscription</h3>
          <p className="text-muted" style={{ fontSize: 14, marginBottom: 12 }}>
            Every month you bring {rules.target} new customers, you earn one subscription payment at {rules.percent}% off. You can earn this for up to {rules.maxMonths} months. Each customer must sign up through your shop link and have their first order of {money(rules.min)} or more completed.
          </p>
          <input className="input" readOnly value={vendorLink} onFocus={(e) => e.target.select()} />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
            <button onClick={() => copy(vendorLink, 'vendor')} className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: 14 }}>
              {copied === 'vendor' ? '✅ Copied' : '📋 Copy shop link'}
            </button>
            <button
              onClick={() => shareWhatsApp('Shop at ' + vendor.name + ' on DUZA: ' + vendorLink)}
              className="btn"
              style={{ padding: '8px 14px', fontSize: 14 }}
            >
              💬 Share on WhatsApp
            </button>
          </div>
          <div style={{ fontSize: 14, marginBottom: 6 }}>
            This month: <strong>{monthCount} / {rules.target}</strong> customers
          </div>
          <div style={{ height: 10, background: 'var(--tint)', borderRadius: 999, overflow: 'hidden' }}>
            <div style={{ width: progress + '%', height: '100%', background: '#d4a62a' }} />
          </div>
          {reward && reward.discount_months_left > 0 && (
            <p style={{ fontSize: 14, margin: '12px 0 0', color: 'var(--success)' }}>
              🎉 {reward.discount_months_left} subscription payment{reward.discount_months_left === 1 ? '' : 's'} at {rules.percent}% off waiting for you. Months earned: {reward.rewarded_months} of {rules.maxMonths}.
            </p>
          )}
        </div>
      )}

      <h3 style={{ color: 'var(--ink)', margin: '8px 0 10px' }}>Credit history</h3>
      {ledger.length === 0 && <p className="text-muted">No credit activity yet.</p>}
      {ledger.map((l) => (
        <div key={l.id} className="card" style={{ marginBottom: 8, padding: 12, display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <span>
            {kindLabel[l.kind] || l.kind}
            <span className="text-muted" style={{ fontSize: 12 }}> · {new Date(l.created_at).toLocaleDateString()}</span>
          </span>
          <strong style={{ color: Number(l.amount) >= 0 ? 'var(--success)' : 'var(--ink)' }}>
            {Number(l.amount) >= 0 ? '+' : '−'}{money(Math.abs(l.amount))}
          </strong>
        </div>
      ))}
    </div>
  )
}
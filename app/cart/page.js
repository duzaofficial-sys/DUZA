'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { estimateRange } from '../deliveryEstimate'
import CartRunner from '../CartRunner'
import LocationSelect from '../LocationSelect'
import { findLocation, locationMatches } from '../locations'
import { LAUNCH_LOCATIONS, isLaunchOpen } from '../launch'
import PageLoader from '../PageLoader'

function money(value) {
  return '₦' + Number(value || 0).toLocaleString()
}

function calculateFee(orderTotal, rules) {
  const tier = rules && rules.tier > 0 ? rules.tier : 5000
  const step = rules && rules.step >= 0 ? rules.step : 50
  return Math.ceil(orderTotal / tier) * step
}

function groupTotals(group, rules) {
  const subtotal = group.items.reduce((sum, i) => sum + i.price * i.quantity, 0)
  return { subtotal, fee: calculateFee(subtotal, rules) }
}

// The payment company's fee, added on top so the customer covers it
function processorFeeFor(amountBeforeFee, extra) {
  if (!extra.customerBears) return 0
  const rate = Number(extra.bps || 0) / 10000
  if (!rate || amountBeforeFee <= 0) return 0
  const fee = amountBeforeFee / (1 - rate) - amountBeforeFee
  return Math.ceil(extra.cap > 0 ? Math.min(extra.cap, fee) : fee)
}

// Who delivers, and what the delivery costs
function deliveryRuleFor(group, defaults, vendorInfo) {
  const items = group ? group.items : []
  const vendorItems = items.filter((i) => i.vendorDelivers)
  if (vendorItems.length > 0) {
    const fees = vendorItems.map((i) => Number(i.vendorDeliveryFee ?? vendorInfo?.delivery_fee ?? 0))
    return { mode: 'vendor', fee: Math.max(0, ...fees), base: 0, extra: 0, products: items.length }
  }
  const fees = items.map((i) => (i.deliveryFee === null || i.deliveryFee === undefined ? defaults.base : Number(i.deliveryFee)))
  const base = fees.length ? Math.max(...fees) : defaults.base
  const products = new Set(items.map((i) => i.id)).size
  const extra = Math.max(0, products - 1) * defaults.extra
  return { mode: 'logistics', fee: base + extra, base, extra, products }
}

function Row({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 14 }}>
      <span className="text-muted">{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function Switch({ on, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onChange}
      style={{ width: 54, height: 30, borderRadius: 999, border: 'none', cursor: 'pointer', position: 'relative', background: on ? '#0B5E1E' : '#cbd5e1', transition: 'background 0.2s', flexShrink: 0 }}
    >
      <span
        style={{ position: 'absolute', top: 3, left: on ? 27 : 3, width: 24, height: 24, borderRadius: '50%', background: on ? '#D4AF37' : '#fff', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.3)' }}
      />
    </button>
  )
}

export default function Cart() {
  const [loaded, setLoaded] = useState(false)
  const [vendorGroups, setVendorGroups] = useState([])
  const [shopNames, setShopNames] = useState({})
  const [vendorInfo, setVendorInfo] = useState(null)
  const [deliveryMethod, setDeliveryMethod] = useState('pickup')
  const [feePayment, setFeePayment] = useState('online')
  const [completed, setCompleted] = useState({})
  const [done, setDone] = useState(false)
  const [paidCount, setPaidCount] = useState(0)
  const [requestCount, setRequestCount] = useState(0)
  const [notice, setNotice] = useState('')

  const [buyerName, setBuyerName] = useState('')
  const [buyerPhone, setBuyerPhone] = useState('')
  const [buyerAddress, setBuyerAddress] = useState('')
  const [buyerLocation, setBuyerLocation] = useState('')
  const [saveDetails, setSaveDetails] = useState(true)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [feeRules, setFeeRules] = useState({ step: 50, tier: 5000 })
  const [deliveryDefaults, setDeliveryDefaults] = useState({ base: 800, extra: 250 })
  const [extraFees, setExtraFees] = useState({ markup: 50, bps: 150, cap: 2000, customerBears: true })
  const [freePromo, setFreePromo] = useState({ eligible: false, min: 2000, credit: 0, discountPercent: 0 })

  // Paying for every shop at once
  const [together, setTogether] = useState(false)
  const [allQuote, setAllQuote] = useState(null)
  const [allBusy, setAllBusy] = useState(false)

  const pending = vendorGroups.filter((g) => !completed[g.vendorId])
  const currentGroup = pending[0] || null
  const currentVendorId = currentGroup ? currentGroup.vendorId : null
  const payTogether = together && pending.length > 1

  const isDelivery = deliveryMethod === 'delivery'
  const vendorLoc = vendorInfo?.university || ''
  const buyerLocInfo = findLocation(buyerLocation)
  const sameCampus = !!(buyerLocation && buyerLocation === vendorLoc && buyerLocInfo && buyerLocInfo.type === 'campus')
  const deliveryRule = deliveryRuleFor(currentGroup, deliveryDefaults, vendorInfo)
  const alwaysQuote = deliveryRule.mode === 'vendor' && vendorInfo?.delivery_fee_mode === 'quote'
  const useFixed = isDelivery && sameCampus && !alwaysQuote
  const isQuote = isDelivery && !useFixed
  const coversBuyer = vendorInfo
    ? locationMatches(buyerLocation, [vendorLoc, ...(vendorInfo.service_locations || [])], vendorInfo.serves_all_locations)
    : true
  const canDeliver = isDelivery ? sameCampus || (!!buyerLocation && coversBuyer) : true
  const fixedDeliveryFee = useFixed ? deliveryRule.fee : 0
  const fixedDelivery = feePayment === 'on_arrival' ? 0 : fixedDeliveryFee
  const riderFee = feePayment === 'on_arrival' ? fixedDeliveryFee : 0

  useEffect(() => {
    loadCart()
    loadProfile()
    loadFeeRules()
    loadFreePromo()
  }, [])

  useEffect(() => {
    if (currentVendorId) {
      loadVendorInfo(currentVendorId)
      setFeePayment('online')
      setDeliveryMethod('pickup')
      setFormError('')
    }
  }, [currentVendorId])

  // The switch only makes sense with two or more shops
  useEffect(() => {
    if (pending.length < 2 && together) setTogether(false)
  }, [pending.length])

  // With the switch on, the total for everything refreshes by itself
  useEffect(() => {
    if (!payTogether) {
      setAllQuote(null)
      return
    }
    let cancelled = false
    setAllBusy(true)
    setFormError('')
    const timer = setTimeout(async () => {
      const data = await allRequest(true)
      if (!cancelled) {
        setAllQuote(data)
        setAllBusy(false)
      }
    }, 500)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [payTogether, deliveryMethod, feePayment, buyerLocation, vendorGroups, completed])

  async function loadFeeRules() {
    const { data } = await supabase
      .from('platform_settings')
      .select('key, value')
      .in('key', [
        'service_fee_step', 'service_fee_tier', 'default_delivery_fee', 'extra_item_delivery_fee',
        'delivery_markup', 'processor_fee_bps', 'processor_fee_cap', 'customer_bears_processor_fee'
      ])
    const rules = { step: 50, tier: 5000 }
    const dd = { base: 800, extra: 250 }
    const ef = { markup: 50, bps: 150, cap: 2000, customerBears: true }
    for (const row of data || []) {
      const n = Number(row.value)
      if (row.key === 'service_fee_step') rules.step = n
      if (row.key === 'service_fee_tier') rules.tier = n
      if (row.key === 'default_delivery_fee') dd.base = n
      if (row.key === 'extra_item_delivery_fee') dd.extra = n
      if (row.key === 'delivery_markup') ef.markup = n
      if (row.key === 'processor_fee_bps') ef.bps = n
      if (row.key === 'processor_fee_cap') ef.cap = n
      if (row.key === 'customer_bears_processor_fee') ef.customerBears = n >= 1
    }
    setFeeRules(rules)
    setDeliveryDefaults(dd)
    setExtraFees(ef)
  }

  async function loadFreePromo() {
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    if (!token) return
    const res = await fetch('/api/promo/free-delivery', { headers: { Authorization: 'Bearer ' + token } })
    const result = await res.json().catch(() => ({}))
    setFreePromo({
      eligible: !!result.eligible,
      min: Number(result.min || 2000),
      credit: Number(result.credit || 0),
      discountPercent: Number(result.discountPercent || 0)
    })
  }

  async function loadCart() {
    const saved = JSON.parse(localStorage.getItem('cart') || '[]')
    if (saved.length > 0) {
      const ids = [...new Set(saved.map((i) => i.id))]
      const { data: products } = await supabase
        .from('products')
        .select('id, name, price, discount_price, stock, images, is_active, admin_hidden, has_variants, delivery_fee, vendor_delivers, vendor_delivery_fee')
        .in('id', ids)
      const info = {}
      for (const p of products || []) info[p.id] = p

      const variantIds = [...new Set(saved.map((i) => i.variantId).filter(Boolean))]
      const variantInfo = {}
      if (variantIds.length > 0) {
        const { data: variantRows } = await supabase
          .from('product_variants')
          .select('id, product_id, size, color, price, stock')
          .in('id', variantIds)
        for (const v of variantRows || []) variantInfo[v.id] = v
      }

      const merged = []
      for (const item of saved) {
        const p = info[item.id]
        let next
        if (!p) {
          next = { ...item, stock: 0, image: null, unavailable: true }
        } else {
          const hasDiscount = p.discount_price && Number(p.discount_price) < Number(p.price)
          let price = hasDiscount ? Number(p.discount_price) : Number(p.price)
          let stock = Number(p.stock)
          let variantLabel = null
          let note = ''
          let unavailable = !p.is_active || p.admin_hidden

          if (p.has_variants) {
            const v = item.variantId ? variantInfo[item.variantId] : null
            if (!v || v.product_id !== p.id) {
              unavailable = true
              stock = 0
              note = 'Please choose a size or colour on the product page, then add it again.'
            } else {
              stock = Number(v.stock)
              variantLabel = [v.size, v.color].filter(Boolean).join(' · ')
              if (v.price !== null && v.price !== undefined) price = Number(v.price)
              if (stock <= 0) unavailable = true
            }
          } else if (stock <= 0) {
            unavailable = true
          }

          next = {
            ...item,
            name: p.name,
            price,
            stock,
            variantLabel,
            note,
            image: p.images ? p.images.split(',').filter(Boolean)[0] : null,
            unavailable,
            deliveryFee: p.delivery_fee,
            vendorDelivers: p.vendor_delivers,
            vendorDeliveryFee: p.vendor_delivery_fee
          }
        }
        const existing = merged.find((m) => m.id === next.id && (m.variantId || null) === (next.variantId || null))
        if (existing) existing.quantity += next.quantity
        else merged.push(next)
      }
      for (const m of merged) {
        if (m.stock > 0 && m.quantity > m.stock) m.quantity = m.stock
      }

      const byShop = {}
      for (const m of merged) {
        if (!byShop[m.vendorId]) byShop[m.vendorId] = []
        byShop[m.vendorId].push(m)
      }
      const list = Object.keys(byShop).map((vendorId) => ({ vendorId: Number(vendorId), items: byShop[vendorId] }))
      setVendorGroups(list)

      const { data: vendorRows } = await supabase.from('vendors').select('id, name').in('id', list.map((g) => g.vendorId))
      const names = {}
      for (const v of vendorRows || []) names[v.id] = v.name
      setShopNames(names)
    }
    setLoaded(true)
  }

  async function loadProfile() {
    const savedLocation = localStorage.getItem('shopLocation') || ''
    if (LAUNCH_LOCATIONS.length === 1) setBuyerLocation(LAUNCH_LOCATIONS[0])
    if (savedLocation && isLaunchOpen(savedLocation)) setBuyerLocation(savedLocation)
    const { data: userData } = await supabase.auth.getUser()
    if (!userData?.user) return
    const { data } = await supabase.from('profiles').select('*').eq('user_id', userData.user.id).maybeSingle()
    if (data) {
      if (data.university && isLaunchOpen(data.university)) setBuyerLocation(data.university)
      if (data.use_at_checkout !== false) {
        setBuyerName(data.full_name || '')
        setBuyerPhone(data.phone || '')
        setBuyerAddress(data.delivery_address || '')
      }
    }
  }

  async function loadVendorInfo(vendorId) {
    const { data } = await supabase
      .from('vendors')
      .select('offers_delivery, offers_pickup, delivery_fee, delivery_fee_mode, delivery_days_min, delivery_days_max, university, service_locations, serves_all_locations')
      .eq('id', vendorId)
      .single()
    setVendorInfo(data)
    if (data) setDeliveryMethod(data.offers_delivery ? 'delivery' : 'pickup')
  }

  function applyChange(next) {
    const cleaned = next.filter((g) => g.items.length > 0)
    setVendorGroups(cleaned)
    const remaining = cleaned
      .filter((g) => !completed[g.vendorId])
      .flatMap((g) =>
        g.items.map((i) => ({
          id: i.id, name: i.name, price: i.price, quantity: i.quantity, vendorId: i.vendorId,
          variantId: i.variantId || null, variantLabel: i.variantLabel || null
        }))
      )
    localStorage.setItem('cart', JSON.stringify(remaining))
  }

  function changeQuantity(vendorId, productId, variantId, delta) {
    applyChange(
      vendorGroups.map((g) =>
        g.vendorId !== vendorId
          ? g
          : {
              ...g,
              items: g.items.map((i) => {
                if (i.id !== productId || (i.variantId || null) !== variantId) return i
                const max = i.stock > 0 ? i.stock : i.quantity
                return { ...i, quantity: Math.max(1, Math.min(max, i.quantity + delta)) }
              })
            }
      )
    )
  }

  function removeItem(vendorId, productId, variantId) {
    applyChange(
      vendorGroups.map((g) =>
        g.vendorId !== vendorId
          ? g
          : { ...g, items: g.items.filter((i) => !(i.id === productId && (i.variantId || null) === variantId)) }
      )
    )
  }

  function clearCart() {
    localStorage.removeItem('cart')
    setVendorGroups([])
    setCompleted({})
    setNotice('')
    setTogether(false)
  }

  function removeVendorFromStoredCart(vendorId) {
    const stored = JSON.parse(localStorage.getItem('cart') || '[]')
    localStorage.setItem('cart', JSON.stringify(stored.filter((i) => Number(i.vendorId) !== Number(vendorId))))
  }

  async function saveProfileDetails(uid) {
    if (deliveryMethod !== 'delivery' || !saveDetails) return
    await supabase.from('profiles').upsert(
      {
        user_id: uid,
        full_name: buyerName.trim(),
        phone: buyerPhone.trim(),
        delivery_address: buyerAddress.trim(),
        use_at_checkout: true
      },
      { onConflict: 'user_id' }
    )
  }

  function finishGroup(group, outcome) {
    removeVendorFromStoredCart(group.vendorId)
    const nextCompleted = { ...completed, [group.vendorId]: outcome }
    setCompleted(nextCompleted)
    if (outcome === 'paid') setPaidCount((n) => n + 1)
    else setRequestCount((n) => n + 1)
    const remaining = vendorGroups.filter((g) => !nextCompleted[g.vendorId])
    if (remaining.length === 0) setDone(true)
    else setNotice(outcome === 'paid' ? 'Payment received. Now the next shop.' : 'Request sent. Now the next shop.')
  }

  // ---------- One shop at a time ----------
  async function handleContinue() {
    setFormError('')
    setNotice('')
    const group = currentGroup
    if (!group) return
    if (group.items.some((i) => i.unavailable)) {
      setFormError('Remove the unavailable items to continue.')
      return
    }
    const { data: userData } = await supabase.auth.getUser()
    if (!userData?.user) {
      setFormError('Please log in first.')
      return
    }
    if (isDelivery) {
      if (!buyerLocation) {
        setFormError('Please choose where you are, so we can work out delivery.')
        return
      }
      if (!canDeliver) {
        setFormError("This shop doesn't deliver to " + buyerLocation + '. Choose pickup, or pick another location.')
        return
      }
      if (!buyerName.trim() || !buyerPhone.trim() || !buyerAddress.trim()) {
        setFormError('Please fill in your name, phone number and delivery address.')
        return
      }
    }
    await saveProfileDetails(userData.user.id)
    if (isQuote) await sendDeliveryRequest(userData.user, group)
    else startPayment(userData.user, group)
  }

  async function sendDeliveryRequest(user, group) {
    const { subtotal, fee } = groupTotals(group, feeRules)
    setBusy(true)
    const { error } = await supabase.from('delivery_requests').insert({
      buyer_id: user.id,
      vendor_id: group.vendorId,
      items: group.items.map((i) => ({
        id: i.id,
        variantId: i.variantId || null,
        name: i.variantLabel ? i.name + ' (' + i.variantLabel + ')' : i.name,
        price: i.price,
        quantity: i.quantity
      })),
      subtotal,
      service_fee: fee,
      status: 'waiting',
      fee_payment: feePayment,
      buyer_name: buyerName.trim(),
      buyer_phone: buyerPhone.trim(),
      delivery_address: buyerAddress.trim(),
      buyer_location: buyerLocation
    })
    setBusy(false)
    if (error) {
      setFormError('Could not send your request: ' + error.message)
      return
    }
    await supabase.from('notifications').insert({
      vendor_id: group.vendorId,
      type: 'order',
      message: 'New delivery request from ' + buyerLocation + ': set the delivery fee'
    })
    finishGroup(group, 'requested')
  }

  async function startPayment(user, group) {
    setBusy(true)
    window.addEventListener('pageshow', () => setBusy(false), { once: true })
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    try {
      const res = await fetch('/api/checkout/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({
          kind: 'cart',
          vendorId: group.vendorId,
          items: group.items.map((i) => ({ id: i.id, variantId: i.variantId || null, quantity: i.quantity })),
          method: deliveryMethod,
          feePayment,
          location: buyerLocation,
          name: buyerName.trim(),
          phone: buyerPhone.trim(),
          address: buyerAddress.trim()
        })
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.url) {
        setBusy(false)
        setFormError(data.error || 'Could not start the payment. Please try again.')
        return
      }
      try {
        localStorage.setItem('duzaLastRef', data.reference)
      } catch (e) {}
      window.location.href = data.url
    } catch (e) {
      setBusy(false)
      setFormError('Could not reach the payment service. Please try again.')
    }
  }

  // ---------- Every shop at once ----------
  async function allRequest(preview) {
    const groups = pending
    if (groups.some((g) => g.items.some((i) => i.unavailable))) {
      setFormError('Remove the unavailable items to continue.')
      return null
    }
    const { data: userData } = await supabase.auth.getUser()
    if (!userData?.user) {
      setFormError('Please log in first.')
      return null
    }
    if (isDelivery && !preview) {
      if (!buyerLocation) {
        setFormError('Please choose where you are, so we can work out delivery.')
        return null
      }
      if (!buyerName.trim() || !buyerPhone.trim() || !buyerAddress.trim()) {
        setFormError('Please fill in your name, phone number and delivery address.')
        return null
      }
    }
    if (!preview) await saveProfileDetails(userData.user.id)
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const res = await fetch('/api/checkout/start-all', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({
        preview,
        groups: groups.map((g) => ({
          vendorId: g.vendorId,
          items: g.items.map((i) => ({ id: i.id, variantId: i.variantId || null, quantity: i.quantity }))
        })),
        method: deliveryMethod,
        feePayment,
        location: buyerLocation,
        name: buyerName.trim() || 'Customer',
        phone: buyerPhone.trim() || '0000000000',
        address: buyerAddress.trim() || 'Address'
      })
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      setFormError(data.error || 'Something went wrong. Please try again.')
      return null
    }
    return data
  }

  async function payAll() {
    setFormError('')
    setBusy(true)
    window.addEventListener('pageshow', () => setBusy(false), { once: true })
    const data = await allRequest(false)
    if (!data || !data.url) {
      setBusy(false)
      return
    }
    try {
      localStorage.setItem('duzaLastRef', data.reference)
    } catch (e) {}
    window.location.href = data.url
  }

  if (!loaded) return <PageLoader label="Getting your cart" />

  if (done) {
    return (
      <div className="container" style={{ maxWidth: 560 }}>
        <div className="card" style={{ textAlign: 'center', borderTop: '5px solid #D4AF37' }}>
          <div style={{ fontSize: 44 }}>🎉</div>
          <h1 style={{ color: 'var(--ink)', marginBottom: 10 }}>All done!</h1>
          {paidCount > 0 && <p>{paidCount} order{paidCount === 1 ? '' : 's'} paid and sent to the shop.</p>}
          {requestCount > 0 && (
            <p>
              {requestCount} delivery request{requestCount === 1 ? '' : 's'} sent. The shop will set the delivery fee.
              You'll see the full total in My Account → My Orders, and you only pay after that.
            </p>
          )}
          <a href="/account" className="btn" style={{ display: 'inline-block', marginTop: 12 }}>Go to My Account</a>
        </div>
      </div>
    )
  }

  const itemCount = pending.reduce((n, g) => n + g.items.reduce((m, i) => m + i.quantity, 0), 0)
  const totals = currentGroup ? groupTotals(currentGroup, feeRules) : { subtotal: 0, fee: 0 }
  const currentCount = currentGroup ? currentGroup.items.reduce((n, i) => n + i.quantity, 0) : 0
  const promoFree = isDelivery && useFixed && freePromo.eligible && fixedDeliveryFee > 0 && totals.subtotal >= freePromo.min
  const creditUse = Math.min(freePromo.credit || 0, totals.fee)
  const promoDiscount = promoFree ? Math.round((totals.subtotal * (freePromo.discountPercent || 0)) / 100) : 0
  const markup = isDelivery && useFixed && fixedDeliveryFee > 0 && !promoFree ? extraFees.markup : 0
  const markupOnline = feePayment === 'on_arrival' ? 0 : markup
  const beforeFee = totals.subtotal + totals.fee - creditUse - promoDiscount + (promoFree ? 0 : fixedDelivery) + markup
  const processorFee = processorFeeFor(beforeFee, extraFees)
  const payNow = beforeFee + processorFee
  const serviceShown = totals.fee + processorFee + (feePayment === 'on_arrival' ? markup : 0)
  const anyUnavailable = (payTogether ? pending : currentGroup ? [currentGroup] : []).some((g) => g.items.some((i) => i.unavailable))
  const blocked = anyUnavailable || (isDelivery && !!buyerLocation && !canDeliver)
  const estimate = isDelivery ? estimateRange(vendorInfo?.delivery_days_min, vendorInfo?.delivery_days_max) : null

  return (
    <div className="container">
      <a href="/store" style={{ fontSize: 14, fontWeight: 600 }}>← Continue Shopping</a>
      <h1 style={{ color: 'var(--ink)', margin: '10px 0 2px', fontSize: 'clamp(24px, 4vw, 30px)' }}>Your Cart</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>
        {itemCount} item{itemCount === 1 ? '' : 's'} in your cart
        {vendorGroups.length > 0 && (
          <> · <a onClick={clearCart} style={{ cursor: 'pointer' }}>Clear cart</a></>
        )}
      </p>

      {notice && <p style={{ color: 'var(--success)', marginBottom: 14 }}>✅ {notice}</p>}

      {vendorGroups.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 36 }}>
          <CartRunner size={170} empty />
          <p style={{ fontWeight: 700, color: 'var(--ink)', margin: '8px 0 4px' }}>Your cart is empty</p>
          <p className="text-muted" style={{ marginBottom: 14 }}>Find something you like in the Shop.</p>
          <a href="/store" className="btn" style={{ display: 'inline-block' }}>Browse the Shop</a>
        </div>
      ) : (
        <div className="cart-layout">
          {/* Items */}
          <div>
            {pending.length > 1 && (
              <div
                className="card"
                style={{
                  marginBottom: 16, padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14,
                  border: together ? '2px solid #D4AF37' : '1px solid var(--border)'
                }}
              >
                <div>
                  <strong style={{ color: 'var(--ink)' }}>Pay for all {pending.length} shops at once</strong>
                  <p className="text-muted" style={{ fontSize: 13, margin: '2px 0 0' }}>
                    {together
                      ? 'On: one payment and one delivery code. Each shop still gets its own order.'
                      : 'Off: you pay one shop at a time.'}
                  </p>
                </div>
                <Switch on={together} onChange={() => setTogether(!together)} />
              </div>
            )}

            {vendorGroups.map((group) => {
              const outcome = completed[group.vendorId]
              const isCurrent = !outcome && currentGroup && group.vendorId === currentGroup.vendorId
              const gold = !outcome && (payTogether || isCurrent)
              return (
                <div
                  key={group.vendorId}
                  className="card"
                  style={{
                    marginBottom: 16,
                    padding: '2px 16px',
                    border: gold ? '2px solid #D4AF37' : '1px solid var(--border)',
                    opacity: outcome ? 0.6 : 1
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                    <strong style={{ color: 'var(--ink)' }}>🏪 {shopNames[group.vendorId] || 'Shop #' + group.vendorId}</strong>
                    <span className={outcome ? 'badge badge-green' : 'badge badge-orange'}>
                      {outcome === 'paid'
                        ? 'Paid'
                        : outcome === 'requested'
                          ? 'Request sent'
                          : payTogether
                            ? 'Paying together'
                            : isCurrent
                              ? 'Checking out now'
                              : 'Up next'}
                    </span>
                  </div>

                  {group.items.map((item, idx) => (
                    <div
                      key={item.id + '-' + (item.variantId || '')}
                      style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', padding: '10px 0', borderTop: idx > 0 ? '1px solid var(--border)' : 'none' }}
                    >
                      <a href={'/product/' + item.id} style={{ flexShrink: 0 }}>
                        <div
                          style={{
                            width: 64, height: 64, borderRadius: 10,
                            background: item.image ? `url(${item.image}) center/cover no-repeat` : 'var(--tint)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30
                          }}
                        >
                          {!item.image && '🛍️'}
                        </div>
                      </a>

                      <div style={{ flex: 1, minWidth: 140 }}>
                        <a href={'/product/' + item.id} className="pname" style={{ color: 'var(--text)', fontSize: 14 }}>{item.name}</a>
                        {item.variantLabel && <p style={{ fontSize: 13, margin: '2px 0 0', fontWeight: 600 }}>{item.variantLabel}</p>}
                        <p style={{ fontSize: 12, margin: '2px 0 0', color: 'var(--price)', fontWeight: 600 }}>{money(item.price)} each</p>
                        {item.unavailable && (
                          <p style={{ color: 'var(--danger)', fontSize: 13, margin: '4px 0 0' }}>{item.note || 'No longer available. Please remove it.'}</p>
                        )}
                        {!item.unavailable && item.stock > 0 && item.stock <= 3 && (
                          <p style={{ color: '#b45309', fontSize: 13, margin: '4px 0 0' }}>Only {item.stock} left</p>
                        )}
                      </div>

                      <div className="qty">
                        <button disabled={!!outcome || item.quantity <= 1} onClick={() => changeQuantity(group.vendorId, item.id, item.variantId || null, -1)}>−</button>
                        <span>{item.quantity}</span>
                        <button
                          disabled={!!outcome || item.unavailable || item.quantity >= item.stock}
                          onClick={() => changeQuantity(group.vendorId, item.id, item.variantId || null, 1)}
                        >
                          +
                        </button>
                      </div>

                      <div style={{ minWidth: 90, textAlign: 'right' }}>
                        <strong style={{ color: 'var(--price)', fontSize: 16 }}>{money(item.price * item.quantity)}</strong>
                        <div>
                          <button
                            disabled={!!outcome}
                            onClick={() => removeItem(group.vendorId, item.id, item.variantId || null)}
                            aria-label="Remove item"
                            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, padding: 4, opacity: 0.7 }}
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            })}
          </div>

          {/* Summary */}
          {currentGroup && (
            <div className="cart-summary">
              <div className="card" style={{ marginBottom: 12, padding: 16 }}>
                <h2 style={{ color: 'var(--ink)', marginBottom: 2, fontSize: 18 }}>Order Summary</h2>
                <p className="text-muted" style={{ fontSize: 13, marginBottom: 16 }}>
                  {payTogether
                    ? 'All ' + pending.length + ' shops, one payment'
                    : (shopNames[currentGroup.vendorId] || 'Shop #' + currentGroup.vendorId) + (pending.length > 1 ? ' · ' + pending.length + ' shops to check out' : '')}
                </p>

                {vendorInfo && (vendorInfo.offers_pickup || vendorInfo.offers_delivery) && (
                  <div style={{ marginBottom: 14 }}>
                    <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>
                      {payTogether ? 'How would you like to receive everything?' : 'How would you like to receive this?'}
                    </p>
                    {vendorInfo.offers_delivery && (
                      <label style={{ display: 'block', fontSize: 14 }}>
                        <input type="radio" name="delivery" checked={deliveryMethod === 'delivery'} onChange={() => setDeliveryMethod('delivery')} /> Delivery
                      </label>
                    )}
                    {vendorInfo.offers_pickup && (
                      <label style={{ display: 'block', marginBottom: 6, fontSize: 14 }}>
                        <input type="radio" name="delivery" checked={deliveryMethod === 'pickup'} onChange={() =>setDeliveryMethod('delivery')} /> Pickup (free)
                      </label>
                    )}
                  </div>
                )}

                {isDelivery && (
                  <div style={{ marginBottom: 14 }}>
                    {LAUNCH_LOCATIONS.length !== 1 && (
                      <>
                        <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>Where are you?</p>
                        <LocationSelect value={buyerLocation} onChange={setBuyerLocation} placeholder="Search your state or university" />
                      </>
                    )}

                    {buyerLocation && !canDeliver && (
                      <p style={{ color: 'var(--danger)', fontSize: 13, margin: '0 0 10px' }}>
                        This shop doesn't deliver to {buyerLocation}. Choose pickup, or pick another location.
                      </p>
                    )}
                    {buyerLocation && canDeliver && !payTogether && (
                      <p className="text-muted" style={{ fontSize: 13, margin: '0 0 10px' }}>
                        {useFixed ? "You're in the same university as the shop, so delivery has a fixed fee." : 'The shop will set your delivery fee after you send your request.'}
                      </p>
                    )}

                    {canDeliver && buyerLocation && (
                      <>
                        <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>How will you pay the delivery fee?</p>
                        <label style={{ display: 'block', marginBottom: 6, fontSize: 14 }}>
                          <input type="radio" name="feePay" checked={feePayment === 'online'} onChange={() => setFeePayment('online')} /> 💳 Pay now, with my order
                        </label>
                        <label style={{ display: 'block', marginBottom: 6, fontSize: 14 }}>
                          <input type="radio" name="feePay" checked={feePayment === 'on_arrival'} onChange={() => setFeePayment('on_arrival')} /> 🏍️ Pay the rider on arrival
                        </label>
                        {feePayment === 'on_arrival' && (
                          <p className="text-muted" style={{ fontSize: 12, marginBottom: 6 }}>
                            You hand the delivery fee to the rider when your order arrives. It is not part of what you pay now.
                          </p>
                        )}

                        <p style={{ fontWeight: 600, fontSize: 14, margin: '14px 0 6px' }}>Where should we deliver?</p>
                        <input className="input" placeholder="Full name" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} />
                        <input className="input" placeholder="Phone number" value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)} />
                        <textarea
                          className="input"
                          rows={2}
                          placeholder="Delivery address (hostel, room, street, landmark)"
                          value={buyerAddress}
                          onChange={(e) => setBuyerAddress(e.target.value)}
                        />
                        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
                          <input type="checkbox" checked={saveDetails} onChange={(e) => setSaveDetails(e.target.checked)} />
                          Save these details for next time
                        </label>
                      </>
                    )}
                  </div>
                )}

                {payTogether ? (
                  <>
                    {!allQuote && allBusy && <p className="text-muted" style={{ fontSize: 14 }}>Working out your total...</p>}
                    {allQuote && allQuote.shops.map((s) => (
                      <div key={s.vendorId} style={{ fontSize: 13, marginBottom: 10, paddingBottom: 8, borderBottom: '1px solid var(--border)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <strong>{shopNames[s.vendorId] || s.name}</strong>
                          <strong>{money(s.total)}</strong>
                        </div>
                        <div className="text-muted">
                          Items {money(s.subtotal)} · Service fee {money(s.serviceFee)}
                          {s.credit > 0 ? ' · Credit −' + money(s.credit) : ''}
                          {s.discount > 0 ? ' · Promo −' + money(s.discount) : ''}
                        </div>
                        {isDelivery && (
                          <div className="text-muted">
                            Delivery {s.freeDelivery > 0 ? 'FREE 🎁' : s.cashToRider > 0 ? money(s.cashToRider) + ' to the rider' : money(s.delivery)}
                          </div>
                        )}
                      </div>
                    ))}
                    <div style={{ borderTop: '1px solid var(--border)', margin: '14px 0', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <strong style={{ fontSize: 18 }}>Total</strong>
                      <strong style={{ fontSize: 20, color: 'var(--price)' }}>{allQuote ? money(allQuote.total) : '...'}</strong>
                    </div>
                  </>
                ) : (
                  <>
                    <Row label={'Subtotal (' + currentCount + ' item' + (currentCount === 1 ? '' : 's') + ')'} value={money(totals.subtotal)} />
                    <Row label="Service fee" value={money(serviceShown)} />
                    {creditUse > 0 && <Row label="DUZA credit" value={'−' + money(creditUse)} />}
                    {promoDiscount > 0 && <Row label={'Promo ' + freePromo.discountPercent + '% off 🎁'} value={'−' + money(promoDiscount)} />}
                    {isDelivery && (
                      <>
                        <Row
                          label="Delivery"
                          value={
                            isQuote ? (
                              'Set by the shop'
                            ) : promoFree ? (
                              <span>
                                <s style={{ opacity: 0.55, fontWeight: 400, marginRight: 8 }}>{money(fixedDeliveryFee)}</s>
                                FREE 🎁
                              </span>
                            ) : feePayment === 'on_arrival' ? (
                              money(riderFee) + ' to the rider'
                            ) : (
                              money(fixedDelivery + markupOnline)
                            )
                          }
                        />
                        <p className="text-muted" style={{ fontSize: 12, margin: '-4px 0 10px' }}>
                          {deliveryRule.mode === 'logistics'
                            ? '🛵 Delivered by a DUZA rider. You will get one delivery code for this order.' +
                              (deliveryRule.extra > 0
                                ? ' Delivery ' + money(deliveryRule.base) + ' + ' + money(deliveryRule.extra) + ' for ' + (deliveryRule.products - 1) + ' extra product' + (deliveryRule.products - 1 === 1 ? '' : 's') + '.'
                                : '')
                            : '🏪 This shop delivers this order itself.'}
                          {estimate ? ' 📅 Estimated delivery: ' + estimate + '.' : ''}
                        </p>
                      </>
                    )}
                    <div style={{ borderTop: '1px solid var(--border)', margin: '14px 0', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <strong style={{ fontSize: 18 }}>Total</strong>
                      <strong style={{ fontSize: 20, color: 'var(--price)' }}>{money(payNow)}</strong>
                    </div>
                    {isQuote && buyerLocation && canDeliver && (
                      <p className="text-muted" style={{ fontSize: 13, marginBottom: 12 }}>
                        You won't be charged yet. The shop will set the delivery fee, then you can pay from My Account → My Orders.
                      </p>
                    )}
                  </>
                )}

                {formError && <p style={{ color: 'var(--danger)', marginBottom: 12, fontSize: 14 }}>{formError}</p>}

                {payTogether ? (
                  <button
                    onClick={payAll}
                    disabled={busy || blocked || !allQuote || allBusy}
                    className="btn"
                    style={{ width: '100%', padding: 15, fontSize: 16, opacity: busy || blocked || !allQuote || allBusy ? 0.6 : 1 }}
                  >
                    {busy ? 'Opening payment...' : allQuote ? '🔒 Pay ' + money(allQuote.total) + ' for everything →' : 'Working out your total...'}
                  </button>
                ) : (
                  <button
                    onClick={handleContinue}
                    disabled={busy || blocked}
                    className="btn"
                    style={{ width: '100%', padding: 15, fontSize: 16, opacity: busy || blocked ? 0.6 : 1 }}
                  >
                    {busy ? 'Sending...' : isQuote ? 'Send delivery request →' : '🔒 Proceed to Checkout →'}
                  </button>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0' }}>
                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                  <span className="text-muted" style={{ fontSize: 13 }}>or</span>
                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                </div>

                <a href="/store" className="btn btn-secondary" style={{ display: 'block', textAlign: 'center' }}>Continue Shopping</a>
              </div>

              <div className="card" style={{ padding: 12, marginBottom: 12, background: 'var(--tint)', display: 'flex', gap: 12 }}>
                <span style={{ fontSize: 30 }}>🚚</span>
                <div>
                  <strong style={{ color: 'var(--ink)' }}>Fast delivery</strong>
                  <p className="text-muted" style={{ fontSize: 13, margin: '4px 0 0' }}>
                    Each shop sets its own delivery time. You'll see the estimated date before you pay.
                  </p>
                </div>
              </div>

              <div className="card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
                  <span style={{ fontSize: 22 }}>🛡️</span>
                  <div>
                    <strong style={{ fontSize: 14 }}>Secure Payments</strong>
                    <p className="text-muted" style={{ fontSize: 12, margin: '2px 0 0' }}>Paid securely online. DUZA never sees your card details.</p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
                  <span style={{ fontSize: 22 }}>🚚</span>
                  <div>
                    <strong style={{ fontSize: 14 }}>Pickup or Delivery</strong>
                    <p className="text-muted" style={{ fontSize: 12, margin: '2px 0 0' }}>Choose what suits you for each shop.</p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 12 }}>
                  <span style={{ fontSize: 22 }}>🧾</span>
                  <div>
                    <strong style={{ fontSize: 14 }}>Your Choice</strong>
                    <p className="text-muted" style={{ fontSize: 12, margin: '2px 0 0' }}>Pay shop by shop, or switch on "pay for all shops at once".</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
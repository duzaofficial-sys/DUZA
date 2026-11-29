import { randomUUID } from 'crypto'
import { admin } from './serverTools'
import { getSettings, feeFor, freeDeliveryAvailable, promoDiscountPercent } from './settings'
import { creditAvailable } from './rewards'
import { findLocation } from '../app/locations'
import { isLaunchOpen } from '../app/launch'

export function clean(value, max = 200) {
  return String(value || '').trim().slice(0, max)
}

async function loadVendor(vendorId) {
  const { data: vendor } = await admin
    .from('vendors')
    .select('id, name, is_approved, subscription_expires_at, offers_pickup, offers_delivery, delivery_fee, delivery_fee_mode, university')
    .eq('id', vendorId)
    .maybeSingle()
  if (!vendor || !vendor.is_approved) return { error: 'A shop in your cart is not available right now.' }
  if (!vendor.subscription_expires_at || new Date(vendor.subscription_expires_at) <= new Date()) {
    return { error: (vendor.name || 'A shop') + ' is not taking orders right now.' }
  }
  return { vendor }
}

async function priceLines(vendorId, rawLines) {
  if (!Array.isArray(rawLines) || rawLines.length === 0) return { error: 'Your cart is empty.' }
  if (rawLines.length > 50) return { error: 'There are too many items in this order.' }

  const wanted = {}
  for (const line of rawLines) {
    const productId = Number(line.id !== undefined ? line.id : line.product_id)
    const variantId = line.variantId ? Number(line.variantId) : 0
    const qty = Math.floor(Number(line.quantity))
    if (!productId || !qty || qty < 1 || qty > 99) return { error: 'One of the items in your cart is not valid.' }
    const key = productId + ':' + variantId
    if (!wanted[key]) wanted[key] = { productId, variantId, qty: 0 }
    wanted[key].qty += qty
  }
  const lines = Object.values(wanted)

  const { data: products } = await admin
    .from('products')
    .select('id, name, price, discount_price, stock, vendor_id, is_active, admin_hidden, has_variants, delivery_fee, vendor_delivers, vendor_delivery_fee')
    .in('id', [...new Set(lines.map((w) => w.productId))])
  const byId = {}
  for (const p of products || []) byId[p.id] = p

  const variantIds = lines.map((w) => w.variantId).filter(Boolean)
  const variantsById = {}
  if (variantIds.length > 0) {
    const { data: variantRows } = await admin
      .from('product_variants')
      .select('id, product_id, size, color, price, stock')
      .in('id', variantIds)
    for (const v of variantRows || []) variantsById[v.id] = v
  }

  const perVariant = {}
  for (const w of lines) {
    if (w.variantId) perVariant[w.variantId] = (perVariant[w.variantId] || 0) + w.qty
  }

  const items = []
  let subtotal = 0
  for (const w of lines) {
    const p = byId[w.productId]
    if (!p || p.vendor_id !== vendorId || !p.is_active || p.admin_hidden) {
      return { error: 'An item in your cart is no longer available.' }
    }
    const hasDiscount = p.discount_price && Number(p.discount_price) < Number(p.price)
    let price = hasDiscount ? Number(p.discount_price) : Number(p.price)
    let variantId = null
    let variantLabel = null

    if (p.has_variants) {
      const v = variantsById[w.variantId]
      if (!w.variantId || !v || v.product_id !== p.id) return { error: 'Please choose a size or colour for ' + p.name + '.' }
      const label = [v.size, v.color].filter(Boolean).join(' · ')
      if (Number(v.stock) < perVariant[w.variantId]) return { error: p.name + ' (' + label + ') only has ' + v.stock + ' left.' }
      if (v.price !== null && v.price !== undefined) price = Number(v.price)
      variantId = v.id
      variantLabel = label
    } else if (Number(p.stock) < w.qty) {
      return { error: p.name + ' only has ' + p.stock + ' left.' }
    }

    items.push({
      product_id: p.id, variant_id: variantId, variant_label: variantLabel, name: p.name, quantity: w.qty, price,
      delivery_fee: p.delivery_fee, vendor_delivers: p.vendor_delivers, vendor_delivery_fee: p.vendor_delivery_fee
    })
    subtotal += price * w.qty
  }
  return { items, subtotal }
}

// Who delivers, and what the delivery costs
function deliveryRule(items, vendor, settings) {
  const vendorItems = items.filter((i) => i.vendor_delivers)
  if (vendorItems.length > 0) {
    const fees = vendorItems.map((i) => Number(i.vendor_delivery_fee ?? vendor.delivery_fee ?? 0))
    return { mode: 'vendor', fee: Math.max(0, ...fees) }
  }
  const fees = items.map((i) =>
    i.delivery_fee === null || i.delivery_fee === undefined ? settings.default_delivery_fee : Number(i.delivery_fee)
  )
  const base = Math.max(...fees)
  const products = new Set(items.map((i) => i.product_id)).size
  const extra = Math.max(0, products - 1) * settings.extra_item_delivery_fee
  return { mode: 'logistics', fee: base + extra }
}

// Works out everything for ONE shop, without saving anything.
// opts.promo and opts.credit are shared when several shops are paid together.
export async function buildDraft(user, input, opts = {}) {
  let kind = 'cart'
  let vendorId = 0
  let rawLines = []
  let method = 'pickup'
  let feePayment = 'online'
  let deliveryFee = 0
  let details = null
  let requestId = null

  if (input.kind === 'request') {
    kind = 'request'
    requestId = Number(input.requestId)
    const { data: reqRow } = await admin.from('delivery_requests').select('*').eq('id', requestId).maybeSingle()
    if (!reqRow || reqRow.buyer_id !== user.id) return { error: 'We could not find that request.' }
    if (reqRow.status !== 'quoted') return { error: 'This request is not ready to pay yet.' }
    vendorId = reqRow.vendor_id
    rawLines = Array.isArray(reqRow.items) ? reqRow.items : []
    method = 'delivery'
    feePayment = reqRow.fee_payment === 'on_arrival' ? 'on_arrival' : 'online'
    deliveryFee = Number(reqRow.delivery_fee || 0)
    details = {
      name: clean(reqRow.buyer_name),
      phone: clean(reqRow.buyer_phone, 40),
      address: clean(reqRow.delivery_address, 400),
      location: clean(reqRow.buyer_location)
    }
  } else {
    vendorId = Number(input.vendorId)
    rawLines = input.items
    method = input.method === 'delivery' ? 'delivery' : 'pickup'
    feePayment = input.feePayment === 'on_arrival' ? 'on_arrival' : 'online'
  }

  const vendorResult = await loadVendor(vendorId)
  if (vendorResult.error) return { error: vendorResult.error }
  const vendor = vendorResult.vendor
  const settings = opts.settings || (await getSettings())

  const { data: launchRow } = await admin.from('platform_settings').select('value').eq('key', 'launch_date').maybeSingle()
  if (launchRow && Number(launchRow.value) * 1000 > Date.now()) {
    return { error: 'DUZA opens for orders on ' + new Date(Number(launchRow.value) * 1000).toDateString() + '.' }
  }
  if (!isLaunchOpen(vendor.university)) return { error: "DUZA is not open for " + vendor.name + "'s university yet." }

  if (method === 'pickup' && !vendor.offers_pickup) return { error: vendor.name + ' does not offer pickup.' }
  if (method === 'delivery' && !vendor.offers_delivery) return { error: vendor.name + ' does not offer delivery.' }

  if (kind === 'cart' && method === 'delivery') {
    const location = clean(input.location)
    const loc = findLocation(location)
    const sameCampus = !!loc && loc.type === 'campus' && location === vendor.university
    if (!sameCampus) return { error: 'For your location, please send a delivery request so the shop can set the fee.' }
    details = {
      name: clean(input.name),
      phone: clean(input.phone, 40),
      address: clean(input.address, 400),
      location
    }
    if (!details.name || !details.phone || !details.address) {
      return { error: 'Please fill in your name, phone number and delivery address.' }
    }
  }

  const priced = await priceLines(vendorId, rawLines)
  if (priced.error) return { error: priced.error }

  const subtotal = priced.subtotal
  const fee = feeFor(subtotal, settings)
  const rule = deliveryRule(priced.items, vendor, settings)
  if (kind === 'cart' && method === 'delivery') {
    if (rule.mode === 'vendor' && vendor.delivery_fee_mode === 'quote') {
      return { error: vendor.name + ': please send a delivery request so the shop can set the fee.' }
    }
    deliveryFee = rule.fee
    details = { ...details, delivery_mode: rule.mode }
  }
  if (kind === 'request') details = { ...details, delivery_mode: 'vendor' }

  // Free delivery (and, for the first few customers, 5% off) is paid by DUZA. It is used once per payment.
  let promoDelivery = 0
  let promoDiscount = 0
  const promoTaken = opts.promo && opts.promo.used
  if (!promoTaken && kind === 'cart' && method === 'delivery' && deliveryFee > 0 && subtotal >= settings.promo_min_order) {
    if (await freeDeliveryAvailable(user.id, settings)) {
      promoDelivery = deliveryFee
      const pct = await promoDiscountPercent(settings)
      if (pct > 0) promoDiscount = Math.round((subtotal * pct) / 100)
      if (opts.promo) opts.promo.used = true
    }
  }
  if (promoDelivery > 0) details = { ...details, free_delivery: promoDelivery }
  if (promoDiscount > 0) details = { ...details, promo_discount: promoDiscount }

  // Paying the rider in cash on arrival. A free-delivery promo overrides it.
  const onArrival = feePayment === 'on_arrival' && promoDelivery === 0
  const online = onArrival ? 0 : deliveryFee - promoDelivery
  const rider = onArrival ? deliveryFee : 0
  // DUZA's add-on on every paid delivery. Folded into what the customer sees, never shown to riders.
  const markup = method === 'delivery' && deliveryFee > 0 && promoDelivery === 0 ? settings.delivery_markup : 0
  const creditAvail = opts.credit ? opts.credit.left : await creditAvailable(user.id)
  const creditUsed = Math.min(creditAvail, fee)
  if (opts.credit) opts.credit.left -= creditUsed
  const beforeFee = subtotal + fee - creditUsed - promoDiscount + online + markup
  if (markup > 0) details = { ...details, delivery_markup: markup }

  // The shop's bank details are needed so DUZA can pay it out
  const { data: payoutInfo } = await admin
    .from('vendor_payouts')
    .select('bank_code, account_number')
    .eq('vendor_id', vendorId)
    .maybeSingle()
  if (!payoutInfo || !payoutInfo.bank_code || !payoutInfo.account_number) {
    return { error: vendor.name + ' has not added its bank details yet. Please try again later.' }
  }

  return {
    settings,
    draft: {
      kind, vendorId, vendorName: vendor.name, requestId, items: priced.items, subtotal, serviceFee: fee,
      online, rider, creditUsed, promoDiscount, promoDelivery, markup, onArrival, method, details, beforeFee
    }
  }
}

// Saves one shop's checkout. The payment company's fee is added here.
export async function saveCheckout(user, draft, processorFee, groupRef) {
  const total = draft.beforeFee + processorFee
  const details = processorFee > 0 ? { ...(draft.details || {}), processor_fee: processorFee } : draft.details
  const reference = 'duza_' + randomUUID().replace(/-/g, '')
  const { data: checkout, error } = await admin
    .from('checkouts')
    .insert({
      reference,
      buyer_id: user.id,
      vendor_id: draft.vendorId,
      kind: draft.kind,
      request_id: draft.requestId,
      items: draft.items,
      subtotal: draft.subtotal,
      service_fee: draft.serviceFee,
      delivery_charge: draft.online,
      rider_fee: draft.rider,
      credit_used: draft.creditUsed,
      total,
      method: draft.method,
      details,
      status: 'initialized',
      ...(groupRef ? { group_ref: groupRef } : {})
    })
    .select()
    .single()
  if (error) {
    console.error('CHECKOUT SAVE FAILED:', error)
    return { error: 'Could not start the payment. Please try again.' }
  }
  return { checkout, total, reference }
}
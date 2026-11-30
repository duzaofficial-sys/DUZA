import { randomUUID } from 'crypto'
import { NextResponse } from 'next/server'
import { admin, getUser, paystackRequest } from '../../../../lib/serverTools'
import { getSettings, processorFeeFor } from '../../../../lib/settings'
import { creditAvailable } from '../../../../lib/rewards'
import { buildDraft, saveCheckout } from '../../../../lib/checkout'
import { shoppingClosedFor } from '../../../../lib/access'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

export async function POST(req) {
  const user = await getUser(req)
  const closed = await shoppingClosedFor(user.id)
  if (closed) return NextResponse.json({ error: closed }, { status: 403 })
  if (!user) return fail('Please log in first.', 401)

  if (String(process.env.PAYMENT_PROVIDER || '').replace(/["']/g, '').trim().toLowerCase() !== 'monnify') {
    return fail('Paying for everything at once is not available yet. Please pay shop by shop.')
  }

  let body
  try {
    body = await req.json()
  } catch (e) {
    return fail('That request was not valid.')
  }
  const groups = Array.isArray(body.groups) ? body.groups : []
  if (groups.length < 2 || groups.length > 8) return fail('Choose at least two shops to pay together.')
  if (new Set(groups.map((g) => Number(g.vendorId))).size !== groups.length) return fail('Each shop can only appear once.')

  const settings = await getSettings()
  const promo = { used: false }
  const credit = { left: await creditAvailable(user.id) }
  const drafts = []
  for (const g of groups) {
    const built = await buildDraft(
      user,
      { kind: 'cart', vendorId: g.vendorId, items: g.items, method: body.method, feePayment: body.feePayment, location: body.location, name: body.name, phone: body.phone, address: body.address },
      { settings, promo, credit }
    )
    if (built.error) return fail(built.error)
    drafts.push(built.draft)
  }

  // The payment company charges once, on the whole amount. Share that fee between the shops.
  const sumBefore = drafts.reduce((sum, d) => sum + d.beforeFee, 0)
  const processorTotal = processorFeeFor(sumBefore, settings)
  let left = processorTotal
  const shares = drafts.map((d, i) => {
    if (i === drafts.length - 1) return left
    const share = Math.round((processorTotal * d.beforeFee) / sumBefore)
    left -= share
    return share
  })
  const groupTotal = sumBefore + processorTotal

  if (body.preview) {
    return NextResponse.json({
      preview: true,
      total: groupTotal,
      shops: drafts.map((d, i) => ({
        vendorId: d.vendorId,
        name: d.vendorName,
        subtotal: d.subtotal,
        serviceFee: d.serviceFee + shares[i] + (d.onArrival ? d.markup : 0),
        credit: d.creditUsed,
        discount: d.promoDiscount,
        delivery: d.onArrival ? 0 : d.online + d.markup,
        freeDelivery: d.promoDelivery,
        cashToRider: d.rider,
        total: d.beforeFee + shares[i]
      }))
    })
  }

  const groupRef = 'duzag_' + randomUUID().replace(/-/g, '')
  for (let i = 0; i < drafts.length; i++) {
    const saved = await saveCheckout(user, drafts[i], shares[i], groupRef)
    if (saved.error) {
      await admin.from('checkouts').update({ status: 'failed' }).eq('group_ref', groupRef)
      return fail(saved.error, 500)
    }
  }

  let origin = req.headers.get('origin')
  if (!origin && process.env.SITE_URL) {
    try {
      origin = new URL(process.env.SITE_URL).origin
    } catch (e) {}
  }
  if (!origin) origin = new URL(req.url).origin

  const init = await paystackRequest('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      email: user.email,
      amount: Math.round(groupTotal * 100),
      reference: groupRef,
      currency: 'NGN',
      callback_url: origin + '/checkout/complete-all',
      metadata: { group: true, shops: drafts.length }
    })
  })
  if (!init || !init.ok || !init.json || !init.json.data || !init.json.data.authorization_url) {
    console.error('GROUP PAYMENT START FAILED:', JSON.stringify(init && init.json))
    await admin.from('checkouts').update({ status: 'failed' }).eq('group_ref', groupRef)
    const reason = init && init.json && init.json.message
    return fail(
      process.env.NODE_ENV !== 'production' && reason ? 'Payment provider says: ' + reason : 'Could not start the payment. Please try again.',
      502
    )
  }
  if (init.json.data.access_code) {
    await admin.from('checkouts').update({ provider_ref: init.json.data.access_code }).eq('group_ref', groupRef)
  }
  return NextResponse.json({ url: init.json.data.authorization_url, reference: groupRef })
}
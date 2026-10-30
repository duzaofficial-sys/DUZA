import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { admin, getUser, paystackRequest } from '../../../../lib/serverTools'
import { PROMOTION_WEEKS } from '../../../../lib/platformPayments'
import { getSettings } from '../../../../lib/settings'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

export async function POST(req) {
  const user = await getUser(req)
  if (!user) return fail('Please log in first.', 401)

  let body
  try {
    body = await req.json()
  } catch (e) {
    return fail('That request was not valid.')
  }

  const { data: vendor } = await admin
    .from('vendors')
    .select('id, is_approved')
    .eq('user_id', user.id)
    .maybeSingle()
  if (!vendor) return fail('You need a vendor account first.', 403)
  const settings = await getSettings()

  let kind = body.kind
  let amount = 0
  let weeks = null
  let productId = null
  let discountUsed = false

  if (kind === 'subscription') {
    amount = settings.subscription_price
     const { data: reward } = await admin
       .from('vendor_rewards')
      .select('discount_months_left')
      .eq('vendor_id', vendor.id)
      .maybeSingle()
    if (reward && reward.discount_months_left > 0) {
      const { data: pctRow } = await admin
        .from('platform_settings')
        .select('value')
        .eq('key', 'vendor_discount_percent')
        .maybeSingle()
      const pct = pctRow ? Number(pctRow.value) : 50
      amount = Math.round((amount * (100 - pct)) / 100)
      discountUsed = true
    }
  } else if (kind === 'promotion') {
    weeks = Number(body.weeks)
    if (!PROMOTION_WEEKS.includes(weeks)) return fail('Choose 1, 2 or 4 weeks.')
    if (!vendor.is_approved) return fail('Your shop must be approved before you can promote products.', 403)
    const { data: product } = await admin
      .from('products')
      .select('id, vendor_id, is_active')
      .eq('id', body.productId)
      .maybeSingle()
    if (!product || product.vendor_id !== vendor.id || !product.is_active) {
      return fail('Pick one of your active products.')
    }
    productId = String(product.id)
    amount = weeks * settings.promotion_price_per_week
  } else {
    return fail('Unknown payment type.')
  }

  const reference = 'PP-' + randomUUID().replace(/-/g, '').slice(0, 20)

  const { error: saveError } = await admin.from('platform_payments').insert({
    reference,
    user_id: user.id,
    vendor_id: vendor.id,
    kind,
    product_id: productId,
    weeks,
    amount,
    discount_used: discountUsed
  })
  if (saveError) return fail('Could not start the payment. Please try again.', 500)

  const origin = new URL(req.url).origin
  const result = await paystackRequest('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      email: user.email,
      amount: amount * 100,
      reference,
      callback_url: origin + '/payment/complete',
      metadata: { kind, vendor_id: vendor.id }
    })
  })
  if (!result.ok || !result.json.data) {
    return fail((result.json && result.json.message) || 'Paystack could not start the payment.', 502)
  }

  return NextResponse.json({ url: result.json.data.authorization_url })
}
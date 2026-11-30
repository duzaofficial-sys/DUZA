import { NextResponse } from 'next/server'
import { admin, getUser, paystackRequest } from '../../../../lib/serverTools'
import { processorFeeFor } from '../../../../lib/settings'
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

  let body
  try {
    body = await req.json()
  } catch (e) {
    return fail('That request was not valid.')
  }

  const built = await buildDraft(user, body)
  if (built.error) return fail(built.error)

  const processorFee = processorFeeFor(built.draft.beforeFee, built.settings)
  const saved = await saveCheckout(user, built.draft, processorFee, null)
  if (saved.error) return fail(saved.error, 500)
  const { checkout, total, reference } = saved

  // Use the address the customer is really on. SITE_URL is only a backup.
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
      amount: Math.round(total * 100),
      reference,
      currency: 'NGN',
      callback_url: origin + '/checkout/complete',
      metadata: { checkout_id: checkout.id, vendor_id: built.draft.vendorId, kind: built.draft.kind }
    })
  })

  if (!init || !init.ok || !init.json || !init.json.data || !init.json.data.authorization_url) {
    console.error('PAYMENT START FAILED:', JSON.stringify(init && init.json))
    await admin.from('checkouts').update({ status: 'failed' }).eq('id', checkout.id)
    const reason = init && init.json && init.json.message
    return fail(
      process.env.NODE_ENV !== 'production' && reason ? 'Payment provider says: ' + reason : 'Could not start the payment. Please try again.',
      502
    )
  }

  if (init.json.data.access_code) {
    await admin.from('checkouts').update({ provider_ref: init.json.data.access_code }).eq('id', checkout.id)
  }

  return NextResponse.json({ url: init.json.data.authorization_url, reference })
}
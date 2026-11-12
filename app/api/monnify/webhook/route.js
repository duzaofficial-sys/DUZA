import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { verifyMonnifySignature } from '../../../../lib/monnify'
import { POST as paymentHandler } from '../../paystack/webhook/route'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Monnify tells us a payment succeeded. We pass it to the existing payment handler,
// which checks the payment with Monnify again before creating anything.
export async function POST(req) {
  const raw = await req.text()
  if (!verifyMonnifySignature(raw, req.headers.get('monnify-signature'))) {
    return NextResponse.json({ error: 'Bad signature' }, { status: 401 })
  }
  let event
  try {
    event = JSON.parse(raw)
  } catch (e) {
    return NextResponse.json({ error: 'Bad body' }, { status: 400 })
  }
  if (event.eventType !== 'SUCCESSFUL_TRANSACTION') return NextResponse.json({ received: true })
  const data = event.eventData || {}
  if (!data.paymentReference) return NextResponse.json({ received: true })

  const inner = JSON.stringify({
    event: 'charge.success',
    data: { reference: data.paymentReference, status: 'success', amount: Math.round(Number(data.amountPaid || 0) * 100) }
  })
  // The existing handler checks this signature with PAYSTACK_SECRET_KEY, so keep that value in your settings
  const signature = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY || '').update(inner).digest('hex')
  const forwarded = new Request(req.url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-paystack-signature': signature },
    body: inner
  })
  return paymentHandler(forwarded)
}
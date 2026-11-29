import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { admin, fulfilReference } from '../../../../lib/serverTools'
import { verifyMonnifySignature } from '../../../../lib/monnify'
import { POST as paymentHandler } from '../../paystack/webhook/route'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Monnify tells us a payment succeeded. Each order is created only after the payment is checked again.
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
  const reference = data.paymentReference
  if (!reference) return NextResponse.json({ received: true })

  // A payment that covers several shops
  if (String(reference).startsWith('duzag_')) {
    const { data: children } = await admin.from('checkouts').select('reference').eq('group_ref', reference)
    for (const child of children || []) {
      try {
        await fulfilReference(child.reference)
      } catch (e) {
        console.error('GROUP FULFIL FAILED:', child.reference, e)
      }
    }
    return NextResponse.json({ received: true })
  }

  const inner = JSON.stringify({
    event: 'charge.success',
    data: { reference, status: 'success', amount: Math.round(Number(data.amountPaid || 0) * 100) }
  })
  const signature = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY || '').update(inner).digest('hex')
  const forwarded = new Request(req.url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-paystack-signature': signature },
    body: inner
  })
  return paymentHandler(forwarded)
}
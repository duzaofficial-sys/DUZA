import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { fulfilReference } from '../../../../lib/serverTools'
import { fulfilPlatformPayment } from '../../../../lib/platformPayments'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req) {
  const raw = await req.text()
  const signature = req.headers.get('x-paystack-signature') || ''
  const expected = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY).update(raw).digest('hex')

  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  let event
  try {
    event = JSON.parse(raw)
  } catch (e) {
    return NextResponse.json({ error: 'Bad body' }, { status: 400 })
  }

  if (event.event === 'charge.success' && event.data && event.data.reference) {
    const reference = String(event.data.reference)
    try {
      if (reference.startsWith('PP-')) {
        await fulfilPlatformPayment(reference)
      } else {
        await fulfilReference(reference)
      }
    } catch (e) {
      console.error('WEBHOOK FAILED:', reference, e)
      return NextResponse.json({ error: 'Could not process' }, { status: 500 })
    }
  }

  return NextResponse.json({ received: true })
}
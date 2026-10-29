import { NextResponse } from 'next/server'
import { admin, getUser } from '../../../../lib/serverTools'
import { fulfilPlatformPayment } from '../../../../lib/platformPayments.js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req) {
  const user = await getUser(req)
  if (!user) return NextResponse.json({ error: 'Please log in first.' }, { status: 401 })

  let body
  try {
    body = await req.json()
  } catch (e) {
    return NextResponse.json({ error: 'That request was not valid.' }, { status: 400 })
  }

  const reference = String(body.reference || '')
  const { data: row } = await admin
    .from('platform_payments')
    .select('user_id')
    .eq('reference', reference)
    .maybeSingle()
  if (!row || row.user_id !== user.id) {
    return NextResponse.json({ error: 'Payment not found.' }, { status: 404 })
  }

  const result = await fulfilPlatformPayment(reference)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })
  return NextResponse.json({ success: true, kind: result.kind })
}
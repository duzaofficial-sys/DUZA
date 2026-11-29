import { NextResponse } from 'next/server'
import { admin, getUser, fulfilReference } from '../../../../lib/serverTools'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req) {
  const user = await getUser(req)
  if (!user) return NextResponse.json({ ok: false, error: 'Please log in first.' }, { status: 401 })
  let body
  try {
    body = await req.json()
  } catch (e) {
    return NextResponse.json({ ok: false, error: 'That request was not valid.' }, { status: 400 })
  }
  const reference = String(body.reference || '')
  const { data: children } = await admin
    .from('checkouts')
    .select('reference, vendor_id')
    .eq('group_ref', reference)
    .eq('buyer_id', user.id)
  if (!children || children.length === 0) {
    return NextResponse.json({ ok: false, status: 'unknown', error: 'We could not find that payment.' })
  }

  const orders = []
  let pending = false
  let problem = null
  for (const child of children) {
    const result = await fulfilReference(child.reference)
    if (result.ok) orders.push({ orderId: result.orderId, vendorId: result.vendorId })
    else if (result.status === 'pending') pending = true
    else if (!problem) problem = result
  }

  if (orders.length === 0) {
    if (pending) return NextResponse.json({ ok: false, status: 'pending', error: 'The payment is still being confirmed.' })
    return NextResponse.json({ ok: false, status: (problem && problem.status) || 'error', error: (problem && problem.error) || 'We could not confirm your payment.' })
  }
  return NextResponse.json({ ok: true, orders, partial: orders.length < children.length })
}
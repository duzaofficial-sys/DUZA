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
  const { data: checkout } = await admin.from('checkouts').select('buyer_id').eq('reference', reference).maybeSingle()
  if (!checkout || checkout.buyer_id !== user.id) {
    return NextResponse.json({ ok: false, status: 'unknown', error: 'We could not find that payment.' }, { status: 404 })
  }

  const result = await fulfilReference(reference)
  return NextResponse.json(result)
}
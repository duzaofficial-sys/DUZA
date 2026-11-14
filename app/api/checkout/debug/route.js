import { NextResponse } from 'next/server'
import { admin } from '../../../../lib/serverTools'
import { monnifyDetails } from '../../../../lib/monnify'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req) {
  const reference = new URL(req.url).searchParams.get('reference')
  if (!reference || !reference.startsWith('duza_')) return NextResponse.json({ error: 'Add ?reference=duza_...' }, { status: 400 })
  const { data: row } = await admin
    .from('checkouts')
    .select('total, subtotal, service_fee, delivery_charge, rider_fee, credit_used, status, method')
    .eq('reference', reference)
    .maybeSingle()
  if (!row) return NextResponse.json({ error: 'No checkout with that reference' }, { status: 404 })
  return NextResponse.json({
    whatDuzaExpected: { total: row.total, items: row.subtotal, serviceFee: row.service_fee, delivery: row.delivery_charge, credit: row.credit_used, status: row.status },
    whatMonnifySays: await monnifyDetails(reference)
  })
}
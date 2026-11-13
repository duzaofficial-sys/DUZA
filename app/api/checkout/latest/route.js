import { NextResponse } from 'next/server'
import { admin, getUser } from '../../../../lib/serverTools'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// When the payment company does not send our reference back, find this customer's newest checkout
export async function GET(req) {
  const user = await getUser(req)
  if (!user) return NextResponse.json({ error: 'Please log in first.' }, { status: 401 })
  const { data } = await admin
    .from('checkouts')
    .select('reference, status')
    .eq('buyer_id', user.id)
    .neq('status', 'failed')
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle()
  return NextResponse.json({ reference: data ? data.reference : null })
}
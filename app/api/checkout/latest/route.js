import { NextResponse } from 'next/server'
import { admin, getUser } from '../../../../lib/serverTools'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// When the payment company does not send our reference back, find this customer's newest checkout
export async function GET(req) {
  const user = await getUser(req)
  if (!user) return NextResponse.json({ error: 'Please log in first.' }, { status: 401 })
  const wantsGroup = new URL(req.url).searchParams.get('group')
  let query = admin.from('checkouts').select('reference, group_ref').eq('buyer_id', user.id).neq('status', 'failed')
  if (wantsGroup) query = query.not('group_ref', 'is', null)
  const { data } = await query.order('id', { ascending: false }).limit(1).maybeSingle()
  return NextResponse.json({ reference: data ? (wantsGroup ? data.group_ref : data.reference) : null })
}
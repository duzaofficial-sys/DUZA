import { NextResponse } from 'next/server'
import { admin, getUser } from '../../../../lib/serverTools'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function no(reason) {
  return NextResponse.json({ ok: false, reason })
}

export async function POST(req) {
  const user = await getUser(req)
  if (!user) return NextResponse.json({ error: 'Please log in first.' }, { status: 401 })

  const { data: flag } = await admin.from('platform_settings').select('value').eq('key', 'referrals_enabled').maybeSingle()
  if (!flag || Number(flag.value) < 1) return no('off')

  let body
  try {
    body = await req.json()
  } catch (e) {
    return no('bad request')
  }
  const code = String(body.code || '').trim().toUpperCase()
  if (!/^[A-Z0-9]{2,20}$/.test(code)) return no('bad code')

  // Only brand-new accounts that have never ordered
  if (Date.now() - new Date(user.created_at).getTime() > 48 * 60 * 60 * 1000) return no('not new')
  const { count } = await admin.from('orders').select('id', { count: 'exact', head: true }).eq('buyer_id', user.id)
  if (count && count > 0) return no('not new')

  let referrer = null
  let kind = 'customer'
  let vendorId = null
  if (/^V\d+$/.test(code)) {
    const { data: vendor } = await admin
      .from('vendors')
      .select('id, user_id, is_approved')
      .eq('id', Number(code.slice(1)))
      .maybeSingle()
    if (!vendor || !vendor.is_approved) return no('unknown code')
    referrer = vendor.user_id
    kind = 'vendor'
    vendorId = vendor.id
  } else {
    const { data: owner } = await admin.from('referral_codes').select('user_id').eq('code', code).maybeSingle()
    if (!owner) return no('unknown code')
    referrer = owner.user_id
  }
  if (referrer === user.id) return no('own code')

  const { error } = await admin.from('referrals').insert({
    referred_user_id: user.id,
    referrer_user_id: referrer,
    kind,
    vendor_id: vendorId,
    code
  })
  return NextResponse.json({ ok: !error })
}
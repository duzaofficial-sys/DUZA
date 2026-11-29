import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { admin } from '../../../../lib/serverTools'
import { sendToUser } from '../../../../lib/push'
import { sendNotificationEmail } from '../../../../lib/emailEvents'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const vendorLink = { order: '/dashboard?go=orders', message: '/dashboard?go=messages', review: '/dashboard?go=reviews', report: '/dashboard?go=orders', payout: '/dashboard?go=payouts', promotion: '/dashboard?go=promotions', subscription: '/subscribe', stock: '/dashboard?go=products' }

function same(a, b) {
  const x = Buffer.from(String(a || ''))
  const y = Buffer.from(String(b || ''))
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

export async function POST(req) {
  if (!same(req.headers.get('x-push-secret'), process.env.PUSH_HOOK_SECRET)) {
    return NextResponse.json({ error: 'No' }, { status: 401 })
  }
  let event
  try {
    event = await req.json()
  } catch (e) {
    return NextResponse.json({ received: true })
  }
  const record = event && event.record
  if (!record || event.type !== 'INSERT') return NextResponse.json({ received: true })

  try {
    if (event.table === 'user_notifications') {
      await sendToUser(record.user_id, { title: 'DUZA', body: String(record.message || '').slice(0, 200), url: record.link || '/account?tab=orders' })
    } else if (event.table === 'notifications') {
      const { data: shop } = await admin.from('vendors').select('user_id').eq('id', record.vendor_id).maybeSingle()
      if (shop && shop.user_id) {
        await sendToUser(shop.user_id, { title: 'DUZA shop', body: String(record.message || '').slice(0, 200), url: vendorLink[record.type] || '/dashboard' })
      }
    }
  } catch (e) {
    console.error('PUSH HOOK FAILED:', e)
  }
  try {
    await sendNotificationEmail(event.table, record)
  } catch (e) {
    console.error('EMAIL HOOK FAILED:', e)
  }
  // Always answer 200 so the database does not keep retrying
  return NextResponse.json({ received: true })
}
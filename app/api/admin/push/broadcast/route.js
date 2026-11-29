import { NextResponse } from 'next/server'
import { admin, getUser } from '../../../../../lib/serverTools'
import { tokenIsTwoStep } from '../../../../../lib/settings'
import { sendToSubscriptions } from '../../../../../lib/push'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

async function checkAdmin(req) {
  const user = await getUser(req)
  if (!user) return { error: fail('Please log in first.', 401) }
  const { data: row } = await admin.from('admins').select('id').eq('user_id', user.id).maybeSingle()
  if (!row) return { error: fail('Only DUZA admins can do this.', 403) }
  if (!tokenIsTwoStep(req)) return { error: fail('Please finish your two-step login first.', 403) }
  return { user }
}

export async function GET(req) {
  const check = await checkAdmin(req)
  if (check.error) return check.error
  const { data } = await admin.from('push_broadcasts').select('*').order('id', { ascending: false }).limit(15)
  const { count } = await admin.from('push_subscriptions').select('id', { count: 'exact', head: true })
  return NextResponse.json({ history: data || [], phones: count || 0 })
}

export async function POST(req) {
  const check = await checkAdmin(req)
  if (check.error) return check.error
  let body
  try {
    body = await req.json()
  } catch (e) {
    return fail('That request was not valid.')
  }
  const title = String(body.title || '').trim().slice(0, 60)
  const text = String(body.body || '').trim().slice(0, 160)
  const link = String(body.link || '/store').trim()
  const audience = ['all', 'customers', 'vendors', 'me'].includes(body.audience) ? body.audience : 'me'
  if (!title || !text) return fail('Write a title and a message.')
  if (!link.startsWith('/')) return fail('The link must start with / (for example /store).')

  if (audience !== 'me') {
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    const { count } = await admin
      .from('push_broadcasts')
      .select('id', { count: 'exact', head: true })
      .neq('audience', 'me')
      .gte('created_at', since)
    if ((count || 0) >= 3) return fail('You have already sent 3 alerts in the last hour. Please wait, so people are not annoyed.')
  }

  let query = admin.from('push_subscriptions').select('user_id, endpoint, p256dh, auth')
  if (audience === 'me') query = query.eq('user_id', check.user.id)
  const { data: subs } = await query.limit(20000)
  let list = subs || []

  if (audience === 'vendors' || audience === 'customers') {
    const { data: vendors } = await admin.from('vendors').select('user_id')
    const vendorIds = new Set((vendors || []).map((v) => v.user_id))
    list = list.filter((s) => (audience === 'vendors' ? vendorIds.has(s.user_id) : !vendorIds.has(s.user_id)))
  }

  const result = await sendToSubscriptions(list, { title, body: text, url: link })
  if (result.error) return fail(result.error, 500)

  await admin.from('push_broadcasts').insert({
    title, body: text, link, audience, sent_count: result.sent, failed_count: result.failed, created_by: check.user.id
  })
  return NextResponse.json({ success: true, sent: result.sent, failed: result.failed, total: list.length })
}
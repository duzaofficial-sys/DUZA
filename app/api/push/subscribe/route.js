import { NextResponse } from 'next/server'
import { admin, getUser } from '../../../../lib/serverTools'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req) {
  const user = await getUser(req)
  if (!user) return NextResponse.json({ error: 'Please log in first.' }, { status: 401 })
  let body
  try {
    body = await req.json()
  } catch (e) {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  }
  const sub = body.subscription
  if (!sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
    return NextResponse.json({ error: 'That subscription is not valid.' }, { status: 400 })
  }
  const { error } = await admin.from('push_subscriptions').upsert(
    {
      user_id: user.id,
      endpoint: String(sub.endpoint).slice(0, 1000),
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      user_agent: String(req.headers.get('user-agent') || '').slice(0, 300)
    },
    { onConflict: 'endpoint' }
  )
  if (error) return NextResponse.json({ error: 'Could not save.' }, { status: 500 })
  return NextResponse.json({ success: true })
}

export async function DELETE(req) {
  const user = await getUser(req)
  if (!user) return NextResponse.json({ error: 'Please log in first.' }, { status: 401 })
  let body
  try {
    body = await req.json()
  } catch (e) {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  }
  if (body.endpoint) await admin.from('push_subscriptions').delete().eq('endpoint', body.endpoint).eq('user_id', user.id)
  return NextResponse.json({ success: true })
}
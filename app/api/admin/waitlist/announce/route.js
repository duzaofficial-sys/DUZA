import { NextResponse } from 'next/server'
import { admin, getUser } from '../../../../../lib/serverTools'
import { emailLayout, sendEmail, siteUrl } from '../../../../../lib/email'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

function mail() {
  return {
    subject: 'DUZA is open! 🎉',
    html: emailLayout({
      heading: 'DUZA is open!',
      bodyHtml: '<p>Good news: shops on campus are ready, and you can now create your free account and start shopping.</p><p style="font-size:12px;color:#6B7280;">You got this one-time email because you joined our waiting list on shopduza.com.</p>',
      buttonText: 'Start shopping',
      buttonUrl: siteUrl() + '/login?role=customer'
    })
  }
}

export async function POST(req) {
  const user = await getUser(req)
  if (!user) return NextResponse.json({ error: 'Please log in first.' }, { status: 401 })
  const { data: row } = await admin.from('admins').select('user_id').eq('user_id', user.id).maybeSingle()
  if (!row) return NextResponse.json({ error: 'Only DUZA admins can do this.' }, { status: 403 })

  let body = {}
  try {
    body = await req.json()
  } catch (e) {}

  // A test goes only to the admin's own address
  if (body.test) {
    const r = await sendEmail({ to: user.email, ...mail() })
       if (!r.ok) return NextResponse.json({ error: 'The test email could not be sent: ' + (r.error || 'unknown reason') }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  const { data: batch } = await admin.from('waitlist').select('id, email').is('notified_at', null).order('id').limit(100)
  const list = batch || []
  let sent = 0
  let failed = 0
  let firstError = ''
  for (let i = 0; i < list.length; i += 10) {
    await Promise.all(
      list.slice(i, i + 10).map(async (w) => {
        const r = await sendEmail({ to: w.email, ...mail() })
        if (r.ok) {
          sent++
          await admin.from('waitlist').update({ notified_at: new Date().toISOString() }).eq('id', w.id)
        } else { failed++; if (!firstError) firstError = r.error }
      })
    )
  }
  const { count } = await admin.from('waitlist').select('id', { count: 'exact', head: true }).is('notified_at', null)
  return NextResponse.json({ sent, failed, remaining: count || 0,firstError})
}
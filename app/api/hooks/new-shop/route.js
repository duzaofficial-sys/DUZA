import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { admin } from '../../../../lib/serverTools'
import { emailLayout, sendEmail, siteUrl, esc } from '../../../../lib/email'
import { sendToUser } from '../../../../lib/push'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function same(a, b) {
  const x = Buffer.from(String(a || ''))
  const y = Buffer.from(String(b || ''))
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y)
}

async function emailOf(userId) {
  try {
    const { data } = await admin.auth.admin.getUserById(userId)
    return (data && data.user && data.user.email) || null
  } catch (e) {
    return null
  }
}

export async function POST(req) {
  if (!same(req.headers.get('x-hook-secret'), process.env.ADMIN_HOOK_SECRET)) {
    return NextResponse.json({ error: 'No' }, { status: 401 })
  }
  let body
  try {
    body = await req.json()
  } catch (e) {
    return NextResponse.json({ received: true })
  }
  const id = parseInt(body && body.vendor_id, 10)
  if (!id) return NextResponse.json({ received: true })

  try {
    // The details always come from the database, never from the request
    const { data: shop } = await admin
      .from('vendors')
      .select('id, name, business_category, university, user_id, is_approved')
      .eq('id', id)
      .maybeSingle()
    if (!shop || shop.is_approved === true) return NextResponse.json({ received: true })

    const owner = await emailOf(shop.user_id)
    const row = (a, b) => '<tr><td style="padding:6px 0;color:#6B7280;">' + a + '</td><td style="padding:6px 0;text-align:right;"><strong>' + b + '</strong></td></tr>'
    const html = emailLayout({
      heading: 'A new shop is waiting for your approval',
      bodyHtml:
        '<p>Someone just opened a shop on DUZA. It stays hidden until you approve it.</p>' +
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:8px 0;">' +
        row('Shop', esc(shop.name || '(no name yet)')) +
        row('Category', esc(shop.business_category || 'Not chosen yet')) +
        row('Location', esc(shop.university || 'Not chosen yet')) +
        row('Owner email', esc(owner || 'unknown')) +
        '</table>',
      buttonText: 'Review in admin',
      buttonUrl: siteUrl() + '/admin'
    })

    const { data: admins } = await admin.from('admins').select('user_id')
    for (const a of admins || []) {
      const to = await emailOf(a.user_id)
      if (to) await sendEmail({ to, subject: 'New shop waiting for approval: ' + (shop.name || 'unnamed shop'), html })
      try {
        await sendToUser(a.user_id, { title: 'New shop to approve', body: (shop.name || 'A new shop') + ' is waiting for approval.', url: '/admin' })
      } catch (e) {}
    }
  } catch (e) {
    console.error('NEW SHOP HOOK FAILED:', e)
  }
  // Always answer 200 so the database never keeps retrying
  return NextResponse.json({ received: true })
}
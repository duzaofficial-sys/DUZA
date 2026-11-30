import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { admin } from '../../../../lib/serverTools'
import { emailLayout, sendEmail, siteUrl, esc, naira } from '../../../../lib/email'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

function same(a, b) {
  const x = Buffer.from(String(a || ''))
  const y = Buffer.from(String(b || ''))
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y)
}

export function unsubscribeToken(vendorId) {
  return crypto.createHmac('sha256', process.env.CRON_SECRET || '').update('weekly:' + vendorId).digest('hex').slice(0, 32)
}

async function emailOf(userId) {
  try {
    const { data } = await admin.auth.admin.getUserById(userId)
    return (data && data.user && data.user.email) || null
  } catch (e) {
    return null
  }
}

function build(r) {
  const now = Number(r.revenue)
  const before = Number(r.prev_revenue)
  const change = before > 0 ? Math.round(((now - before) / before) * 100) : null
  const row = (a, b) => '<tr><td style="padding:7px 0;color:#6B7280;border-bottom:1px solid #E5E7EB;">' + a + '</td><td style="padding:7px 0;text-align:right;border-bottom:1px solid #E5E7EB;"><strong>' + b + '</strong></td></tr>'

  let todo = ''
  if (r.open_orders > 0) todo += '<li><strong>' + r.open_orders + '</strong> order' + (r.open_orders === 1 ? ' is' : 's are') + ' waiting for you to handle.</li>'
  if (r.low_stock > 0) todo += '<li><strong>' + r.low_stock + '</strong> product' + (r.low_stock === 1 ? ' is' : 's are') + ' low or out of stock.</li>'
  if (r.new_followers > 0) todo += '<li><strong>' + r.new_followers + '</strong> new follower' + (r.new_followers === 1 ? '' : 's') + ' this week.</li>'

  const body =
    '<p>Here is how <strong>' + esc(r.shop_name) + '</strong> did in the last 7 days.</p>' +
    '<p style="background:#E6F7ED;border-radius:12px;padding:14px;text-align:center;margin:0 0 14px;">Sales<br><strong style="font-size:30px;color:#0B5E1E;">' + naira(now) + '</strong><br>' +
    '<span style="color:' + (change === null ? '#6B7280' : change >= 0 ? '#2E7D32' : '#B91C1C') + ';">' +
    (change === null ? 'First week to compare from' : (change >= 0 ? '▲ ' : '▼ ') + Math.abs(change) + '% vs the week before') + '</span></p>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:0 0 12px;">' +
    row('Orders', r.orders_count) + (r.top_product ? row('Best seller', esc(r.top_product)) : '') + '</table>' +
    (todo ? '<p style="margin:14px 0 4px;"><strong>Needs your attention</strong></p><ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.7;">' + todo + '</ul>' : '') +
    '<p style="font-size:12px;color:#6B7280;margin-top:18px;">Don\'t want this weekly email? <a href="' + siteUrl() + '/api/cron/unsubscribe?v=' + r.vendor_id + '&t=' + unsubscribeToken(r.vendor_id) + '" style="color:#0B5E1E;">Unsubscribe</a></p>'

  return emailLayout({ heading: 'Your week on DUZA', bodyHtml: body, buttonText: 'Open my dashboard', buttonUrl: siteUrl() + '/dashboard' })
}

async function run(req) {
  if (!same(req.headers.get('x-cron-secret'), process.env.CRON_SECRET)) return NextResponse.json({ error: 'No' }, { status: 401 })
  const to = new Date()
  const from = new Date(to.getTime() - 7 * 24 * 60 * 60 * 1000)
  const { data, error } = await admin.rpc('weekly_vendor_digest', { p_from: from.toISOString(), p_to: to.toISOString() })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const rows = data || []
  let sent = 0
  let skipped = 0
  for (let i = 0; i < rows.length; i += 8) {
    await Promise.all(
      rows.slice(i, i + 8).map(async (r) => {
        const worthIt = r.orders_count > 0 || r.open_orders > 0 || r.low_stock > 0 || r.new_followers > 0
        const address = worthIt ? await emailOf(r.user_id) : null
        if (!address) {
          skipped++
          return
        }
        const result = await sendEmail({ to: address, subject: 'Your DUZA week: ' + naira(r.revenue) + ' in sales', html: build(r) })
        if (result.ok) {
          sent++
          await admin.from('vendors').update({ weekly_email_sent_at: new Date().toISOString() }).eq('id', r.vendor_id)
        } else {
          skipped++
        }
      })
    )
  }
  return NextResponse.json({ sent, skipped, shops: rows.length })
}

export async function POST(req) {
  return run(req)
}
export async function GET(req) {
  return run(req)
}
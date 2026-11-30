import { admin } from '../../../../lib/serverTools'
import crypto from 'crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const page = (text) =>
  new Response(
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:Arial;background:#F8FAF6;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0"><div style="background:#fff;border:1px solid #E5E7EB;border-radius:16px;padding:28px;max-width:360px;text-align:center"><h2 style="color:#0B5E1E;margin-top:0">DUZA</h2><p>' + text + '</p></div></body>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  )

export async function GET(req) {
  const url = new URL(req.url)
  const id = parseInt(url.searchParams.get('v') || '', 10)
  const token = String(url.searchParams.get('t') || '')
  const expected = crypto.createHmac('sha256', process.env.CRON_SECRET || '').update('weekly:' + id).digest('hex').slice(0, 32)
  if (!id || token.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected))) {
    return page('This link is not valid.')
  }
  await admin.from('vendors').update({ weekly_email_enabled: false }).eq('id', id)
  return page('Done. You will not get the weekly summary any more.')
}
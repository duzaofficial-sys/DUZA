import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { createClient } from '@supabase/supabase-js'
import { admin, getUser } from '../../../../lib/serverTools'
import { sendEmail, emailLayout } from '../../../../lib/email'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const fail = (message, status = 400) => NextResponse.json({ error: message }, { status })

export async function POST(req) {
  const user = await getUser(req)
  if (!user) return fail('Please log in first.', 401)
  let body
  try {
    body = await req.json()
  } catch (e) {
    return fail('That request was not valid.')
  }
  if (String(body.confirm || '').trim().toUpperCase() !== 'DELETE') return fail('Please type DELETE to confirm.')

  const uid = user.id
  const [{ data: adminRow }, { data: rider }, { data: shop }] = await Promise.all([
    admin.from('admins').select('user_id').eq('user_id', uid).maybeSingle(),
    admin.from('riders').select('id').eq('user_id', uid).maybeSingle(),
    admin.from('vendors').select('id').eq('user_id', uid).maybeSingle()
  ])
  if (adminRow || rider) return fail('This type of account cannot be deleted here. Please contact DUZA through Help & Support.', 403)
  if (shop) return fail('You have a shop on DUZA. A shop has money and orders to settle first, so please contact DUZA through Help & Support to close it.', 403)

  // People who sign in with a password must type it again. Google users do not have one.
  const meta = user.app_metadata || {}
  const providers = meta.providers || (meta.provider ? [meta.provider] : ['email'])
  if (providers.includes('email')) {
    if (!body.password) return fail('Please enter your password.')
    const check = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } })
    const { error } = await check.auth.signInWithPassword({ email: user.email, password: String(body.password) })
    if (error) return fail('That password is not correct.')
  }

  const head = { count: 'exact', head: true }
  const [orders, reports, refunds, requests] = await Promise.all([
    admin.from('orders').select('id', head).eq('buyer_id', uid).not('status', 'in', '(completed,cancelled,refunded)'),
    admin.from('order_reports').select('id', head).eq('customer_id', uid).eq('status', 'open'),
    admin.from('refund_requests').select('id', head).eq('buyer_id', uid).in('status', ['requested', 'approved']),
    admin.from('delivery_requests').select('id', head).eq('buyer_id', uid).in('status', ['waiting', 'quoted'])
  ])
  if ((orders.count || 0) > 0) return fail('You still have orders in progress. Please wait until they are completed or cancelled, then try again.')
  if ((reports.count || 0) > 0) return fail('You have a problem report that is still open. Please wait until it is closed.')
  if ((refunds.count || 0) > 0) return fail('You have a refund that is still being handled. Please wait until it is finished.')
  if ((requests.count || 0) > 0) return fail('You have a delivery request waiting. Please finish or cancel it first.')

  const { error: dataError } = await admin.rpc('delete_customer_data', { p_user: uid })
  if (dataError) return fail('We could not finish deleting your data, and nothing was lost. Please contact DUZA through Help & Support.', 500)

  try {
    await sendEmail({
      to: user.email,
      subject: 'Your DUZA account has been deleted',
      html: emailLayout({
        heading: 'Your account has been deleted',
        bodyHtml: '<p>We have removed your personal details from DUZA. Order and payment records are kept without your name, phone number or address, because the law requires us to keep them.</p><p>If this was not you, please contact us straight away.</p>'
      })
    })
  } catch (e) {}

  // Remove the login. If something still points to it, close it so nobody can ever use it again.
  const del = await admin.auth.admin.deleteUser(uid)
  if (del.error) {
    await admin.auth.admin.updateUserById(uid, {
      email: 'deleted-' + uid + '@deleted.invalid',
      password: randomUUID() + randomUUID(),
      ban_duration: '876000h',
      user_metadata: {}
    })
  }
  return NextResponse.json({ success: true })
}
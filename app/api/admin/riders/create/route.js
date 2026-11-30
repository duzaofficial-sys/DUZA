import { NextResponse } from 'next/server'
import { admin, getUser } from '../../../../../lib/serverTools'
import { tokenIsTwoStep } from '../../../../../lib/settings'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

export async function POST(req) {
  const user = await getUser(req)
  if (!user) return fail('Please log in first.', 401)
  const { data: adminRow } = await admin.from('admins').select('id').eq('user_id', user.id).maybeSingle()
  if (!adminRow) return fail('Only DUZA admins can add riders.', 403)
  if (!tokenIsTwoStep(req)) return fail('Please finish your two-step login first.', 403)

  let body
  try {
    body = await req.json()
  } catch (e) {
    return fail('That request was not valid.')
  }

  const partnerId = Number(body.partnerId)
  const fullName = String(body.fullName || '').trim().slice(0, 100)
  const phone = String(body.phone || '').trim().slice(0, 30)
  const email = String(body.email || '').trim().toLowerCase().slice(0, 200)
  const password = String(body.password || '')
  if (!partnerId || !fullName || !email.includes('@')) return fail('Choose a company and enter the rider\'s name and email.')
  if (password.length < 8) return fail('The password must be at least 8 characters.')

  const { data: partner } = await admin.from('logistics_partners').select('id').eq('id', partnerId).maybeSingle()
  if (!partner) return fail('That logistics company was not found.')

  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true,app_metadata: { created_by_duza: true } })
  if (created.error || !created.data || !created.data.user) {
    return fail((created.error && created.error.message) || 'Could not create the rider\'s login.')
  }

  const { error } = await admin.from('riders').insert({
    partner_id: partnerId,
    user_id: created.data.user.id,
    full_name: fullName,
    phone,
    email
  })
  if (error) {
    await admin.auth.admin.deleteUser(created.data.user.id)
    return fail('Could not save the rider. Nothing was created.', 500)
  }
  return NextResponse.json({ success: true })
}
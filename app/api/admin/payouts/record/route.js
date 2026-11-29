import { NextResponse } from 'next/server'
import { admin, getUser } from '../../../../../lib/serverTools'
import { tokenIsTwoStep } from '../../../../../lib/settings'
import { sendPayoutEmail } from '../../../../../lib/emailEvents'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

export async function POST(req) {
  const user = await getUser(req)
  if (!user) return fail('Please log in first.', 401)
  const { data: adminRow } = await admin.from('admins').select('id').eq('user_id', user.id).maybeSingle()
  if (!adminRow) return fail('Only DUZA admins can record payouts.', 403)
  if (!tokenIsTwoStep(req)) return fail('Please finish your two-step login first.', 403)

  // PAYOUT_METHOD=manual for now. Paystack Transfers are not switched on.
  const method = String(process.env.PAYOUT_METHOD || 'manual').toLowerCase()
  if (method !== 'manual') {
    return fail('Paystack Transfers are not switched on yet. Payouts are recorded manually for now.', 501)
  }

  let body
  try {
    body = await req.json()
  } catch (e) {
    return fail('That request was not valid.')
  }

  const vendorId = Number(body.vendorId)
  const amount = Math.round(Number(body.amount) * 100) / 100
  const reference = String(body.reference || '').trim().slice(0, 100)
  const notes = String(body.notes || '').trim().slice(0, 500)
  const key = body.key ? String(body.key).slice(0, 100) : null
  let paidOn = String(body.paidOn || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paidOn)) paidOn = new Date().toISOString().slice(0, 10)

  if (!vendorId) return fail('Which vendor?')
  if (!amount || amount <= 0) return fail('Enter an amount above zero.')
  if (reference.length < 3) return fail('Enter the bank transfer reference.')
  if (new Date(paidOn) > new Date(Date.now() + 24 * 60 * 60 * 1000)) return fail('The payment date cannot be in the future.')

  const { data, error } = await admin.rpc('record_vendor_payout', {
    p_vendor: vendorId,
    p_amount: amount,
    p_reference: reference,
    p_paid_on: paidOn,
    p_notes: notes,
    p_admin: user.id,
    p_key: key
  })
  if (error) {
    const text = error.message || ''
    if (text.includes('payout_records_vendor_reference_idx') || text.toLowerCase().includes('duplicate key')) {
      return fail('That bank reference has already been recorded for this vendor.')
    }
    return fail(text || 'Could not record the payout.')
  }
    if (data && data.payout_id && !data.duplicate) {
    try {
      await sendPayoutEmail(data.payout_id)
    } catch (e) {
      console.error('PAYOUT EMAIL FAILED:', e)
    }
  }
  return NextResponse.json(data)
}
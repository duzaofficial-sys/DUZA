import { NextResponse } from 'next/server'
import { admin, getUser, paystackRequest } from '../../../lib/serverTools'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

export async function POST(req) {
  const user = await getUser(req)
  if (!user) return fail('Please log in first.', 401)

  let body
  try {
    body = await req.json()
  } catch (e) {
    return fail('That request was not valid.')
  }

  const vendorId = Number(body.vendorId)
  const bankCode = String(body.bankCode || '').trim()
  const accountNumber = String(body.accountNumber || '').replace(/\s/g, '')
  if (!vendorId || !bankCode || !/^\d{10}$/.test(accountNumber)) {
    return fail('choose your bank and your full 10-digit account number.')
  }

  const { data: vendor } = await admin.from('vendors').select('id, name, user_id').eq('id', vendorId).maybeSingle()
  if (!vendor || vendor.user_id !== user.id) return fail('You can only change your own shop.', 403)

  let code = ''
  const { data: existing } = await admin
    .from('vendor_payouts')
    .select('paystack_subaccount_code')
    .eq('vendor_id', vendorId)
    .maybeSingle()
  if (existing && existing.paystack_subaccount_code) {
    code = existing.paystack_subaccount_code
  } else {
    const { data: old } = await admin.from('vendors').select('paystack_subaccount_code').eq('id', vendorId).maybeSingle()
    code = (old && old.paystack_subaccount_code) || ''
  }

  const payload = JSON.stringify({
    business_name: vendor.name,
    settlement_bank: bankCode,
    account_number: accountNumber,
    percentage_charge: 0
  })

  const result = code
    ? await paystackRequest('/subaccount/' + encodeURIComponent(code), { method: 'PUT', body: payload })
    : await paystackRequest('/subaccount', { method: 'POST', body: payload })

  if (!result.ok || !result.json.data) {
    return fail((result.json && result.json.message) || 'We could not verify those bank details. Please check them and try again.')
  }

  const subaccountCode = result.json.data.subaccount_code || code
  const { error: saveError } = await admin.from('vendor_payouts').upsert(
    {
      vendor_id: vendorId,
      bank_code: bankCode,
      account_number: accountNumber,
      paystack_subaccount_code: subaccountCode,
      updated_at: new Date().toISOString()
    },
    { onConflict: 'vendor_id' }
  )
  if (saveError) return fail('Your bank accepted the details, but we could not save them. Please try again.', 500)

  await admin
    .from('vendors')
    .update({ bank_code: null, account_number: null, paystack_subaccount_code: null })
    .eq('id', vendorId)

  return NextResponse.json({ success: true, last4: accountNumber.slice(-4) })
}
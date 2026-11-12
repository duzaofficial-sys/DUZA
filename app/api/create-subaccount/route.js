import { NextResponse } from 'next/server'
import { admin, getUser, paystackRequest } from '../../../lib/serverTools'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

// Saves a vendor's bank details for manual payouts.
// It no longer creates Paystack subaccounts. The old file name is kept so Store Settings still works.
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
    return fail('Enter your bank and your full 10-digit account number.')
  }

  const { data: vendor } = await admin.from('vendors').select('id, user_id').eq('id', vendorId).maybeSingle()
  if (!vendor || vendor.user_id !== user.id) return fail('You can only change your own shop.', 403)

  // Ask Paystack for the name on the account so mistakes are caught. If it can't check, the details are still saved.
  let accountName = null
  let verified = false
  try {
    const lookup = await paystackRequest(
      '/bank/resolve?account_number=' + accountNumber + '&bank_code=' + encodeURIComponent(bankCode),
      { method: 'GET' }
    )
    if (lookup.ok && lookup.json && lookup.json.data && lookup.json.data.account_name) {
      accountName = String(lookup.json.data.account_name)
      verified = true
    }
  } catch (e) {}

  const { error: saveError } = await admin.from('vendor_payouts').upsert(
    {
      vendor_id: vendorId,
      bank_code: bankCode,
      account_number: accountNumber,
      account_name: accountName,
      account_verified: verified,
      updated_at: new Date().toISOString()
    },
    { onConflict: 'vendor_id' }
  )
  if (saveError) return fail('We could not save your bank details. Please try again.', 500)

  return NextResponse.json({ success: true, last4: accountNumber.slice(-4), accountName, verified })
}
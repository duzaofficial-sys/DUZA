import crypto from 'crypto'

const base = () => (process.env.MONNIFY_BASE_URL || 'https://sandbox.monnify.com').replace(/\/$/, '')
const basicAuth = () =>
  'Basic ' + Buffer.from((process.env.MONNIFY_API_KEY || '') + ':' + (process.env.MONNIFY_SECRET_KEY || '')).toString('base64')
const agent = {}

function plain(text) {
  return String(text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180)
}

// Monnify's sandbox sometimes refuses a login pass it just gave us, so we never reuse one.
async function login() {
  const res = await fetch(base() + '/api/v1/auth/login', { method: 'POST', headers: { Authorization: basicAuth(), ...agent } })
  const text = await res.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch (e) {}
  const body = json && json.responseBody
  if (!res.ok || !body || !body.accessToken) {
    throw new Error('Monnify login failed (' + res.status + '): ' + plain(text))
  }
  return body.accessToken
}

// Every request gets its own fresh pass. If Monnify still says "invalid_token", try again with another one.
async function call(path, options = {}) {
  let last = null
  for (let attempt = 0; attempt < 3; attempt++) {
    const token = await login()
    const res = await fetch(base() + path, {
      ...options,
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...agent, ...(options.headers || {}) }
    })
    const text = await res.text()
    let json = null
    try {
      json = JSON.parse(text)
    } catch (e) {}
    last = { ok: res.ok && !!json && json.requestSuccessful !== false, status: res.status, json, text }
    if (res.status !== 401) return last
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  return last
}

// What Monnify actually said, in plain words
function why(r) {
  if (r.json) return r.json.responseMessage || r.json.error || r.json.message || 'no message'
  return plain(r.text) || 'empty answer'
}

const fail = (status, message) => ({ ok: false, status, json: { status: false, message } })

async function initialize(body) {
  const email = String(body.email || '')
  const meta = body.metadata || {}
  const redirectUrl = body.callback_url || (process.env.SITE_URL || '') + '/checkout/complete'
  const r = await call('/api/v1/merchant/transactions/init-transaction', {
    method: 'POST',
    body: JSON.stringify({
      amount: Math.round(Number(body.amount || 0)) / 100,
      customerName: String(meta.name || email.split('@')[0] || 'DUZA customer').slice(0, 100),
      customerEmail: email,
      paymentReference: body.reference,
      paymentDescription: String(meta.description || 'DUZA payment').slice(0, 100),
      currencyCode: 'NGN',
      contractCode: process.env.MONNIFY_CONTRACT_CODE,
      redirectUrl
    })
  })
  const out = r.json && r.json.responseBody
  if (!r.ok || !out || !out.checkoutUrl) {
    console.error('MONNIFY START FAILED:', r.status, 'return address:', redirectUrl, 'answer:', plain(r.text))
    return fail(r.status, 'Monnify said (' + r.status + '): ' + why(r) + ' [return address: ' + redirectUrl + ']')
  }
  return {
    ok: true,
    status: 200,
    json: { status: true, data: { authorization_url: out.checkoutUrl, access_code: out.transactionReference, reference: body.reference } }
  }
}

// Finds Monnify's own reference for a payment, then reads the full payment
async function verify(reference) {
  // A shop's part of a combined payment is checked against the one payment that covered all the shops
  let ref = reference
  let tref = null
  let myTotal = null
  let groupTotal = null
  try {
    const { admin } = await import('./serverTools')
    const { data: row } = await admin.from('checkouts').select('provider_ref, group_ref, total').eq('reference', reference).maybeSingle()
    if (row) {
      tref = row.provider_ref
      if (row.group_ref) {
        ref = row.group_ref
        myTotal = Number(row.total)
        const { data: siblings } = await admin.from('checkouts').select('total').eq('group_ref', row.group_ref)
        groupTotal = (siblings || []).reduce((sum, x) => sum + Number(x.total), 0)
      }
    }
  } catch (e) {}

  if (!tref) {
    const q = await call('/api/v2/merchant/transactions/query?paymentReference=' + encodeURIComponent(ref))
    tref = q.json && q.json.responseBody && q.json.responseBody.transactionReference
  }
  if (!tref) {
    try {
      const res = await fetch(base() + '/api/v1/merchant/transactions/query?paymentReference=' + encodeURIComponent(ref), {
        headers: { Authorization: basicAuth(), ...agent }
      })
      const j = await res.json().catch(() => null)
      tref = j && j.responseBody && j.responseBody.transactionReference
    } catch (e) {}
  }
  if (!tref) return { ok: true, status: 200, json: { status: true, data: { status: 'abandoned', reference, amount: 0, fees: 0 } } }

  const full = await call('/api/v2/transactions/' + encodeURIComponent(tref))
  const d = full.json && full.json.responseBody
  if (!full.ok || !d) return fail(full.status, 'Could not check the payment: ' + why(full))

  const state = String(d.paymentStatus || '').toUpperCase()
  const paid = state === 'PAID' || state === 'OVERPAID'
  const stillGoing = state === 'PENDING' || state === 'PARTIALLY_PAID'
  const paidKobo = Math.round(Number(d.amountPaid || 0) * 100)
  const settle = d.settlementAmount === null || d.settlementAmount === undefined ? null : Number(d.settlementAmount)
  const feeKobo = settle === null ? 0 : Math.max(0, Math.round((Number(d.amountPaid || 0) - settle) * 100))

  let amount = paidKobo
  let fees = feeKobo
  if (groupTotal && myTotal) {
    // This shop's share of the combined payment
    const groupKobo = Math.round(groupTotal * 100)
    amount = paidKobo >= groupKobo ? Math.round(myTotal * 100) : Math.round((paidKobo * myTotal) / groupTotal)
    fees = Math.round((feeKobo * myTotal) / groupTotal)
  }
  return {
    ok: true,
    status: 200,
    json: {
      status: true,
      data: {
        status: paid ? 'success' : stillGoing ? 'pending' : 'failed',
        reference: d.paymentReference || ref,
        amount,
        fees,
        id: d.transactionReference || tref,
        currency: d.currency || d.currencyCode || 'NGN',
        channel: d.paymentMethod,
        paid_at: d.paidOn
      }
    }
  }
}

async function refund(body) {
  let amountKobo = body.amount ? Number(body.amount) : 0
  try {
    const { admin } = await import('./serverTools')
    const { data: row } = await admin.from('checkouts').select('group_ref, total').eq('reference', body.transaction).maybeSingle()
    // A shop's part of a combined payment: refund only that shop's part
    if (row && row.group_ref && !amountKobo) amountKobo = Math.round(Number(row.total) * 100)
  } catch (e) {}

  const v = await verify(body.transaction)
  const tref = v.json && v.json.data && v.json.data.id
  if (!tref || v.json.data.status !== 'success') return fail(400, 'That payment could not be found, so it cannot be refunded.')
  const payload = {
    transactionReference: tref,
    refundReference: String(body.refund_ref || 'rf_' + String(body.transaction).replace(/[^a-zA-Z0-9]/g, '')).slice(0, 60),
    refundReason: String(body.merchant_note || 'Order refund').slice(0, 64),
    customerNote: 'DUZA refund'
  }
  if (amountKobo) {
    const naira = Math.round(amountKobo) / 100
    if (naira < 100) return fail(400, 'Monnify cannot refund less than N100.')
    payload.refundAmount = naira
  }
  const r = await call('/api/v1/refunds/initiate-refund', { method: 'POST', body: JSON.stringify(payload) })
  const code = r.json && r.json.responseCode
  if (code === 'R9') return { ok: true, status: 200, json: { status: true, data: { status: 'pending' }, message: 'Refund was already requested.' } }
  if (!r.ok) return fail(r.status, why(r))
  const out = (r.json && r.json.responseBody) || {}
  return { ok: true, status: 200, json: { status: true, data: { status: String(out.refundStatus || 'IN_PROGRESS').toLowerCase() } } }
}

async function banks() {
  const r = await call('/api/v1/banks')
  const list = (r.json && r.json.responseBody) || []
  return {
    ok: r.ok,
    status: r.status,
    json: {
      status: r.ok,
      data: list.map((b) => ({ name: b.name, code: b.code, slug: b.code, active: true, is_deleted: false, country: 'Nigeria', currency: 'NGN', type: 'nuban' }))
    }
  }
}

async function resolveAccount(accountNumber, bankCode) {
  const r = await call(
    '/api/v1/disbursements/account/validate?accountNumber=' + encodeURIComponent(accountNumber || '') + '&bankCode=' + encodeURIComponent(bankCode || '')
  )
  const d = r.json && r.json.responseBody
  if (!r.ok || !d || !d.accountName) return fail(r.status, 'Could not find that account.')
  return { ok: true, status: 200, json: { status: true, data: { account_name: d.accountName, account_number: accountNumber } } }
}

// The rest of the site asks for Paystack-style calls. This turns each one into the Monnify call.
export async function monnifyCompat(path, options = {}) {
  let body = {}
  try {
    body = options.body ? JSON.parse(options.body) : {}
  } catch (e) {}
  const [pathname, queryString] = String(path).split('?')
  const query = new URLSearchParams(queryString || '')
  try {
    if (pathname === '/transaction/initialize') return await initialize(body)
    if (pathname.startsWith('/transaction/verify/')) return await verify(decodeURIComponent(pathname.slice('/transaction/verify/'.length)))
    if (pathname === '/refund') return await refund(body)
    if (pathname === '/bank') return await banks()
    if (pathname === '/bank/resolve') return await resolveAccount(query.get('account_number'), query.get('bank_code'))
  } catch (e) {
    return fail(500, 'Monnify error: ' + e.message)
  }
  return fail(404, 'Not supported with Monnify: ' + pathname)
}

export function verifyMonnifySignature(rawBody, signature) {
  if (!signature || !process.env.MONNIFY_SECRET_KEY) return false
  const expected = crypto.createHmac('sha512', process.env.MONNIFY_SECRET_KEY).update(rawBody).digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(String(signature))
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}
// For checking: what Monnify says about one payment
export async function monnifyDetails(reference) {
  let tref = null
  try {
    const { admin } = await import('./serverTools')
    const { data: row } = await admin.from('checkouts').select('provider_ref').eq('reference', reference).maybeSingle()
    tref = row && row.provider_ref
  } catch (e) {}
  if (!tref) {
    const q = await call('/api/v2/merchant/transactions/query?paymentReference=' + encodeURIComponent(reference))
    tref = q.json && q.json.responseBody && q.json.responseBody.transactionReference
  }
  if (!tref) return { error: 'Monnify has no record of this reference' }
  const full = await call('/api/v2/transactions/' + encodeURIComponent(tref))
  const d = full.json && full.json.responseBody
  if (!d) return { error: 'Monnify answered ' + full.status + ': ' + why(full) }
  return {
    paymentStatus: d.paymentStatus,
    amountPaid: d.amountPaid,
    totalPayable: d.totalPayable,
    settlementAmount: d.settlementAmount,
    amount: d.amount,
    fee: d.fee,
    paymentMethod: d.paymentMethod
  }
}
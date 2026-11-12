import crypto from 'crypto'

const base = () => (process.env.MONNIFY_BASE_URL || 'https://sandbox.monnify.com').replace(/\/$/, '')
const basicAuth = () =>
  'Basic ' + Buffer.from((process.env.MONNIFY_API_KEY || '') + ':' + (process.env.MONNIFY_SECRET_KEY || '')).toString('base64')

let tokenCache = { token: null, expires: 0 }

async function getToken() {
  if (tokenCache.token && Date.now() < tokenCache.expires - 30000) return tokenCache.token
  const res = await fetch(base() + '/api/v1/auth/login', { method: 'POST', headers: { Authorization: basicAuth() } })
  const json = await res.json().catch(() => null)
  const body = json && json.responseBody
  if (!res.ok || !body || !body.accessToken) throw new Error('Could not log in to Monnify. Check your keys.')
  tokenCache = { token: body.accessToken, expires: Date.now() + Number(body.expiresIn || 3000) * 1000 }
  return tokenCache.token
}

async function call(path, options = {}) {
  const token = await getToken()
  const res = await fetch(base() + path, {
    ...options,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...(options.headers || {}) }
  })
  let json = null
  try {
    json = await res.json()
  } catch (e) {}
  return { ok: res.ok && !!json && json.requestSuccessful !== false, status: res.status, json }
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
      redirectUrl,
      paymentMethods: ['CARD', 'ACCOUNT_TRANSFER']
    })
  })
  const out = r.json && r.json.responseBody
   if (!r.ok || !out || !out.checkoutUrl) {
    if (r.status === 403 && !r.json) {
      return fail(403, 'Monnify blocked this request. If your site address is localhost, open the site at http://lvh.me:3000 instead.')
    }
    const why = (r.json && (r.json.responseMessage || r.json.error || r.json.message)) || 'no message'
    return fail(r.status, 'Monnify said (' + r.status + '): ' + why)
  }
}

// Finds Monnify's own reference from ours, then reads the full payment
async function verify(reference) {
  let tref = null
  const q = await call('/api/v2/merchant/transactions/query?paymentReference=' + encodeURIComponent(reference))
  tref = q.json && q.json.responseBody && q.json.responseBody.transactionReference
  if (!tref) {
    const res = await fetch(base() + '/api/v1/merchant/transactions/query?paymentReference=' + encodeURIComponent(reference), {
      headers: { Authorization: basicAuth() }
    })
    const j = await res.json().catch(() => null)
    tref = j && j.responseBody && j.responseBody.transactionReference
  }
  if (!tref) return { ok: true, status: 200, json: { status: true, data: { status: 'abandoned', reference, amount: 0, fees: 0 } } }

  const full = await call('/api/v2/transactions/' + encodeURIComponent(tref))
  const d = full.json && full.json.responseBody
  if (!full.ok || !d) return fail(full.status, 'Could not check the payment.')
  const paid = d.paymentStatus === 'PAID' || d.paymentStatus === 'OVERPAID'
  const amountPaid = Number(d.amountPaid || 0)
  const settle = d.settlementAmount === null || d.settlementAmount === undefined ? null : Number(d.settlementAmount)
  return {
    ok: true,
    status: 200,
    json: {
      status: true,
      data: {
        status: paid ? 'success' : String(d.paymentStatus || 'failed').toLowerCase(),
        reference: d.paymentReference || reference,
        amount: Math.round(amountPaid * 100),
        fees: settle === null ? 0 : Math.max(0, Math.round((amountPaid - settle) * 100)),
        id: d.transactionReference || tref,
        channel: d.paymentMethod,
        paid_at: d.paidOn
      }
    }
  }
}

async function refund(body) {
  const v = await verify(body.transaction)
  const tref = v.json && v.json.data && v.json.data.id
  if (!tref || v.json.data.status !== 'success') return fail(400, 'That payment could not be found, so it cannot be refunded.')
  const payload = {
    transactionReference: tref,
    refundReference: String(body.refund_ref || 'rf_' + String(body.transaction).replace(/[^a-zA-Z0-9]/g, '')).slice(0, 60),
    refundReason: String(body.merchant_note || 'Order refund').slice(0, 64),
    customerNote: 'DUZA refund'
  }
  if (body.amount) {
    const naira = Math.round(Number(body.amount)) / 100
    if (naira < 100) return fail(400, 'Monnify cannot refund less than N100.')
    payload.refundAmount = naira
  }
  const r = await call('/api/v1/refunds/initiate-refund', { method: 'POST', body: JSON.stringify(payload) })
  const code = r.json && r.json.responseCode
  if (code === 'R9') return { ok: true, status: 200, json: { status: true, data: { status: 'pending' }, message: 'Refund was already requested.' } }
  if (!r.ok) return fail(r.status, (r.json && r.json.responseMessage) || 'Monnify could not start the refund.')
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
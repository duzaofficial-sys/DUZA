import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req) {
  if (process.env.NODE_ENV === 'production') return NextResponse.json({ error: 'Not available' }, { status: 404 })
  const base = (process.env.MONNIFY_BASE_URL || '').replace(/\/$/, '')
  const report = { baseUrl: base, contractCodeLength: (process.env.MONNIFY_CONTRACT_CODE || '').length }

  const basic = Buffer.from((process.env.MONNIFY_API_KEY || '') + ':' + (process.env.MONNIFY_SECRET_KEY || '')).toString('base64')
  const login = await fetch(base + '/api/v1/auth/login', { method: 'POST', headers: { Authorization: 'Basic ' + basic } })
  const loginJson = await login.json().catch(() => null)
  const token = loginJson && loginJson.responseBody && loginJson.responseBody.accessToken
  report.loginWorks = !!token
  if (!token) return NextResponse.json(report)

  const origin = new URL(req.url).origin
  const variants = [
    { name: 'lvh.me', redirectUrl: 'http://lvh.me:3000/checkout/complete' },
    { name: '127.0.0.1', redirectUrl: 'http://127.0.0.1:3000/checkout/complete' },
    { name: 'localtest.me', redirectUrl: 'http://localtest.me:3000/checkout/complete' }
  ]
  report.tests = []
  for (let i = 0; i < variants.length; i++) {
    const res = await fetch(base + '/api/v1/merchant/transactions/init-transaction', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: 100,
        customerName: 'Test Customer',
        customerEmail: 'test@example.com',
        paymentReference: 'check_' + Date.now() + '_' + i,
        paymentDescription: 'DUZA test',
        currencyCode: 'NGN',
        contractCode: process.env.MONNIFY_CONTRACT_CODE,
        redirectUrl: variants[i].redirectUrl
      })
    })
    const text = await res.text()
    report.tests.push({ variant: variants[i].name, status: res.status, answer: text.slice(0, 500) })
  }
  return NextResponse.json(report)
}
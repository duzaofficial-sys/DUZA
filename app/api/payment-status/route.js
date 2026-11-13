import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Shows which payment company this site will use. It never shows a key.
export async function GET(req) {
  const raw = process.env.PAYMENT_PROVIDER
  const cleaned = String(raw || '').replace(/["']/g, '').trim().toLowerCase()
  return NextResponse.json({
    paymentProviderValue: raw === undefined ? '(not set at all)' : JSON.stringify(raw),
    willUseMonnify: cleaned === 'monnify',
    monnifyBaseUrl: process.env.MONNIFY_BASE_URL === undefined ? '(not set)' : JSON.stringify(process.env.MONNIFY_BASE_URL),
    hasMonnifyApiKey: !!process.env.MONNIFY_API_KEY,
    hasMonnifySecret: !!process.env.MONNIFY_SECRET_KEY,
    hasContractCode: !!process.env.MONNIFY_CONTRACT_CODE,
    siteUrlValue: process.env.SITE_URL === undefined ? '(not set)' : JSON.stringify(process.env.SITE_URL),
    netlifyContext: process.env.CONTEXT || '(not shown)',
    thisAddress: new URL(req.url).origin,
    time: new Date().toISOString()
  })
}
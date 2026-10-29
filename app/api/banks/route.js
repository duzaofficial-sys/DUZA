import { NextResponse } from 'next/server'
import { getUser, paystackRequest } from '../../../lib/serverTools'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Keep the list in memory for 6 hours so we don't ask Paystack every time
let cache = { banks: null, at: 0 }

export async function GET(req) {
  const user = await getUser(req)
  if (!user) return NextResponse.json({ error: 'Please log in first.' }, { status: 401 })

  if (cache.banks && Date.now() - cache.at < 6 * 60 * 60 * 1000) {
    return NextResponse.json({ banks: cache.banks })
  }

  const all = []
  let next = ''
  for (let i = 0; i < 6; i++) {
    const path =
      '/bank?country=nigeria&currency=NGN&perPage=100&use_cursor=true' +
      (next ? '&next=' + encodeURIComponent(next) : '')
    const result = await paystackRequest(path, { method: 'GET' })
    if (!result.ok || !result.json || !Array.isArray(result.json.data)) break
    all.push(...result.json.data)
    next = result.json.meta && result.json.meta.next
    if (!next) break
  }

  const seen = {}
  const banks = []
  for (const b of all) {
    if (b.active === false || !b.name || !b.code) continue
    const key = b.code + '|' + b.name
    if (seen[key]) continue
    seen[key] = true
    banks.push({ name: b.name, code: b.code })
  }
  banks.sort((a, b) => a.name.localeCompare(b.name))

  if (banks.length === 0) {
    return NextResponse.json({ error: 'Could not load the bank list.' }, { status: 502 })
  }

  cache = { banks, at: Date.now() }
  return NextResponse.json({ banks })
}
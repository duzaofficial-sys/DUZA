import { NextResponse } from 'next/server'
import { randomInt } from 'crypto'
import { admin, getUser } from '../../../../lib/serverTools'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function makeCode() {
  let code = 'DZ'
  for (let i = 0; i < 6; i++) code += LETTERS[randomInt(LETTERS.length)]
  return code
}

export async function GET(req) {
  const user = await getUser(req)
  if (!user) return NextResponse.json({ error: 'Please log in first.' }, { status: 401 })

  const { data: existing } = await admin.from('referral_codes').select('code').eq('user_id', user.id).maybeSingle()
  if (existing) return NextResponse.json({ code: existing.code })

  for (let i = 0; i < 5; i++) {
    const code = makeCode()
    const { error } = await admin.from('referral_codes').insert({ code, user_id: user.id })
    if (!error) return NextResponse.json({ code })
    const { data: again } = await admin.from('referral_codes').select('code').eq('user_id', user.id).maybeSingle()
    if (again) return NextResponse.json({ code: again.code })
  }
  return NextResponse.json({ error: 'Could not make a code. Please try again.' }, { status: 500 })
}
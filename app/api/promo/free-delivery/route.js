import { NextResponse } from 'next/server'
import { getUser } from '../../../../lib/serverTools'
import { getSettings, freeDeliveryAvailable } from '../../../../lib/settings'
import { creditAvailable } from '../../../../lib/rewards'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req) {
  const user = await getUser(req)
  const settings = await getSettings()
  if (!user) return NextResponse.json({ eligible: false, min: settings.promo_min_order, credit: 0 })
  const eligible = await freeDeliveryAvailable(user.id, settings)
  const credit = await creditAvailable(user.id)
  return NextResponse.json({ eligible, min: settings.promo_min_order, credit })
}
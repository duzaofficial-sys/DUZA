import { NextResponse } from 'next/server'
import { getUser } from '../../../../lib/serverTools'
import { getSettings, freeDeliveryAvailable } from '../../../../lib/settings'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req) {
  const user = await getUser(req)
  const settings = await getSettings()
  if (!user) return NextResponse.json({ eligible: false, min: settings.promo_min_order })
  const eligible = await freeDeliveryAvailable(user.id, settings)
  return NextResponse.json({ eligible, min: settings.promo_min_order })
}
import { admin } from './serverTools'

// A message when this person may not order right now, or null when they may
export async function shoppingClosedFor(userId) {
  const { data: row } = await admin.from('access_control').select('marketplace_open').eq('id', 1).maybeSingle()
  if (!row || row.marketplace_open) return null
  const { data: adminRow } = await admin.from('admins').select('user_id').eq('user_id', userId).maybeSingle()
  if (adminRow) return null
  return 'DUZA is opening to shops first. Ordering opens for customers soon.'
}
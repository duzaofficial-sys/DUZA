import { admin } from './serverTools'

// Credit the customer can use right now (credit held by unfinished checkouts is not counted)
export async function creditAvailable(userId) {
  const { data: rows } = await admin.from('credit_ledger').select('amount').eq('user_id', userId)
  const balance = (rows || []).reduce((sum, r) => sum + Number(r.amount), 0)
  const since = new Date(Date.now() - 45 * 60 * 1000).toISOString()
  const { data: open } = await admin
    .from('checkouts')
    .select('credit_used')
    .eq('buyer_id', userId)
    .eq('status', 'initialized')
    .gt('created_at', since)
  const held = (open || []).reduce((sum, r) => sum + Number(r.credit_used || 0), 0)
  return Math.max(0, balance - held)
}
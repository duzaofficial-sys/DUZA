import { supabase } from '../lib/supabaseClient'

const OPEN = { marketplace_open: true, signup_customers: true, signup_vendors: true, login_customers: true, login_vendors: true, opening_note: '' }
let cache = { at: 0, value: null }

// If the table is missing or unreachable, everything counts as open, so nobody gets locked out by mistake
export async function getSwitches(force) {
  if (!force && cache.value && Date.now() - cache.at < 20000) return cache.value
  try {
    const { data, error } = await supabase.rpc('access_switches')
    const value = !error && data ? { ...OPEN, ...data } : OPEN
    cache = { at: Date.now(), value }
    return value
  } catch (e) {
    return OPEN
  }
}

export async function roleOf(userId) {
  if (!userId) return 'visitor'
  const [{ data: a }, { data: r }, { data: v }, { data: t }] = await Promise.all([
    supabase.from('admins').select('user_id').eq('user_id', userId).maybeSingle(),
    supabase.from('riders').select('id').eq('user_id', userId).maybeSingle(),
    supabase.from('vendors').select('id').eq('user_id', userId).maybeSingle(),
    supabase.from('terms_acceptances').select('role').eq('user_id', userId).eq('role', 'vendor').limit(1)
  ])
  if (a) return 'admin'
  if (r) return 'rider'
  if (v || (t && t.length > 0)) return 'vendor'
  return 'customer'
}
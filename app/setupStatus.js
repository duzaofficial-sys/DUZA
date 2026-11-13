export const TOUR_VERSION = 'v3'

// Works out who this person is and whether their account setup is complete
export async function getSetupStatus(supabase, userId) {
  const [admin, rider, vendor, profile] = await Promise.all([
    supabase.from('admins').select('user_id').eq('user_id', userId).maybeSingle(),
    supabase.from('riders').select('id').eq('user_id', userId).maybeSingle(),
    supabase.from('vendors').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('profiles').select('full_name, phone, delivery_address, university, tours_seen').eq('user_id', userId).maybeSingle()
  ])
  const tours = (profile.data && profile.data.tours_seen) || []
  const tourSeen = tours.includes('welcome:' + TOUR_VERSION)

  if (admin.data || rider.data) return { role: 'other', complete: true, missing: [], tourSeen: true, name: '' }

  if (vendor.data) {
    const v = vendor.data
    const { data: priv } = await supabase
      .from('vendor_private')
      .select('phone, business_address')
      .eq('vendor_id', v.id)
      .maybeSingle()
    const missing = []
    if (!v.logo_url) missing.push('a shop logo')
    if (!String(v.description || '').trim()) missing.push('a shop description')
    if (!String(v.business_category || '').trim()) missing.push('a business category')
    if (!String(v.whatsapp_number || '').trim()) missing.push('your WhatsApp number')
    if (!String(v.opening_hours || '').trim()) missing.push('your opening hours')
    if (!String(v.business_area || '').trim()) missing.push('your business area')
    if (!priv || !String(priv.phone || '').trim()) missing.push('your phone number')
    if (!priv || !String(priv.business_address || '').trim()) missing.push('your business address')
    return { role: 'vendor', complete: missing.length === 0, missing, tourSeen, name: v.name || '' }
  }

  const p = profile.data || {}
  const missing = []
  if (!String(p.full_name || '').trim()) missing.push('your full name')
  if (!String(p.phone || '').trim()) missing.push('your phone number')
  if (!String(p.delivery_address || '').trim()) missing.push('your delivery address')
  if (!String(p.university || '').trim()) missing.push('your location')
  return { role: 'customer', complete: missing.length === 0, missing, tourSeen, name: p.full_name || '' }
}
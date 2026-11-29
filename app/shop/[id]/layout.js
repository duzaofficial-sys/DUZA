import { createClient } from '@supabase/supabase-js'

export const revalidate = 300

function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } })
}

export async function generateMetadata({ params }) {
  const { id } = await params
  const vendorId = parseInt(id, 10)
  if (!vendorId) return {}
  const { data: v } = await db()
    .from('vendors')
    .select('name, description, logo_url, banner_url, university')
    .eq('id', vendorId)
    .maybeSingle()
  if (!v) return { title: 'Shop | DUZA' }
  const title = v.name + ' on DUZA'
  const description = String(v.description || 'Shop ' + v.name + (v.university ? ' at ' + v.university : '') + ' on DUZA.').slice(0, 160)
  const image = v.banner_url || v.logo_url
  return {
    title,
    description,
    openGraph: { title, description, type: 'website', siteName: 'DUZA', images: image ? [{ url: image }] : undefined },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, images: image ? [image] : undefined }
  }
}

export default function ShopLayout({ children }) {
  return children
}
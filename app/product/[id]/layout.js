import { createClient } from '@supabase/supabase-js'

export const revalidate = 300

function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } })
}

export async function generateMetadata({ params }) {
  const { id } = await params
  const productId = parseInt(id, 10)
  if (!productId) return {}
  const supabase = db()
  const { data: p } = await supabase
    .from('products')
    .select('name, description, price, discount_price, images, vendor_id, is_active, admin_hidden')
    .eq('id', productId)
    .maybeSingle()
  if (!p || !p.is_active || p.admin_hidden) return { title: 'Product | DUZA' }
  const { data: v } = await supabase.from('vendors').select('name').eq('id', p.vendor_id).maybeSingle()
  const price = p.discount_price && Number(p.discount_price) < Number(p.price) ? p.discount_price : p.price
  const title = p.name.toUpperCase() + ' · ₦' + Number(price).toLocaleString() + (v ? ' | ' + v.name : '') + ' on DUZA'
  const description = String(p.description || 'Buy ' + p.name + ' on DUZA.').slice(0, 160)
  const image = p.images ? p.images.split(',').filter(Boolean)[0] : null
  return {
    title,
    description,
    openGraph: { title, description, type: 'website', siteName: 'DUZA', images: image ? [{ url: image }] : undefined },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, images: image ? [image] : undefined }
  }
}

export default function ProductLayout({ children }) {
  return children
}
import { createClient } from '@supabase/supabase-js'

export async function generateMetadata({ params }) {
  const { id } = await params
  const vendorId = parseInt(id, 10)
  if (!vendorId) return { title: 'Store | DUZA' }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  const { data } = await supabase
    .from('vendors')
    .select('name, description, logo_url, banner_url')
    .eq('id', vendorId)
    .maybeSingle()

  if (!data) return { title: 'Store | DUZA' }

  const title = data.name + ' on DUZA'
  const description = data.description || 'Shop ' + data.name + ' on DUZA.'
  const image = data.banner_url || data.logo_url
  return {
    title,
    description,
    openGraph: { title, description, images: image ? [image] : [] }
  }
}

export default function ShopLayout({ children }) {
  return children
}
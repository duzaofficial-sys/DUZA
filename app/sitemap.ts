import type { MetadataRoute } from 'next'
import { admin } from '../lib/serverTools'

const BASE = 'https://shopduza.com'
export const revalidate = 3600 // rebuilt at most once an hour

// Supabase returns 1000 rows at a time, so read the list in pages
async function fetchAll(build: (from: number, to: number) => any, max = 10000) {
  const rows: any[] = []
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await build(from, from + 999)
    if (error || !data) {
      if (error) console.error('SITEMAP QUERY FAILED:', error.message)
      break
    }
    rows.push(...data)
    if (data.length < 1000) break
  }
  return rows
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()
  const pages: MetadataRoute.Sitemap = [
    { url: BASE, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: BASE + '/store', lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: BASE + '/login', lastModified: now, changeFrequency: 'yearly', priority: 0.4 },
    { url: BASE + '/legal', lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: BASE + '/legal/terms', lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: BASE + '/legal/vendor-terms', lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: BASE + '/legal/privacy', lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: BASE + '/legal/refunds-delivery', lastModified: now, changeFrequency: 'yearly', priority: 0.3 }
  ]

  try {
    // Only approved shops with a running subscription
    const shops = await fetchAll((a, b) =>
      admin.from('vendors').select('id').eq('is_approved', true).gt('subscription_expires_at', now.toISOString()).order('id').range(a, b)
    )
    const live = new Set(shops.map((s: any) => s.id))

    // Only visible products, and only from those live shops
    const products = (
      await fetchAll((a, b) =>
        admin.from('products').select('id, vendor_id, created_at').eq('is_active', true).eq('admin_hidden', false).order('id').range(a, b)
      )
    ).filter((p: any) => live.has(p.vendor_id))

    // A shop counts as updated when its newest product was added
    const newest: Record<number, Date> = {}
    for (const p of products) {
      const d = new Date(p.created_at)
      if (!newest[p.vendor_id] || d > newest[p.vendor_id]) newest[p.vendor_id] = d
    }

    for (const s of shops) {
      pages.push({ url: BASE + '/shop/' + s.id, lastModified: newest[s.id] || undefined, changeFrequency: 'weekly', priority: 0.8 })
    }
    for (const p of products) {
      pages.push({ url: BASE + '/product/' + p.id, lastModified: new Date(p.created_at), changeFrequency: 'weekly', priority: 0.6 })
    }
  } catch (e) {
    console.error('SITEMAP FAILED:', e)
  }
  return pages
}
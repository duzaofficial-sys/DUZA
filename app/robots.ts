import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/dashboard', '/rider', '/api/', '/account', '/cart', '/checkout', '/slip', '/auth', '/reset-password']
      }
    ],
    sitemap: 'https://shopduza.com/sitemap.xml'
  }
}
export default function manifest() {
  return {
    id: '/',
    name: 'DUZA',
    short_name: 'DUZA',
    description: 'Shop smarter, live better.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0B5E1E',
    theme_color: '#0B5E1E',
    categories: ['shopping'],
    icons: [
      { src: '/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  }
}
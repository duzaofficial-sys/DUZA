export const palettes = [
  { name: 'DUZA', primary: '#0f3d2e', accent: '#d4a62a' },
  { name: 'Ocean', primary: '#0b3c5d', accent: '#1fa2ff' },
  { name: 'Sunset', primary: '#7c2d12', accent: '#fb923c' },
  { name: 'Berry', primary: '#581c87', accent: '#f472b6' },
  { name: 'Slate', primary: '#1e293b', accent: '#38bdf8' },
  { name: 'Rose', primary: '#9f1239', accent: '#fda4af' },
  { name: 'Forest', primary: '#14532d', accent: '#a3e635' },
  { name: 'Gold', primary: '#422006', accent: '#facc15' }
]

export const fonts = {
  modern: { label: 'Modern', stack: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  elegant: { label: 'Elegant', stack: "Georgia, 'Times New Roman', serif" },
  friendly: { label: 'Friendly', stack: "'Trebuchet MS', 'Segoe UI', sans-serif" }
}

export const defaultTheme = {
  primary: '#0f3d2e',
  accent: '#d4a62a',
  style: 'light',
  buttons: 'rounded',
  font: 'modern',
  columns: 3,
  tagline: '',
  announcement: '',
  showHours: true,
  showSocials: true,
  showRating: true
}

const HEX = /^#[0-9a-fA-F]{6}$/

export function hexToRgb(hex) {
  const h = String(hex).replace('#', '')
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) }
}

export function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex)
  return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')'
}

export function readableOn(hex) {
  const { r, g, b } = hexToRgb(hex)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.6 ? '#0f172a' : '#ffffff'
}

export function resolveTheme(raw) {
  const t = { ...defaultTheme, ...(raw && typeof raw === 'object' ? raw : {}) }
  if (!HEX.test(t.primary)) t.primary = defaultTheme.primary
  if (!HEX.test(t.accent)) t.accent = defaultTheme.accent
  if (!['light', 'tint', 'dark'].includes(t.style)) t.style = 'light'
  if (!['rounded', 'pill', 'square'].includes(t.buttons)) t.buttons = 'rounded'
  if (!fonts[t.font]) t.font = 'modern'
  const cols = Number(t.columns)
  t.columns = [2, 3, 4].includes(cols) ? cols : 3
  t.tagline = String(t.tagline || '').slice(0, 80)
  t.announcement = String(t.announcement || '').slice(0, 120)
  t.showHours = t.showHours !== false
  t.showSocials = t.showSocials !== false
  t.showRating = t.showRating !== false
  return t
}

export function buildUi(theme) {
  const dark = theme.style === 'dark'
  const tint = rgba(theme.primary, 0.07)
  return {
    dark,
    pageBg: dark
      ? '#0b1220'
      : theme.style === 'tint'
        ? 'linear-gradient(' + tint + ', ' + tint + '), #f6f3ea'
        : '#f6f3ea',
    cardBg: dark ? '#131c2e' : 'var(--surface)',
    text: dark ? '#e5e7eb' : '#14221c',
    muted: dark ? '#94a3b8' : '#6b7a72',
    border: dark ? '#243047' : '#e6e0cf',
    radius: theme.buttons === 'pill' ? 999 : theme.buttons === 'square' ? 3 : 10,
    onPrimary: readableOn(theme.primary),
    onAccent: readableOn(theme.accent),
    heading: dark ? '#ffffff' : theme.primary,
    price: dark ? theme.accent : theme.primary
  }
}
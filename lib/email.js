import nodemailer from 'nodemailer'

let transporter = null
function getTransport() {
  if (transporter) return transporter
  if (!process.env.SMTP_HOST || !process.env.SMTP_PASS) return null
  const port = Number(process.env.SMTP_PORT || 587)
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: 'resend', pass: process.env.SMTP_PASS }
  })
  return transporter
}

export function siteUrl() {
  return String(process.env.SITE_URL || process.env.URL || 'https://shopduza.com').replace(/\/$/, '')
}

export const esc = (v) =>
  String(v === null || v === undefined ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const naira = (v) => '₦' + Number(v || 0).toLocaleString()

export function emailLayout({ heading, bodyHtml, buttonText, buttonUrl }) {
  const button = buttonUrl
    ? '<p style="margin:22px 0 0;"><a href="' + esc(buttonUrl) + '" style="background:#D4AF37;color:#0B5E1E;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px;display:inline-block;">' + esc(buttonText) + '</a></p>'
    : ''
  return (
    '<!doctype html><html><body style="margin:0;background:#F8FAF6;font-family:Arial,Helvetica,sans-serif;color:#1F2937;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #E5E7EB;">' +
    '<tr><td style="background:#0B5E1E;padding:16px 24px;border-bottom:3px solid #D4AF37;"><span style="font-size:22px;font-weight:800;color:#D4AF37;letter-spacing:1px;">DUZA</span></td></tr>' +
    '<tr><td style="padding:24px;font-size:15px;line-height:1.6;"><h1 style="margin:0 0 12px;font-size:20px;color:#0B5E1E;">' + esc(heading) + '</h1>' + bodyHtml + button + '</td></tr>' +
    '<tr><td style="padding:14px 24px;background:#F8FAF6;font-size:12px;color:#6B7280;">You are getting this email because of your DUZA account. <a href="' + siteUrl() + '/legal" style="color:#0B5E1E;">Terms and policies</a></td></tr>' +
    '</table></td></tr></table></body></html>'
  )
}

export async function sendEmail({ to, subject, html }) {
  const t = getTransport()
  if (!t) return { ok: false, error: 'Email is not set up. SMTP_HOST or SMTP_PASS is missing in Netlify.' }
  if (!to) return { ok: false, error: 'There is no email address to send to.' }
  try {
    await t.sendMail({
      from: process.env.EMAIL_FROM || 'DUZA <noreply@shopduza.com>',
      to,
      subject,
      html,
      text: html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    })
    return { ok: true }
  } catch (e) {
    console.error('EMAIL FAILED:', e && e.message)
    return { ok: false, error: e && e.message ? String(e.message).slice(0, 200) : 'unknown error' }
  }
}
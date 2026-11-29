import * as webpushModule from 'web-push'
import { admin } from './serverTools'

// web-push is an older-style package, so the import can arrive in two shapes
const webpush = webpushModule.default || webpushModule

let ready = false
function setup() {
  if (ready) return true
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const priv = process.env.VAPID_PRIVATE_KEY
  if (!pub || !priv) return false
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:support@example.com', pub, priv)
  ready = true
  return true
}

export async function sendToSubscriptions(subs, payload) {
  if (!setup()) return { sent: 0, failed: 0, error: 'Push is not set up yet.' }
  const body = JSON.stringify(payload)
  let sent = 0
  let failed = 0
  const dead = []
  for (let i = 0; i < subs.length; i += 25) {
    await Promise.all(
      subs.slice(i, i + 25).map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 86400 })
          sent++
        } catch (e) {
          failed++
          if (e && (e.statusCode === 404 || e.statusCode === 410)) dead.push(s.endpoint)
        }
      })
    )
  }
  // Phones that removed the app or turned notifications off
  if (dead.length > 0) await admin.from('push_subscriptions').delete().in('endpoint', dead)
  return { sent, failed }
}

export async function sendToUser(userId, payload) {
  const { data } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').eq('user_id', userId)
  return sendToSubscriptions(data || [], payload)
}
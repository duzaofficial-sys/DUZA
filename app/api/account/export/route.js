import { NextResponse } from 'next/server'
import { admin, getUser } from '../../../../lib/serverTools'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req) {
  const user = await getUser(req)
  if (!user) return NextResponse.json({ error: 'Please log in first.' }, { status: 401 })
  const uid = user.id

  async function grab(table, column, columns) {
    try {
      const { data } = await admin.from(table).select(columns).eq(column, uid).limit(5000)
      return data || []
    } catch (e) {
      return []
    }
  }

  const orders = await grab('orders', 'buyer_id', 'id, vendor_id, status, total_amount, delivery_method, delivery_fee, buyer_name, buyer_phone, delivery_address, buyer_location, created_at')
  let orderItems = []
  if (orders.length > 0) {
    const { data } = await admin
      .from('order_items')
      .select('order_id, product_id, quantity, price_at_purchase, variant_label')
      .in('order_id', orders.map((o) => o.id))
      .limit(10000)
    orderItems = data || []
  }

  const out = {
    about: 'Your DUZA data, as of ' + new Date().toISOString(),
    account: { id: uid, email: user.email, created_at: user.created_at },
    profile: await grab('profiles', 'user_id', 'full_name, phone, delivery_address, university'),
    orders,
    order_items: orderItems,
    reviews: await grab('reviews', 'buyer_id', 'product_id, rating, comment, created_at'),
    messages_with_shops: await grab('messages', 'buyer_id', 'vendor_id, order_id, sender, body, created_at'),
    delivery_requests: await grab('delivery_requests', 'buyer_id', 'vendor_id, status, delivery_address, created_at'),
    refund_requests: await grab('refund_requests', 'buyer_id', 'order_id, amount, reason, status, created_at'),
    support_messages: await grab('support_messages', 'user_id', 'sender, message, created_at'),
    shops_you_follow: await grab('shop_follows', 'user_id', 'vendor_id, created_at'),
    notifications: await grab('user_notifications', 'user_id', 'kind, message, created_at')
  }
  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="duza-my-data.json"' }
  })
}
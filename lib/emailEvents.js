import { admin } from './serverTools'
import { emailLayout, sendEmail, siteUrl, esc, naira } from './email'

async function emailOf(userId) {
  if (!userId) return null
  try {
    const { data } = await admin.auth.admin.getUserById(userId)
    return (data && data.user && data.user.email) || null
  } catch (e) {
    return null
  }
}

function itemsTable(items) {
  const rows = (items || [])
    .map(
      (i) =>
        '<tr><td style="padding:6px 0;border-bottom:1px solid #E5E7EB;">' +
        esc((i.products && i.products.name) || 'Product') + (i.variant_label ? ' (' + esc(i.variant_label) + ')' : '') + ' × ' + i.quantity +
        '</td><td style="padding:6px 0;border-bottom:1px solid #E5E7EB;text-align:right;">' + naira(Number(i.price_at_purchase) * Number(i.quantity)) + '</td></tr>'
    )
    .join('')
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0;font-size:14px;">' + rows + '</table>'
}

// After a payment: a receipt for the customer, and a new-order notice for the shop
export async function sendOrderPlacedEmails(orderId) {
  const { data: order } = await admin
    .from('orders')
    .select('id, buyer_id, vendor_id, total_amount, delivery_method, delivery_mode, rider_fee, buyer_name, delivery_address')
    .eq('id', orderId)
    .maybeSingle()
  if (!order) return
  const [{ data: items }, { data: vendor }, { data: codeRow }] = await Promise.all([
    admin.from('order_items').select('quantity, price_at_purchase, variant_label, products(name)').eq('order_id', orderId),
    admin.from('vendors').select('name, user_id').eq('id', order.vendor_id).maybeSingle(),
    admin.from('delivery_codes').select('code').eq('order_id', orderId).maybeSingle()
  ])
  const shop = (vendor && vendor.name) || 'the shop'

  let how = '<p>Collect your order from <strong>' + esc(shop) + '</strong> when it is ready. We will tell you.</p>'
  if (order.delivery_method === 'delivery') {
    how = '<p>Delivery to: <strong>' + esc(order.delivery_address || '') + '</strong></p>'
    if (Number(order.rider_fee) > 0) how += '<p>Please have <strong>' + naira(order.rider_fee) + '</strong> ready to pay the rider in cash.</p>'
    if (codeRow && codeRow.code) {
      how +=
        '<p style="background:#E6F7ED;border-radius:12px;padding:14px;text-align:center;margin:14px 0;">Your delivery code<br><strong style="font-size:28px;letter-spacing:6px;color:#0B5E1E;">' +
        esc(codeRow.code) + '</strong><br><span style="font-size:13px;">Give it to the rider only when your order is in your hands.</span></p>'
    }
  }

  const buyerEmail = await emailOf(order.buyer_id)
  await sendEmail({
    to: buyerEmail,
    subject: 'Your DUZA order #' + order.id + ' is confirmed',
    html: emailLayout({
      heading: 'Thank you! Your order is confirmed',
      bodyHtml: '<p>Your payment went through and <strong>' + esc(shop) + '</strong> has been told.</p>' + itemsTable(items) +
        '<p style="text-align:right;font-size:16px;"><strong>Total paid: ' + naira(order.total_amount) + '</strong></p>' + how,
      buttonText: 'Track your order',
      buttonUrl: siteUrl() + '/account?tab=orders'
    })
  })

  const vendorEmail = await emailOf(vendor && vendor.user_id)
  await sendEmail({
    to: vendorEmail,
    subject: 'New order #' + order.id + ' on DUZA',
    html: emailLayout({
      heading: 'You have a new order',
      bodyHtml: '<p>' + esc(order.buyer_name || 'A customer') + ' just ordered from your shop.</p>' + itemsTable(items) +
        '<p>Please open your dashboard, accept the order, and mark it <strong>Ready for delivery</strong> when it is packed.</p>',
      buttonText: 'Open my orders',
      buttonUrl: siteUrl() + '/dashboard?go=orders'
    })
  })
}

// After you record a payout: the shop gets the payment slip
export async function sendPayoutEmail(payoutId) {
  const { data: p } = await admin.from('payout_records').select('*').eq('id', payoutId).maybeSingle()
  if (!p || p.status !== 'paid') return
  const [{ data: vendor }, { data: lines }, { data: adjs }] = await Promise.all([
    admin.from('vendors').select('name, user_id').eq('id', p.vendor_id).maybeSingle(),
    admin.from('payout_items').select('order_id, amount').eq('payout_id', payoutId).order('order_id'),
    admin.from('vendor_adjustments').select('reason, amount').eq('applied_payout_id', payoutId)
  ])
  const to = await emailOf(vendor && vendor.user_id)
  const bank = p.bank_snapshot || {}
  const slipNo = 'DUZA-PAY-' + String(p.id).padStart(6, '0')
  const row = (a, b) => '<tr><td style="padding:5px 0;color:#6B7280;">' + a + '</td><td style="padding:5px 0;text-align:right;"><strong>' + b + '</strong></td></tr>'
  const orders = (lines || []).map((l) => row('Order #' + l.order_id, naira(l.amount))).join('')
  const adjustments = (adjs || []).map((a) => row(esc(a.reason), (Number(a.amount) < 0 ? '−' : '+') + naira(Math.abs(a.amount)))).join('')

  await sendEmail({
    to,
    subject: 'DUZA paid you ' + naira(p.amount) + ' (' + slipNo + ')',
    html: emailLayout({
      heading: 'Payment slip ' + slipNo,
      bodyHtml:
        '<p style="background:#E6F7ED;border-radius:12px;padding:14px;text-align:center;margin:0 0 14px;">Amount paid to ' + esc((vendor && vendor.name) || 'your shop') +
        '<br><strong style="font-size:30px;color:#0B5E1E;">' + naira(p.amount) + '</strong><br><span style="color:#2E7D32;">Paid by bank transfer</span></p>' +
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;">' +
        row('Bank reference', esc(p.reference)) + row('Date paid', esc(p.paid_on || '')) +
        row('Account', esc(bank.account_name ? bank.account_name + ', ' : '') + 'ending ' + esc(bank.account_last4 || '----')) +
        '</table><p style="margin:16px 0 4px;"><strong>Orders covered</strong></p>' +
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;">' + orders + adjustments + '</table>' +
        '<p style="font-size:13px;color:#6B7280;">Keep this email as your record. You can also print the slip from your dashboard.</p>',
      buttonText: 'View payment slip',
      buttonUrl: siteUrl() + '/slip/' + p.id
    })
  })
}

const customerKinds = {
  order_confirmed: 'Your order was accepted',
  delivered: 'Your order was delivered',
  order_completed: 'Your order is complete',
  order_cancelled: 'Your order was cancelled',
  refund: 'An update on your refund',
  quoted: 'Your delivery fee is ready'
}
const shopTypes = { report: 'A customer reported a problem', subscription: 'A reminder about your shop subscription' }

// For the notifications that matter, the customer or shop also gets an email
export async function sendNotificationEmail(table, record) {
  if (table === 'user_notifications' && customerKinds[record.kind]) {
    const to = await emailOf(record.user_id)
    await sendEmail({
      to,
      subject: customerKinds[record.kind],
      html: emailLayout({
        heading: customerKinds[record.kind],
        bodyHtml: '<p>' + esc(record.message) + '</p>',
        buttonText: 'Open DUZA',
        buttonUrl: siteUrl() + (record.link || '/account?tab=orders')
      })
    })
  } else if (table === 'notifications' && shopTypes[record.type]) {
    const { data: shop } = await admin.from('vendors').select('user_id').eq('id', record.vendor_id).maybeSingle()
    const to = await emailOf(shop && shop.user_id)
    await sendEmail({
      to,
      subject: shopTypes[record.type],
      html: emailLayout({
        heading: shopTypes[record.type],
        bodyHtml: '<p>' + esc(record.message) + '</p>',
        buttonText: 'Open my dashboard',
        buttonUrl: siteUrl() + (record.type === 'subscription' ? '/subscribe' : '/dashboard?go=orders')
      })
    })
  }
}
import { company } from './company'

export const LEGAL_UPDATED = '29 November 2026'
export const LEGAL_VERSION = '2026-11-29'

// Shops pay no subscription until this date. Change this one line if the offer changes.
const FREE_UNTIL = '31 Janaury 2027'

const who = company.legalName ? company.legalName + ' (DUZA)' : 'DUZA'
const contact = [
  'You can reach us at any time through Help & Support inside DUZA.',
  ...(company.email ? ['Email: ' + company.email + '.'] : []),
  ...(company.phone ? ['Phone: ' + company.phone + '.'] : []),
  ...(company.address ? ['Address: ' + company.address + '.'] : [])
]

export const docOrder = ['terms', 'vendor-terms', 'privacy', 'refunds-delivery']

export const docs = {
  terms: {
    title: 'Terms and Conditions',
    short: 'The rules for using DUZA as a customer.',
    summary: [
      'DUZA is a marketplace. Independent shops sell to you, and DUZA handles payment, delivery and problem solving.',
      'You pay DUZA online. DUZA keeps the shop\'s money safe until you have your order and confirm it, or 24 hours pass with no problem reported.',
      'If a DUZA rider delivers, give the rider your delivery code only when your order is in your hands.',
      'If something is wrong, report it from My Orders, per product, with photos.',
      'You choose which alerts you get, and you can download your data or delete your account yourself in Account Settings.'
    ],
    sections: [
      {
        title: 'About DUZA and these terms',
        paragraphs: [
          who + ' runs an online marketplace for students and others around ' + company.location + '. Independent vendors sell products on DUZA. DUZA is not the seller of those products.',
          'By creating an account or using DUZA, you agree to these Terms, our Privacy Policy and our Refund, Cancellation and Delivery Policy. If you do not agree, please do not use DUZA.'
        ]
      },
      {
        title: 'Opening in stages',
        paragraphs: [
          'DUZA may open in stages. For example, shops may be able to join before customers can order, or sign-up and log-in may be limited to certain people or places for a time. We may open, limit or pause any part of DUZA, for testing, for safety, or for other good reasons. We will tell you in the app when something important changes.'
        ]
      },
      {
        title: 'Your account',
        paragraphs: [
          'You must be 18 or older, or have the permission of a parent or guardian. You must give correct information, including your name, phone number, delivery address and location, and keep it up to date.',
          'You can sign up with your email address and a password, or with your Google account. If you use Google, Google gives us your name and email address, and we never see your Google password.',
          'Keep your password private. You are responsible for what happens on your account. One person should have one account.'
        ]
      },
      {
        title: 'Buying from vendors',
        paragraphs: [
          'When you place an order, your purchase contract is with the vendor. DUZA provides the platform, takes payment, coordinates delivery and helps solve problems.',
          'Vendors set their own prices and stock. An order is accepted once your payment is confirmed and the shop has been told. A shop may cancel an order it cannot fulfil, and you will be refunded.'
        ]
      },
      {
        title: 'Prices, fees and payment',
        paragraphs: [
          'Prices are in naira. Before you pay, checkout shows your full total: the items, DUZA\'s service fee (which includes the cost of processing your payment), and the delivery fee if you choose delivery. We do not add other charges after you pay.',
          'You pay online through our payment partner (currently Monnify). Card and bank details are entered on the payment partner\'s page. DUZA never sees or stores your card details. If a payment fails, you should not be charged.',
          'The product price is always paid online. If a shop offers it, you may choose to pay the delivery fee in cash to the rider when your order arrives.'
        ]
      },
      {
        title: 'How your money is handled',
        paragraphs: [
          'Your payment is received by DUZA. DUZA holds the shop\'s share until your order has been delivered or collected and you have confirmed it, or until 24 hours have passed with no problem reported. Then DUZA pays the shop.',
          'DUZA is not a bank. We do not pay interest on money held while an order is in progress.'
        ]
      },
      {
        title: 'Delivery and pickup',
        paragraphs: [
          'Pickup is collected from the shop and costs nothing extra. Delivery is done by DUZA\'s logistics partners (riders), or by the shop itself for large items that do not fit our delivery box. The checkout tells you which applies.',
          'The delivery fee is set by DUZA, or by the shop for items the shop delivers itself. It is shown before you pay. Delivery dates and times are estimates. The shop gives a delivery period, and the rider may give a time window.',
          'You must give a correct delivery address and phone number, and be reachable. We are not responsible for a failed delivery caused by wrong or missing details.'
        ]
      },
      {
        title: 'Your delivery code',
        paragraphs: [
          'For orders delivered by a DUZA rider, you receive a six-digit delivery code. Give it to the rider only when your order is in your hands. The rider needs it to mark the order as delivered.',
          'One code can cover several orders for you that are delivered together. If you give the code before you have received your order, you do that at your own risk. If a rider asks for the code without handing you your order, do not give it, and tell us.',
          'After several wrong attempts the code is locked and DUZA will step in to confirm the delivery.'
        ]
      },
      {
        title: 'Confirming your order',
        paragraphs: [
          'After your order is delivered or collected, you have 24 hours to check it and confirm that everything is correct, or to report a problem. If you do nothing, the order is treated as confirmed and the shop is paid.',
          'Please check your items before confirming. Reporting a problem within the 24 hours also pauses the shop\'s payment while we look into it.'
        ]
      },
      {
        title: 'Problems, cancellations and refunds',
        paragraphs: [
          'You can cancel an order while it is still pending. If something is wrong with a product, you can report it, and ask for a refund, for each product separately, with photos. Our Refund, Cancellation and Delivery Policy explains how this works.'
        ]
      },
      {
        title: 'Reviews and messages',
        paragraphs: [
          'Only customers whose order is completed can review a product. Reviews must be honest and respectful. A shop\'s rating appears once it has at least 3 reviews. DUZA may remove reviews that break these rules.',
          'Keep messages to shops and riders polite and about your order. Do not arrange payments outside DUZA. We may review messages and reports to keep people safe and to solve disputes.'
        ]
      },
      {
        title: 'Notifications, emails and following shops',
        paragraphs: [
          'We send you notifications about your orders, deliveries, messages and refunds. These are part of the service. You get them inside DUZA and by email. If you turn on phone alerts, you also get them as notifications on your phone, even when DUZA is closed. You can turn phone alerts off at any time in your phone or browser settings for DUZA.',
          'You can follow a shop to hear when it adds new products, and you can unfollow at any time. DUZA limits how often a shop can alert you. We only send you offers or news if you agree to it, or if you joined our waiting list to be told when DUZA opens.'
        ]
      },
      {
        title: 'Promotions, credit and rewards',
        paragraphs: [
          'From time to time DUZA may offer free delivery, discounts or credit, for example for new customers or referrals. These are limited, may change or end, have no cash value, and can only be used as described. Credit can only reduce DUZA\'s service fee. Misusing a promotion, for example with fake accounts, can lead to its removal and to your account being closed.'
        ]
      },
      {
        title: 'Acceptable use',
        paragraphs: ['You must not:'],
        bullets: [
          'give false information, or place fake or fraudulent orders',
          'harass or threaten shops, riders, customers or DUZA staff',
          'try to avoid DUZA\'s payments or fees, or pay shops outside DUZA for orders placed on DUZA',
          'sell or ask for illegal, counterfeit or dangerous goods',
          'interfere with the app, scrape it, or try to gain access to other people\'s accounts or data',
          'misuse promotions, delivery codes or the report and refund process'
        ]
      },
      {
        title: 'Our responsibility',
        paragraphs: [
          'DUZA is provided as it is. We work hard to keep it running, but we cannot promise it will always be available or error free. Vendors are responsible for the products they sell. Where the law allows, DUZA is not liable for indirect or consequential losses, and our total liability for an order is limited to the amount you paid for it. Nothing in these terms limits any right you have under Nigerian law that cannot be limited.'
        ]
      },
      {
        title: 'Closing or deleting your account',
        paragraphs: [
          'You can delete your account yourself in Account Settings, using Delete my account. You cannot do this while an order, refund or problem report is still open, so please let those finish first. Shops should contact DUZA through Help & Support, so that money and orders can be settled before a shop closes.',
          'When you delete your account, we remove your login and personal details. We keep order and payment records without your name, phone number and address, because we must. The Privacy Policy explains this.',
          'We may suspend or close an account that breaks these terms or puts others at risk. Orders already in progress will be completed first.'
        ]
      },
      {
        title: 'Changes to these terms',
        paragraphs: [
          'We may update these terms. We will tell you in the app when we make important changes. If you keep using DUZA after a change, you accept it. For major changes we may ask you to accept the new terms again.'
        ]
      },
      {
        title: 'Governing law and disputes',
        paragraphs: [
          'These terms are governed by the laws of the Federal Republic of Nigeria. Please contact us first so we can try to sort out any complaint. If it cannot be solved, the courts of Nigeria can decide it.'
        ]
      },
      { title: 'Contact us', paragraphs: contact }
    ]
  },

  'vendor-terms': {
    title: 'Vendor Terms',
    short: 'The rules for selling on DUZA.',
    summary: [
      'You keep the full price you set for your items. Customers pay DUZA\'s fees on top.',
      'DUZA holds the customer\'s payment and pays you by bank transfer 24 hours after your order is delivered, if no problem has been reported.',
      'DUZA riders collect orders from you when you mark them "Ready for delivery". For big items DUZA marks as "vendor delivers", you deliver and keep the delivery fee.',
      'There is no subscription fee until ' + FREE_UNTIL + '. After that, a monthly subscription keeps your shop visible.',
      'DUZA opens to shops first. Customers can see and order from your shop once DUZA opens to customers.'
    ],
    sections: [
      {
        title: 'Who these terms are for',
        paragraphs: [
          'These terms are for vendors selling on DUZA and apply together with the Terms and Conditions, the Privacy Policy and the Refund, Cancellation and Delivery Policy. You must be 18 or older. You are an independent seller. You are not an employee or agent of DUZA.'
        ]
      },
      {
        title: 'Opening and keeping a shop',
        paragraphs: [
          'DUZA must approve your shop before products appear. You must complete your shop profile (logo, description, category, phone number, WhatsApp number, opening hours, business area and address) and keep it accurate. DUZA may refuse or suspend a shop.',
          'You must add your bank details so DUZA can pay you. The account must belong to you or your business. We show the account name for you to check. If you give wrong details, we are not responsible for money sent to them.'
        ]
      },
      {
        title: 'Launch period',
        paragraphs: [
          'DUZA is opening to shops first. Until DUZA opens to customers, your shop and products can be seen by you, other shops and DUZA, but customers cannot see them or place orders. Use this time to add your products and finish your shop profile. We will announce the date DUZA opens to customers.'
        ]
      },
      {
        title: 'Subscription, free period and promotions',
        paragraphs: [
          'Shops pay no subscription until ' + FREE_UNTIL + '. After that you pay a monthly subscription (currently ₦2,499) to keep your shop live. If it expires, your shop and products are hidden until you renew. We send reminders before this happens.',
          'You can pay to feature products at the top of the shop (currently ₦500 a week). Prices can change. We will tell you before a change applies to you. Subscription and promotion payments are not refundable, except where we made a mistake.'
        ]
      },
      {
        title: 'Listing products',
        paragraphs: ['You must list products honestly and legally. This means:'],
        bullets: [
          'accurate names, descriptions, photos, sizes, colours, prices and stock',
          'only products you are allowed to sell. No illegal, counterfeit, stolen, dangerous, adult or prohibited items',
          'no fake or misleading listings, and no goods that differ from what is shown',
          'keeping stock up to date so you do not accept orders you cannot fulfil'
        ]
      },
      {
        title: 'What you earn and what customers pay',
        paragraphs: [
          'You receive the item price you set. Customers pay DUZA\'s service fee, the payment processing cost and the delivery fee on top, so those are not taken from you. DUZA may change its fees and will tell you before it does.',
          'DUZA may also fund promotions for customers, such as free delivery or discounts. When it does, you still receive the full price.'
        ]
      },
      {
        title: 'Handling orders',
        paragraphs: [
          'You get a notification when an order comes in. Accept or process it promptly, and keep the status up to date. You may cancel an order you cannot fulfil, and the customer is refunded. We do not currently charge a penalty fee for cancelled orders, but repeated cancellations or late orders can lead to suspension.',
          'Pack orders carefully and make sure the right items are in the package.'
        ]
      },
      {
        title: 'Alerts, emails and your sales summary',
        paragraphs: [
          'DUZA tells you about new orders, messages, reviews, reports and low stock inside DUZA, by email for important events, and as phone alerts if you turn them on. Every Monday we may email you a short summary of your sales, orders waiting for you and products that are low in stock. You can switch this weekly email off in Store Settings.',
          'Customers can follow your shop and get an alert when you add new products. DUZA limits how often a customer is alerted. The sales figures you see in your dashboard come from your own paid orders.'
        ]
      },
      {
        title: 'Delivery of your orders',
        paragraphs: [
          'For most products, a DUZA rider collects the order. Mark it "Ready for delivery" only when it is packed and ready. Riders deliver with the customer\'s delivery code. The order is marked completed automatically when the rider confirms delivery. You cannot mark rider deliveries as completed yourself.',
          'DUZA sets the delivery fee for these products. The delivery fee goes to the delivery partner, not to you.',
          'For products that DUZA marks as "vendor delivers" because they are too big for our delivery box, you deliver them, set the delivery fee for the product and keep it, and mark the order completed after delivery. There is no delivery code for these orders, but the customer still confirms receipt before you are paid.'
        ]
      },
      {
        title: 'Getting paid',
        paragraphs: [
                    'The customer\'s payment is held by DUZA. DUZA pays your share by bank transfer 24 hours after the order is delivered or collected, as long as no problem has been reported. If the customer confirms the order sooner, we may pay sooner.',
          'If a customer reports a problem, the affected amount is held until it is settled. You are responsible for your own taxes.'
        ]
      },
      {
        title: 'Problems, refunds and deductions',
        paragraphs: [
          'Customers can report a problem or ask for a refund on each product. Please respond to messages and reports promptly and honestly. DUZA reviews the evidence, including messages, photos, delivery records and delivery code history, and decides.',
          'If DUZA refunds a customer because of your fault (for example, a wrong, damaged, fake or not-as-described item), the refunded amount is taken from what you are owed. If you have already been paid, it can be deducted from future payouts. If your shop closes, we may ask you to repay it.',
          'DUZA may hold payouts while it investigates fraud, counterfeit goods or serious complaints.'
        ]
      },
      {
        title: 'Reviews',
        paragraphs: [
          'Only customers with a completed order can review you. You may reply to reviews and flag one you believe is unfair or fake, and DUZA decides whether to keep it. Do not pressure customers for reviews, offer rewards for them, or write fake ones.'
        ]
      },
      {
        title: 'Vendor rewards',
        paragraphs: [
          'DUZA may reward vendors who bring new customers. Currently, if you bring 10 new customers in a calendar month, you earn a 50% discount on one subscription payment, for up to 3 earned months. DUZA may change or end rewards, and rewards have no cash value.'
        ]
      },
      {
        title: 'Customer information',
        paragraphs: [
          'You will see customers\' names, phone numbers and delivery details for their orders. Use them only to fulfil those orders. Do not share, sell or use them for marketing, and keep them secure. You must follow Nigerian data protection law.'
        ]
      },
      {
        title: 'Your content',
        paragraphs: [
          'You keep ownership of your logos, photos and descriptions. You give DUZA permission to show them on the platform and in promotions for your shop. You promise you have the right to use them.'
        ]
      },
      {
        title: 'Suspension and ending',
        paragraphs: [
          'We may suspend or close a shop that breaks these terms, sells prohibited or fake goods, cheats customers or DUZA, or receives repeated serious complaints. You may close your shop at any time by contacting DUZA through Help & Support, so that orders and money can be settled first. We will pay what you have legitimately earned, minus any refunds or amounts you owe.'
        ]
      },
      {
        title: 'Responsibility',
        paragraphs: [
          'You are responsible for your products, your tax obligations and any claims about them. You agree to cover DUZA\'s losses caused by your products or your breach of these terms. DUZA is not liable for indirect or consequential losses, to the extent the law allows.'
        ]
      },
      {
        title: 'Changes, law and contact',
        paragraphs: [
          'We may update these terms and will tell you in the app. These terms follow the laws of the Federal Republic of Nigeria.',
          ...contact
        ]
      }
    ]
  },

  privacy: {
    title: 'Privacy Policy',
    short: 'What information DUZA keeps, and who can see it.',
    summary: [
      'We collect what we need to run your account, orders, deliveries and payments.',
      'Shops see your name, phone and delivery address for your orders. Riders see them only while your delivery is in progress. Riders never see your delivery code.',
      'We never see or store your card details. Your payment partner handles them.',
      'Phone alerts are your choice. You can turn them off at any time.',
      'You can download your data and delete your account yourself in Account Settings, and you can complain to Nigeria\'s data protection regulator.'
    ],
    sections: [
      {
        title: 'Who we are',
        paragraphs: [
          who + ' is responsible for your personal information on DUZA. This policy follows Nigeria\'s data protection law, including the Nigeria Data Protection Act 2023. For privacy questions, use Help & Support' + (company.email ? ' or email ' + company.email : '') + '.'
        ]
      },
      {
        title: 'What we collect',
        bullets: [
          'Account details: your email address and password (stored securely). If you sign in with Google, we receive your name and email address from Google, and never your Google password.',
          'Profile details: your name, phone number, delivery address and chosen location (for example, your university).',
          'Shop details, for vendors: shop name, logo, description, phone, WhatsApp and social links, address, and bank account details for payouts.',
          'Orders and payments: what you ordered, amounts, payment references and refund records. Not your full card details.',
          'Deliveries: pickup and delivery addresses, phone numbers, delivery times, rider details, and delivery code attempts.',
          'Messages, reports, reviews and photos that you send or upload.',
          'Shops you follow.',
          'Phone alerts, if you turn them on: a device address (a code your phone or browser gives us), so we can send you notifications such as order updates and new arrivals.',
          'Waiting list: if you leave your email address on our "coming soon" page, we keep it so we can tell you when DUZA opens.',
          'Technical information: pages you use and device and browser details, so we can keep DUZA working and secure.',
          'App use: if you open DUZA from your home screen icon, we record an anonymous device code and the type of device (iPhone, Android or computer), so we can count how many people use the app.'
        ]
      },
      {
        title: 'Why we use your information',
        bullets: [
          'To run your account, process orders and payments, and arrange delivery (to carry out our agreement with you).',
          'To keep DUZA safe: preventing fraud, fake orders and abuse, and solving disputes (our legitimate interest).',
          'To contact you about your orders, with notifications inside the app, by email and, if you turned them on, as phone alerts.',
          'To show shops the sales figures from their own orders, and to email shops a weekly summary (which they can switch off).',
          'To tell people on our waiting list when DUZA opens.',
          'To meet legal, tax and accounting duties.',
          'To improve DUZA and, where you agree, to tell you about offers.'
        ]
      },
      {
        title: 'Who we share it with',
        bullets: [
          'Shops: your name, phone number and delivery address for orders placed with them.',
          'Riders and logistics partners: pickup and delivery addresses, names and phone numbers, only for deliveries they are assigned, and only while the delivery is in progress. They cannot see your delivery code.',
          'Our payment partner (currently Monnify): to take payments and send refunds.',
          'Google, if you choose to sign in with Google.',
          'The notification services of your phone or browser (for example Apple, Google, Microsoft or Mozilla), which carry our alerts to your device.',
          'Our email service, which sends you messages about your account and orders.',
          'Service providers that host and run DUZA, such as our database and website hosts.',
          'Authorities, when the law requires it or to protect people from harm.'
        ],
        paragraphs: ['We do not sell your personal information.']
      },
      {
        title: 'Payments and bank details',
        paragraphs: [
          'Card and bank details for payments are entered on the payment partner\'s page. DUZA does not see or store them. Vendors\' bank account details are stored securely and can only be seen by authorised DUZA administrators, to pay vendors.'
        ]
      },
      {
        title: 'Notifications and emails',
        paragraphs: [
          'Order, delivery, message and refund notifications are part of the service. Phone alerts are optional. You can turn them on or off in DUZA, and in your phone or browser settings, and when you log out of DUZA on a phone, that phone stops getting your alerts.',
          'We send news or offers only if you agree to them. Shops can switch off their weekly summary email in Store Settings, or with the unsubscribe link in the email. The one-time email to people on the waiting list tells them that DUZA is open.'
        ]
      },
      {
        title: 'How long we keep it',
        paragraphs: [
          'We keep your information while your account is active. After that we keep what the law requires, such as financial and order records, and what we need to handle disputes and prevent fraud. After that, we delete or anonymise it.',
          'If you delete your account, we remove your login, profile, saved addresses, messages with shops, follows, notifications and phone alert addresses. We keep order and payment records, with your name, phone number and delivery address removed, and reviews without your name, for as long as the law requires.',
          'Waiting list emails are kept until we have told you that DUZA is open, or until you ask us to remove yours.'
        ]
      },
      {
        title: 'How we protect it',
        paragraphs: [
          'We use access controls so people only see what they need, encrypted connections, restricted access to private data such as bank details, and two-step login for administrators. No system is perfectly secure. If you think your account is at risk, tell us immediately.'
        ]
      },
      {
        title: 'Your rights',
        paragraphs: ['You can ask us to:'],
        bullets: [
          'show you the information we hold about you. You can also download it yourself in Account Settings',
          'correct information that is wrong',
          'delete your information, where we are not required to keep it. You can delete your account yourself in Account Settings',
          'limit or stop certain uses of your information, or move it to another service',
          'stop contacting you for marketing'
        ],
        paragraphs2: ['You can also complain to the Nigeria Data Protection Commission if you think we have mishandled your information.']
      },
      {
        title: 'Children',
        paragraphs: [
          'DUZA is not meant for children. If you are under 18, you need a parent or guardian\'s permission. If we learn that a child\'s information was collected without permission, we will delete it.'
        ]
      },
      {
        title: 'Cookies and browser storage',
        paragraphs: [
          'We use your browser\'s storage to keep you logged in, remember your cart, your recent searches and your choices (such as light or dark mode and your guide progress), and keep DUZA working. If you add DUZA to your phone\'s home screen, your phone also stores the app\'s files so it opens quickly. We do not use advertising trackers at the moment.'
        ]
      },
      {
        title: 'Moving data outside Nigeria',
        paragraphs: [
          'Some of our service providers may store or process information outside Nigeria. When that happens, we take steps to make sure your information stays protected.'
        ]
      },
      {
        title: 'Changes and contact',
        paragraphs: ['We may update this policy and will tell you about important changes in the app.', ...contact]
      }
    ]
  },

  'refunds-delivery': {
    title: 'Refund, Cancellation and Delivery Policy',
    short: 'How cancelling, delivery and refunds work.',
    summary: [
      'You can cancel while an order is pending, and you get a full refund.',
      'Delivery is by DUZA riders, with a delivery code. Big items may be delivered by the shop.',
      'After delivery you have 24 hours to confirm or report a problem. You can ask for a refund on each product separately for 7 days after delivery.',
      'Refunds go back to the way you paid, where that is possible.'
    ],
    sections: [
      {
        title: 'Cancelling an order',
        paragraphs: [
          'You can cancel an order yourself while it is still pending, before the shop has accepted it. You get a full refund, including fees, and the items go back into stock. Once the shop has accepted an order, contact the shop or DUZA.',
          'If a shop or DUZA cancels your order, you get a full refund, including fees.'
        ]
      },
      {
        title: 'Pickup and delivery',
        paragraphs: [
          'Pickup is collected from the shop. Delivery is by DUZA riders. For large products that do not fit our delivery box, the shop delivers. The delivery period is the shop\'s estimate, and the rider may give a time window on the day. These are estimates, not guarantees.'
        ]
      },
      {
        title: 'Delivery fees',
        paragraphs: [
          'The delivery fee is shown at checkout before you pay. Products from the same shop in one order share one delivery fee. If you choose to pay the delivery fee to the rider in cash, you pay it when the order arrives. A free-delivery promotion, if you have one, covers the whole fee.'
        ]
      },
      {
        title: 'Delivery code and receipt',
        paragraphs: [
          'For rider deliveries you get a delivery code. Give it to the rider only when your order is in your hands. After delivery or collection, you have 24 hours to check your order and confirm it, or report a problem. If you do nothing, it counts as confirmed.'
        ]
      },
      {
        title: 'Failed or late delivery',
        paragraphs: [
          'If a rider cannot reach you or the address is wrong, delivery may fail. DUZA will contact you to arrange another attempt, which may cost extra if the failure was caused by your details. If your order is lost or cannot be delivered because of the shop or DUZA, you get a refund.'
        ]
      },
      {
        title: 'Reporting a problem',
        paragraphs: [
          'Report problems from My Orders, for each product, with a clear description and photos. Please report as soon as possible. Reporting within 24 hours of delivery also pauses the shop\'s payment while we look into it. You can ask for a refund for up to 7 days after delivery.'
        ],
        bullets: [
          'the wrong item was delivered',
          'the item is damaged or faulty',
          'the item is fake, or not as described',
          'something is missing',
          'the order did not arrive'
        ]
      },
      {
        title: 'What we refund',
        paragraphs: [
          'For a product with a problem, we refund the price of that product. If your whole order failed because of the shop or DUZA, we may also refund the delivery and service fees. We decide each case on its facts. Each product in an order is handled separately, so a problem with one item does not affect the others.'
        ]
      },
      {
        title: 'What we may not refund',
        bullets: [
          'a change of mind, unless the shop agrees',
          'damage or loss caused after delivery, or by misuse',
          'items you have confirmed without reporting a problem, unless the problem could not be seen at the time',
          'free-delivery promotions, discounts and credit, which have no cash value',
          'subscription and promotion payments by shops'
        ]
      },
      {
        title: 'How refunds are paid',
        paragraphs: [
          'Refunds normally go back to the way you paid, through our payment partner. How long it takes to reach you depends on your bank and the payment partner, and is usually a few working days. If a refund cannot be sent back the way you paid (for example, a very small amount, or a payment method that cannot be refunded), we will agree another way with you, such as a bank transfer.'
        ]
      },
      {
        title: 'How we decide',
        paragraphs: [
          'We look at what you and the shop tell us, your photos, the messages, and the delivery records, including whether the delivery code was used. We tell you our decision in the app. This does not take away any legal rights you have.'
        ]
      },
      { title: 'Contact us', paragraphs: contact }
    ]
  }
}
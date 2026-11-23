// Realistic QCU-themed sample/fallback data used ONLY when live backend APIs
// are unreachable or return empty during demo/QA testing.

const svgDataUri = (svg) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}`;

export function makeProductSvg(title, bg1, bg2, accent = '#FFFFFF') {
  return svgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </linearGradient>
      </defs>
      <rect width="400" height="300" rx="24" fill="url(#g)"/>
      <circle cx="330" cy="60" r="65" fill="${accent}" fill-opacity="0.14"/>
      <circle cx="70" cy="240" r="85" fill="${accent}" fill-opacity="0.1"/>
      <rect x="135" y="65" width="130" height="120" rx="20" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-opacity="0.45" stroke-width="2"/>
      <path d="M168 118l24-24 22 20 18-16 24 26H168z" fill="${accent}" fill-opacity="0.85"/>
      <circle cx="176" cy="94" r="9" fill="${accent}" fill-opacity="0.85"/>
      <text x="200" y="226" text-anchor="middle" font-family="system-ui, sans-serif" font-size="18" font-weight="700" fill="${accent}">${title}</text>
      <text x="200" y="250" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="${accent}" fill-opacity="0.8">BizzyQCU Campus Store</text>
    </svg>
  `);
}

export function makeQcuIdCardSvg(name, idNo, course) {
  return svgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 300">
      <defs>
        <linearGradient id="idbg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0F2756"/>
          <stop offset="100%" stop-color="#0284C7"/>
        </linearGradient>
      </defs>
      <rect width="480" height="300" rx="20" fill="#F8FAFC"/>
      <rect width="480" height="72" rx="0" fill="url(#idbg)"/>
      <rect x="0" y="68" width="480" height="6" fill="#FBBF24"/>
      <text x="24" y="34" font-family="system-ui, sans-serif" font-size="16" font-weight="800" fill="#FFFFFF">QUEZON CITY UNIVERSITY</text>
      <text x="24" y="54" font-family="system-ui, sans-serif" font-size="11" font-weight="600" fill="#FDE68A">OFFICIAL STUDENT IDENTIFICATION CARD</text>
      <rect x="24" y="96" width="108" height="128" rx="12" fill="#E2E8F0" stroke="#CBD5E1" stroke-width="2"/>
      <circle cx="78" cy="142" r="24" fill="#64748B"/>
      <path d="M40 212c4-22 20-34 38-34s34 12 38 34" fill="#64748B"/>
      <text x="154" y="122" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="#64748B">STUDENT NAME</text>
      <text x="154" y="144" font-family="system-ui, sans-serif" font-size="18" font-weight="800" fill="#0F172A">${name}</text>
      <text x="154" y="176" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="#64748B">QCU ID NUMBER</text>
      <text x="154" y="198" font-family="monospace" font-size="18" font-weight="800" fill="#0284C7">${idNo}</text>
      <text x="154" y="228" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="#64748B">PROGRAM</text>
      <text x="154" y="246" font-family="system-ui, sans-serif" font-size="14" font-weight="700" fill="#334155">${course}</text>
      <rect x="24" y="258" width="110" height="16" rx="4" fill="#0F172A" fill-opacity="0.12"/>
    </svg>
  `);
}

export function makeLiveSelfieSvg(name) {
  return svgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360">
      <defs>
        <linearGradient id="sbg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1E293B"/>
          <stop offset="100%" stop-color="#0F172A"/>
        </linearGradient>
      </defs>
      <rect width="360" height="360" rx="20" fill="url(#sbg)"/>
      <circle cx="180" cy="145" r="56" fill="#FDE68A" fill-opacity="0.9"/>
      <path d="M90 315c10-65 46-95 90-95s80 30 90 95" fill="#38BDF8" fill-opacity="0.85"/>
      <rect x="34" y="34" width="292" height="292" rx="24" fill="none" stroke="#38BDF8" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="10 8"/>
      <rect x="22" y="294" width="316" height="44" rx="10" fill="#020617" fill-opacity="0.72"/>
      <text x="180" y="321" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13" font-weight="700" fill="#F8FAFC">Live Capture • ${name}</text>
    </svg>
  `);
}

export function makeEndorsementSvg(orgName, adviser) {
  return svgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320">
      <rect width="480" height="320" rx="16" fill="#FFFFFF"/>
      <rect x="16" y="16" width="448" height="288" rx="10" fill="none" stroke="#CBD5E1" stroke-width="2"/>
      <text x="240" y="54" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" font-weight="800" fill="#0F2756">OFFICE OF STUDENT AFFAIRS — QCU</text>
      <text x="240" y="76" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="#0284C7">OFFICIAL CAMPUS SELLER ENDORSEMENT</text>
      <line x1="48" y1="94" x2="432" y2="94" stroke="#E2E8F0" stroke-width="2"/>
      <text x="48" y="130" font-family="system-ui, sans-serif" font-size="13" font-weight="700" fill="#0F172A">Organization / Enterprise: ${orgName}</text>
      <text x="48" y="160" font-family="system-ui, sans-serif" font-size="12" fill="#475569">Certified active and in good standing for AY 2026–2027.</text>
      <text x="48" y="182" font-family="system-ui, sans-serif" font-size="12" fill="#475569">Authorized to list approved student merchandise on BizzyQCU.</text>
      <line x1="48" y1="248" x2="210" y2="248" stroke="#334155" stroke-width="1.5"/>
      <text x="48" y="268" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="#0F172A">${adviser}</text>
      <text x="48" y="284" font-family="system-ui, sans-serif" font-size="10" fill="#64748B">Faculty Adviser / OSA Coordinator</text>
      <circle cx="386" cy="242" r="34" fill="#10B981" fill-opacity="0.14" stroke="#10B981" stroke-width="2"/>
      <text x="386" y="246" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10" font-weight="800" fill="#047857">ENDORSED</text>
    </svg>
  `);
}

export const DEMO_STORES = [
  {
    id: 'demo-store-ccs',
    name: 'QCU CCS Merch Hub',
    description: 'Official College of Computer Studies lanyards, hoodies, and tech stickers.',
    pickupLocation: 'Academic Building 1 Lobby',
    category: 'Apparel & Uniforms',
    rating: 4.9,
    reviewCount: 48,
    verified: true,
    bannerUrl: makeProductSvg('CCS Merch Hub', '#0F2756', '#0284C7'),
  },
  {
    id: 'demo-store-sbit',
    name: 'SBIT Brew & Bites',
    description: 'Fresh iced Spanish latte, matcha, and baked campus snacks made daily.',
    pickupLocation: 'Belmonte Hall Booth #2',
    category: 'Food & Beverages',
    rating: 4.8,
    reviewCount: 74,
    verified: true,
    bannerUrl: makeProductSvg('SBIT Brew & Bites', '#78350F', '#D97706'),
  },
  {
    id: 'demo-store-print',
    name: 'San Bartolome Print Lab',
    description: 'Thesis binding, glossy ID prints, reviewer packs, and CAD plotting.',
    pickupLocation: 'Engineering Wing 2F Counter',
    category: 'Academic & Stationery',
    rating: 4.9,
    reviewCount: 39,
    verified: true,
    bannerUrl: makeProductSvg('Print Lab', '#1E3A8A', '#0EA5E9'),
  },
  {
    id: 'demo-store-ssc',
    name: 'QCU Student Council Store',
    description: 'Event passes, campus spirit tees, and QCU foundation week kits.',
    pickupLocation: 'Student Center Ground Floor',
    category: 'Event Merch',
    rating: 4.7,
    reviewCount: 29,
    verified: true,
    bannerUrl: makeProductSvg('SSC Store', '#1E293B', '#F59E0B'),
  },
];

export const DEMO_PRODUCTS = [
  {
    id: 'demo-prod-1',
    storeId: 'demo-store-ccs',
    store: DEMO_STORES[0],
    name: 'QCU CCS Official Lanyard (2026 Edition)',
    description: 'Sublimated satin lanyard with metal swivel hook and detachable buckle.',
    price: 95,
    stockQuantity: 42,
    category: 'Apparel & Uniforms',
    imageUrls: [makeProductSvg('CCS Lanyard', '#0F2756', '#0284C7')],
  },
  {
    id: 'demo-prod-2',
    storeId: 'demo-store-ccs',
    store: DEMO_STORES[0],
    name: 'BSIT Department Zip Hoodie',
    description: 'Heavyweight cotton-fleece navy hoodie with embroidered QCU CCS crest.',
    price: 680,
    stockQuantity: 14,
    category: 'Apparel & Uniforms',
    imageUrls: [makeProductSvg('Department Hoodie', '#1E3A8A', '#38BDF8')],
  },
  {
    id: 'demo-prod-3',
    storeId: 'demo-store-ccs',
    store: DEMO_STORES[0],
    name: 'Dev Pack Laptop Sticker Set (8 pcs)',
    description: 'Waterproof vinyl matte stickers for laptops and tumblers.',
    price: 65,
    stockQuantity: 60,
    category: 'Tech & Accessories',
    imageUrls: [makeProductSvg('Sticker Pack', '#0369A1', '#06B6D4')],
  },
  {
    id: 'demo-prod-4',
    storeId: 'demo-store-sbit',
    store: DEMO_STORES[1],
    name: 'Iced Spanish Latte (16oz)',
    description: 'Double-shot espresso layered with condensed milk and oat blend.',
    price: 85,
    stockQuantity: 28,
    category: 'Food & Beverages',
    imageUrls: [makeProductSvg('Spanish Latte', '#78350F', '#F59E0B')],
  },
  {
    id: 'demo-prod-5',
    storeId: 'demo-store-sbit',
    store: DEMO_STORES[1],
    name: 'Overnight Study Brownie Box (4 pcs)',
    description: 'Fudgy dark chocolate brownies baked fresh before morning classes.',
    price: 120,
    stockQuantity: 16,
    category: 'Food & Beverages',
    imageUrls: [makeProductSvg('Brownie Box', '#451A03', '#B45309')],
  },
  {
    id: 'demo-prod-6',
    storeId: 'demo-store-print',
    store: DEMO_STORES[2],
    name: 'Capstone Hardbound Thesis Binding',
    description: 'Gold-stamped navy cloth binding with 48-hour campus turnaround.',
    price: 350,
    stockQuantity: 20,
    category: 'Academic & Stationery',
    imageUrls: [makeProductSvg('Thesis Binding', '#1E3A8A', '#0284C7')],
  },
  {
    id: 'demo-prod-7',
    storeId: 'demo-store-print',
    store: DEMO_STORES[2],
    name: 'Finals Reviewer Spiral Notebook Set',
    description: 'Set of 3 dotted grid A5 notebooks with frosted waterproof covers.',
    price: 145,
    stockQuantity: 35,
    category: 'Academic & Stationery',
    imageUrls: [makeProductSvg('Notebook Set', '#0284C7', '#6366F1')],
  },
  {
    id: 'demo-prod-8',
    storeId: 'demo-store-ssc',
    store: DEMO_STORES[3],
    name: 'QCU Foundation Week Tote Bag',
    description: 'Thick 12oz canvas tote bag roomy enough for a 15-inch laptop.',
    price: 190,
    stockQuantity: 25,
    category: 'Event Merch',
    imageUrls: [makeProductSvg('Canvas Tote', '#0F172A', '#F59E0B')],
  },
];

export const DEMO_BUYER_ORDERS = [
  {
    id: 'demo-order-101',
    orderNumber: 'BQ-2026-1042',
    orderStatus: 'PREPARING',
    paymentMethod: 'GCASH_PAYMONGO',
    deliveryMethod: 'PICKUP',
    totalAmount: 180,
    createdAt: new Date(Date.now() - 2 * 3600000).toISOString(),
    store: { id: 'demo-store-ccs', name: 'QCU CCS Merch Hub', pickupLocation: 'Academic Building 1 Lobby' },
    payment: { status: 'PAID', method: 'GCASH_PAYMONGO', amount: 180 },
    items: [
      {
        id: 'di-1',
        quantity: 2,
        priceAtPurchase: 90,
        product: DEMO_PRODUCTS[0],
      },
    ],
  },
  {
    id: 'demo-order-102',
    orderNumber: 'BQ-2026-1019',
    orderStatus: 'COMPLETED',
    paymentMethod: 'CASH',
    deliveryMethod: 'ROOM_TO_ROOM',
    campusBuilding: 'Academic Building 2',
    campusRoomNumber: 'Room 304',
    totalAmount: 205,
    createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    store: { id: 'demo-store-sbit', name: 'SBIT Brew & Bites', pickupLocation: 'Belmonte Hall Booth #2' },
    payment: { status: 'PAID', method: 'CASH', amount: 205 },
    items: [
      { id: 'di-2', quantity: 1, priceAtPurchase: 85, product: DEMO_PRODUCTS[3] },
      { id: 'di-3', quantity: 1, priceAtPurchase: 120, product: DEMO_PRODUCTS[4] },
    ],
  },
];

export const DEMO_ADMIN_VERIFICATIONS = {
  user: [
    {
      id: 'demo-ver-user-1',
      fullName: 'Althea Mae Villanueva',
      email: 'althea.villanueva@qcu.edu.ph',
      qcuIdNumber: '24-1184',
      role: 'BUYER',
      createdAt: new Date(Date.now() - 3600000).toISOString(),
      qcuIdPhotoUrl: makeQcuIdCardSvg('Althea Mae Villanueva', '24-1184', 'BS Information Technology'),
      liveSelfieUrl: makeLiveSelfieSvg('Althea Villanueva'),
    },
    {
      id: 'demo-ver-user-2',
      fullName: 'Marco Paolo Reyes',
      email: 'marco.reyes@qcu.edu.ph',
      qcuIdNumber: '23-0742',
      role: 'SELLER',
      createdAt: new Date(Date.now() - 7200000).toISOString(),
      qcuIdPhotoUrl: makeQcuIdCardSvg('Marco Paolo Reyes', '23-0742', 'BS Entrepreneurship'),
      liveSelfieUrl: makeLiveSelfieSvg('Marco Reyes'),
    },
  ],
  seller: [
    {
      id: 'demo-ver-seller-1',
      sellerType: 'RECOGNIZED_ORGANIZATION',
      businessOrOrgName: 'League of Campus Programmers',
      adviserName: 'Prof. Elena Santos',
      supportingDocumentUrl: makeEndorsementSvg('League of Campus Programmers', 'Prof. Elena Santos'),
      user: {
        fullName: 'Marco Paolo Reyes',
        email: 'marco.reyes@qcu.edu.ph',
        qcuIdNumber: '23-0742',
        qcuIdPhotoUrl: makeQcuIdCardSvg('Marco Paolo Reyes', '23-0742', 'BS Entrepreneurship'),
        liveSelfieUrl: makeLiveSelfieSvg('Marco Reyes'),
      },
    },
  ],
  store: [
    {
      id: 'demo-ver-store-1',
      name: 'QCU Tech Accessories Booth',
      description: 'Affordable laptop stands, Type-C hubs, and mechanical keycaps on campus.',
      pickupLocation: 'IK Building Ground Lobby',
      logoUrl: makeProductSvg('Tech Booth', '#0F2756', '#0EA5E9'),
      bannerUrl: makeProductSvg('QCU Tech Accessories', '#1E293B', '#F59E0B'),
      sellerProfile: {
        businessOrOrgName: 'QCU Entrep Guild',
        sellerType: 'STUDENT_ENTERPRISE',
      },
    },
  ],
  product: [
    {
      id: 'demo-ver-prod-1',
      name: 'Aluminum Foldable Laptop Stand',
      description: '6-angle ergonomic laptop riser with velvet travel pouch.',
      price: 320,
      stockQuantity: 18,
      store: { name: 'QCU Tech Accessories Booth' },
      imageUrls: [makeProductSvg('Laptop Stand', '#0369A1', '#38BDF8')],
    },
  ],
};

export const DEMO_ADMIN_COMPLAINTS = [
  {
    id: 'demo-cmp-1',
    subject: 'Delayed Room-to-Room Delivery at AB2',
    description: 'Order was marked Out for Delivery 45 minutes ago during vacant period, requesting delivery ETA update.',
    status: 'OPEN',
    createdAt: new Date(Date.now() - 5400000).toISOString(),
    orderId: 'demo-order-101',
    order: { orderNumber: 'BQ-2026-1042' },
    complainant: { fullName: 'Bianca Cruz', email: 'bianca.cruz@qcu.edu.ph', qcuIdNumber: '24-0512' },
    evidenceUrls: [makeProductSvg('Order Receipt', '#0F172A', '#F59E0B')],
    adminResolutionNote: '',
  },
  {
    id: 'demo-cmp-2',
    subject: 'Wrong lanyard color packed',
    description: 'Ordered royal blue CCS lanyard but received black edition. Seller agreed to swap at Academic Building 1.',
    status: 'UNDER_REVIEW',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    orderId: 'demo-order-102',
    order: { orderNumber: 'BQ-2026-1019' },
    complainant: { fullName: 'Jericho Mendoza', email: 'jericho.m@qcu.edu.ph', qcuIdNumber: '23-0918' },
    evidenceUrls: [],
    adminResolutionNote: 'Coordinating exchange window with QCU CCS Merch Hub.',
  },
];

export const DEMO_ADMIN_AUDIT_LOGS = [
  {
    id: 'demo-log-1',
    subsystem: 'ADMIN',
    action: 'USER_VERIFICATION_APPROVED',
    targetId: 'user-24-0311',
    ipAddress: '10.14.22.8',
    createdAt: new Date(Date.now() - 1800000).toISOString(),
    actor: { fullName: 'Campus Admin Officer', qcuIdNumber: '24-0001' },
    details: { verificationType: 'QCU_ID_AND_SELFIE', decision: 'VERIFIED' },
  },
  {
    id: 'demo-log-2',
    subsystem: 'ORDERS',
    action: 'PAYMONGO_WEBHOOK_PAID',
    targetId: 'BQ-2026-1042',
    ipAddress: '52.74.19.104',
    createdAt: new Date(Date.now() - 7200000).toISOString(),
    actor: { fullName: 'System Webhook', qcuIdNumber: 'SYSTEM' },
    details: { gateway: 'PayMongo', method: 'GCASH', amount: 180 },
  },
];

export const DEMO_ADMIN_TRANSACTIONS = [
  {
    id: 'demo-tx-1',
    amount: 180,
    method: 'GCASH_PAYMONGO',
    status: 'PAID',
    paymongoCheckoutId: 'cs_test_qcu_98124a',
    createdAt: new Date(Date.now() - 7200000).toISOString(),
    order: {
      orderNumber: 'BQ-2026-1042',
      store: { name: 'QCU CCS Merch Hub' },
      buyer: { fullName: 'Althea Villanueva', email: 'althea.villanueva@qcu.edu.ph' },
    },
    webhookPayload: { event: 'checkout_session.payment.paid', currency: 'PHP', fee: 4.5 },
  },
  {
    id: 'demo-tx-2',
    amount: 205,
    method: 'CASH',
    status: 'PAID',
    createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    order: {
      orderNumber: 'BQ-2026-1019',
      store: { name: 'SBIT Brew & Bites' },
      buyer: { fullName: 'Bianca Cruz', email: 'bianca.cruz@qcu.edu.ph' },
    },
    webhookPayload: null,
  },
];

export const DEMO_ADMIN_SALES = {
  summary: {
    totalRevenue: 24850,
    orderCount: 112,
    averageOrderValue: 221.88,
  },
};

export const DEMO_ADMIN_DEMAND = {
  topCategories: [
    { name: 'Food & Beverages', unitsSold: 148, revenue: 13240 },
    { name: 'Apparel & Uniforms', unitsSold: 64, revenue: 18920 },
    { name: 'Academic & Stationery', unitsSold: 52, revenue: 8410 },
    { name: 'Tech & Accessories', unitsSold: 38, revenue: 6780 },
  ],
  ordersByCampusBuilding: [
    { campusBuilding: 'Academic Building 1', orderCount: 44 },
    { campusBuilding: 'Belmonte Hall', orderCount: 31 },
    { campusBuilding: 'Engineering Building', orderCount: 23 },
    { campusBuilding: 'IK Building', orderCount: 18 },
  ],
};

export const DEMO_ADMIN_DUPLICATES = [
  {
    signals: ['Shared Email Domain Alias', 'Similar Full Name'],
    users: [
      {
        id: 'demo-dup-u1',
        fullName: 'Paolo Gabriel Santos',
        email: 'paolo.santos@qcu.edu.ph',
        qcuIdNumber: '24-0491',
        verificationStatus: 'VERIFIED',
      },
      {
        id: 'demo-dup-u2',
        fullName: 'Paolo G. Santos',
        email: 'paolo.g.santos@qcu.edu.ph',
        qcuIdNumber: '24-0499',
        verificationStatus: 'REJECTED',
      },
    ],
  },
];

export const DEMO_SELLER_DASHBOARD = {
  summary: {
    totalRevenue: 14680,
    totalOrders: 58,
    pendingOrders: 6,
    totalProducts: 8,
  },
  lowStockProducts: [
    { id: 'dp-2', name: 'BSIT Department Zip Hoodie', stockQuantity: 3, price: 680 },
    { id: 'dp-5', name: 'Overnight Study Brownie Box', stockQuantity: 4, price: 120 },
  ],
  topProducts: [
    { id: 'dp-1', name: 'QCU CCS Official Lanyard', soldCount: 42, revenue: 3990 },
    { id: 'dp-4', name: 'Iced Spanish Latte (16oz)', soldCount: 38, revenue: 3230 },
  ],
};

export const DEMO_SELLER_ORDERS = [
  {
    id: 'demo-so-1',
    orderNumber: 'BQ-2026-1042',
    orderStatus: 'PENDING_CONFIRMATION',
    paymentMethod: 'GCASH_PAYMONGO',
    deliveryMethod: 'PICKUP',
    totalAmount: 190,
    createdAt: new Date(Date.now() - 45 * 60000).toISOString(),
    buyer: { fullName: 'Althea Mae Villanueva', email: 'althea.villanueva@qcu.edu.ph', qcuIdNumber: '24-1184' },
    payment: { status: 'PAID', method: 'GCASH_PAYMONGO' },
    items: [
      { id: 'soi-1', quantity: 2, priceAtPurchase: 95, product: { name: 'QCU CCS Official Lanyard', category: 'Apparel & Uniforms' } },
    ],
  },
  {
    id: 'demo-so-2',
    orderNumber: 'BQ-2026-1038',
    orderStatus: 'PREPARING',
    paymentMethod: 'CASH',
    deliveryMethod: 'ROOM_TO_ROOM',
    campusBuilding: 'Academic Building 2',
    campusRoomNumber: 'Room 304',
    totalAmount: 680,
    createdAt: new Date(Date.now() - 4 * 3600000).toISOString(),
    buyer: { fullName: 'Carlo Mendoza', email: 'carlo.mendoza@qcu.edu.ph', qcuIdNumber: '23-0881' },
    payment: { status: 'PENDING', method: 'CASH' },
    items: [
      { id: 'soi-2', quantity: 1, priceAtPurchase: 680, product: { name: 'BSIT Department Zip Hoodie', category: 'Apparel & Uniforms' } },
    ],
  },
];

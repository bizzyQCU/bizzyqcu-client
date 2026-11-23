export const SELLER_ROOT_CLASSES = [
  'seller-portal-org',
  'seller-portal-enterprise',
  'seller-portal-individual',
];

export const SELLER_BRANDS = {
  organization: {
    key: 'organization',
    sellerType: 'RECOGNIZED_ORGANIZATION',
    rootClass: 'seller-portal-org',
    basePrefix: '/seller/org',
    iconKey: 'users',
    portalLabel: 'Student Org Portal',
    sidebarBadgeLabel: 'Org',
    portalSubtitle: 'Accredited Campus Org',
    tierBadge: 'Recognized QCU Organization',
    dashboardTitle: 'Organization Dashboard',
    defaultStoreName: 'Organization Store',
    defaultPickupLocation: 'Campus Pickup Location',
    setupTitle: 'Complete Your Organization Store Setup',
    setupEntityNoun: 'organization',
    profileHeading: 'Organization Profile',
    profileSubtitle: 'Your public seller information.',
    entityNameLabel: 'Organization Name',
    entityNameLower: 'organization name',
    uploadLogoLabel: 'Upload Org Logo',
    logoAlt: 'Org Logo',
    bioPlaceholder: 'Describe your student organization (min 10 characters)...',
    profileUpdatedMsg: 'Organization profile updated successfully.',
    logoUploadedMsg: 'Organization logo uploaded and saved successfully.',
    logoUploadedToast: 'Organization logo uploaded successfully.',
    productsSubtitle: "Manage your organization's product listings, availability, and inventory.",
    totalListingsCaption: 'Total org listings',
    emptyProductsDesc: 'Your organization does not have any product listings in the store yet.',
    deleteCatalogNote:
      'This action cannot be undone. The product will be permanently removed from your organization catalog and student view.',
    addProductSubtitle: 'Create a new product listing for your organization.',
    productPlaceholder: 'e.g., QCU CCS Official Org Hoodie',
    reportBtnLabel: 'Full Org Report',
    reportActionLabel: 'Generate Full Org Report',
    reportTitle: 'BizzyQCU Full Org Report',
    reportHeading: 'BizzyQCU Organization Performance Report',
    reportFilePrefix: 'bizzyqcu-org-report',
    reportToastLabel: 'Full organization report',
    demoAnalyticsNotice:
      'Showing sample organization performance metrics while the live analytics service is offline.',
    exportSubtitle:
      'Customize and export verified sales, KPI records, and inventory logs for student org accounting.',
    exportHeaderTitle: 'Include QCU Student Org officer signature & audit header',
    exportHeaderHint: 'Adds student org name, timestamp, and verification block at top',
    csvEntityLabel: 'Organization',
    csvSignatureLabel: 'Officer Signature',
    socialChannelLabel: 'Org Social Links',
    theme: {
      isDarkSidebar: false,
      sidebarSurface:
        'bg-white/95 dark:bg-[#0b1120] text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-white/10 shadow-[4px_0_24px_-6px_rgba(2,132,199,0.12)] dark:shadow-[4px_0_30px_-6px_rgba(0,0,0,0.55)]',
      sidebarDivider: 'border-slate-200 dark:border-white/10',
      sidebarStripe:
        'bg-gradient-to-r from-[#8ACFF8]/50 via-[#0284C7]/70 to-[#FFD444]/70 dark:from-transparent dark:via-amber-400/60 dark:to-transparent',
      sidebarGlow: 'bg-[#8ACFF8]/20 dark:bg-amber-500/10',
      logoWrap:
        'bg-[#F8FAFC] hover:bg-white dark:bg-slate-900/60 dark:hover:bg-slate-900/90 border-slate-200 dark:border-white/10 hover:border-[#8ACFF8] dark:hover:border-amber-400/40',
      closeDrawerBtn:
        'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10',
      tierPill:
        'bg-[#F4EB6C]/45 border-[#FFD444] text-slate-900 dark:bg-amber-500/10 dark:border-amber-400/25 dark:text-amber-300',
      tierDot: 'bg-[#0284C7] dark:bg-amber-400',
      tierIcon: 'text-[#0284C7] dark:text-amber-400',
      navActive:
        'bg-[#0284C7] text-white font-bold shadow-[0_8px_20px_-6px_rgba(2,132,199,0.45)] dark:bg-gradient-to-r dark:from-amber-400 dark:via-amber-500 dark:to-amber-600 dark:text-slate-950 dark:ring-1 dark:ring-inset dark:ring-amber-200/50 dark:shadow-md dark:shadow-amber-500/20',
      navHover:
        'text-slate-600 hover:text-[#0369A1] hover:bg-sky-50 font-semibold dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.06]',
      navLocked: 'text-slate-400 dark:text-slate-500',
      navFocus: 'focus-visible:ring-[#8ACFF8] dark:focus-visible:ring-amber-400/70',
      logoLinkBorder: 'hover:border-[#8ACFF8] dark:hover:border-amber-400/40',
      logoutBtn:
        'text-slate-600 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-300 dark:hover:text-rose-300 dark:hover:bg-rose-500/10',
      sidebarHeaderBadge:
        'bg-[#FFD444]/25 text-[#FEF08A] border-[#FFD444]/45 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/30',
      sidebarAvatar:
        'bg-white text-[#0284C7] dark:bg-amber-400/20 dark:text-amber-300 dark:border dark:border-amber-400/30',
      sidebarUserMeta: 'text-sky-100 dark:text-amber-300',
      topBarIconBox:
        'bg-sky-50 dark:bg-amber-400/10 border-sky-200/80 dark:border-amber-400/25 text-[#0284C7] dark:text-amber-400',
      topBarTierChip:
        'bg-sky-50 text-[#0369A1] border-sky-200 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/30',
      topBarPin: 'text-[#0284C7] dark:text-amber-400',
      topBarAvatar:
        'bg-[#0284C7] hover:bg-[#0369A1] text-white dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300',
      topBarAccentText: 'text-[#0284C7] dark:text-amber-400',
      topBarUnreadDot: 'bg-[#0284C7] dark:bg-amber-400',
      bannerAccent:
        'bg-gradient-to-r from-[#0284C7] via-[#38BDF8] to-[#FFD444] dark:from-amber-400 dark:via-amber-500 dark:to-sky-400',
      reportAccentHex: '#0369a1',
    },
  },
  enterprise: {
    key: 'enterprise',
    sellerType: 'STUDENT_ENTERPRISE',
    rootClass: 'seller-portal-enterprise',
    basePrefix: '/seller/enterprise',
    iconKey: 'building',
    portalLabel: 'Student Enterprise',
    sidebarBadgeLabel: 'Enterprise',
    portalSubtitle: 'BSE / OJT Venture',
    tierBadge: 'BSE / OJT Campus Venture',
    dashboardTitle: 'Enterprise Dashboard',
    defaultStoreName: 'Enterprise Venture',
    defaultPickupLocation: 'Campus Enterprise Booth',
    setupTitle: 'Complete Your Enterprise Store Setup',
    setupEntityNoun: 'student enterprise',
    profileHeading: 'Enterprise Profile',
    profileSubtitle: 'Your public venture information.',
    entityNameLabel: 'Enterprise Name',
    entityNameLower: 'enterprise name',
    uploadLogoLabel: 'Upload Enterprise Logo',
    logoAlt: 'Enterprise Logo',
    bioPlaceholder: 'Describe your student enterprise or OJT venture (min 10 characters)...',
    profileUpdatedMsg: 'Enterprise profile updated successfully.',
    logoUploadedMsg: 'Enterprise logo uploaded and saved successfully.',
    logoUploadedToast: 'Enterprise logo uploaded successfully.',
    productsSubtitle: "Manage your enterprise's product listings, pricing, and venture inventory.",
    totalListingsCaption: 'Total venture listings',
    emptyProductsDesc: 'Your student enterprise does not have any product listings in the store yet.',
    deleteCatalogNote:
      'This action cannot be undone. The product will be permanently removed from your enterprise catalog and student view.',
    addProductSubtitle: 'Create a new product listing for your student enterprise.',
    productPlaceholder: 'e.g., Cold Brew Venture Bottled Coffee',
    reportBtnLabel: 'Full Enterprise Report',
    reportActionLabel: 'Generate Full Enterprise Report',
    reportTitle: 'BizzyQCU Full Enterprise Report',
    reportHeading: 'BizzyQCU Enterprise Performance Report',
    reportFilePrefix: 'bizzyqcu-enterprise-report',
    reportToastLabel: 'Full enterprise report',
    demoAnalyticsNotice:
      'Showing sample enterprise performance metrics while the live analytics service is offline.',
    exportSubtitle:
      'Customize and export verified venture sales, KPI records, and inventory logs for BSE / OJT reporting.',
    exportHeaderTitle: 'Include BSE / OJT Enterprise audit & adviser header',
    exportHeaderHint: 'Adds enterprise name, timestamp, and OJT verification block at top',
    csvEntityLabel: 'Enterprise',
    csvSignatureLabel: 'Venture Lead / Adviser Signature',
    socialChannelLabel: 'Enterprise Social & Booth QR',
    theme: {
      isDarkSidebar: true,
      sidebarSurface:
        'bg-[#0F2756] dark:bg-[#0F2756] text-sky-100 border-r border-[#1A365D] dark:border-sky-300/15 shadow-[4px_0_24px_-6px_rgba(15,39,86,0.28)] dark:shadow-[4px_0_30px_-6px_rgba(0,0,0,0.6)]',
      sidebarDivider: 'border-white/15',
      sidebarStripe:
        'bg-gradient-to-r from-[#FFD444]/80 via-[#F59E0B] to-[#8ACFF8]/70',
      sidebarGlow: 'bg-[#FFD444]/15 dark:bg-amber-400/15',
      logoWrap:
        'bg-white/10 hover:bg-white/15 border-white/20 hover:border-[#FFD444]/60',
      closeDrawerBtn: 'text-sky-100/80 hover:text-white hover:bg-white/15',
      tierPill:
        'bg-[#FFD444]/15 border-[#FFD444]/40 text-[#FFD444] dark:bg-amber-400/15 dark:border-amber-400/35 dark:text-amber-300',
      tierDot: 'bg-[#FFD444] dark:bg-amber-400',
      tierIcon: 'text-[#FFD444] dark:text-amber-300',
      navActive:
        'bg-[#FFD444] text-[#0F2756] font-extrabold shadow-[0_8px_20px_-6px_rgba(255,212,68,0.4)] dark:bg-gradient-to-r dark:from-[#FFD444] dark:via-amber-400 dark:to-amber-500 dark:text-[#0F2756] dark:ring-1 dark:ring-inset dark:ring-amber-200/60',
      navHover:
        'text-sky-100/85 hover:text-white hover:bg-white/10 font-semibold',
      navLocked: 'text-sky-200/45',
      navFocus: 'focus-visible:ring-[#FFD444]',
      logoLinkBorder: 'hover:border-[#FFD444]/60',
      logoutBtn: 'text-sky-100/85 hover:text-rose-200 hover:bg-rose-500/20',
      sidebarHeaderBadge:
        'bg-[#FFD444]/20 text-[#FFD444] border-[#FFD444]/45 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/35',
      sidebarAvatar:
        'bg-[#FFD444] text-[#0F2756] dark:bg-amber-400/20 dark:text-amber-300 dark:border dark:border-amber-400/30',
      sidebarUserMeta: 'text-[#FFD444] dark:text-amber-300',
      topBarIconBox:
        'bg-[#FFD444]/20 dark:bg-amber-400/15 border-[#FFD444] dark:border-amber-400/35 text-[#854D0E] dark:text-amber-300',
      topBarTierChip:
        'bg-[#FFD444]/25 text-[#854D0E] border-[#FFD444] dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/35',
      topBarPin: 'text-[#0F2756] dark:text-amber-400',
      topBarAvatar:
        'bg-[#0F2756] hover:bg-[#1A365D] text-[#FFD444] dark:bg-amber-400 dark:text-[#0F2756] dark:hover:bg-amber-300',
      topBarAccentText: 'text-[#0F2756] dark:text-amber-300',
      topBarUnreadDot: 'bg-[#F59E0B] dark:bg-amber-400',
      bannerAccent:
        'bg-gradient-to-r from-[#0F2756] via-[#1A365D] to-[#FFD444] dark:from-[#1A365D] dark:via-amber-400 dark:to-[#FFD444]',
      reportAccentHex: '#0f2756',
    },
  },
  individual: {
    key: 'individual',
    sellerType: 'INDEPENDENT_SELLER',
    rootClass: 'seller-portal-individual',
    basePrefix: '/seller/individual',
    iconKey: 'user-check',
    portalLabel: 'Independent Seller',
    sidebarBadgeLabel: 'Shop',
    portalSubtitle: 'Personal Campus Shop',
    tierBadge: 'Personal Campus Shop',
    dashboardTitle: 'Seller Dashboard',
    defaultStoreName: 'Personal Shop',
    defaultPickupLocation: 'Campus Pickup Spot',
    setupTitle: 'Complete Your Personal Shop Setup',
    setupEntityNoun: 'shop',
    profileHeading: 'Shop Profile',
    profileSubtitle: 'Your public seller information.',
    entityNameLabel: 'Shop Name',
    entityNameLower: 'shop name',
    uploadLogoLabel: 'Upload Shop Avatar',
    logoAlt: 'Shop Logo',
    bioPlaceholder: 'Tell QCU buyers about your personal shop or handmade items (min 10 characters)...',
    profileUpdatedMsg: 'Shop profile updated successfully.',
    logoUploadedMsg: 'Shop logo uploaded and saved successfully.',
    logoUploadedToast: 'Shop logo uploaded successfully.',
    productsSubtitle: 'Manage your personal product listings, availability, and shop stock.',
    totalListingsCaption: 'Total shop listings',
    emptyProductsDesc: 'Your personal shop does not have any product listings yet.',
    deleteCatalogNote:
      'This action cannot be undone. The product will be permanently removed from your personal shop and student view.',
    addProductSubtitle: 'Create a new product listing for your personal campus shop.',
    productPlaceholder: 'e.g., Handcrafted Crochet Keychain',
    reportBtnLabel: 'Full Shop Report',
    reportActionLabel: 'Generate Full Shop Report',
    reportTitle: 'BizzyQCU Full Shop Report',
    reportHeading: 'BizzyQCU Shop Performance Report',
    reportFilePrefix: 'bizzyqcu-shop-report',
    reportToastLabel: 'Full shop report',
    demoAnalyticsNotice:
      'Showing sample shop performance metrics while the live analytics service is offline.',
    exportSubtitle:
      'Customize and export your verified sales, KPI records, and personal shop inventory logs.',
    exportHeaderTitle: 'Include QCU Independent Seller verification & audit header',
    exportHeaderHint: 'Adds shop name, timestamp, and seller verification block at top',
    csvEntityLabel: 'Shop',
    csvSignatureLabel: 'Seller Signature',
    socialChannelLabel: 'Seller Social & Campus Links',
    theme: {
      isDarkSidebar: false,
      sidebarSurface:
        'bg-gradient-to-b from-[#F0F9FF] via-[#F8FAFC] to-white dark:bg-none dark:bg-[#0D1A2D] text-slate-700 dark:text-slate-200 border-r border-[#8ACFF8]/60 dark:border-sky-400/20 shadow-[4px_0_24px_-6px_rgba(2,132,199,0.12)] dark:shadow-[4px_0_30px_-6px_rgba(0,0,0,0.55)]',
      sidebarDivider: 'border-[#8ACFF8]/45 dark:border-sky-400/20',
      sidebarStripe:
        'bg-gradient-to-r from-[#0369A1] via-[#0284C7] to-[#8ACFF8] dark:from-transparent dark:via-sky-400/70 dark:to-transparent',
      sidebarGlow: 'bg-[#8ACFF8]/30 dark:bg-sky-500/15',
      logoWrap:
        'bg-white/95 hover:bg-white dark:bg-slate-900/60 dark:hover:bg-slate-900/90 border-[#8ACFF8]/60 dark:border-sky-400/25 hover:border-[#0284C7] dark:hover:border-sky-400/50',
      closeDrawerBtn:
        'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-sky-100/70 dark:hover:bg-white/10',
      tierPill:
        'bg-[#8ACFF8]/25 border-[#8ACFF8] text-[#0369A1] dark:bg-sky-400/15 dark:border-sky-400/35 dark:text-sky-300',
      tierDot: 'bg-[#0284C7] dark:bg-sky-400',
      tierIcon: 'text-[#0369A1] dark:text-sky-300',
      navActive:
        'bg-[#0369A1] text-white font-bold shadow-[0_8px_20px_-6px_rgba(3,105,161,0.42)] dark:bg-gradient-to-r dark:from-sky-400 dark:via-[#0EA5E9] dark:to-[#0284C7] dark:text-slate-950 dark:ring-1 dark:ring-inset dark:ring-sky-200/50 dark:shadow-md dark:shadow-sky-500/25',
      navHover:
        'text-slate-600 hover:text-[#0369A1] hover:bg-[#8ACFF8]/20 font-semibold dark:text-slate-300 dark:hover:text-sky-200 dark:hover:bg-sky-400/10',
      navLocked: 'text-slate-400 dark:text-slate-500',
      navFocus: 'focus-visible:ring-[#8ACFF8] dark:focus-visible:ring-sky-400/70',
      logoLinkBorder: 'hover:border-[#0284C7] dark:hover:border-sky-400/50',
      logoutBtn:
        'text-slate-600 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-300 dark:hover:text-rose-300 dark:hover:bg-rose-500/10',
      sidebarHeaderBadge:
        'bg-[#8ACFF8]/25 text-white border-[#8ACFF8]/50 dark:bg-sky-400/15 dark:text-sky-300 dark:border-sky-400/35',
      sidebarAvatar:
        'bg-white text-[#0369A1] dark:bg-sky-400/20 dark:text-sky-300 dark:border dark:border-sky-400/30',
      sidebarUserMeta: 'text-sky-100 dark:text-sky-300',
      topBarIconBox:
        'bg-[#8ACFF8]/25 dark:bg-sky-400/15 border-[#8ACFF8] dark:border-sky-400/35 text-[#0369A1] dark:text-sky-300',
      topBarTierChip:
        'bg-[#8ACFF8]/25 text-[#0369A1] border-[#8ACFF8] dark:bg-sky-400/15 dark:text-sky-300 dark:border-sky-400/35',
      topBarPin: 'text-[#0284C7] dark:text-sky-400',
      topBarAvatar:
        'bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-sky-400 dark:text-slate-950 dark:hover:bg-sky-300',
      topBarAccentText: 'text-[#0369A1] dark:text-sky-300',
      topBarUnreadDot: 'bg-[#0284C7] dark:bg-sky-400',
      bannerAccent:
        'bg-gradient-to-r from-[#0369A1] via-[#0284C7] to-[#8ACFF8] dark:from-sky-400 dark:via-[#0284C7] dark:to-sky-300',
      reportAccentHex: '#0284c7',
    },
  },
};

export function normalizeSellerBrandKey(rawType) {
  const normalized = String(rawType || '').toUpperCase();
  if (
    normalized === 'STUDENT_ENTERPRISE' ||
    normalized === 'ENTERPRISE' ||
    normalized === 'ENTREPRENEUR' ||
    normalized.includes('ENTERPRISE') ||
    normalized.includes('ENTREPRENEUR')
  ) {
    return 'enterprise';
  }
  if (
    normalized === 'INDEPENDENT_SELLER' ||
    normalized === 'INDIVIDUAL' ||
    normalized === 'INDEPENDENT' ||
    normalized.includes('INDEPENDENT') ||
    normalized.includes('INDIVIDUAL')
  ) {
    return 'individual';
  }
  if (
    normalized === 'RECOGNIZED_ORGANIZATION' ||
    normalized === 'ORGANIZATION' ||
    normalized.includes('ORGANIZATION')
  ) {
    return 'organization';
  }
  return 'organization';
}

export function resolveSellerBrandKey({ explicitKey, pathname, sellerType } = {}) {
  if (explicitKey && SELLER_BRANDS[explicitKey]) {
    return explicitKey;
  }
  if (pathname) {
    if (pathname.startsWith('/seller/enterprise')) return 'enterprise';
    if (pathname.startsWith('/seller/individual')) return 'individual';
    if (pathname.startsWith('/seller/org')) return 'organization';
  }
  if (sellerType) {
    return normalizeSellerBrandKey(sellerType);
  }
  return 'organization';
}

export function resolveSellerPrefix(pathname, defaultPrefix = '/seller/org') {
  if (pathname) {
    if (pathname.startsWith('/seller/enterprise')) return '/seller/enterprise';
    if (pathname.startsWith('/seller/individual')) return '/seller/individual';
    if (pathname.startsWith('/seller/org')) return '/seller/org';
    if (pathname.startsWith('/seller')) return '/seller';
  }
  return defaultPrefix;
}


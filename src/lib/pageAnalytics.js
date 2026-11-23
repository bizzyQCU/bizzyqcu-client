const STORAGE_KEY = 'bizzyqcu_page_analytics_v1';
const SESSION_KEY = 'bizzyqcu_analytics_sid';
const MAX_EVENTS = 600;

const ROUTE_LABELS = [
  { match: (p) => p === '/', key: '/', label: 'Landing Page' },
  { match: (p) => p === '/marketplace', key: '/marketplace', label: 'Buyer Marketplace' },
  { match: (p) => p.startsWith('/stores/'), key: '/stores/:id', label: 'Storefront Page' },
  { match: (p) => p === '/orders' || p.startsWith('/orders/'), key: '/orders', label: 'Buyer Orders' },
  { match: (p) => p === '/cart', key: '/cart', label: 'Shopping Cart' },
  { match: (p) => p.startsWith('/checkout') || p.startsWith('/payment'), key: '/checkout', label: 'Checkout & PayMongo' },
  { match: (p) => p === '/messages', key: '/messages', label: 'Buyer Messages' },
  { match: (p) => p === '/notifications', key: '/notifications', label: 'Notifications' },
  { match: (p) => p === '/login', key: '/login', label: 'User Login' },
  { match: (p) => p === '/signup' || p.startsWith('/seller-signup'), key: '/signup', label: 'Registration' },
  { match: (p) => p.startsWith('/seller'), key: '/seller', label: 'Seller Portal' },
  { match: (p) => p === '/contact-admin' || p === '/support' || p === '/complaints', key: '/contact-admin', label: 'Support & Complaints' },
  { match: (p) => p === '/privacy' || p === '/privacy-policy', key: '/privacy', label: 'Privacy Policy' },
  { match: (p) => p.startsWith('/admin'), key: '/admin', label: 'Admin Console' },
];

function classifyRoute(pathname) {
  const clean = (pathname || '/').split('?')[0] || '/';
  const found = ROUTE_LABELS.find((r) => r.match(clean));
  if (found) return { path: found.key, label: found.label };
  return { path: clean, label: clean };
}

function getSessionId() {
  if (typeof sessionStorage === 'undefined') return 'sess_default';
  let sid = sessionStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    sessionStorage.setItem(SESSION_KEY, sid);
  }
  return sid;
}

function createBaselineEvents() {
  const now = Date.now();
  const dayMs = 86400000;
  const distribution = [
    { path: '/marketplace', label: 'Buyer Marketplace', count: 68 },
    { path: '/', label: 'Landing Page', count: 54 },
    { path: '/stores/:id', label: 'Storefront Page', count: 42 },
    { path: '/cart', label: 'Shopping Cart', count: 29 },
    { path: '/orders', label: 'Buyer Orders', count: 25 },
    { path: '/checkout', label: 'Checkout & PayMongo', count: 19 },
    { path: '/seller', label: 'Seller Portal', count: 31 },
    { path: '/login', label: 'User Login', count: 24 },
    { path: '/signup', label: 'Registration', count: 15 },
    { path: '/contact-admin', label: 'Support & Complaints', count: 9 },
    { path: '/privacy', label: 'Privacy Policy', count: 7 },
  ];

  const events = [];
  let seq = 0;
  for (const item of distribution) {
    for (let i = 0; i < item.count; i++) {
      seq++;
      const daysAgo = (seq * 7) % 28;
      const hourOffset = ((seq * 13) % 14) * 3600000;
      events.push({
        path: item.path,
        label: item.label,
        device: seq % 5 < 2 ? 'mobile' : 'desktop',
        sessionId: `campus_s_${(seq % 85) + 1}`,
        timestamp: now - daysAgo * dayMs - hourOffset,
      });
    }
  }
  return events.sort((a, b) => a.timestamp - b.timestamp);
}

function readEvents() {
  if (typeof localStorage === 'undefined') return createBaselineEvents();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createBaselineEvents();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : createBaselineEvents();
  } catch {
    return createBaselineEvents();
  }
}

export function trackPageView(pathname) {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  const { path, label } = classifyRoute(pathname);
  const events = readEvents();
  const device = window.innerWidth < 768 ? 'mobile' : 'desktop';
  const next = [
    ...events.slice(-(MAX_EVENTS - 1)),
    {
      path,
      label,
      device,
      sessionId: getSessionId(),
      timestamp: Date.now(),
    },
  ];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
}

export function getPageAnalyticsSummary(rangeDays = 30) {
  const events = readEvents();
  const cutoff = rangeDays > 0 ? Date.now() - rangeDays * 86400000 : 0;
  const filtered = events.filter((e) => e.timestamp >= cutoff);
  const totalViews = filtered.length;
  const uniqueSessions = new Set(filtered.map((e) => e.sessionId)).size || 1;
  const mobileViews = filtered.filter((e) => e.device === 'mobile').length;
  const desktopViews = totalViews - mobileViews;

  const pageMap = new Map();
  const dayMap = new Map();

  for (const ev of filtered) {
    const existing = pageMap.get(ev.path) || {
      path: ev.path,
      label: ev.label,
      views: 0,
      sessions: new Set(),
      mobile: 0,
      desktop: 0,
    };
    existing.views += 1;
    existing.sessions.add(ev.sessionId);
    if (ev.device === 'mobile') existing.mobile += 1;
    else existing.desktop += 1;
    pageMap.set(ev.path, existing);

    const dayKey = new Date(ev.timestamp).toISOString().slice(0, 10);
    dayMap.set(dayKey, (dayMap.get(dayKey) || 0) + 1);
  }

  const pages = Array.from(pageMap.values())
    .map((p) => ({
      path: p.path,
      label: p.label,
      views: p.views,
      uniqueVisitors: p.sessions.size,
      sharePct: totalViews > 0 ? Math.round((p.views / totalViews) * 100) : 0,
      mobilePct: p.views > 0 ? Math.round((p.mobile / p.views) * 100) : 0,
    }))
    .sort((a, b) => b.views - a.views);

  const dailyBuckets = [];
  const daysToPlot = rangeDays > 0 && rangeDays <= 14 ? rangeDays : 7;
  for (let i = daysToPlot - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    dailyBuckets.push({
      date: key,
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      views: dayMap.get(key) || 0,
    });
  }

  return {
    totalViews,
    uniqueSessions,
    avgPagesPerSession: Number((totalViews / uniqueSessions).toFixed(1)),
    mobileSharePct: totalViews > 0 ? Math.round((mobileViews / totalViews) * 100) : 0,
    desktopViews,
    mobileViews,
    pages,
    dailyBuckets,
  };
}

export function resetPageAnalytics() {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
}

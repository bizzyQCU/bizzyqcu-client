const DEV_PREVIEW_KEY = 'bizzyqcu_dev_media_previews';
const MAX_DEV_PREVIEWS = 12;

function getApiOrigin() {
  const base =
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
    'http://localhost:5000/api/v1';
  return String(base).replace(/\/api\/v\d+\/?$/i, '').replace(/\/+$/, '');
}

/**
 * Resolves stored media URLs across:
 *  - data:, blob:, http://, https:// URLs
 *  - relative server paths like /uploads/foo.jpg -> http://localhost:5000/uploads/foo.jpg
 *  - cached local dev preview data URLs when backend Cloudinary fallback URLs are used
 */
export function resolveMediaUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  // Check if a dev fallback upload saved a real local preview for this URL
  const cached = getDevPreview(trimmed);
  if (cached) return cached;

  if (/^(https?:|data:|blob:)/i.test(trimmed)) {
    return trimmed;
  }

  const origin = getApiOrigin();
  if (trimmed.startsWith('/')) {
    return `${origin}${trimmed}`;
  }
  return `${origin}/${trimmed}`;
}

export function isPdfUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const clean = url.trim().toLowerCase();
  if (clean.startsWith('data:application/pdf')) return true;
  const withoutQuery = clean.split(/[?#]/)[0];
  return withoutQuery.endsWith('.pdf');
}

export function cacheDevPreview(url, dataUrl) {
  if (typeof localStorage === 'undefined' || !url || !dataUrl) return;
  try {
    const raw = localStorage.getItem(DEV_PREVIEW_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const keys = Object.keys(map);
    if (keys.length >= MAX_DEV_PREVIEWS) {
      delete map[keys[0]];
    }
    map[url] = dataUrl;
    localStorage.setItem(DEV_PREVIEW_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function getDevPreview(url) {
  if (typeof localStorage === 'undefined' || !url) return '';
  try {
    const raw = localStorage.getItem(DEV_PREVIEW_KEY);
    if (!raw) return '';
    const map = JSON.parse(raw);
    return typeof map?.[url] === 'string' ? map[url] : '';
  } catch {
    return '';
  }
}

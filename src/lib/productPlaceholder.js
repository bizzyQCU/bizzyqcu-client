function escapeXml(value) {
  return String(value ?? 'Product')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates an inline SVG placeholder image when a product has no uploaded
 * photo URL or when an uploaded image fails to load.
 */
export function makeProductSvg(title, bg1 = '#0F2756', bg2 = '#0284C7', accent = '#FFFFFF') {
  const safeTitle = escapeXml(title);
  const svg = `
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
      <text x="200" y="226" text-anchor="middle" font-family="system-ui, sans-serif" font-size="18" font-weight="700" fill="${accent}">${safeTitle}</text>
      <text x="200" y="250" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="${accent}" fill-opacity="0.8">BizzyQCU Campus Store</text>
    </svg>
  `.replace(/\s+/g, ' ').trim();

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}


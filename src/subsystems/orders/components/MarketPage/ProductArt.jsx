import { useId, useState } from "react";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";
import { makeProductSvg } from "../../../../lib/productPlaceholder.js";

const palettes = [
  { c1: "#BFD9FF", c2: "#F3F8FF", c3: "#A9C9F7", accent: "#5A92E4" },
  { c1: "#E1EEFF", c2: "#F7FAFF", c3: "#C5DAF8", accent: "#70A5EC" },
  { c1: "#CCE2FF", c2: "#F6F9FF", c3: "#AFCDF5", accent: "#3F7BE0" },
  { c1: "#D6E8FF", c2: "#FFFFFF", c3: "#B7D3FA", accent: "#3F84EA" },
];

// Build gallery items from actual uploaded image URLs first, falling back to clean branded product art.
export function galleryFor(seed, imageUrls = [], title = "Product") {
  const validUrls = Array.isArray(imageUrls)
    ? imageUrls.map((u) => resolveMediaUrl(u)).filter(Boolean)
    : [];

  if (validUrls.length > 0) {
    return validUrls.map((src, i) => ({
      label: validUrls.length > 1 ? `Photo ${i + 1}` : "Product photo",
      src,
      alt: title,
    }));
  }

  return [
    {
      label: "Product preview",
      src: makeProductSvg(title, "#0F2756", "#0284C7"),
      alt: title,
      isFallback: true,
    },
  ];
}

export default function ProductArt({ art }) {
  const uid = useId().replace(/:/g, "");
  const [imgError, setImgError] = useState(false);

  const rawSrc = typeof art === "string" ? art : art?.src;
  const resolvedSrc = rawSrc ? resolveMediaUrl(rawSrc) || rawSrc : null;

  if (resolvedSrc && !imgError) {
    return (
      <img
        src={resolvedSrc}
        alt={art?.alt || art?.label || "Product preview"}
        onError={() => setImgError(true)}
        className="block h-full w-full object-cover"
      />
    );
  }

  const fallbackPalette =
    art && art.c1 ? art : palettes[0];

  if (art?.alt) {
    return (
      <img
        src={makeProductSvg(art.alt, "#0F2756", "#0284C7")}
        alt={art.alt}
        className="block h-full w-full object-cover"
      />
    );
  }

  return (
    <svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice" className="block h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`pa${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={fallbackPalette.c1} />
          <stop offset="1" stopColor={fallbackPalette.c2} />
        </linearGradient>
      </defs>
      <rect width="120" height="90" fill={`url(#pa${uid})`} />
      <circle cx={fallbackPalette.sx ?? 40} cy={fallbackPalette.sy ?? 26} r="14" fill="#fff" opacity=".35" />
      <rect x="34" y="22" width="52" height="46" rx="10" fill="#fff" opacity=".28" />
    </svg>
  );
}

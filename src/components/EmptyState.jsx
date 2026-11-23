import React from 'react';

function EmptyIllustration({ variant = 'default' }) {
  const accentMap = {
    verification: { bg: '#0284C7', soft: '#BAE6FD', darkBg: '#F59E0B' },
    complaints: { bg: '#D97706', soft: '#FDE68A', darkBg: '#FBBF24' },
    orders: { bg: '#0284C7', soft: '#E0F2FE', darkBg: '#38BDF8' },
    products: { bg: '#0EA5E9', soft: '#BAE6FD', darkBg: '#F59E0B' },
    duplicates: { bg: '#10B981', soft: '#A7F3D0', darkBg: '#34D399' },
    analytics: { bg: '#6366F1', soft: '#C7D2FE', darkBg: '#818CF8' },
    messages: { bg: '#0284C7', soft: '#BAE6FD', darkBg: '#FBBF24' },
    notifications: { bg: '#F59E0B', soft: '#FEF3C7', darkBg: '#FBBF24' },
    search: { bg: '#64748B', soft: '#E2E8F0', darkBg: '#94A3B8' },
    default: { bg: '#0284C7', soft: '#BAE6FD', darkBg: '#FBBF24' },
  };
  const palette = accentMap[variant] || accentMap.default;

  return (
    <svg
      viewBox="0 0 120 96"
      className="w-28 h-24 mx-auto text-slate-300 dark:text-slate-700"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="60" cy="48" r="38" fill={palette.soft} fillOpacity="0.35" />
      <rect
        x="24"
        y="26"
        width="72"
        height="48"
        rx="12"
        className="fill-white dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700"
        strokeWidth="2"
      />
      <rect x="34" y="37" width="32" height="5" rx="2.5" fill={palette.bg} fillOpacity="0.85" />
      <rect x="34" y="47" width="52" height="4" rx="2" className="fill-slate-200 dark:fill-slate-700" />
      <rect x="34" y="55" width="38" height="4" rx="2" className="fill-slate-200 dark:fill-slate-700" />
      <circle cx="88" cy="28" r="11" fill={palette.bg} />
      {variant === 'verification' || variant === 'duplicates' ? (
        <path
          d="M83.5 28l3 3 6-6"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : variant === 'search' ? (
        <path
          d="M85 25a3.5 3.5 0 104.95 4.95L92 32"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M88 23.5v5M88 31.5h.01"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export default function EmptyState({
  variant = 'default',
  title = 'Nothing to show here yet',
  description = 'Check back shortly or adjust your active filters.',
  action = null,
  compact = false,
  className = '',
}) {
  return (
    <div
      className={`text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/50 ${
        compact ? 'px-5 py-7' : 'px-6 py-12'
      } ${className}`}
    >
      <EmptyIllustration variant={variant} />
      <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-slate-100">{title}</h3>
      {description && (
        <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

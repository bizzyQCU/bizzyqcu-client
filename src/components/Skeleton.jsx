import React from 'react';

export function Skeleton({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800/80 ${className}`}
    />
  );
}

export function SkeletonText({ lines = 3, className = '' }) {
  return (
    <div className={`space-y-2.5 ${className}`} role="status" aria-label="Loading content">
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={`h-3.5 ${idx === lines - 1 && lines > 1 ? 'w-3/4' : 'w-full'}`}
        />
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function SkeletonCard({ className = '' }) {
  return (
    <div
      role="status"
      aria-label="Loading card"
      className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 space-y-4 ${className}`}
    >
      <div className="flex items-center gap-3">
        <Skeleton className="w-11 h-11 rounded-xl shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
      <Skeleton className="h-24 w-full rounded-xl" />
      <div className="flex items-center justify-between pt-1">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-8 w-24 rounded-xl" />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function SkeletonGrid({ count = 6, columns = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' }) {
  return (
    <div className={`grid ${columns} gap-4 sm:gap-5`} role="status" aria-label="Loading items">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
      <span className="sr-only">Loading items…</span>
    </div>
  );
}

export function SkeletonKpiRow({ count = 4 }) {
  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      role="status"
      aria-label="Loading summary metrics"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-8 w-8 rounded-xl" />
          </div>
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-3 w-36" />
        </div>
      ))}
      <span className="sr-only">Loading metrics…</span>
    </div>
  );
}

export function SkeletonTableRows({ rows = 5, columns = 5, dark = false }) {
  const cardCls = dark
    ? 'border-slate-800 bg-slate-900/70'
    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90';

  return (
    <div
      role="status"
      aria-label="Loading table rows"
      className={`rounded-2xl border overflow-hidden divide-y divide-slate-200/70 dark:divide-slate-800 ${cardCls}`}
    >
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="p-4 flex items-center gap-4">
          <Skeleton className="h-9 w-9 rounded-xl shrink-0" />
          <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Array.from({ length: Math.min(columns, 4) }).map((__, cIdx) => (
              <Skeleton key={cIdx} className={`h-3.5 ${cIdx === 0 ? 'w-3/4' : 'w-full'}`} />
            ))}
          </div>
          <Skeleton className="h-7 w-20 rounded-lg shrink-0" />
        </div>
      ))}
      <span className="sr-only">Loading records…</span>
    </div>
  );
}

export function SkeletonOrderList({ count = 4 }) {
  return (
    <div className="space-y-3.5" role="status" aria-label="Loading orders">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-3 w-28" />
            </div>
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
          <div className="flex items-center gap-3 pt-1">
            <Skeleton className="h-14 w-14 rounded-xl shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
            <Skeleton className="h-5 w-16" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading orders…</span>
    </div>
  );
}

export function SkeletonProfile() {
  return (
    <div
      role="status"
      aria-label="Loading profile"
      className="max-w-2xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 space-y-6"
    >
      <div className="flex items-center gap-4">
        <Skeleton className="w-16 h-16 rounded-2xl shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-3.5 w-32" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-12 rounded-xl" />
      </div>
      <span className="sr-only">Loading profile…</span>
    </div>
  );
}

export function SkeletonDetail() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading details">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-6 w-52" />
          <Skeleton className="h-6 w-28 rounded-full" />
        </div>
        <div className="grid grid-cols-3 gap-4 pt-2">
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <SkeletonCard />
        </div>
        <SkeletonCard />
      </div>
      <span className="sr-only">Loading order details…</span>
    </div>
  );
}

export function SkeletonMessages() {
  return (
    <div
      role="status"
      aria-label="Loading messages"
      className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4"
    >
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-3">
        <Skeleton className="h-9 w-full rounded-xl" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 py-2">
            <Skeleton className="h-10 w-10 rounded-full shrink-0" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-3 w-full" />
            </div>
          </div>
        ))}
      </div>
      <div className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 flex flex-col justify-between min-h-[340px]">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <div className="space-y-3 py-4">
          <Skeleton className="h-10 w-2/3 rounded-2xl" />
          <Skeleton className="h-10 w-1/2 rounded-2xl ml-auto" />
          <Skeleton className="h-10 w-3/5 rounded-2xl" />
        </div>
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
      <span className="sr-only">Loading messages…</span>
    </div>
  );
}

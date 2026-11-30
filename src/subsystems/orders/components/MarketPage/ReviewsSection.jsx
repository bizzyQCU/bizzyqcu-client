import { useCallback, useEffect, useState } from "react";
import Icon from "../../../../components/Icon.jsx";
import { getStoreReviews } from "../../api.js";
import useLiveSync from "../../../../hooks/useLiveSync.js";

function Stars({ value }) {
  return (
    <span className="inline-flex text-[#FFD444]" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name="star" fill className={`h-3.5 w-3.5 ${value >= n ? "" : "text-slate-200 dark:text-slate-700"}`} />
      ))}
    </span>
  );
}

export default function ReviewsSection({ storeId }) {
  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState({ averageRating: 0, reviewCount: 0 });
  const [loading, setLoading] = useState(true);

  const loadReviews = useCallback(async () => {
    if (!storeId) {
      setLoading(false);
      return;
    }
    try {
      const res = await getStoreReviews(storeId, { page: 1, limit: 20 });
      setReviews(Array.isArray(res?.items) ? res.items : []);
      setSummary(res?.summary || { averageRating: 0, reviewCount: 0 });
    } catch {
      // keep existing state on transient errors
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  useLiveSync(loadReviews, { topics: ["products", "orders"], intervalMs: 12000, enabled: Boolean(storeId) });

  const avg = Number(summary.averageRating || 0);
  const count = Number(summary.reviewCount || 0);

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Product Reviews</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">From QCU buyers who completed an order</p>
        </div>
        {count > 0 && (
          <div className="flex items-center gap-2">
            <Stars value={Math.round(avg)} />
            <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">{avg.toFixed(1)}</span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              ({count} {count === 1 ? "review" : "reviews"})
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <p className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-400">
          Loading reviews…
        </p>
      ) : reviews.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-600 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          No reviews yet. Reviews appear here after a buyer rates a completed order.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {reviews.map((r, idx) => {
            const author = r.buyer?.fullName || "QCU Buyer";
            const initials = author
              .split(" ")
              .filter(Boolean)
              .map((w) => w[0])
              .join("")
              .slice(0, 2)
              .toUpperCase();
            const dateLabel = r.createdAt
              ? new Date(r.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
              : "";
            return (
              <li key={r.id} className="cascade py-4 first:pt-0 last:pb-0" style={{ "--d": `${Math.min(idx, 6) * 60}ms` }}>
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-100 dark:bg-sky-950/60 text-xs font-bold text-sky-700 dark:text-sky-300">
                    {initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{author}</span>
                        {r.product?.name && (
                          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                            {r.product.name}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500">{dateLabel}</span>
                    </div>
                    <div className="mt-0.5"><Stars value={r.rating} /></div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {r.comment || "Rated without a comment."}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

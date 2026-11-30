import { useMemo, useState } from "react";
import Button from "../Dialogs/Button.jsx";
import Icon from "../../../../components/Icon.jsx";
import ModalShell from "../Dialogs/ModalShell.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import { submitProductReview } from "../../api.js";
import { getErrorMessage } from "../../../../lib/api-client.js";
import { emitLiveSync } from "../../../../lib/liveSync.js";

const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Great"];

export default function RatingModal({
  order,
  seller,
  initials,
  orderRef,
  subtitle,
  onSubmitted,
  onSubmit,
  onClose,
}) {
  const items = useMemo(() => {
    const raw = Array.isArray(order?.items) ? order.items : [];
    const seen = new Set();
    return raw.filter((item) => {
      const pid = item.productId || item.product?.id;
      if (!pid || seen.has(pid)) return false;
      seen.add(pid);
      return true;
    });
  }, [order?.items]);

  const [drafts, setDrafts] = useState(() => {
    const existing = Array.isArray(order?.reviews) ? order.reviews : [];
    const initial = {};
    for (const item of items) {
      const pid = item.productId || item.product?.id;
      const match = existing.find((r) => r.productId === pid);
      initial[pid] = {
        rating: match?.rating || 0,
        comment: match?.comment || "",
      };
    }
    return initial;
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const displaySeller = seller || order?.store?.name || order?.seller || "Campus Store";
  const displayInitials =
    initials ||
    displaySeller
      .split(" ")
      .filter(Boolean)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  const displayOrderRef = orderRef || (order?.orderNumber ? `#${order.orderNumber}` : "");

  const hasAnyRating = items.some((item) => {
    const pid = item.productId || item.product?.id;
    return (drafts[pid]?.rating || 0) > 0;
  });

  const setProductDraft = (productId, patch) => {
    setErrorMsg("");
    setDrafts((prev) => ({
      ...prev,
      [productId]: {
        ...(prev[productId] || { rating: 0, comment: "" }),
        ...patch,
      },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!hasAnyRating || submitting) return;

    if (!order?.id || items.length === 0) {
      onSubmit?.({ rating: 0, comment: "" });
      return;
    }

    const toSave = items
      .map((item) => {
        const pid = item.productId || item.product?.id;
        const d = drafts[pid];
        return d?.rating > 0 ? { productId: pid, rating: d.rating, comment: d.comment || "" } : null;
      })
      .filter(Boolean);

    setSubmitting(true);
    setErrorMsg("");
    try {
      await Promise.all(
        toSave.map((entry) =>
          submitProductReview({
            orderId: order.id,
            productId: entry.productId,
            rating: entry.rating,
            comment: entry.comment.trim() || undefined,
          })
        )
      );
      emitLiveSync("orders", { orderId: order.id, action: "rated" });
      emitLiveSync("products", { reason: "product_rated", orderId: order.id });
      onSubmitted?.();
    } catch (err) {
      setErrorMsg(getErrorMessage(err, "Could not save your product rating."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      label="Rate your purchased products"
      panelClassName="w-full max-w-[540px] max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-slate-800 dark:text-slate-100 shadow-lg"
    >
      <form onSubmit={handleSubmit}>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Rate your products
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="-mr-1 p-1 text-slate-400 dark:text-slate-500 transition-colors hover:text-slate-600 dark:hover:text-slate-200"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-5 flex items-center gap-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-100 dark:bg-sky-950/60 text-xs font-bold text-sky-700 dark:text-sky-300">
            {displayInitials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-bold leading-tight text-slate-900 dark:text-slate-100">
                {displaySeller}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-100 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                <VerifiedSeal className="h-3.5 w-3.5" />
                Verified QCU
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {subtitle ?? `Order ${displayOrderRef}`}
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <div className="space-y-4">
          {items.map((item) => {
            const pid = item.productId || item.product?.id;
            const productName = item.productNameSnapshot || item.product?.name || "Product";
            const draft = drafts[pid] || { rating: 0, comment: "" };
            const commentId = `review-comment-${pid}`;

            return (
              <fieldset
                key={pid}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-4"
              >
                <legend className="px-1 text-xs font-bold text-slate-900 dark:text-slate-100">
                  {productName}
                </legend>

                <div className="mt-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => {
                      const radioId = `star-${pid}-${n}`;
                      const active = draft.rating >= n;
                      return (
                        <label
                          key={n}
                          htmlFor={radioId}
                          className={`cursor-pointer rounded p-0.5 transition-transform hover:scale-110 focus-within:ring-2 focus-within:ring-sky-500 ${
                            active ? "text-[#FFD444]" : "text-slate-300 dark:text-slate-600"
                          }`}
                        >
                          <input
                            id={radioId}
                            type="radio"
                            name={`rating-${pid}`}
                            value={n}
                            checked={draft.rating === n}
                            onChange={() => setProductDraft(pid, { rating: n })}
                            className="sr-only"
                          />
                          <Icon name="star" className="h-6 w-6" fill />
                          <span className="sr-only">
                            {n} star{n > 1 ? "s" : ""}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {draft.rating > 0 ? LABELS[draft.rating] : "Select stars"}
                  </span>
                </div>

                <div className="mt-3">
                  <label
                    htmlFor={commentId}
                    className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Review (optional)
                  </label>
                  <textarea
                    id={commentId}
                    rows={2}
                    maxLength={500}
                    value={draft.comment}
                    onChange={(e) => setProductDraft(pid, { comment: e.target.value })}
                    placeholder={`Share your experience with ${productName}`}
                    className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
                  />
                  <div className="mt-0.5 flex justify-end">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500">
                      {draft.comment.length}/500
                    </span>
                  </div>
                </div>
              </fieldset>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors hover:text-slate-900 dark:hover:text-white"
          >
            Cancel
          </button>
          <Button type="submit" disabled={!hasAnyRating || submitting}>
            {submitting ? "Saving…" : "Submit ratings"}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}

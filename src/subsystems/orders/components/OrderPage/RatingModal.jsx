import { useState } from "react";
import Button from "../Dialogs/Button.jsx";
import Icon from "../../../../components/Icon.jsx";
import ModalShell from "../Dialogs/ModalShell.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";

const labels = ["", "Poor", "Fair", "Good", "Very good", "Great"];

export default function RatingModal({ seller, initials, orderRef, subtitle, onSubmit, onClose }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");

  return (
    <ModalShell
      open
      onClose={onClose}
      label="Rate your seller"
      panelClassName="w-full max-w-[500px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-slate-800 dark:text-slate-100 shadow-lg"
    >
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">Rate your seller</h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="-mr-1 p-1 text-slate-400 dark:text-slate-500 transition-colors hover:text-slate-600 dark:hover:text-slate-200"
        >
          <Icon name="x" className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-100 dark:bg-sky-950/60 text-xs font-bold text-sky-700 dark:text-sky-300">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold leading-tight text-slate-900 dark:text-slate-100">{seller}</span>
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-100 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
              <VerifiedSeal className="h-3.5 w-3.5" />
              Verified QCU
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle ?? `Order ${orderRef}`}</p>
        </div>
      </div>

      <div className="mb-5">
        <div className="mb-2 flex items-center justify-between">
          <label className="text-xs font-bold text-slate-900 dark:text-slate-100">Your rating</label>
          {rating === 0 && (
            <span className="flex items-center gap-1 text-[11px] font-medium text-red-500 dark:text-rose-400">
              <Icon name="info" className="h-3.5 w-3.5" />
              Select a rating to continue
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-[#FFD444]">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              aria-pressed={rating >= n}
              onClick={() => setRating(n)}
              className={`transition-transform hover:scale-110 ${rating >= n ? "" : "text-slate-300 dark:text-slate-600"}`}
            >
              <Icon name="star" className="h-6 w-6" fill />
            </button>
          ))}
        </div>
        {rating > 0 && <p className="mt-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">{labels[rating]}</p>}
      </div>

      <div className="mb-5">
        <label htmlFor="comment-box" className="mb-1.5 block text-xs font-bold text-slate-900 dark:text-slate-100">
          Comment (optional)
        </label>
        <textarea
          id="comment-box"
          rows={3}
          maxLength={500}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Tell other students about your experience"
          className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
        />
        <div className="mt-1 flex justify-end">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">{comment.length}/500</span>
        </div>
      </div>

      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={onClose}
          className="px-2 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors hover:text-slate-900 dark:hover:text-white"
        >
          Cancel
        </button>
        <Button disabled={rating === 0} onClick={() => onSubmit({ rating, comment })}>
          Submit rating
        </Button>
      </div>
    </ModalShell>
  );
}

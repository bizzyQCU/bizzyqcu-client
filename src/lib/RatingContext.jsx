import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { formatAuthorShort } from "./userDisplay.js";

const RatingContext = createContext(null);
const RATINGS_STORAGE_KEY = "bizzyqcu_store_ratings_v1";

function readStoredRatings() {
  try {
    const raw = localStorage.getItem(RATINGS_STORAGE_KEY);
    if (!raw) return { totals: {}, reviews: {} };
    const parsed = JSON.parse(raw);
    return {
      totals: parsed?.totals && typeof parsed.totals === "object" ? parsed.totals : {},
      reviews: parsed?.reviews && typeof parsed.reviews === "object" ? parsed.reviews : {},
    };
  } catch {
    return { totals: {}, reviews: {} };
  }
}

// Ratings and reviews come only from customers who completed an order and rated it.
export function RatingProvider({ children }) {
  const { user } = useAuth();
  const [data, setData] = useState(readStoredRatings);
  const authorName = formatAuthorShort(user?.fullName);

  useEffect(() => {
    try {
      localStorage.setItem(RATINGS_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }
  }, [data]);

  const value = useMemo(() => {
    const getRating = (name) => {
      const t = data.totals[name];
      if (!t || t.count === 0) return { avg: null, count: 0 };
      return { avg: t.sum / t.count, count: t.count };
    };
    const getReviews = (name) => data.reviews[name] ?? [];
    const addRating = (name, rating, comment = "") =>
      setData((prev) => {
        const t = prev.totals[name] ?? { sum: 0, count: 0 };
        const review = {
          id: Date.now(),
          author: authorName,
          rating,
          comment: comment.trim(),
          date: new Date().toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }),
        };
        return {
          totals: { ...prev.totals, [name]: { sum: t.sum + rating, count: t.count + 1 } },
          reviews: { ...prev.reviews, [name]: [review, ...(prev.reviews[name] ?? [])] },
        };
      });
    return { getRating, getReviews, addRating };
  }, [data, authorName]);

  return <RatingContext.Provider value={value}>{children}</RatingContext.Provider>;
}

export function useRatings() {
  const ctx = useContext(RatingContext);
  if (!ctx) throw new Error("useRatings must be used inside RatingProvider");
  return ctx;
}

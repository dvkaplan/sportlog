"use client";
import { useState } from "react";
import Link from "next/link";

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;
/** Fired by the "Read all reviews" link; the review list on the page listens and shows every review. */
export const SHOW_REVIEWS = "sportlog:show-reviews";

// The "rate and review this" box. It sits at the top of every page that can be rated; the
// page owns the data and saving, this only draws the form and the fan score beside it.
export default function RatingForm({
  signedIn, rating, review, busy, saved, error, onRating, onReview, onSave,
  average, ratings, reviews, placeholder = "Add a review (optional)", signedOutText = "to rate and review this.", flush = false,
}: {
  signedIn: boolean; rating: number; review: string; busy: boolean; saved: boolean; error?: string | null;
  onRating: (n: number) => void; onReview: (s: string) => void; onSave: () => void;
  average: number | null; ratings: number; reviews: number; placeholder?: string; signedOutText?: string;
  flush?: boolean; // the page already draws a rule right above, so skip ours
}) {
  const [open, setOpen] = useState(false);
  const roomy = open || review.trim().length > 0;
  return (
    <section id="rate" className={`scroll-mt-6 border-zinc-700 py-5 ${flush ? "border-b" : "mt-8 border-y"}`}>
      {/* Fan score: the average of everyone's ratings. It leads the box so it is the first thing read
          on every page that can be rated. The link beside it jumps to the reviews and opens them all. */}
      <div className="flex items-end justify-between gap-6">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100">Fan score</h2>
          {ratings > 0 && average != null ? (
            <p className="mt-2 flex items-baseline gap-3">
              <span className="text-6xl leading-none tabular-nums text-accent" style={display}>{average.toFixed(1)}</span>
              <span className="text-[11px] uppercase tracking-[0.12em] text-zinc-300">
                out of 10<br />{ratings} rating{ratings === 1 ? "" : "s"}
              </span>
            </p>
          ) : (
            <p className="mt-2 text-sm text-zinc-400">No ratings yet. Yours would be the first.</p>
          )}
        </div>
        {reviews > 0 && (
          <a href="#reviews" onClick={() => window.dispatchEvent(new Event(SHOW_REVIEWS))}
            className="shrink-0 border-b border-accent pb-0.5 text-xs font-semibold uppercase tracking-[0.15em] text-accent transition hover:text-zinc-100">
            Read {reviews === 1 ? "the review" : `all ${reviews} reviews`} ↓
          </a>
        )}
      </div>

      <h2 className="mt-6 border-t border-zinc-800 pt-5 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100">Your rating</h2>

      {signedIn ? (
        <>
          <div className="mt-3 flex items-center gap-5">
            <input type="range" min="0.5" max="10" step="0.5" value={rating} aria-label="Your rating"
              onChange={(e) => onRating(parseFloat(e.target.value))} className="w-full accent-accent" />
            <span className="w-16 shrink-0 text-right text-4xl leading-none text-accent" style={display}>{rating.toFixed(1)}</span>
          </div>
          <textarea value={review} onChange={(e) => onReview(e.target.value)} onFocus={() => setOpen(true)}
            placeholder={placeholder} rows={roomy ? 4 : 1}
            className="mt-4 w-full resize-y border-0 border-b border-zinc-700 bg-transparent px-0 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-accent" />
          <div className="mt-3 flex items-center justify-end gap-5">
            {error ? <span className="text-sm text-red-400">{error}</span> : null}
            <button type="button" onClick={onSave} disabled={busy}
              className="border-b border-accent pb-0.5 text-xs font-semibold uppercase tracking-[0.15em] text-accent transition hover:text-zinc-100 disabled:opacity-50">
              {busy ? "Saving…" : saved ? "Saved" : "Save"}
            </button>
          </div>
        </>
      ) : (
        <p className="mt-3 text-sm text-zinc-300"><Link href="/auth" className="text-accent hover:underline">Sign in</Link> {signedOutText}</p>
      )}
    </section>
  );
}

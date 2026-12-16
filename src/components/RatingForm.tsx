"use client";
import { useState } from "react";
import Link from "next/link";

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;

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
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100">Your rating</h2>
        <div className="flex items-baseline gap-3 text-[11px] uppercase tracking-[0.12em] text-zinc-300">
          <span>Fan score</span>
          {average ? <span className="text-2xl leading-none text-zinc-100" style={display}>{average.toFixed(1)}</span> : null}
          <span className="text-zinc-400">
            {ratings === 0 ? "No ratings yet" : `${ratings} rating${ratings === 1 ? "" : "s"}, ${reviews} review${reviews === 1 ? "" : "s"}`}
          </span>
        </div>
      </div>

      {signedIn ? (
        <>
          <div className="mt-4 flex items-center gap-5">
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

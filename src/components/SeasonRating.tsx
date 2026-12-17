"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { explain } from "@/lib/safety";
import ReviewList from "@/components/Reviews";
import RatingForm from "@/components/RatingForm";

type RatingRow = { id: string; user_id: string; rating: number; review: string | null; updated_at: string };
const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;
const CHANGED = "sportlog:season-rated"; // lets the reviews list at the bottom refresh when the form at the top saves

// mode "form": the rate-and-review box (top of the season page).
// mode "reviews": everyone's written reviews (bottom of the season page).
export default function SeasonRating({ league, season, label, mode }: { league: string; season: string; label: string; mode: "form" | "reviews" }) {
  const ratingKey = `season-${league}-${season}`;
  const [userId, setUserId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [all, setAll] = useState<RatingRow[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id ?? null;
    setUserId(uid);
    const { data: rows } = await supabase.from("ratings").select("*").eq("game_id", ratingKey).order("updated_at", { ascending: false });
    setAll((rows ?? []) as RatingRow[]);
    const mine = uid ? (rows ?? []).find((r) => r.user_id === uid) : null;
    if (mine) { setRating(Number(mine.rating)); setReview(mine.review ?? ""); setSaved(true); }
    if (mode === "reviews") {
      const ids = Array.from(new Set((rows ?? []).map((r) => r.user_id)));
      if (ids.length > 0) {
        const { data: profs } = await supabase.from("profiles").select("id, username").in("id", ids);
        const map: Record<string, string> = {};
        (profs ?? []).forEach((p) => (map[p.id] = p.username));
        setNames(map);
      }
    }
  }, [ratingKey, mode]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (mode !== "reviews") return;
    window.addEventListener(CHANGED, load);
    return () => window.removeEventListener(CHANGED, load);
  }, [mode, load]);

  async function save() {
    if (!userId) return;
    setBusy(true); setErr(null);
    const { error } = await supabase.from("ratings").upsert(
      { user_id: userId, game_id: ratingKey, rating, review, updated_at: new Date().toISOString() },
      { onConflict: "user_id,game_id" }
    );
    setBusy(false);
    if (error) { setErr(explain(error, "Your rating did not save. Please try again.")); return; }
    setSaved(true);
    await load();
    window.dispatchEvent(new Event(CHANGED));
  }

  const avg = all.length > 0 ? all.reduce((s, r) => s + Number(r.rating), 0) / all.length : null;
  const reviews = all.filter((r) => r.review && r.review.trim().length > 0);

  if (mode === "form") {
    return (
      <RatingForm signedIn={!!userId} rating={rating} review={review} busy={busy} saved={saved} error={err}
        onRating={(n) => { setRating(n); setSaved(false); }} onReview={(t) => { setReview(t); setSaved(false); }} onSave={save}
        average={avg} ratings={all.length} reviews={reviews.length}
        placeholder={`Review the ${label}: the races, the collapses, the champion's run (optional)`} signedOutText="to rate this season." />
    );
  }

  if (reviews.length === 0) return null;
  return (
    <section className="mt-16">
      <h2 className="flex items-baseline gap-3 border-b border-zinc-700 pb-2">
        <span className="text-2xl leading-none text-zinc-100" style={display}>Reviews of the season</span>
        <span className="text-[11px] uppercase tracking-[0.15em] text-zinc-400">{reviews.length}</span>
      </h2>
      <ReviewList kind="game" reviews={reviews} names={names} userId={userId} heading={false} />
    </section>
  );
}

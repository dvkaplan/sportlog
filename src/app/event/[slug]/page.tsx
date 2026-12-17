"use client";
import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getEvent } from "@/lib/events";
import { ALL_FIGHTERS } from "@/lib/all-fighters";
import { OPPONENT_ALIASES } from "@/lib/fighter-extras";
import { supabase } from "@/lib/supabase";
import BackLink from "@/components/BackLink";
import ReviewList from "@/components/Reviews";
import RatingForm from "@/components/RatingForm";
import { SectionTitle, display, label, meta } from "@/components/editorial";
import { explain } from "@/lib/safety";
import { fightResult, fightWhen } from "@/lib/fight-text";

type RatingRow = { id: string; user_id: string; rating: number; review: string | null; updated_at: string };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const NAME_TO_SLUG: Record<string, string> = Object.fromEntries(ALL_FIGHTERS.map((f) => [norm(f.name), f.slug]));
Object.assign(NAME_TO_SLUG, OPPONENT_ALIASES);

function FighterName({ name }: { name: string }) {
  const slug = NAME_TO_SLUG[norm(name)];
  return slug ? (
    <Link href={`/fighter/${slug}`} onClick={(e) => e.stopPropagation()} className="hover:text-accent hover:underline underline-offset-4">
      {name}
    </Link>
  ) : (
    <span>{name}</span>
  );
}

export default function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const event = getEvent(slug);
  const ratingKey = `event-${slug}`;
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [saved, setSaved] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [names, setNames] = useState<Record<string, string>>({});
  const [all, setAll] = useState<RatingRow[]>([]);

  useEffect(() => {
    if (!event) return;
    supabase.rpc("bump_click", { t: "event", i: slug }).then(() => {});
  }, [event, slug]);

  const load = useCallback(async () => {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id ?? null;
    setUserId(uid);
    const { data: rows } = await supabase
      .from("ratings").select("*").eq("game_id", ratingKey).order("updated_at", { ascending: false });
    setAll((rows ?? []) as RatingRow[]);
    const mine = uid ? (rows ?? []).find((r) => r.user_id === uid) : null;
    if (mine) { setRating(Number(mine.rating)); setReview(mine.review ?? ""); setSaved(true); }
    const ids = Array.from(new Set((rows ?? []).map((r) => r.user_id)));
    if (ids.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("id, username").in("id", ids);
      const map: Record<string, string> = {};
      (profs ?? []).forEach((p) => (map[p.id] = p.username));
      setNames(map);
    }
  }, [ratingKey]);

  useEffect(() => { load(); }, [load]);

  async function save() {
    if (!userId) return;
    setBusy(true);
    const { error } = await supabase.from("ratings").upsert(
      { user_id: userId, game_id: ratingKey, rating, review, updated_at: new Date().toISOString() },
      { onConflict: "user_id,game_id" }
    );
    setBusy(false);
    if (error) { setSaveErr(explain(error, "Your rating did not save. Please try again.")); return; }
    setSaveErr(null); setSaved(true); load();
  }

  if (!event) return <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">Event not found.</main>;

  const avg = all.length > 0 ? all.reduce((s, r) => s + Number(r.rating), 0) / all.length : null;
  const reviews = all.filter((r) => r.review && r.review.trim().length > 0);

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <BackLink />
        <header className="mt-6 border-b border-zinc-700 pb-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <span className={label}>Event</span>
            {event.date && <span className="text-[11px] uppercase tracking-[0.12em] text-zinc-300">{event.date}</span>}
          </div>
          <h1 className="mt-3 text-4xl leading-tight tracking-tight sm:text-5xl" style={display}>{event.name}</h1>
        </header>

        <RatingForm signedIn={!!userId} rating={rating} review={review} busy={busy} saved={saved} error={saveErr}
          onRating={(n) => { setRating(n); setSaved(false); }} onReview={(t) => { setReview(t); setSaved(false); }} onSave={save}
          average={avg} ratings={all.length} reviews={reviews.length} placeholder="Rate the whole card: how was this event top to bottom?" signedOutText="to rate this event." flush />

        <SectionTitle right={<span className={meta}>{event.fights.length} fight{event.fights.length === 1 ? "" : "s"}</span>}>The card</SectionTitle>
        {event.fights.map((f) => {
          const [na, nb] = f.title.split(" vs ").map((s) => s.trim());
          return (
            <div key={f.gameId} onClick={() => router.push(`/game/${f.gameId}`)}
              className="cursor-pointer border-b border-zinc-800 py-3.5 transition hover:bg-zinc-900">
              {/* Phone: weight class, then the names, then the result, the same on every row.
                  Wider screens: weight class sits to the right of the names. */}
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                {f.weightclass && <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-accent sm:order-last sm:shrink-0 sm:text-right">{f.weightclass}</span>}
                <div className="min-w-0 text-lg font-medium leading-tight">
                  <FighterName name={na ?? ""} /> <span className="text-zinc-500">vs</span> <FighterName name={nb ?? ""} />
                </div>
              </div>
              <div className="mt-1.5 text-[13px] leading-snug text-zinc-400">
                {[fightResult(f.result, f.method), fightWhen(f.round, f.time)].filter(Boolean).join(", ")}
              </div>
            </div>
          );
        })}

        <ReviewList kind="game" reviews={reviews} names={names} userId={userId} />
      </div>
    </main>
  );
}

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
    if (!error) { setSaved(true); load(); }
  }

  if (!event) return <main className="p-10 text-zinc-100">Event not found.</main>;

  const avg = all.length > 0 ? all.reduce((s, r) => s + Number(r.rating), 0) / all.length : null;
  const reviews = all.filter((r) => r.review && r.review.trim().length > 0);

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 py-12">
        <BackLink />
        <div className="mt-4 text-xs font-semibold uppercase tracking-widest text-accent">Event</div>
        <h1 className="mt-1 text-3xl font-bold">{event.name}</h1>
        {event.date && <p className="mt-1 text-sm text-zinc-500">{event.date}</p>}

        <RatingForm signedIn={!!userId} rating={rating} review={review} busy={busy} saved={saved}
          onRating={(n) => { setRating(n); setSaved(false); }} onReview={(t) => { setReview(t); setSaved(false); }} onSave={save}
          average={avg} ratings={all.length} reviews={reviews.length} placeholder="Rate the whole card: how was this event top to bottom?" signedOutText="to rate this event." />

        <h2 className="mt-8 font-semibold">The card <span className="ml-2 text-xs font-normal uppercase tracking-[0.12em] text-zinc-400">{event.fights.length} fight{event.fights.length === 1 ? "" : "s"}</span></h2>
        <div className="mt-3 space-y-2">
          {event.fights.map((f) => {
            const [na, nb] = f.title.split(" vs ").map((s) => s.trim());
           return (
              <div
                key={f.gameId}
                onClick={() => router.push(`/game/${f.gameId}`)}
                className="block cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900 p-4 transition hover:border-accent"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="font-medium">
                    <FighterName name={na ?? ""} /> <span className="text-zinc-500">vs</span> <FighterName name={nb ?? ""} />
                  </div>
                  {f.weightclass && <span className="text-xs text-accent">{f.weightclass}</span>}
                </div>
                <div className="mt-1 text-xs text-zinc-500">
                  {[f.result, f.method, f.round && `R${f.round}`, f.time].filter(Boolean).join(", ")}
                </div>
              </div>
            );
          })}
        </div>

        <ReviewList kind="game" reviews={reviews} names={names} userId={userId} />
      </div>
    </main>
  );
}
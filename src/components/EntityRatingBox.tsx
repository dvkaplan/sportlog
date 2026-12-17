"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { explain } from "@/lib/safety";
import ReviewList from "@/components/Reviews";
import RatingForm from "@/components/RatingForm";

type Row = {
  id: string;
  user_id: string;
  rating: number;
  review: string | null;
  updated_at: string;
};

export default function EntityRatingBox({
  entityType,
  entityId,
  entityName,
}: {
  entityType: string;
  entityId: string;
  entityName: string;
}) {
  const [userId, setUserId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [all, setAll] = useState<Row[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id ?? null;
    setUserId(uid);
    const { data: rows, error } = await supabase
      .from("entity_ratings")
      .select("*")
      .eq("entity_type", entityType)
      .eq("entity_id", entityId)
      .order("updated_at", { ascending: false });
    if (error) { setErr("Ratings are not available right now."); return; }
    setAll(rows ?? []);
    const ids = Array.from(new Set((rows ?? []).map((r) => r.user_id)));
    if (ids.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("id, username").in("id", ids);
      const map: Record<string, string> = {};
      (profs ?? []).forEach((p) => (map[p.id] = p.username));
      setNames(map);
    }
    const mine = uid ? rows?.find((r) => r.user_id === uid) : null;
    if (mine) {
      setRating(Number(mine.rating));
      setReview(mine.review ?? "");
      setSaved(true);
    }
  }, [entityType, entityId]);

  useEffect(() => { load(); }, [load]);

  async function save() {
    if (!userId) return;
    setBusy(true);
    setErr(null);
    const { error } = await supabase.from("entity_ratings").upsert(
      { user_id: userId, entity_type: entityType, entity_id: entityId, rating, review, updated_at: new Date().toISOString() },
      { onConflict: "user_id,entity_type,entity_id" }
    );
    setBusy(false);
    if (error) { setErr(explain(error, "Your rating did not save. Please try again.")); return; }
    setSaved(true);
    load();
  }

  const avg = all.length > 0 ? all.reduce((s, r) => s + Number(r.rating), 0) / all.length : null;
  const reviews = all.filter((r) => r.review && r.review.trim().length > 0);

  return (
    <>
      <RatingForm signedIn={!!userId} rating={rating} review={review} busy={busy} saved={saved} error={err}
        onRating={(n) => { setRating(n); setSaved(false); }} onReview={(t) => { setReview(t); setSaved(false); }} onSave={save}
        average={avg} ratings={all.length} reviews={reviews.length} placeholder={`Your take on ${entityName} (optional)`} signedOutText={`to rate ${entityName}.`} />
      <ReviewList kind="entity" reviews={reviews} names={names} userId={userId} />
    </>
  );
}
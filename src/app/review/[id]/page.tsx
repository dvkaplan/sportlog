import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase-server";
import { gameSubject, entitySubject } from "@/lib/subjects";
import BackLink from "@/components/BackLink";
import { ReviewThread, type ReviewKind } from "@/components/Reviews";
import ReportButton from "@/components/ReportButton";

export const dynamic = "force-dynamic"; // always show the latest review text

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;
const postedDate = (d: string) => {
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? "" : t.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });
};

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const m = decodeURIComponent(raw).match(/^(g|e)-([A-Za-z0-9-]{1,64})$/);
  if (!m) notFound();
  const kind: ReviewKind = m[1] === "g" ? "game" : "entity";
  const reviewId = m[2];

  const { data: row } = await supabaseAdmin.from(kind === "game" ? "ratings" : "entity_ratings").select("*").eq("id", reviewId).maybeSingle();
  if (!row) notFound();

  const subject = kind === "game" ? await gameSubject(String(row.game_id)) : entitySubject(String(row.entity_type), String(row.entity_id));
  const { data: prof } = await supabaseAdmin.from("profiles").select("username").eq("id", row.user_id).maybeSingle();
  const author = prof?.username ?? `Fan-${String(row.user_id).slice(0, 4)}`;
  const text = String(row.review ?? "").trim();

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-2xl px-6 pb-24 pt-10">
        <BackLink fallback={subject.href ?? "/"} />

        <header className="mt-6 border-b border-zinc-700 pb-6">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-100">Review</div>
          <h1 className="mt-3 text-4xl leading-tight tracking-tight sm:text-5xl" style={display}>
            {subject.href ? <Link href={subject.href} className="transition hover:text-accent">{subject.title}</Link> : subject.title}
          </h1>
          {subject.meta && <p className="mt-2 text-xs uppercase tracking-[0.12em] text-zinc-300">{subject.meta}</p>}
        </header>

        <div className="mt-6 flex items-baseline justify-between">
          <div className="text-xs uppercase tracking-[0.12em] text-zinc-300">
            {prof?.username
              ? <Link href={`/u/${prof.username}`} className="text-zinc-100 transition hover:text-accent">@{author}</Link>
              : <span className="text-zinc-100">@{author}</span>}
            <span className="ml-4 text-zinc-500">{postedDate(String(row.updated_at))}</span>
          </div>
          <span className="text-5xl leading-none text-accent" style={display}>{Number(row.rating).toFixed(1)}</span>
        </div>

        {text
          ? <p className="mt-5 whitespace-pre-line text-base leading-relaxed text-zinc-100">{text}</p>
          : <p className="mt-5 text-sm text-zinc-400">Rated without a written review.</p>}
        <div className="mt-4 flex flex-wrap"><ReportButton kind={kind === "game" ? "review_game" : "review_entity"} id={String(row.id)} authorId={String(row.user_id)} /></div>

        <ReviewThread kind={kind} reviewId={String(row.id)} />
      </div>
    </main>
  );
}
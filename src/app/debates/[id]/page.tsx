import Link from "next/link";
import { notFound } from "next/navigation";
import { getDebate, getHeadline } from "@/lib/community";
import BackLink from "@/components/BackLink";
import DebateVote from "@/components/DebateVote";
import Thread from "@/components/Thread";
import ReportButton from "@/components/ReportButton";

export const dynamic = "force-dynamic"; // votes and comments should always be current

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;
const day = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" }); };

export default async function DebatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = decodeURIComponent(raw);

  // Headline threads: /debates/h-<headline id>
  if (id.startsWith("h-")) {
    const h = getHeadline(id.slice(2));
    if (!h) notFound();
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100">
        <div className="mx-auto max-w-2xl px-6 pb-24 pt-10">
          <BackLink fallback="/debates" />
          <header className="mt-6 border-b border-zinc-700 pb-6">
            <div className="flex gap-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-100"><span>Talking point</span><span className="text-zinc-400">{h.league}</span></div>
            <h1 className="mt-3 text-4xl leading-tight tracking-tight sm:text-5xl" style={display}>{h.title}</h1>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs uppercase tracking-[0.12em] text-zinc-300">
              <span>{day(h.published)}</span>
              {h.url.startsWith("https://") && <a href={h.url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">Read the story at ESPN</a>}
            </div>
          </header>
          <Thread kind="headline" threadId={h.id} />
        </div>
      </main>
    );
  }

  const d = await getDebate(id);
  if (!d) notFound();
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-2xl px-6 pb-24 pt-10">
        <BackLink fallback="/debates" />
        <header className="mt-6 pb-6">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-100">Debate</div>
          <h1 className="mt-3 text-4xl leading-tight tracking-tight sm:text-5xl" style={display}>{d.question}</h1>
          <div className="mt-3 flex gap-4 text-xs uppercase tracking-[0.12em] text-zinc-300">
            {d.username ? <Link href={`/u/${d.username}`} className="text-zinc-100 hover:text-accent">@{d.username}</Link> : <span>A fan</span>}
            <span className="text-zinc-500">{day(d.created)}</span>
          </div>
          <div className="mt-3 flex flex-wrap"><ReportButton kind="debate" id={d.id} authorId={d.createdBy} /></div>
        </header>
        <DebateVote id={d.id} sideA={d.sideA} sideB={d.sideB} votesA={d.votesA} votesB={d.votesB} large />
        <Thread kind="debate" threadId={d.id} />
      </div>
    </main>
  );
}

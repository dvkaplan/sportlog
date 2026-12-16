import Link from "next/link";
import { getGoats, GOAT_SPORTS } from "@/lib/goats";

export const revalidate = 300;
const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;

export default async function GoatsPage({ searchParams }: { searchParams: Promise<{ sport?: string }> }) {
  const { sport } = await searchParams;
  const current = GOAT_SPORTS.find((s) => s.key === sport) ?? GOAT_SPORTS[0];
  const board = (await getGoats(25))[current.key];

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-100">Greatest of all time</div>
        <h1 className="mt-3 text-5xl leading-none tracking-tight" style={display}>{current.label} GOATs</h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-zinc-300">
          Ranked by SportLog ratings. A handful of perfect scores is not enough to top this list: each score is weighed against how many people rated that {current.noun === "fighters" ? "fighter" : "player"}, so the ranking rewards being rated highly by a lot of fans.
        </p>

        <nav className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-b border-zinc-700 pb-3 text-xs uppercase tracking-[0.15em]">
          {GOAT_SPORTS.map((s) => (
            <Link key={s.key} href={`/goats?sport=${s.key}`} className={`pb-0.5 transition hover:text-accent ${s.key === current.key ? "border-b border-accent text-accent" : "text-zinc-100"}`}>{s.label}</Link>
          ))}
        </nav>

        <ol>
          {board.top.map((g, i) => (
            <li key={g.id} className="border-b border-zinc-800">
              <Link href={g.href} className="group flex items-center gap-5 py-4 transition hover:bg-zinc-900 sm:gap-7">
                <span className="w-9 shrink-0 text-right text-3xl leading-none text-zinc-100" style={display}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-lg font-medium leading-tight group-hover:text-accent">{g.name}</div>
                  <div className="mt-1 flex gap-4 text-[11px] uppercase tracking-[0.12em] text-zinc-300">
                    <span>{g.ratings} rating{g.ratings === 1 ? "" : "s"}</span>
                    <span>Average {g.average.toFixed(1)}</span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-3xl leading-none text-accent" style={display}>{g.score.toFixed(2)}</div>
                  <div className="mt-1 text-[10px] uppercase tracking-[0.15em] text-zinc-400">GOAT score</div>
                </div>
              </Link>
            </li>
          ))}
        </ol>
        {board.top.length === 0 && <p className="mt-8 text-sm text-zinc-400">No {current.noun} rated yet. Rate a few and this ranking fills in.</p>}

        {board.top.length > 0 && (
          <p className="mt-8 text-xs leading-relaxed text-zinc-400">
            How the score works: every {current.noun === "fighters" ? "fighter" : "player"}&apos;s ratings are mixed with {board.weight} extra ratings of {board.prior.toFixed(1)}, so a few perfect scores cannot beat a high average from a lot of fans. To appear here at all, a {current.noun === "fighters" ? "fighter" : "player"} needs at least {board.floor} rating{board.floor === 1 ? "" : "s"}. Both numbers rise as more people rate.
          </p>
        )}
      </div>
    </main>
  );
}

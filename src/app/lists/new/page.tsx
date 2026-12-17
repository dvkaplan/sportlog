"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { SPORTS } from "@/lib/data";
import { explain } from "@/lib/safety";

type Entry = { label: string; entityType?: string; entityId?: string; image?: string };
type SugResults = {
  teams?: { idTeam: string; strTeam: string; strLeague: string | null; strBadge?: string | null; strAlternate?: string | null }[];
  players?: { idPlayer: string; strPlayer: string; strTeam: string; strThumb: string | null }[];
  fighters?: { slug: string; name: string; division: string; photo?: string | null }[];
  coaches?: { kind: string; slug: string | null; idPlayer: string | null; name: string; team: string | null; photo: string | null }[];
  events?: { slug: string; name: string; date: string }[];
  seasons?: { league: string; season: string; label: string }[];
  fights?: { id: string; title: string; date: string; event: string }[];
};
type GameSug = { id: string; title: string; league: string; date: string; score: string; round: string };
const gameDay = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }); };

export default function NewListPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sportSlug, setSportSlug] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [items, setItems] = useState<Entry[]>([{ label: "" }, { label: "" }, { label: "" }]);
  const [active, setActive] = useState<number | null>(null);
  const [sugs, setSugs] = useState<SugResults>({});
  const [gameSugs, setGameSugs] = useState<GameSug[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeText = active !== null ? items[active]?.label ?? "" : "";

  useEffect(() => {
    if (active === null || activeText.trim().length < 2) {
      setSugs({});
      setGameSugs([]);
      return;
    }
    let alive = true;
    const t = setTimeout(async () => {
      fetch(`/api/game-search?limit=4&q=${encodeURIComponent(activeText)}`).then((r) => r.json())
        .then((d) => { if (alive) setGameSugs(d?.games ?? []); })
        .catch(() => { if (alive) setGameSugs([]); });
      try {
        const data = await fetch(
          `/api/sportsdb?mode=findteams&q=${encodeURIComponent(activeText)}`
        ).then((r) => r.json());
        if (alive) setSugs(data ?? {});
      } catch {
        if (alive) setSugs({});
      }
    }, 350);
    return () => { alive = false; clearTimeout(t); };
  }, [activeText, active]);

  function setItem(i: number, patch: Partial<Entry>) {
    setItems((prev) => prev.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));
  }
  function pick(i: number, e: Entry) {
    setItem(i, e);
    setSugs({});
    setGameSugs([]);
    setActive(null);
  }
  function addItem() { setItems((p) => [...p, { label: "" }]); }
  function removeItem(i: number) { setItems((p) => p.filter((_, idx) => idx !== i)); }
  function move(i: number, dir: -1 | 1) {
    setItems((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const copy = [...prev];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  }

  async function save() {
    const clean = items
      .map((e) => ({ ...e, label: e.label.trim() }))
      .filter((e) => e.label.length > 0);
    if (title.trim().length < 3) return setMsg("Title needs at least 3 characters.");
    if (clean.length < 2) return setMsg("Add at least 2 entries to rank.");
    setBusy(true);
    setMsg(null);
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      setBusy(false);
      return setMsg("Sign in first.");
    }
    const { data: list, error } = await supabase
      .from("lists")
      .insert({
        user_id: userData.user.id,
        title: title.trim().slice(0, 120),
        description: description.trim().slice(0, 1000) || null,
        sport_slug: sportSlug || null,
        is_public: isPublic,
      })
      .select()
      .single();
    if (error || !list) {
      setBusy(false);
      return setMsg(explain(error, "The list was not created. Please try again."));
    }
    const rows = clean.map((e, idx) => ({
      list_id: list.id,
      position: idx + 1,
      label: e.label.slice(0, 200),
      entity_type: e.entityType ?? null,
      entity_id: e.entityId ?? null,
      image_url: e.image && /^https:\/\//.test(e.image) && e.image.length <= 500 ? e.image : null, // only secure picture links are accepted
    }));
    const { error: itemErr } = await supabase.from("list_items").insert(rows);
    setBusy(false);
    if (itemErr) { await supabase.from("lists").delete().eq("id", list.id); return setMsg(explain(itemErr, "The list was not created. Please try again.")); } // no half-made lists
    router.push(`/lists/${list.id}`);
  }

  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <>
      <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-zinc-400">{title}</div>
      {children}
    </>
  );
  const Row = ({ img, label, sub, fallback, onClick }: { img?: string | null; label: string; sub?: string | null; fallback: string; onClick: () => void }) => (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 p-2 text-left text-sm hover:bg-zinc-800">
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt="" className="h-6 w-6 object-cover object-top" />
      ) : fallback ? (
        <div className="flex h-6 w-6 items-center justify-center bg-zinc-800 text-xs">{fallback}</div>
      ) : null}
      <span className="truncate">{label}</span>
      {sub ? <span className="ml-auto shrink-0 text-xs text-zinc-500">{sub}</span> : null}
    </button>
  );

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-2xl px-6 pb-24 pt-10">
<header className="border-b border-zinc-700 pb-6">
          <h1 className="text-4xl leading-tight tracking-tight sm:text-5xl" style={{ fontFamily: "var(--font-display), Georgia, serif" }}>New ranked list</h1>
          <p className="mt-3 text-sm text-zinc-300">Rank anything: games, fights, teams, players, fighters, coaches, events, seasons. Pick from the suggestions to link an entry, or type anything else.</p>
        </header>
        <div className="mt-6 space-y-5">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Greatest NBA teams of all time"
            className="w-full border-0 border-b border-zinc-700 bg-transparent px-0 py-2 text-lg text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-accent"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What's this ranking about? (optional)"
            rows={2}
            className="w-full border-0 border-b border-zinc-700 bg-transparent px-0 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-accent resize-y"
          />
          <select
            value={sportSlug}
            onChange={(e) => setSportSlug(e.target.value)}
            className="w-full border-0 border-b border-zinc-700 bg-zinc-950 px-0 py-2 text-sm text-zinc-100 outline-none focus:border-accent"
          >
            <option value="">All sports / general</option>
            {SPORTS.map((s) => (
              <option key={s.slug} value={s.slug}>{s.name}</option>
            ))}
          </select>
          <div>
            <div className="border-b border-zinc-700 pb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-100">Entries</div>
            {items.map((val, i) => (
              <div key={i} className="relative">
                <div className="flex flex-wrap items-center gap-x-3 border-b border-zinc-800 py-2">
                  <span className="w-7 shrink-0 text-right text-2xl leading-none text-zinc-100" style={{ fontFamily: "var(--font-display), Georgia, serif" }}>{i + 1}</span>
                  {val.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={val.image} alt="" className="h-8 w-8 shrink-0 object-cover object-top" />
                  ) : (
                    <div className="h-8 w-8 shrink-0" />
                  )}
                  <input
                    value={val.label}
                    onChange={(e) => setItem(i, { label: e.target.value, entityType: undefined, entityId: undefined, image: undefined })}
                    onFocus={() => setActive(i)}
                    placeholder={i === 0 ? "Khabib, 1995-96 Bulls, UFC 229, Redick" : "Add an entry"}
                    className="min-w-0 flex-1 border-0 bg-transparent px-0 py-1.5 text-sm text-zinc-100 outline-none placeholder:text-zinc-500"
                  />
                  <div className="flex w-full justify-end gap-4 pb-1 sm:w-auto sm:pb-0">
                    <button onClick={() => move(i, -1)} className="shrink-0 text-[11px] uppercase tracking-[0.12em] text-zinc-400 transition hover:text-accent">Up</button>
                    <button onClick={() => move(i, 1)} className="shrink-0 text-[11px] uppercase tracking-[0.12em] text-zinc-400 transition hover:text-accent">Down</button>
                    <button onClick={() => removeItem(i)} className="shrink-0 text-[11px] uppercase tracking-[0.12em] text-zinc-400 transition hover:text-red-400">Remove</button>
                  </div>
                </div>
                {active === i && (
                  (gameSugs.length || sugs.fights?.length || sugs.teams?.length || sugs.players?.length || sugs.fighters?.length || sugs.coaches?.length || sugs.events?.length || sugs.seasons?.length) ? (
                    <div className="absolute left-10 right-0 z-10 -mt-px max-h-80 overflow-y-auto border border-zinc-700 bg-zinc-900 shadow-xl sm:right-40">
                      {gameSugs.length > 0 && (
                        <Section title="Games">
                          {gameSugs.map((g) => (
                            <Row key={g.id} fallback="" label={g.title} sub={`${gameDay(g.date)}  ${g.score}`}
                              onClick={() => pick(i, { label: `${g.title} (${gameDay(g.date)})`, entityType: "game", entityId: g.id })} />
                          ))}
                        </Section>
                      )}
                      {(sugs.teams ?? []).length > 0 && (
                        <Section title="Teams">
                          {sugs.teams!.slice(0, 4).map((t) => (
                            <Row key={t.idTeam} img={t.strBadge} fallback="" label={t.strTeam} sub={t.strLeague}
                              onClick={() => pick(i, { label: t.strTeam, entityType: "team", entityId: t.idTeam, image: t.strBadge ?? undefined })} />
                          ))}
                        </Section>
                      )}
                      {(sugs.players ?? []).length > 0 && (
                        <Section title="Players">
                          {sugs.players!.slice(0, 4).map((p) => (
                            <Row key={p.idPlayer} img={p.strThumb} fallback="" label={p.strPlayer} sub={p.strTeam?.replace(/^_/, "")}
                              onClick={() => pick(i, { label: p.strPlayer, entityType: "player", entityId: p.idPlayer, image: p.strThumb ?? undefined })} />
                          ))}
                        </Section>
                      )}
                      {(sugs.fighters ?? []).length > 0 && (
                        <Section title="Fighters">
                          {sugs.fighters!.slice(0, 4).map((f) => (
                            <Row key={f.slug} img={f.photo} fallback="" label={f.name} sub={f.division}
                              onClick={() => pick(i, { label: f.name, entityType: "fighter", entityId: f.slug, image: f.photo ?? undefined })} />
                          ))}
                        </Section>
                      )}
                      {(sugs.fights ?? []).length > 0 && (
                        <Section title="Fights">
                          {sugs.fights!.slice(0, 4).map((f) => (
                            <Row key={f.id} fallback="" label={f.title} sub={f.event || f.date}
                              onClick={() => pick(i, { label: f.title, entityType: "game", entityId: f.id })} />
                          ))}
                        </Section>
                      )}
                      {(sugs.coaches ?? []).length > 0 && (
                        <Section title="Coaches">
                          {sugs.coaches!.slice(0, 3).map((c, ci) => (
                            <Row key={ci} img={c.photo} fallback="" label={c.name} sub={c.team ?? "Head Coach"}
                              onClick={() => pick(i, { label: c.name, entityType: "coach", entityId: c.slug ?? c.idPlayer ?? c.name, image: c.photo ?? undefined })} />
                          ))}
                        </Section>
                      )}
                      {(sugs.events ?? []).length > 0 && (
                        <Section title="Events">
                          {sugs.events!.slice(0, 3).map((e) => (
                            <Row key={e.slug} fallback="" label={e.name} sub={e.date}
                              onClick={() => pick(i, { label: e.name, entityType: "event", entityId: e.slug })} />
                          ))}
                        </Section>
                      )}
                      {(sugs.seasons ?? []).length > 0 && (
                        <Section title="Seasons">
                          {sugs.seasons!.slice(0, 3).map((s) => (
                            <Row key={`${s.league}-${s.season}`} fallback="" label={s.label}
                              onClick={() => pick(i, { label: s.label, entityType: "season", entityId: `${s.league}-${s.season}` })} />
                          ))}
                        </Section>
                      )}
                    </div>
                  ) : null
                )}
              </div>
            ))}
          </div>
          <button onClick={addItem} className="border-b border-zinc-600 pb-0.5 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-200 transition hover:border-accent hover:text-accent">Add entry</button>
          <label className="flex cursor-pointer items-center gap-3 border-y border-zinc-800 py-3 text-sm text-zinc-200">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-4 w-4 accent-accent"
            />
            <span>{isPublic ? "Public: anyone can see this list" : "Private: only you can see this list"}</span>
          </label>
          <button
            onClick={save}
            disabled={busy}
            className="bg-accent px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-950 transition hover:bg-zinc-100 disabled:opacity-50"
          >
            {busy ? "Publishing…" : "Publish list"}
          </button>
          {msg && <p className="text-sm text-red-400">{msg}</p>}
        </div>
      </div>
    </main>
  );
}
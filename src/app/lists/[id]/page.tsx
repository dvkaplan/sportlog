"use client";
import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import BackLink from "@/components/BackLink";
import ListLikeButton from "@/components/ListLikeButton";
import ReportButton from "@/components/ReportButton";

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;

type ListRow = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  sport_slug: string | null;
  created_at: string;
};
type ItemRow = {
  id: string;
  position: number;
  label: string;
  note: string | null;
  entity_type: string | null;
  entity_id: string | null;
  image_url: string | null;
};

// Where a list entry links to. Free-text entries (no id) stay plain text.
function itemHref(it: ItemRow): string | null {
  const id = it.entity_id;
  if (!id) return null;
  if (it.entity_type === "team") return `/team/${id}`;
  if (it.entity_type === "player") return `/player/${id}`;
  if (it.entity_type === "fighter") return `/fighter/${id}`;
  if (it.entity_type === "coach") return /^\d+$/.test(id) ? `/player/${id}` : /^[a-z0-9-]+$/.test(id) ? `/coach/${id}` : null;
  if (it.entity_type === "event") return `/event/${id}`;
  if (it.entity_type === "game") return `/game/${id}`;
  if (it.entity_type === "season") { const cut = id.indexOf("-"); return cut > 0 ? `/seasons/${id.slice(0, cut)}/${id.slice(cut + 1)}` : null; }
  return null;
}

export default function ListPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [list, setList] = useState<ListRow | null>(null);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [author, setAuthor] = useState<string | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    const { data: userData } = await supabase.auth.getUser();
    setMe(userData.user?.id ?? null);

    const { data: l } = await supabase.from("lists").select("*").eq("id", id).maybeSingle();
    if (!l) {
      setMissing(true);
      return;
    }
    setList(l);

    const { data: its } = await supabase
      .from("list_items")
      .select("id, position, label, note, entity_type, entity_id, image_url")
      .eq("list_id", id)
      .order("position");
    setItems(its ?? []);

    const { data: prof } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", l.user_id)
      .maybeSingle();
    setAuthor(prof?.username ?? null);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function remove() {
    if (!confirm("Delete this list? This can't be undone.")) return;
    const { error } = await supabase.from("lists").delete().eq("id", id);
    if (!error) router.push("/lists");
  }

  if (missing)
    return (
      <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">
        List not found. <Link href="/lists" className="text-accent">← All lists</Link>
      </main>
    );
  if (!list) return <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">Loading…</main>;

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-2xl px-6 pb-24 pt-10">
        <BackLink fallback="/lists" />
        <header className="mt-6 border-b border-zinc-700 pb-6">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-100">List</div>
          <h1 className="mt-3 text-4xl leading-tight tracking-tight sm:text-5xl" style={display}>{list.title}</h1>
          {list.description && <p className="mt-3 text-base leading-relaxed text-zinc-300">{list.description}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs uppercase tracking-[0.12em] text-zinc-300">
            {author ? <Link href={`/u/${author}`} className="text-zinc-100 transition hover:text-accent">@{author}</Link> : <span>A fan</span>}
            <span className="text-zinc-500">{new Date(list.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
            <ListLikeButton listId={String(list.id)} />
            <ReportButton kind="list" id={String(list.id)} authorId={list.user_id} />
          </div>
        </header>

        <ol>
          {items.map((it) => (
            <li key={it.id} className="flex items-center gap-5 border-b border-zinc-800 py-4">
              <span className="w-8 shrink-0 text-right text-2xl leading-none text-zinc-100" style={display}>{it.position}</span>
              {it.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={it.image_url} alt="" className="h-10 w-10 shrink-0 object-contain" />
              ) : null}
              {itemHref(it) ? (
                <Link href={itemHref(it)!} className="text-lg font-medium leading-tight transition hover:text-accent">{it.label}</Link>
              ) : (
                <span className="text-lg font-medium leading-tight">{it.label}</span>
              )}
            </li>
          ))}
        </ol>

        {me === list.user_id && (
          <button onClick={remove} className="mt-10 text-xs uppercase tracking-[0.15em] text-zinc-500 transition hover:text-red-400">
            Delete this list
          </button>
        )}
      </div>
    </main>
  );
}

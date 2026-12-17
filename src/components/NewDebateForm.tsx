"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/use-user";
import { explain } from "@/lib/safety";

const field = "w-full border-0 border-b border-zinc-700 bg-transparent px-0 py-2 text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-accent";

export default function NewDebateForm() {
  const router = useRouter();
  const { userId, ready } = useUser();
  const [question, setQuestion] = useState("");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!ready) return null;
  if (!userId) return <p className="py-5 text-sm text-zinc-300"><Link href="/auth" className="text-accent hover:underline">Sign in</Link> to start a debate.</p>;

  const ok = question.trim().length >= 5 && a.trim() && b.trim() && a.trim().toLowerCase() !== b.trim().toLowerCase();
  async function submit() {
    if (!ok || busy || !userId) return;
    setBusy(true); setErr(null);
    const { data, error } = await supabase.from("debates")
      .insert({ question: question.trim().slice(0, 140), side_a: a.trim().slice(0, 60), side_b: b.trim().slice(0, 60), created_by: userId })
      .select("id").single();
    setBusy(false);
    if (error || !data) { setErr(explain(error, "The debate did not start. Please try again.")); return; }
    router.push(`/debates/${data.id}`);
  }

  return (
    <div className="py-5">
      <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={140} placeholder="The question, e.g. Who is the NBA GOAT?" className={`${field} text-lg`} />
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <input value={a} onChange={(e) => setA(e.target.value)} maxLength={60} placeholder="One side, e.g. Michael Jordan" className={`${field} text-sm`} />
        <input value={b} onChange={(e) => setB(e.target.value)} maxLength={60} placeholder="The other side, e.g. LeBron James" className={`${field} text-sm`} />
      </div>
      <div className="mt-5 flex items-center justify-between">
        <span className="text-sm text-red-400">{err}</span>
        <button type="button" onClick={submit} disabled={!ok || busy}
          className="border-b border-accent pb-0.5 text-xs font-semibold uppercase tracking-[0.15em] text-accent transition hover:text-zinc-100 disabled:opacity-50">
          {busy ? "Starting…" : "Start debate"}
        </button>
      </div>
    </div>
  );
}

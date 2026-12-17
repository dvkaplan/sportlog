"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { explain, REPORT_REASONS, useBlocked, type ReportKind } from "@/lib/safety";

// "Report" under a review, comment, debate, list or profile. Opens a short form in place:
// pick a reason, optionally add a note and block the author, then send.
const small = "text-xs uppercase tracking-[0.12em]";

export default function ReportButton({ kind, id, authorId, className = "" }: { kind: ReportKind; id: string; authorId?: string | null; className?: string }) {
  const router = useRouter();
  const { userId, ready, block } = useBlocked();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!ready || (userId && authorId && userId === authorId)) return null; // nobody reports their own post
  if (done) return <span className={`${small} text-zinc-400 ${className}`}>Reported. Thank you.</span>;

  async function send() {
    if (!userId || !reason || busy) return;
    setBusy(true); setErr(null);
    const { error } = await supabase.from("reports").insert({ reporter_id: userId, target_kind: kind, target_id: id, target_user: authorId ?? null, reason, note: note.trim().slice(0, 500) || null });
    if (error && error.code !== "23505") { setBusy(false); setErr(explain(error, "The report did not send. Please try again.")); return; } // 23505: already reported by this person
    if (alsoBlock && authorId) await block(authorId);
    setBusy(false); setDone(true);
  }

  if (!open) {
    return (
      <button type="button" onClick={() => (userId ? setOpen(true) : router.push("/auth"))} className={`${small} text-zinc-500 transition hover:text-accent ${className}`}>
        Report
      </button>
    );
  }
  return (
    <div className={`mt-3 w-full basis-full border-l border-zinc-700 pl-4 ${className}`}>
      <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-100">Why are you reporting this?</div>
      <div className="mt-2 flex flex-col gap-1.5">
        {REPORT_REASONS.map(([value, text]) => (
          <label key={value} className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-200">
            <input type="radio" name={`reason-${kind}-${id}`} value={value} checked={reason === value} onChange={() => setReason(value)} className="h-3.5 w-3.5 accent-accent" />
            {text}
          </label>
        ))}
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Anything we should know (optional)"
        className="mt-3 w-full border-0 border-b border-zinc-700 bg-transparent px-0 py-1.5 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-accent" />
      {authorId && (
        <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm text-zinc-200">
          <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} className="h-3.5 w-3.5 accent-accent" />
          Also block this person, so I stop seeing their posts
        </label>
      )}
      <div className="mt-3 flex items-center gap-5">
        <button type="button" onClick={send} disabled={!reason || busy}
          className="border-b border-accent pb-0.5 text-xs font-semibold uppercase tracking-[0.15em] text-accent transition hover:text-zinc-100 disabled:opacity-50">
          {busy ? "Sending" : "Send report"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={`${small} text-zinc-400 transition hover:text-zinc-100`}>Cancel</button>
        {err && <span className="text-sm text-red-400">{err}</span>}
      </div>
    </div>
  );
}

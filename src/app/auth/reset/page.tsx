"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { display, field } from "@/components/editorial";

// Choose a new password. People arrive here from the link in the reset email (which signs them
// in for this one purpose) or from "Change password" on their account page.
const solid = "bg-accent px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-950 transition hover:bg-zinc-100 disabled:opacity-50";
const MIN_PASSWORD = 8;

export default function ResetPage() {
  const router = useRouter();
  const [state, setState] = useState<"checking" | "ready" | "expired" | "done">("checking");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    const ok = () => { if (alive) setState((s) => (s === "done" ? s : "ready")); };
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => { if (session) ok(); });
    supabase.auth.getSession().then(({ data }) => { if (data.session) ok(); });
    // The link signs the visitor in within a moment. If nothing has happened after a few seconds, it was old or already used.
    const t = setTimeout(() => { if (alive) setState((s) => (s === "checking" ? "expired" : s)); }, 4000);
    return () => { alive = false; clearTimeout(t); sub.subscription.unsubscribe(); };
  }, []);

  async function save() {
    setMsg(null);
    if (password.length < MIN_PASSWORD) return setMsg(`Choose a password with at least ${MIN_PASSWORD} characters.`);
    if (password !== again) return setMsg("The two passwords do not match.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setMsg(/different from the old/i.test(error.message) ? "Choose a password you have not used here before." : "That did not save. Request a new link and try again.");
    setState("done");
    setTimeout(() => router.push("/"), 1500);
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-sm px-6 py-16">
        <header className="border-b border-zinc-700 pb-6">
          <h1 className="text-4xl leading-tight tracking-tight sm:text-5xl" style={display}>Choose a new password</h1>
        </header>
        {state === "checking" && <p className="mt-6 text-sm text-zinc-400">One moment</p>}
        {state === "expired" && (
          <p className="mt-6 text-sm leading-relaxed text-zinc-300">
            This link has expired or was already used. <Link href="/auth" className="text-accent hover:underline">Go to sign in</Link> and choose &quot;Forgot your password?&quot; to get a new one.
          </p>
        )}
        {state === "done" && <p className="mt-6 text-sm text-zinc-100">Your password is changed. Taking you home.</p>}
        {state === "ready" && (
          <form className="mt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`New password (${MIN_PASSWORD}+ characters)`} className={`${field} text-sm`} />
            <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} placeholder="Type it again" className={`${field} text-sm`} />
            <button type="submit" disabled={busy} className={solid}>{busy ? "Saving" : "Save password"}</button>
            {msg && <p className="text-sm text-red-400">{msg}</p>}
          </form>
        )}
      </div>
    </main>
  );
}

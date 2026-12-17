"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { explain } from "@/lib/safety";

export default function UsernamePage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    const clean = username.trim();
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(clean)) {
      setMsg("3–20 characters. Letters, numbers, underscores only.");
      return;
    }
    setBusy(true);
    setMsg(null);
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      setMsg("You need to sign in first.");
      setBusy(false);
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .upsert({ id: userData.user.id, username: clean });
    setBusy(false);
    if (error) {
      if (error.code === "23505") setMsg("That username is taken. Try another.");
      else setMsg(explain(error, "That username could not be saved. Try another."));
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-sm px-6 py-16">
<header className="border-b border-zinc-700 pb-6">
          <h1 className="text-4xl leading-tight tracking-tight sm:text-5xl" style={{ fontFamily: "var(--font-display), Georgia, serif" }}>Pick your username</h1>
          <p className="mt-3 text-sm text-zinc-300">This is how you will appear on reviews, lists and debates.</p>
        </header>
        <div className="mt-6 space-y-5">
          <div className="flex items-center border-b border-zinc-700 focus-within:border-accent">
            <span className="text-zinc-400">@</span>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="DK"
              className="w-full bg-transparent px-1 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-500"
            />
          </div>
          <button
            onClick={save}
            disabled={busy}
            className="bg-accent px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-950 transition hover:bg-zinc-100 disabled:opacity-50"
          >
            {busy ? "Saving" : "Claim username"}
          </button>
          {msg && <p className="text-sm text-red-400">{msg}</p>}
        </div>
      </div>
    </main>
  );
}
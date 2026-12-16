"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email || !password) {
      setMsg("Enter an email and a password.");
      return;
    }
    setBusy(true);
    setMsg(null);
    const { error } =
      mode === "signup"
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setMsg(error.message);
    else router.push("/");
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-sm px-6 py-16">
<header className="border-b border-zinc-700 pb-6">
          <h1 className="text-4xl leading-tight tracking-tight sm:text-5xl" style={{ fontFamily: "var(--font-display), Georgia, serif" }}>{mode === "signup" ? "Create your account" : "Welcome back"}</h1>
          <p className="mt-3 text-sm text-zinc-300">{mode === "signup" ? "Start logging your life in sports." : "Sign in to keep rating."}</p>
        </header>
        <div className="mt-6 space-y-5">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            className="w-full border-0 border-b border-zinc-700 bg-transparent px-0 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-accent"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (6+ characters)"
            className="w-full border-0 border-b border-zinc-700 bg-transparent px-0 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-accent"
          />
          <button
            onClick={submit}
            disabled={busy}
            className="bg-accent px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-950 transition hover:bg-zinc-100 disabled:opacity-50"
          >
            {busy ? "One moment" : mode === "signup" ? "Sign up" : "Sign in"}
          </button>
          {msg && <p className="text-sm text-red-400">{msg}</p>}
        </div>
        <button
          onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
          className="mt-8 block border-b border-zinc-600 pb-0.5 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-200 transition hover:border-accent hover:text-accent"
        >
          {mode === "signup"
            ? "Already have an account? Sign in"
            : "New here? Create an account"}
        </button>
      </div>
    </main>
  );
}
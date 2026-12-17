"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { display, field, quiet } from "@/components/editorial";
import { MIN_AGE } from "@/lib/site";

type Mode = "signup" | "signin" | "forgot";
const solid = "bg-accent px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-950 transition hover:bg-zinc-100 disabled:opacity-50";
const MIN_PASSWORD = 8;

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null); // good news, such as "check your email"
  const [busy, setBusy] = useState(false);
  const go = (m: Mode) => { setMode(m); setMsg(null); setNote(null); };

  async function submit() {
    const mail = email.trim();
    setMsg(null); setNote(null);
    if (!/^\S+@\S+\.\S+$/.test(mail)) return setMsg("Enter your email address.");
    if (mode === "forgot") {
      setBusy(true);
      await supabase.auth.resetPasswordForEmail(mail, { redirectTo: `${window.location.origin}/auth/reset` });
      setBusy(false);
      // Same answer whether or not the address has an account, so nobody can use this to check who is signed up.
      return setNote("If that address has an account, a link to choose a new password is on its way. It can take a minute.");
    }
    if (!password) return setMsg("Enter your password.");
    if (mode === "signup" && password.length < MIN_PASSWORD) return setMsg(`Choose a password with at least ${MIN_PASSWORD} characters.`);
    setBusy(true);
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({ email: mail, password });
      setBusy(false);
      if (error) return setMsg(/already registered/i.test(error.message) ? "That email already has an account. Sign in instead." : error.message);
      if (!data.session) return setNote("Almost there. We sent a confirmation link to your email. Open it, then come back and sign in.");
      return router.push("/username");
    }
    const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
    setBusy(false);
    if (error) return setMsg(/invalid login/i.test(error.message) ? "That email and password do not match." : /not confirmed/i.test(error.message) ? "Confirm your email first: open the link we sent you." : error.message);
    router.push("/");
  }

  const title = mode === "signup" ? "Create your account" : mode === "signin" ? "Welcome back" : "Reset your password";
  const sub = mode === "signup" ? "Start logging your life in sports." : mode === "signin" ? "Sign in to keep rating." : "Enter your email and we will send a link to choose a new password.";
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-sm px-6 py-16">
        <header className="border-b border-zinc-700 pb-6">
          <h1 className="text-4xl leading-tight tracking-tight sm:text-5xl" style={display}>{title}</h1>
          <p className="mt-3 text-sm text-zinc-300">{sub}</p>
        </header>
        <form className="mt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" className={`${field} text-sm`} />
          {mode !== "forgot" && (
            <input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "signup" ? `Password (${MIN_PASSWORD}+ characters)` : "Password"} className={`${field} text-sm`} />
          )}
          <button type="submit" disabled={busy} className={solid}>
            {busy ? "One moment" : mode === "signup" ? "Sign up" : mode === "signin" ? "Sign in" : "Send the link"}
          </button>
          {msg && <p className="text-sm text-red-400">{msg}</p>}
          {note && <p className="text-sm text-zinc-100">{note}</p>}
          {mode === "signup" && (
            <p className="text-xs leading-relaxed text-zinc-400">
              By creating an account you confirm you are {MIN_AGE} or older and agree to the{" "}
              <Link href="/terms" className="text-zinc-200 underline underline-offset-2 hover:text-accent">terms of use</Link> and{" "}
              <Link href="/privacy" className="text-zinc-200 underline underline-offset-2 hover:text-accent">privacy policy</Link>.
              Abusive content and abusive users are not tolerated.
            </p>
          )}
        </form>
        <div className="mt-8 flex flex-col items-start gap-4">
          {mode !== "signin" && <button type="button" onClick={() => go("signin")} className={quiet}>Already have an account? Sign in</button>}
          {mode !== "signup" && <button type="button" onClick={() => go("signup")} className={quiet}>New here? Create an account</button>}
          {mode === "signin" && <button type="button" onClick={() => go("forgot")} className={quiet}>Forgot your password?</button>}
        </div>
      </div>
    </main>
  );
}

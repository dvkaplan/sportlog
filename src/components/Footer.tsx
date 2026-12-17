import Link from "next/link";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/site";

export default function Footer() {
  const link = "transition hover:text-accent";
  return (
    <footer className="web-only border-t border-zinc-800 bg-zinc-950">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-6 py-6 text-[11px] uppercase tracking-[0.15em] text-zinc-400">
        <span>{SITE_NAME}</span>
        <nav className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/support" className={link}>Support</Link>
          <Link href="/terms" className={link}>Terms</Link>
          <Link href="/privacy" className={link}>Privacy</Link>
          <a href={`mailto:${CONTACT_EMAIL}`} className={link}>Contact</a>
        </nav>
      </div>
    </footer>
  );
}

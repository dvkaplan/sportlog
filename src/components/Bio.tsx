"use client";
import { useState } from "react";
import { quiet } from "@/components/editorial";

/** A long description, cut to a few lines until the reader asks for more. */
export default function Bio({ text, credit, lines = 5 }: { text: string | null | undefined; credit?: React.ReactNode; lines?: 4 | 5 | 6 }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  const clamp = lines === 4 ? "line-clamp-4" : lines === 6 ? "line-clamp-6" : "line-clamp-5";
  return (
    <div className="mt-6">
      <p className={`text-[15px] leading-relaxed text-zinc-300 ${open ? "" : clamp}`}>{text}</p>
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        {text.length > 350 ? <button type="button" onClick={() => setOpen(!open)} className={quiet}>{open ? "Show less" : "Read more"}</button> : <span />}
        {credit ? <span className="text-xs text-zinc-500">{credit}</span> : null}
      </div>
    </div>
  );
}

"use client";
import type { ReactNode } from "react";
import { useBlocked } from "@/lib/safety";

/** Wraps something a person posted. It disappears for anyone who has blocked that person. */
export default function HideIfBlocked({ userId, children }: { userId: string | null | undefined; children: ReactNode }) {
  const { blocked } = useBlocked();
  if (userId && blocked.has(userId)) return null;
  return <>{children}</>;
}

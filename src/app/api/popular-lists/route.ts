import { NextRequest, NextResponse } from "next/server";
import { getPopularLists } from "@/lib/community";

export async function GET(req: NextRequest) {
  const days = Math.min(365, Math.max(1, Number(req.nextUrl.searchParams.get("days")) || 7));
  const limit = Math.min(30, Math.max(1, Number(req.nextUrl.searchParams.get("limit")) || 6));
  return NextResponse.json({ lists: await getPopularLists(days, limit) });
}

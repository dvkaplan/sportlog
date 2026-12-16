import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import espnIds from "@/lib/ufc-espn-ids.json";

// A fighter's UFC fights, newest first. The file behind this is rebuilt every night from the
// fight results (scripts/build-ufc-fighters.mjs), so a fighter's page picks up each new fight.
// It is a few megabytes, so it is read from disk once per server instance rather than imported.
type Row = [date: string, id: string, opponent: string, oppSlug: string, result: string, method: string, event: string];
const ESPN = espnIds as Record<string, string>;
let cache: Promise<Record<string, Row[]>> | null = null;
const bouts = () => (cache ??= readFile(path.join(process.cwd(), "src", "lib", "ufc-bouts.json"), "utf8").then((t) => JSON.parse(t) as Record<string, Row[]>).catch((): Record<string, Row[]> => { cache = null; return {}; }));

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  const rows = (await bouts())[slug] ?? [];
  return NextResponse.json(
    {
      bouts: rows.map(([date, id, opponent, oppSlug, result, method, event]) => ({ date, id, opponent, oppSlug, result, method, event })),
      photo: ESPN[slug] ? `https://a.espncdn.com/i/headshots/mma/players/full/${ESPN[slug]}.png` : null,
    },
    { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } },
  );
}

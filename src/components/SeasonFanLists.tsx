"use client";
import { useEffect, useState } from "react";
import { FanLists } from "@/components/editorial";
import { supabase } from "@/lib/supabase";

export default function SeasonFanLists({ label, altLabel }: { label: string; altLabel: string }) {
  const [hits, setHits] = useState<{ list_id: string; position: number; title: string }[]>([]);
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("list_items")
        .select("list_id, position, label, lists!inner(id, title, is_public)")
        .eq("lists.is_public", true)
        .or(`label.ilike.%${label}%,label.ilike.%${altLabel}%`);
      setHits(
        (data ?? []).map((r) => {
          const l = r.lists as unknown as { id: string; title: string };
          return { list_id: l.id, position: r.position, title: l.title };
        })
      );
    })();
  }, [label, altLabel]);
  return <FanLists title="Fan lists featuring this season" hits={hits} />;
}

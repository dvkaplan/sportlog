// Notifications are written by the database (supabase/phase-46-notifications.sql) when someone follows you,
// likes or comments on your review, likes your list, comments in your debate or replies to your comment.
export type NotificationKind = "follow" | "review_like" | "review_comment" | "debate_comment" | "reply" | "list_like";
export type NotificationRow = { id: string; actor_id: string; kind: NotificationKind; href: string; created_at: string; read_at: string | null };

const TEXT: Record<NotificationKind, string> = {
  follow: "started following you",
  review_like: "liked your review",
  review_comment: "commented on your review",
  debate_comment: "commented in your debate",
  reply: "replied to your comment",
  list_like: "liked your list",
};
export const describe = (kind: NotificationKind) => TEXT[kind] ?? "did something";

export function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

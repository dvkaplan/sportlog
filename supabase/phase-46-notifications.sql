-- Phase 46: notifications. Safe to run more than once.
-- One row per thing worth telling someone about. Rows are written only by the database itself
-- (the triggers below), never by a browser, so nobody can send made-up notifications.

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,  -- who is told
  actor_id   uuid not null references auth.users (id) on delete cascade,  -- who did it
  kind       text not null check (kind in ('follow', 'review_like', 'review_comment', 'debate_comment', 'reply', 'list_like')),
  href       text not null check (href like '/%' and char_length(href) <= 200),
  dedupe     text not null,           -- liking, unliking and liking again tells the person once
  created_at timestamptz not null default now(),
  read_at    timestamptz,
  unique (user_id, dedupe)
);
create index if not exists notifications_inbox on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
drop policy if exists "read own notifications"   on public.notifications;
drop policy if exists "mark own notifications"   on public.notifications;
drop policy if exists "delete own notifications" on public.notifications;
create policy "read own notifications"   on public.notifications for select to authenticated using (auth.uid() = user_id);
create policy "mark own notifications"   on public.notifications for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own notifications" on public.notifications for delete to authenticated using (auth.uid() = user_id);

-- A signed-in person may read and delete their own rows and set "read". Nothing else.
revoke all on public.notifications from anon, authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Writes one notification. Skips telling people about their own actions and anything between
-- two people where either has blocked the other. It can never make the like or comment itself fail.
create or replace function public.notify(recipient uuid, actor uuid, k text, link text, dd text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if recipient is null or actor is null or recipient = actor then return; end if;
  if exists (select 1 from user_blocks
             where (blocker_id = recipient and blocked_id = actor) or (blocker_id = actor and blocked_id = recipient)) then
    return;
  end if;
  delete from notifications where user_id = recipient and created_at < now() - interval '90 days';
  insert into notifications (user_id, actor_id, kind, href, dedupe)
  values (recipient, actor, k, link, dd)
  on conflict (user_id, dedupe) do nothing;
exception when others then
  null;
end $$;
revoke all on function public.notify(uuid, uuid, text, text, text) from public, anon, authenticated;

create or replace function public.notify_follow() returns trigger
language plpgsql security definer set search_path = public as $$
declare name text;
begin
  select username into name from profiles where id = new.follower_id;
  perform notify(new.following_id, new.follower_id, 'follow', coalesce('/u/' || name, '/'), 'follow:' || new.follower_id);
  return new;
end $$;

-- Finds who wrote a review. Reviews are ratings ('game') or entity_ratings ('entity').
create or replace function public.review_owner(kind text, rid text) returns uuid
language sql stable security definer set search_path = public as $$
  select case when kind = 'game' then (select user_id from ratings where id::text = rid)
              else (select user_id from entity_ratings where id::text = rid) end
$$;
revoke all on function public.review_owner(text, text) from public, anon, authenticated;

create or replace function public.notify_review_like() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform notify(review_owner(new.review_kind, new.review_id), new.user_id, 'review_like',
                 '/review/' || (case when new.review_kind = 'game' then 'g-' else 'e-' end) || new.review_id,
                 'review_like:' || new.user_id || ':' || new.review_kind || ':' || new.review_id);
  return new;
end $$;

create or replace function public.notify_review_comment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform notify(review_owner(new.review_kind, new.review_id), new.user_id, 'review_comment',
                 '/review/' || (case when new.review_kind = 'game' then 'g-' else 'e-' end) || new.review_id,
                 'review_comment:' || new.id);
  return new;
end $$;

-- A comment in a debate tells the person who started it. A reply tells the person replied to.
create or replace function public.notify_thread_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare parent_author uuid; starter uuid; link text;
begin
  link := case when new.thread_kind = 'debate' then '/debates/' || new.thread_id else '/debates/h-' || new.thread_id end;
  if new.parent_id is not null then
    select user_id into parent_author from thread_comments where id = new.parent_id;
    perform notify(parent_author, new.user_id, 'reply', link, 'reply:' || new.id);
  end if;
  if new.thread_kind = 'debate' then
    select created_by into starter from debates where id::text = new.thread_id;
    if starter is distinct from parent_author then
      perform notify(starter, new.user_id, 'debate_comment', link, 'debate_comment:' || new.id);
    end if;
  end if;
  return new;
end $$;

create or replace function public.notify_list_like() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select user_id into owner from lists where id::text = new.list_id and is_public;
  perform notify(owner, new.user_id, 'list_like', '/lists/' || new.list_id, 'list_like:' || new.user_id || ':' || new.list_id);
  return new;
end $$;

revoke all on function public.notify_follow(), public.notify_review_like(), public.notify_review_comment(),
                       public.notify_thread_comment(), public.notify_list_like() from public, anon, authenticated;

drop trigger if exists notify_follow         on public.user_follows;
drop trigger if exists notify_review_like    on public.review_likes;
drop trigger if exists notify_review_comment on public.review_comments;
drop trigger if exists notify_thread_comment on public.thread_comments;
drop trigger if exists notify_list_like      on public.list_likes;
create trigger notify_follow         after insert on public.user_follows    for each row execute function public.notify_follow();
create trigger notify_review_like    after insert on public.review_likes    for each row execute function public.notify_review_like();
create trigger notify_review_comment after insert on public.review_comments for each row execute function public.notify_review_comment();
create trigger notify_thread_comment after insert on public.thread_comments for each row execute function public.notify_thread_comment();
create trigger notify_list_like      after insert on public.list_likes      for each row execute function public.notify_list_like();

-- Should show: triggers 5
select count(*) as triggers from pg_trigger where tgname like 'notify\_%' and not tgisinternal;

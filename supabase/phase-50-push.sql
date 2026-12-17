-- Phase 50: push notifications to phones. Safe to run more than once. Needs phase 46 (notifications) first.

-- Which phones belong to which account. A phone's token is written only through the two functions below.
create table if not exists public.device_tokens (
  token      text primary key check (char_length(token) between 32 and 200 and token ~ '^[0-9a-fA-F]+$'),
  user_id    uuid not null references auth.users (id) on delete cascade,
  sandbox    boolean,                       -- which of Apple's two services accepts this token; learned on first send
  updated_at timestamptz not null default now()
);
create index if not exists device_tokens_user on public.device_tokens (user_id);
alter table public.device_tokens enable row level security;  -- no policies: browsers cannot read or write it directly
revoke all on public.device_tokens from anon, authenticated;

-- Called by the app after the person allows notifications. If the phone was signed in to another
-- account before, the token moves to the account that is signed in now.
create or replace function public.register_device(device_token text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if (select count(*) from device_tokens where user_id = auth.uid()) >= 10 then
    delete from device_tokens where token = (select token from device_tokens where user_id = auth.uid() order by updated_at limit 1);
  end if;
  insert into device_tokens (token, user_id) values (lower(device_token), auth.uid())
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
end $$;

-- Called when someone signs out on a phone, so the next person on it does not get their notifications.
create or replace function public.unregister_device(device_token text) returns void
language sql security definer set search_path = public as $$
  delete from device_tokens where token = lower(device_token)
$$;
revoke all on function public.register_device(text), public.unregister_device(text) from public, anon;
grant execute on function public.register_device(text) to authenticated;
grant execute on function public.unregister_device(text) to authenticated, anon;

-- When each notification was handed to the push sender (empty = not yet).
alter table public.notifications add column if not exists pushed_at timestamptz;
create index if not exists notifications_unpushed on public.notifications (created_at) where pushed_at is null;

-- The sender (the site's /api/push, using the server key) takes a batch of recent unsent notifications.
-- Each one can be taken only once, so nothing is ever pushed twice.
create or replace function public.claim_pushes(max_rows int default 50)
returns table (id uuid, user_id uuid, actor_id uuid, kind text, href text)
language sql security definer set search_path = public as $$
  update notifications n set pushed_at = now()
  where n.id in (
    select m.id from notifications m
    where m.pushed_at is null and m.created_at > now() - interval '15 minutes'
    order by m.created_at limit greatest(1, least(max_rows, 200))
    for update skip locked
  )
  returning n.id, n.user_id, n.actor_id, n.kind, n.href
$$;
revoke all on function public.claim_pushes(int) from public, anon, authenticated;
grant execute on function public.claim_pushes(int) to service_role;

-- pg_net lets the database call a web address in the background.
do $$ begin
  create extension if not exists pg_net;
exception when others then
  raise notice 'pg_net is not available here; notifications are still saved, but phones are not pinged';
end $$;

-- Same as phase 46, plus: after saving a notification, ping the site so it sends the push.
-- The ping carries no information and needs no password: the site reads what to send from this database.
create or replace function public.notify(recipient uuid, actor uuid, k text, link text, dd text)
returns void language plpgsql security definer set search_path = public as $$
declare added int;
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
  get diagnostics added = row_count;
  if added > 0 and exists (select 1 from device_tokens where user_id = recipient) then
    begin
      perform net.http_post(url := 'https://www.sportlogapp.com/api/push', body := '{}'::jsonb,
                            headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 8000);
    exception when others then null;
    end;
  end if;
exception when others then
  null;
end $$;
revoke all on function public.notify(uuid, uuid, text, text, text) from public, anon, authenticated;

-- Should show: push_ready true
select (select count(*) from pg_proc where proname in ('register_device', 'unregister_device', 'claim_pushes')) = 3
   and exists (select 1 from information_schema.columns where table_name = 'notifications' and column_name = 'pushed_at') as push_ready;

-- SportLog Phase 42: safety. Limits on what can be posted, reports, blocking, bans, a word
-- filter, and an admin who can remove content.
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- It is safe to run more than once. It does not change or delete any existing rows.

-- =====================================================================================
-- 1. New tables
-- =====================================================================================

-- Who can moderate. Rows are only added from this SQL editor, never from the site.
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- People an admin has stopped from posting.
create table if not exists public.banned_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  reason     text check (char_length(reason) <= 300),
  banned_by  uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- One person hiding another person's posts from their own view.
create table if not exists public.user_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- Reports of reviews, comments, debates, lists and people.
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  target_kind text not null check (target_kind in ('review_game', 'review_entity', 'review_comment', 'thread_comment', 'debate', 'list', 'user')),
  target_id   text not null check (char_length(target_id) between 1 and 80),
  target_user uuid references auth.users (id) on delete set null,
  reason      text not null check (reason in ('hate', 'harassment', 'sexual', 'spam', 'other')),
  note        text check (char_length(note) <= 500),
  status      text not null default 'open' check (status in ('open', 'removed', 'dismissed')),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null,
  unique (reporter_id, target_kind, target_id)
);
create index if not exists reports_open on public.reports (status, created_at);

-- Words and phrases that cannot be posted. Each row is a pattern; add your own rows any time.
create table if not exists public.blocked_terms (
  term         text primary key,
  inside_words boolean not null default false -- true: also blocked when it is part of a longer word, such as a username
);

-- =====================================================================================
-- 2. Helper checks
-- =====================================================================================

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

create or replace function public.is_banned() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.banned_users b where b.user_id = auth.uid());
$$;

-- True when the text contains a blocked term as its own word. With "anywhere" (used for
-- usernames), terms marked inside_words are also caught in the middle of a longer word.
create or replace function public.has_blocked_term(t text, anywhere boolean default false) returns boolean
language sql stable security definer set search_path = public as $$
  select t is not null and exists (
    select 1 from public.blocked_terms b
    where lower(t) ~ ('(^|[^a-z0-9])(' || b.term || ')([^a-z0-9]|$)')
       or (anywhere and b.inside_words and lower(t) ~ b.term)
  );
$$;

-- =====================================================================================
-- 3. Row security for the new tables
-- =====================================================================================

alter table public.admins        enable row level security;
alter table public.banned_users  enable row level security;
alter table public.user_blocks   enable row level security;
alter table public.reports       enable row level security;
alter table public.blocked_terms enable row level security; -- no policies: only this SQL editor can read or change it

drop policy if exists "see own admin row" on public.admins;
create policy "see own admin row" on public.admins for select to authenticated using (auth.uid() = user_id);

drop policy if exists "see own ban or all as admin" on public.banned_users;
drop policy if exists "admins ban" on public.banned_users;
drop policy if exists "admins unban" on public.banned_users;
create policy "see own ban or all as admin" on public.banned_users for select to authenticated using (auth.uid() = user_id or public.is_admin());
create policy "admins ban"   on public.banned_users for insert to authenticated with check (public.is_admin() and banned_by = auth.uid());
create policy "admins unban" on public.banned_users for delete to authenticated using (public.is_admin());

drop policy if exists "see own blocks" on public.user_blocks;
drop policy if exists "block as yourself" on public.user_blocks;
drop policy if exists "unblock" on public.user_blocks;
create policy "see own blocks"    on public.user_blocks for select to authenticated using (auth.uid() = blocker_id);
create policy "block as yourself" on public.user_blocks for insert to authenticated with check (auth.uid() = blocker_id);
create policy "unblock"           on public.user_blocks for delete to authenticated using (auth.uid() = blocker_id);

drop policy if exists "report as yourself" on public.reports;
drop policy if exists "see own reports or all as admin" on public.reports;
drop policy if exists "admins resolve reports" on public.reports;
create policy "report as yourself" on public.reports for insert to authenticated
  with check (auth.uid() = reporter_id and status = 'open' and resolved_at is null and resolved_by is null);
create policy "see own reports or all as admin" on public.reports for select to authenticated using (auth.uid() = reporter_id or public.is_admin());
create policy "admins resolve reports" on public.reports for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- =====================================================================================
-- 4. Admins can remove anyone's content; banned people cannot post
-- =====================================================================================

do $$
declare t text;
begin
  foreach t in array array['ratings', 'entity_ratings', 'review_comments', 'thread_comments', 'debates', 'lists', 'list_items'] loop
    execute format('drop policy if exists "admins remove" on public.%I', t);
    execute format('create policy "admins remove" on public.%I for delete to authenticated using (public.is_admin())', t);
    execute format('drop policy if exists "banned cannot post" on public.%I', t);
    execute format('create policy "banned cannot post" on public.%I as restrictive for insert to authenticated with check (not public.is_banned())', t);
    execute format('drop policy if exists "banned cannot edit" on public.%I', t);
  end loop;
  -- Editing is how a review's text is changed, so a ban covers edits too.
  foreach t in array array['ratings', 'entity_ratings', 'lists', 'list_items'] loop
    execute format('create policy "banned cannot edit" on public.%I as restrictive for update to authenticated using (not public.is_banned())', t);
  end loop;
end $$;

-- =====================================================================================
-- 5. Limits on values. "not valid" means: enforced for everything new, existing rows untouched.
-- =====================================================================================

alter table public.ratings         drop constraint if exists ratings_rating_range;
alter table public.ratings         add  constraint ratings_rating_range check (rating >= 0 and rating <= 10) not valid;
alter table public.ratings         drop constraint if exists ratings_text_size;
alter table public.ratings         add  constraint ratings_text_size check (char_length(coalesce(review, '')) <= 5000 and char_length(game_id) <= 200) not valid;

alter table public.entity_ratings  drop constraint if exists entity_ratings_rating_range;
alter table public.entity_ratings  add  constraint entity_ratings_rating_range check (rating >= 0 and rating <= 10) not valid;
alter table public.entity_ratings  drop constraint if exists entity_ratings_text_size;
alter table public.entity_ratings  add  constraint entity_ratings_text_size check (char_length(coalesce(review, '')) <= 5000 and char_length(entity_id) <= 120 and char_length(entity_type) <= 40) not valid;

alter table public.review_comments drop constraint if exists review_comments_size;
alter table public.review_comments add  constraint review_comments_size check (char_length(btrim(body)) between 1 and 2000 and char_length(review_id) <= 60) not valid;

alter table public.review_likes    drop constraint if exists review_likes_size;
alter table public.review_likes    add  constraint review_likes_size check (char_length(review_id) <= 60) not valid;

alter table public.thread_comments drop constraint if exists thread_comments_size;
alter table public.thread_comments add  constraint thread_comments_size check (char_length(thread_id) <= 80) not valid;

alter table public.lists           drop constraint if exists lists_size;
alter table public.lists           add  constraint lists_size check (char_length(btrim(title)) between 1 and 120 and char_length(coalesce(description, '')) <= 1000) not valid;

alter table public.list_items      drop constraint if exists list_items_size;
alter table public.list_items      add  constraint list_items_size check (
  char_length(btrim(label)) between 1 and 200 and char_length(coalesce(note, '')) <= 500
  and position between 1 and 500
  and (image_url is null or (image_url ~ '^https://' and char_length(image_url) <= 500))
  and char_length(coalesce(entity_id, '')) <= 200 and char_length(coalesce(entity_type, '')) <= 40) not valid;

alter table public.list_likes      drop constraint if exists list_likes_size;
alter table public.list_likes      add  constraint list_likes_size check (char_length(list_id) <= 60) not valid;

alter table public.profiles        drop constraint if exists profiles_username_shape;
alter table public.profiles        add  constraint profiles_username_shape check (username ~ '^[A-Za-z0-9_]{3,20}$') not valid;

alter table public.follows         drop constraint if exists follows_size;
alter table public.follows         add  constraint follows_size check (
  entity_type in ('team', 'player', 'league', 'fighter', 'coach')
  and char_length(entity_id) <= 120 and char_length(entity_name) <= 120) not valid;

alter table public.entity_clicks   drop constraint if exists entity_clicks_shape;
alter table public.entity_clicks   add  constraint entity_clicks_shape check (
  entity_type in ('team', 'player', 'coach', 'fighter', 'event') and char_length(entity_id) between 1 and 120) not valid;

-- The page-view counter runs with owner rights; pin where it looks for tables.
alter function public.bump_click(text, text) set search_path = public;

-- =====================================================================================
-- 6. Posting limits per person
-- =====================================================================================

-- Arguments: the column holding the author, the column holding the time, the most rows
-- allowed in one minute, the most rows allowed in one day.
create or replace function public.enforce_post_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  who uuid;
  n   integer;
begin
  execute format('select ($1).%I', tg_argv[0]) into who using new;
  if who is null then return new; end if;
  execute format('select count(*) from %I.%I where %I = $1 and %I > now() - interval ''1 minute''', tg_table_schema, tg_table_name, tg_argv[0], tg_argv[1]) into n using who;
  if n >= tg_argv[2]::integer then
    raise exception 'You are posting too fast. Wait a minute and try again.' using errcode = 'P0001';
  end if;
  execute format('select count(*) from %I.%I where %I = $1 and %I > now() - interval ''1 day''', tg_table_schema, tg_table_name, tg_argv[0], tg_argv[1]) into n using who;
  if n >= tg_argv[3]::integer then
    raise exception 'You have reached today''s limit for this. Try again tomorrow.' using errcode = 'P0001';
  end if;
  return new;
end $$;

create index if not exists ratings_by_user_time         on public.ratings         (user_id, updated_at);
create index if not exists entity_ratings_by_user_time  on public.entity_ratings  (user_id, updated_at);
create index if not exists review_comments_by_user_time on public.review_comments (user_id, created_at);
create index if not exists thread_comments_by_user_time on public.thread_comments (user_id, created_at);
create index if not exists debates_by_user_time         on public.debates         (created_by, created_at);
create index if not exists lists_by_user_time           on public.lists           (user_id, created_at);
create index if not exists reports_by_user_time         on public.reports         (reporter_id, created_at);
create index if not exists user_follows_by_user_time    on public.user_follows    (follower_id, created_at);

drop trigger if exists post_limit on public.ratings;
create trigger post_limit before insert on public.ratings         for each row execute function public.enforce_post_limit('user_id', 'updated_at', '30', '1000');
drop trigger if exists post_limit on public.entity_ratings;
create trigger post_limit before insert on public.entity_ratings  for each row execute function public.enforce_post_limit('user_id', 'updated_at', '30', '1000');
drop trigger if exists post_limit on public.review_comments;
create trigger post_limit before insert on public.review_comments for each row execute function public.enforce_post_limit('user_id', 'created_at', '8', '300');
drop trigger if exists post_limit on public.thread_comments;
create trigger post_limit before insert on public.thread_comments for each row execute function public.enforce_post_limit('user_id', 'created_at', '8', '300');
drop trigger if exists post_limit on public.debates;
create trigger post_limit before insert on public.debates         for each row execute function public.enforce_post_limit('created_by', 'created_at', '3', '20');
drop trigger if exists post_limit on public.lists;
create trigger post_limit before insert on public.lists           for each row execute function public.enforce_post_limit('user_id', 'created_at', '5', '50');
drop trigger if exists post_limit on public.reports;
create trigger post_limit before insert on public.reports         for each row execute function public.enforce_post_limit('reporter_id', 'created_at', '10', '100');
drop trigger if exists post_limit on public.user_follows;
create trigger post_limit before insert on public.user_follows    for each row execute function public.enforce_post_limit('follower_id', 'created_at', '30', '500');

-- =====================================================================================
-- 7. Word filter
-- =====================================================================================

-- Starter list: slurs, telling someone to harm themselves, and threats of sexual violence.
-- Ordinary swearing is allowed. Each row is a pattern, so one row covers common spellings.
insert into public.blocked_terms (term, inside_words) values
  ('n+[i1!|]+gg+(er|a|uh|ah)s?', true), ('n[i1]gg?let', true), ('w[e3]tbacks?', true), ('raghead(s)?', true),
  ('towelhead(s)?', true), ('f+[a@4]+gg+[o0]ts?', true), ('tr[a@4]nn(y|ie)s?', true), ('r[e3]t[a@4]rd(s|ed)?', true),
  ('k[i1]kes?', false), ('sp[i1]cs?', false), ('g[o0]{2}ks?', false), ('ch[i1]nks', false), ('beaners?', false),
  ('porch ?monkeys?', false), ('jigaboos?', false), ('f[a@4]gs?', false), ('sh[e3]males?', false), ('mongoloids?', false),
  ('kys', false), ('kill ?(yo)?ur ?self', false), ('go (die|hang yourself)', false), ('hope (you|u) die', false),
  ('rape (you|u|her|him|them)', false), ('get raped', false), ('child ?porn', false)
on conflict (term) do nothing;

-- Arguments: the text columns to check. A last argument of "anywhere" also catches a blocked
-- term inside a longer word (used for usernames).
create or replace function public.reject_blocked_terms() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  col      text;
  val      text;
  anywhere boolean := tg_argv[tg_nargs - 1] = 'anywhere';
begin
  foreach col in array tg_argv loop
    continue when col = 'anywhere';
    execute format('select ($1).%I::text', col) into val using new;
    if public.has_blocked_term(val, anywhere) then
      raise exception 'That contains language that is not allowed on Sportlog.' using errcode = 'P0001';
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists word_filter on public.ratings;
create trigger word_filter before insert or update on public.ratings         for each row execute function public.reject_blocked_terms('review');
drop trigger if exists word_filter on public.entity_ratings;
create trigger word_filter before insert or update on public.entity_ratings  for each row execute function public.reject_blocked_terms('review');
drop trigger if exists word_filter on public.review_comments;
create trigger word_filter before insert or update on public.review_comments for each row execute function public.reject_blocked_terms('body');
drop trigger if exists word_filter on public.thread_comments;
create trigger word_filter before insert or update on public.thread_comments for each row execute function public.reject_blocked_terms('body');
drop trigger if exists word_filter on public.debates;
create trigger word_filter before insert or update on public.debates         for each row execute function public.reject_blocked_terms('question', 'side_a', 'side_b');
drop trigger if exists word_filter on public.lists;
create trigger word_filter before insert or update on public.lists           for each row execute function public.reject_blocked_terms('title', 'description');
drop trigger if exists word_filter on public.list_items;
create trigger word_filter before insert or update on public.list_items      for each row execute function public.reject_blocked_terms('label', 'note');
drop trigger if exists word_filter on public.profiles;
create trigger word_filter before insert or update on public.profiles        for each row execute function public.reject_blocked_terms('username', 'anywhere');

-- =====================================================================================
-- 8. The first admin
-- =====================================================================================

-- Makes the account with this username an admin. If your username is different, change the
-- name between the quotes before you run this. Running it again later is harmless.
insert into public.admins (user_id)
select id from public.profiles where lower(username) = lower('VinnoFraclicly')
on conflict (user_id) do nothing;

select (select count(*) from public.admins) as admins, (select count(*) from public.blocked_terms) as blocked_terms;

-- SportLog Phase 37: following people, list likes, debates, threaded comments.
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- It creates five new tables and changes nothing that already exists.

-- 1. People following people (the friends feed)
create table if not exists public.user_follows (
  follower_id  uuid not null references auth.users (id) on delete cascade,
  following_id uuid not null references auth.users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index if not exists user_follows_following on public.user_follows (following_id);

-- 2. Likes on lists (popular lists)
create table if not exists public.list_likes (
  list_id    text not null,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (list_id, user_id)
);
create index if not exists list_likes_recent on public.list_likes (created_at);

-- 3. Pick-a-side debates and their votes
create table if not exists public.debates (
  id         uuid primary key default gen_random_uuid(),
  question   text not null check (char_length(btrim(question)) between 5 and 140),
  side_a     text not null check (char_length(btrim(side_a)) between 1 and 60),
  side_b     text not null check (char_length(btrim(side_b)) between 1 and 60),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.debate_votes (
  debate_id  uuid not null references public.debates (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  side       smallint not null check (side in (1, 2)),
  created_at timestamptz not null default now(),
  primary key (debate_id, user_id)
);

-- 4. Comment threads with replies (used by debates and headline threads) and likes on comments
create table if not exists public.thread_comments (
  id          uuid primary key default gen_random_uuid(),
  thread_kind text not null check (thread_kind in ('debate', 'headline')),
  thread_id   text not null,
  parent_id   uuid references public.thread_comments (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  body        text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at  timestamptz not null default now()
);
create index if not exists thread_comments_by_thread on public.thread_comments (thread_kind, thread_id, created_at);
create table if not exists public.thread_comment_likes (
  comment_id uuid not null references public.thread_comments (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

-- Security: everyone can read; signed-in people can only add, change or remove their own rows.
alter table public.user_follows         enable row level security;
alter table public.list_likes           enable row level security;
alter table public.debates              enable row level security;
alter table public.debate_votes         enable row level security;
alter table public.thread_comments      enable row level security;
alter table public.thread_comment_likes enable row level security;

create policy "read follows"        on public.user_follows for select using (true);
create policy "follow as yourself"  on public.user_follows for insert to authenticated with check (auth.uid() = follower_id);
create policy "unfollow"            on public.user_follows for delete to authenticated using (auth.uid() = follower_id);

create policy "read list likes"     on public.list_likes for select using (true);
create policy "like as yourself"    on public.list_likes for insert to authenticated with check (auth.uid() = user_id);
create policy "unlike"              on public.list_likes for delete to authenticated using (auth.uid() = user_id);

create policy "read debates"        on public.debates for select using (true);
create policy "start a debate"      on public.debates for insert to authenticated with check (auth.uid() = created_by);
create policy "delete own debate"   on public.debates for delete to authenticated using (auth.uid() = created_by);

create policy "read votes"          on public.debate_votes for select using (true);
create policy "vote as yourself"    on public.debate_votes for insert to authenticated with check (auth.uid() = user_id);
create policy "change own vote"     on public.debate_votes for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "remove own vote"     on public.debate_votes for delete to authenticated using (auth.uid() = user_id);

create policy "read comments"       on public.thread_comments for select using (true);
create policy "comment as yourself" on public.thread_comments for insert to authenticated with check (auth.uid() = user_id);
create policy "delete own comment"  on public.thread_comments for delete to authenticated using (auth.uid() = user_id);

create policy "read comment likes"  on public.thread_comment_likes for select using (true);
create policy "like comment"        on public.thread_comment_likes for insert to authenticated with check (auth.uid() = user_id);
create policy "unlike comment"      on public.thread_comment_likes for delete to authenticated using (auth.uid() = user_id);

grant select on public.user_follows, public.list_likes, public.debates, public.debate_votes, public.thread_comments, public.thread_comment_likes to anon, authenticated;
grant insert, delete on public.user_follows, public.list_likes, public.debates, public.debate_votes, public.thread_comments, public.thread_comment_likes to authenticated;
grant update on public.debate_votes to authenticated;

-- 5. One row per rated player / coach / fighter / team with its average and number of ratings (GOAT rankings).
create or replace view public.entity_rating_stats with (security_invoker = true) as
  select entity_type, entity_id, count(*)::int as ratings, avg(rating)::float8 as average
  from public.entity_ratings
  group by entity_type, entity_id;
grant select on public.entity_rating_stats to anon, authenticated;

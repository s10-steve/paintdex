-- v0.18.0 — Saved schemes can no longer overwrite one another.
--
-- Apply THIS on an existing project, not the whole of `../schema.sql`. The
-- Supabase SQL editor runs a pasted script as one transaction, so any statement
-- failing — including ones unrelated to what you are changing — silently rolls
-- back the ones you wanted. v0.12.0 shipped that way.
--
-- Every statement here is idempotent, so re-running it is safe, including part
-- way through.
--
-- Run BEFORE deploying the v0.18.0 code. Its autosave sends
-- `update … where id = $1 and version = $2` and reads `version` back; against a
-- table without the column every save fails, on every scheme, for every
-- signed-in user. The reverse order is harmless: code from before v0.18.0
-- never names the column, and the trigger below still bumps it on that code's
-- writes, so a tab left open across the deploy is detected rather than trusted.

-- ---------------------------------------------------------------------------
-- 1. A revision number, owned by the server.
-- ---------------------------------------------------------------------------
-- Every overwrite bug the visualiser has had was a client writing a scheme it
-- had not seen the latest copy of: a second tab, a second device, a stale cache,
-- a binding borrowed from another tab. Each was fixed where it was found, and
-- the next one turned up somewhere else, because nothing *between* the client
-- and the row checked anything — `update … where id = $1` accepts whatever it
-- is sent.
--
-- So the row now carries `version`, and a content write names the version it
-- was based on (`where id = $1 and version = $2`). A writer that has not seen
-- the latest copy matches no row and is told so, however it got confused. That
-- is the one check every client path has to pass through, which is what makes
-- it the right place for the rule.
--
-- The server bumps it, never the client: the trigger below overwrites whatever
-- `version` an UPDATE carries, so a client cannot claim a revision it doesn't
-- have. It moves only when `data` or `title` changes — publishing, unpublishing
-- and the photo pointer are not content, and bumping on them would make every
-- share click look like an edit from somewhere else.
alter table public.schemes
  add column if not exists version integer not null default 1;

create or replace function public.bump_scheme_version()
  returns trigger
  language plpgsql
  set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.version := 1;
  elsif (new.data, new.title) is distinct from (old.data, old.title) then
    new.version := old.version + 1;
  else
    new.version := old.version;
  end if;
  return new;
end;
$$;

drop trigger if exists schemes_version on public.schemes;
create trigger schemes_version
  before insert or update on public.schemes
  for each row execute function public.bump_scheme_version();

-- ---------------------------------------------------------------------------
-- 2. Revision history — the backstop.
-- ---------------------------------------------------------------------------
-- The version check stops the overwrites we know how to describe. This is for
-- the ones we don't: when a scheme's content changes, the copy it replaced is
-- kept, so a bad write is something to undo rather than something lost.
-- (v0.17.1 lost a published scheme to a cross-tab overwrite, and there was
-- nothing to restore it from.)
--
-- Not every autosave: the visualiser saves a second after each pause in typing,
-- and keeping each one would bury the copy worth having under hundreds that
-- aren't. A revision is kept when
--   - the title changes (one scheme written over another nearly always changes
--     it — that is exactly the overwrite above), or
--   - this scheme has no revision from the last ten minutes, which keeps one
--     copy from before each editing session.
-- The newest 20 per scheme are kept. They go with their scheme when it is
-- deleted.
--
-- No client can read or write the table: RLS is on and there are deliberately
-- no policies, so recovery is a SQL-editor job for now. A restore UI would add
-- a "select own" policy, the way `schemes` has one.
create table if not exists public.scheme_revisions (
  id         bigint generated always as identity primary key,
  scheme_id  uuid not null references public.schemes (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  version    integer not null,
  title      text not null,
  data       jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists scheme_revisions_scheme_idx
  on public.scheme_revisions (scheme_id, created_at desc);
alter table public.scheme_revisions enable row level security;

-- security definer: the table has no policies, so the trigger has to write it
-- as its owner rather than as the user whose save fired it.
create or replace function public.keep_scheme_revision()
  returns trigger
  language plpgsql
  security definer
  set search_path = public
as $$
begin
  if new.version = old.version then
    return null;  -- not a content change (publish, photo, a no-op save)
  end if;
  if new.title is distinct from old.title
     or not exists (
       select 1 from public.scheme_revisions r
       where r.scheme_id = old.id
         and r.created_at > now() - interval '10 minutes'
     ) then
    insert into public.scheme_revisions (scheme_id, user_id, version, title, data)
    values (old.id, old.user_id, old.version, old.title, old.data);
    delete from public.scheme_revisions r
    where r.scheme_id = old.id
      and r.id not in (
        select r2.id from public.scheme_revisions r2
        where r2.scheme_id = old.id
        order by r2.created_at desc, r2.id desc
        limit 20
      );
  end if;
  return null;
end;
$$;

drop trigger if exists schemes_keep_revision on public.schemes;
create trigger schemes_keep_revision
  after update on public.schemes
  for each row execute function public.keep_scheme_revision();

-- ---------------------------------------------------------------------------
-- 3. Record that this ran.
-- ---------------------------------------------------------------------------
-- Last statement, so a file that fails part-way through doesn't claim success.
insert into public.schema_migrations (filename)
values ('0006-v0.18.0-scheme-revisions.sql')
on conflict (filename) do nothing;

-- ---------------------------------------------------------------------------
-- Verify
-- ---------------------------------------------------------------------------
--   -- every existing scheme starts at version 1
--   select min(version), max(version) from public.schemes;   -- 1, 1
--
--   -- a content write bumps it, a non-content write doesn't, and the client can't
--   -- set it. (Pick one of your own schemes' ids.)
--   update public.schemes set title = title || ' ' where id = '<id>';
--   select version from public.schemes where id = '<id>';     -- 2
--   update public.schemes set is_public = is_public where id = '<id>';
--   select version from public.schemes where id = '<id>';     -- still 2
--   update public.schemes set version = 99 where id = '<id>';
--   select version from public.schemes where id = '<id>';     -- still 2
--
--   -- the title change above kept the copy it replaced
--   select version, title from public.scheme_revisions
--   where scheme_id = '<id>' order by created_at desc;        -- 1, '<old title>'
--   update public.schemes set title = rtrim(title) where id = '<id>';
--
--   -- and nothing about either is readable by a client
--   set local role authenticated;
--   select count(*) from public.scheme_revisions;             -- 0
--
--   -- to restore a scheme from its history (as the SQL editor's owner):
--   --   update public.schemes s set data = r.data, title = r.title
--   --   from public.scheme_revisions r
--   --   where r.id = <revision id> and s.id = r.scheme_id;
--
--   -- and everything in supabase/migrations/ is now accounted for
--   select filename from public.schema_migrations order by filename;

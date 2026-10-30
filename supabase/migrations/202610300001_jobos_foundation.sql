-- JobOS V1 foundation. Run once against the intended Supabase project.
-- Transactional: any failure rolls back the complete schema change.
begin;

create type public.application_status as enum
  ('draft', 'applied', 'screening', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn');

-- Shared catalog: signed-in users can read; only trusted backend writers can modify.
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  website text,
  logo_url text,
  career_url text,
  industry text,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.job_sources (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  provider text not null,
  board_key text not null,
  career_url text,
  enabled boolean not null default true,
  last_checked_at timestamptz,
  last_success_at timestamptz,
  last_error text,
  unique (provider, board_key)
);
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  title text not null check (length(trim(title)) > 0),
  location text not null,
  country_code text not null default 'CA' check (length(country_code) = 2),
  province text,
  category text,
  workplace text not null default 'unknown' check (workplace in ('remote', 'hybrid', 'onsite', 'unknown')),
  employment_type text not null check (employment_type in ('internship', 'co-op', 'full-time', 'part-time', 'contract', 'unknown')),
  description text not null default '',
  apply_url text not null check (apply_url ~ '^https?://'),
  fingerprint text unique,
  posted_at timestamptz,
  ingested_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  deadline_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default true
);
create table public.job_source_records (
  source_id uuid not null references public.job_sources(id),
  external_id text not null,
  job_id uuid not null references public.jobs(id),
  source_url text,
  last_seen_at timestamptz not null default now(),
  primary key (source_id, external_id)
);

-- Personal records are always scoped to auth.uid().
create table public.user_job_states (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id),
  viewed_at timestamptz,
  ignored_at timestamptz,
  primary key (user_id, job_id)
);
create table public.saved_jobs (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id),
  saved_at timestamptz not null default now(),
  primary key (user_id, job_id)
);
create table public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  color text not null default '#13766b',
  created_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, name)
);
create table public.folder_jobs (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  folder_id uuid not null,
  job_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, folder_id, job_id),
  foreign key (user_id, folder_id) references public.folders(user_id, id) on delete cascade,
  foreign key (user_id, job_id) references public.saved_jobs(user_id, job_id) on delete cascade
);
create table public.resume_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  storage_path text not null unique,
  version integer not null check (version > 0),
  created_at timestamptz not null default now(),
  unique (user_id, id),
  check (split_part(storage_path, '/', 1) = user_id::text)
);
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id),
  resume_version_id uuid,
  status public.application_status not null default 'draft',
  applied_at timestamptz,
  source text not null default 'manual',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, job_id),
  foreign key (user_id, resume_version_id) references public.resume_versions(user_id, id),
  check (status = 'draft' or applied_at is not null)
);
create table public.application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('created', 'status_changed', 'note_added', 'resume_changed')),
  from_status public.application_status,
  to_status public.application_status,
  resume_version_id uuid,
  note text,
  source text not null default 'manual',
  occurred_at timestamptz not null default now(),
  foreign key (user_id, application_id) references public.applications(user_id, id) on delete cascade,
  foreign key (user_id, resume_version_id) references public.resume_versions(user_id, id)
);
create table public.user_preferences (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  target_term text not null default 'Winter 2027',
  country_code text not null default 'CA',
  timezone text not null default 'America/Toronto'
);
create table public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  filters jsonb not null default '{}'::jsonb check (jsonb_typeof(filters) = 'object'),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create index jobs_feed_idx on public.jobs (country_code, is_active, posted_at desc);
create index jobs_company_idx on public.jobs (company_id);
create index job_sources_company_idx on public.job_sources (company_id);
create index job_source_records_job_idx on public.job_source_records (job_id);
create index applications_status_idx on public.applications (user_id, status);
create index applications_applied_idx on public.applications (user_id, applied_at desc);
create index application_events_history_idx on public.application_events (user_id, application_id, occurred_at);

-- Status, timestamp, and history are written by the same database transaction.
create function public.prepare_application() returns trigger
language plpgsql set search_path = '' as $$
begin
  if TG_OP = 'UPDATE' then
    if new.user_id is distinct from old.user_id or new.id is distinct from old.id
       or new.job_id is distinct from old.job_id then
      raise exception 'Application identity cannot be changed';
    end if;
    new.created_at := old.created_at;
    -- Preserve the first recorded application timestamp.
    if old.applied_at is not null then new.applied_at := old.applied_at; end if;
  end if;
  if new.status <> 'draft' and new.applied_at is null then new.applied_at := now(); end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger prepare_application before insert or update on public.applications
for each row execute function public.prepare_application();

-- The function owner can insert history, but clients cannot fabricate/edit events.
create function public.record_application_events() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if TG_OP = 'INSERT' then
    insert into public.application_events(application_id,user_id,type,to_status,resume_version_id,note,source)
    values(new.id,new.user_id,'created',new.status,new.resume_version_id,new.notes,new.source);
  else
    if new.status is distinct from old.status then
      insert into public.application_events(application_id,user_id,type,from_status,to_status,source)
      values(new.id,new.user_id,'status_changed',old.status,new.status,new.source);
    end if;
    if new.notes is distinct from old.notes then
      insert into public.application_events(application_id,user_id,type,note,source)
      values(new.id,new.user_id,'note_added',new.notes,new.source);
    end if;
    if new.resume_version_id is distinct from old.resume_version_id then
      insert into public.application_events(application_id,user_id,type,resume_version_id,source)
      values(new.id,new.user_id,'resume_changed',new.resume_version_id,new.source);
    end if;
  end if;
  return new;
end;
$$;
create trigger record_application_events after insert or update on public.applications
for each row execute function public.record_application_events();
revoke all on function public.prepare_application() from public, anon, authenticated;
revoke all on function public.record_application_events() from public, anon, authenticated;

-- Explicit grants avoid relying on project-specific default privileges.
do $$
declare t text;
begin
  foreach t in array array['companies','job_sources','jobs','job_source_records'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('grant all on public.%I to service_role',t);
    execute format('create policy catalog_read on public.%I for select to authenticated using (true)',t);
  end loop;
  foreach t in array array['user_job_states','saved_jobs','folders','folder_jobs','resume_versions','applications','user_preferences','saved_searches'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select, insert, update, delete on public.%I to authenticated',t);
    execute format('grant all on public.%I to service_role',t);
    execute format('create policy owner_access on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',t);
  end loop;
end;
$$;
alter table public.application_events enable row level security;
revoke all on public.application_events from public, anon, authenticated;
grant select on public.application_events to authenticated;
grant all on public.application_events to service_role;
create policy owner_history on public.application_events for select to authenticated
using ((select auth.uid()) = user_id);

-- Resume files remain private; uploads use <user UUID>/<unique filename>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes','resumes',false,10485760,array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
create policy resume_owner_read on storage.objects for select to authenticated
using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy resume_owner_insert on storage.objects for insert to authenticated
with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Files are immutable to preserve the exact version used for each application.
-- Deletion/retention is handled by a future trusted backend operation.
commit;

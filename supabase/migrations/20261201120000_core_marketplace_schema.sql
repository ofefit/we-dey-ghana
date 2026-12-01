-- Migration: core marketplace schema (Phase 1)
-- Synthetic data only during closed development.
-- Every table has row-level security enabled. Admin and agent writes go through
-- the service role on the server; these policies protect direct client access.

-- ---------------------------------------------------------------------------
-- Types and helpers
-- ---------------------------------------------------------------------------

create type public.user_role as enum ('talent', 'client', 'admin');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Security definer avoids recursive policy checks against profiles.
create or replace function public.is_admin()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
end;
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'talent',
  full_name text not null default '' check (char_length(full_name) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.talent_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  headline text check (char_length(headline) <= 150),
  bio text check (char_length(bio) <= 3000),
  availability text check (availability in ('full_time', 'part_time', 'contract')),
  hourly_rate_usd numeric(10, 2) check (hourly_rate_usd >= 0),
  status text not null default 'draft'
    check (status in ('draft', 'pending_review', 'approved', 'rejected', 'suspended')),
  approved_by uuid references public.profiles (id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index talent_profiles_status_idx on public.talent_profiles (status);

create table public.skills (
  id integer generated always as identity primary key,
  name text not null unique check (char_length(name) between 1 and 80)
);

create table public.talent_skills (
  talent_id uuid not null references public.talent_profiles (id) on delete cascade,
  skill_id integer not null references public.skills (id) on delete cascade,
  primary key (talent_id, skill_id)
);
create index talent_skills_skill_idx on public.talent_skills (skill_id);

create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  talent_id uuid not null references public.talent_profiles (id) on delete cascade,
  storage_path text not null unique check (char_length(storage_path) <= 500),
  mime_type text not null check (
    mime_type in (
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    )
  ),
  size_bytes integer not null check (size_bytes between 1 and 5242880),
  uploaded_at timestamptz not null default now()
);
create index resumes_talent_idx on public.resumes (talent_id);

create table public.client_organizations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  country text check (char_length(country) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index client_organizations_owner_idx on public.client_organizations (owner_id);

create table public.job_posts (
  id uuid primary key default gen_random_uuid(),
  client_org_id uuid not null references public.client_organizations (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 150),
  description text not null check (char_length(description) between 1 and 10000),
  status text not null default 'draft'
    check (status in ('draft', 'pending_review', 'open', 'closed', 'removed')),
  listing_fee_usd numeric(10, 2) not null default 0 check (listing_fee_usd >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index job_posts_org_idx on public.job_posts (client_org_id);
create index job_posts_status_idx on public.job_posts (status);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  job_post_id uuid not null references public.job_posts (id) on delete cascade,
  talent_id uuid not null references public.talent_profiles (id) on delete cascade,
  status text not null default 'applied'
    check (status in ('applied', 'shortlisted', 'rejected', 'withdrawn', 'hired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_post_id, talent_id)
);
create index applications_talent_idx on public.applications (talent_id);

create table public.escalations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (char_length(kind) between 1 and 60),
  subject_type text check (char_length(subject_type) <= 60),
  subject_id uuid,
  summary text not null check (char_length(summary) between 1 and 2000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id)
);
create index escalations_status_idx on public.escalations (status);

-- Append-only audit log of agent and admin actions.
create table public.agent_actions (
  id bigint generated always as identity primary key,
  agent text not null check (char_length(agent) between 1 and 60),
  action text not null check (char_length(action) between 1 and 120),
  subject_type text check (char_length(subject_type) <= 60),
  subject_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index agent_actions_subject_idx on public.agent_actions (subject_type, subject_id);
create index agent_actions_created_idx on public.agent_actions (created_at);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger talent_profiles_set_updated_at
  before update on public.talent_profiles
  for each row execute function public.set_updated_at();

create trigger client_organizations_set_updated_at
  before update on public.client_organizations
  for each row execute function public.set_updated_at();

create trigger job_posts_set_updated_at
  before update on public.job_posts
  for each row execute function public.set_updated_at();

create trigger applications_set_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

-- Editing an approved talent profile's public content sends it back for review.
create or replace function public.require_review_on_edit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'approved'
     and (new.headline, new.bio, new.availability, new.hourly_rate_usd)
         is distinct from (old.headline, old.bio, old.availability, old.hourly_rate_usd)
  then
    new.status := 'pending_review';
    new.approved_by := null;
    new.approved_at := null;
  end if;
  return new;
end;
$$;

create trigger talent_profiles_require_review
  before update on public.talent_profiles
  for each row execute function public.require_review_on_edit();

-- Audit rows cannot be altered or removed by any role.
create or replace function public.forbid_audit_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'agent_actions is append-only';
end;
$$;

create trigger agent_actions_append_only
  before update or delete on public.agent_actions
  for each row execute function public.forbid_audit_changes();

-- Creates a profile for every new auth user. Only talent and client can be
-- chosen at sign-up; admin must be granted manually.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text := new.raw_user_meta_data ->> 'role';
begin
  insert into public.profiles (id, role, full_name)
  values (
    new.id,
    case when requested_role = 'client' then 'client'::public.user_role
         else 'talent'::public.user_role end,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 200)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.talent_profiles enable row level security;
alter table public.skills enable row level security;
alter table public.talent_skills enable row level security;
alter table public.resumes enable row level security;
alter table public.client_organizations enable row level security;
alter table public.job_posts enable row level security;
alter table public.applications enable row level security;
alter table public.escalations enable row level security;
alter table public.agent_actions enable row level security;

-- profiles: users see and rename themselves; role and admin fields are not writable.
create policy profiles_select on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id or public.is_admin());

create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

-- talent_profiles: approved profiles are public to signed-in users. Owners
-- edit content fields only; status and review fields are set by admin or agents.
create policy talent_profiles_select on public.talent_profiles
  for select to authenticated
  using (status = 'approved' or user_id = (select auth.uid()) or public.is_admin());

create policy talent_profiles_insert_own on public.talent_profiles
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy talent_profiles_update_own on public.talent_profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke insert, update on public.talent_profiles from authenticated;
grant insert (user_id, headline, bio, availability, hourly_rate_usd) on public.talent_profiles to authenticated;
grant update (headline, bio, availability, hourly_rate_usd) on public.talent_profiles to authenticated;

-- skills: readable by signed-in users; maintained by admin only.
create policy skills_select on public.skills
  for select to authenticated
  using (true);

-- talent_skills: visible with the talent profile; owners manage their own.
create policy talent_skills_select on public.talent_skills
  for select to authenticated
  using (
    exists (
      select 1 from public.talent_profiles t
      where t.id = talent_skills.talent_id
        and (t.status = 'approved' or t.user_id = (select auth.uid()) or public.is_admin())
    )
  );

create policy talent_skills_insert_own on public.talent_skills
  for insert to authenticated
  with check (
    exists (
      select 1 from public.talent_profiles t
      where t.id = talent_skills.talent_id and t.user_id = (select auth.uid())
    )
  );

create policy talent_skills_delete_own on public.talent_skills
  for delete to authenticated
  using (
    exists (
      select 1 from public.talent_profiles t
      where t.id = talent_skills.talent_id and t.user_id = (select auth.uid())
    )
  );

-- resumes: private to the talent and admin. Files live in a private bucket.
create policy resumes_select on public.resumes
  for select to authenticated
  using (
    exists (
      select 1 from public.talent_profiles t
      where t.id = resumes.talent_id
        and (t.user_id = (select auth.uid()) or public.is_admin())
    )
  );

create policy resumes_insert_own on public.resumes
  for insert to authenticated
  with check (
    exists (
      select 1 from public.talent_profiles t
      where t.id = resumes.talent_id and t.user_id = (select auth.uid())
    )
  );

create policy resumes_delete_own on public.resumes
  for delete to authenticated
  using (
    exists (
      select 1 from public.talent_profiles t
      where t.id = resumes.talent_id and t.user_id = (select auth.uid())
    )
  );

-- client_organizations: owners manage their own organisation.
create policy client_organizations_select on public.client_organizations
  for select to authenticated
  using (owner_id = (select auth.uid()) or public.is_admin());

create policy client_organizations_insert_own on public.client_organizations
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy client_organizations_update_own on public.client_organizations
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

revoke insert, update on public.client_organizations from authenticated;
grant insert (owner_id, name, country) on public.client_organizations to authenticated;
grant update (name, country) on public.client_organizations to authenticated;

-- job_posts: open posts are public. Owners draft and edit their own posts until
-- submitted; fees and status changes happen server-side only.
create policy job_posts_select on public.job_posts
  for select to authenticated
  using (
    status = 'open'
    or public.is_admin()
    or exists (
      select 1 from public.client_organizations o
      where o.id = job_posts.client_org_id and o.owner_id = (select auth.uid())
    )
  );

create policy job_posts_insert_own on public.job_posts
  for insert to authenticated
  with check (
    exists (
      select 1 from public.client_organizations o
      where o.id = job_posts.client_org_id and o.owner_id = (select auth.uid())
    )
  );

create policy job_posts_update_own on public.job_posts
  for update to authenticated
  using (
    status in ('draft', 'pending_review')
    and exists (
      select 1 from public.client_organizations o
      where o.id = job_posts.client_org_id and o.owner_id = (select auth.uid())
    )
  )
  with check (
    status in ('draft', 'pending_review')
    and exists (
      select 1 from public.client_organizations o
      where o.id = job_posts.client_org_id and o.owner_id = (select auth.uid())
    )
  );

revoke insert, update on public.job_posts from authenticated;
grant insert (client_org_id, title, description) on public.job_posts to authenticated;
grant update (title, description) on public.job_posts to authenticated;

-- applications: talent see their own, clients see applications to their posts.
-- Talent can only apply to open posts, and only once approved.
create policy applications_select on public.applications
  for select to authenticated
  using (
    exists (
      select 1 from public.talent_profiles t
      where t.id = applications.talent_id and t.user_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.job_posts j
      join public.client_organizations o on o.id = j.client_org_id
      where j.id = applications.job_post_id and o.owner_id = (select auth.uid())
    )
    or public.is_admin()
  );

create policy applications_insert_own on public.applications
  for insert to authenticated
  with check (
    exists (
      select 1 from public.talent_profiles t
      where t.id = applications.talent_id
        and t.user_id = (select auth.uid())
        and t.status = 'approved'
    )
    and exists (
      select 1 from public.job_posts j
      where j.id = applications.job_post_id and j.status = 'open'
    )
  );

create policy applications_withdraw_own on public.applications
  for update to authenticated
  using (
    status in ('applied', 'shortlisted')
    and exists (
      select 1 from public.talent_profiles t
      where t.id = applications.talent_id and t.user_id = (select auth.uid())
    )
  )
  with check (
    status = 'withdrawn'
    and exists (
      select 1 from public.talent_profiles t
      where t.id = applications.talent_id and t.user_id = (select auth.uid())
    )
  );

revoke insert, update on public.applications from authenticated;
grant insert (job_post_id, talent_id) on public.applications to authenticated;
grant update (status) on public.applications to authenticated;

-- escalations and agent_actions: admin read only. Writes happen server-side.
create policy escalations_select_admin on public.escalations
  for select to authenticated
  using (public.is_admin());

create policy agent_actions_select_admin on public.agent_actions
  for select to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Seed data: generic skill categories (not personal data)
-- ---------------------------------------------------------------------------

insert into public.skills (name) values
  ('Virtual Assistance'),
  ('Customer Support'),
  ('Data Entry'),
  ('Bookkeeping'),
  ('Graphic Design'),
  ('Web Development'),
  ('Content Writing'),
  ('Digital Marketing'),
  ('Sales Development'),
  ('Translation')
on conflict (name) do nothing;

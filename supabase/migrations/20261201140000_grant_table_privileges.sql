-- Migration: explicit table privileges for signed-in users.
-- Row-level security filters which rows are visible or writable. These grants
-- allow the operations at all; without them every query fails with
-- "permission denied" before RLS is even checked. Anonymous users get nothing.

grant select on public.profiles to authenticated;
grant select on public.talent_profiles to authenticated;
grant select on public.skills to authenticated;

grant select, insert, delete on public.talent_skills to authenticated;

grant select on public.resumes to authenticated;
grant insert (talent_id, storage_path, mime_type, size_bytes) on public.resumes to authenticated;
grant delete on public.resumes to authenticated;

grant select on public.client_organizations to authenticated;
grant select on public.job_posts to authenticated;
grant select on public.applications to authenticated;
grant select on public.escalations to authenticated;
grant select on public.agent_actions to authenticated;

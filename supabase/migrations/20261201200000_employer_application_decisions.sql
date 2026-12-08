-- Employers move applications to the next step for roles they own.
-- Talent can already apply to open roles and withdraw their own applications
-- (see the core schema). This lets the employer shortlist, reject, or hire.
-- The status column grant already exists, so only the policy is added.

create policy applications_update_owner_decision on public.applications
  for update to authenticated
  using (
    status in ('applied', 'shortlisted')
    and exists (
      select 1
      from public.job_posts j
      join public.client_organizations o on o.id = j.client_org_id
      where j.id = applications.job_post_id and o.owner_id = (select auth.uid())
    )
  )
  with check (
    status in ('shortlisted', 'rejected', 'hired')
    and exists (
      select 1
      from public.job_posts j
      join public.client_organizations o on o.id = j.client_org_id
      where j.id = applications.job_post_id and o.owner_id = (select auth.uid())
    )
  );

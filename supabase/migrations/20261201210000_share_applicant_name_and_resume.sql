-- Employers see an applicant's name and resume only after shortlisting or hiring
-- them for one of their roles. Before that, they see the profile summary only.
-- Each rule checks the application status and the employer's ownership of the role.

create policy profiles_select_shortlisted_applicant on public.profiles
  for select to authenticated
  using (
    exists (
      select 1
      from public.talent_profiles tp
      join public.applications a on a.talent_id = tp.id
      join public.job_posts j on j.id = a.job_post_id
      join public.client_organizations o on o.id = j.client_org_id
      where tp.user_id = profiles.id
        and a.status in ('shortlisted', 'hired')
        and o.owner_id = (select auth.uid())
    )
  );

create policy resumes_select_shortlisted_applicant on public.resumes
  for select to authenticated
  using (
    exists (
      select 1
      from public.applications a
      join public.job_posts j on j.id = a.job_post_id
      join public.client_organizations o on o.id = j.client_org_id
      where a.talent_id = resumes.talent_id
        and a.status in ('shortlisted', 'hired')
        and o.owner_id = (select auth.uid())
    )
  );

-- The file itself: allowed when the resume row is visible to this user (the
-- resumes policy above applies inside this check).
create policy resumes_objects_select_shortlisted_applicant on storage.objects
  for select to authenticated
  using (
    bucket_id = 'resumes'
    and exists (
      select 1
      from public.resumes r
      where r.storage_path = name
    )
  );

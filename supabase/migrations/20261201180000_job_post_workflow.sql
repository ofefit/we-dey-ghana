-- Job post workflow.
-- Employers edit their own draft roles and submit them with submit_job_post().
-- Admins approve or send back submitted roles with review_job_post().
-- Owners cannot change status directly (column grants), so both functions
-- run as the function owner and check the caller first.

-- Employer submits a draft (or re-submits a role already in review).
-- Returns the resulting status, or 'unavailable' if the caller does not own
-- the role or the role is open, closed, or removed.
create or replace function public.submit_job_post(p_job_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  resulting_status text;
begin
  update public.job_posts j
     set status = 'pending_review'
   where j.id = p_job_id
     and j.status in ('draft', 'pending_review')
     and exists (
       select 1
         from public.client_organizations o
        where o.id = j.client_org_id
          and o.owner_id = (select auth.uid())
     )
  returning j.status into resulting_status;

  return coalesce(resulting_status, 'unavailable');
end;
$$;

-- Admin approves a submitted role (it goes open) or sends it back to draft so
-- the employer can change it. Returns the resulting status, or 'not_pending'.
create or replace function public.review_job_post(
  p_job_id uuid,
  p_decision text,
  p_reason text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  reason_text text := nullif(btrim(coalesce(p_reason, '')), '');
  resulting_status text;
begin
  if not public.is_admin() then
    raise exception 'Only admins can review job posts.' using errcode = '42501';
  end if;

  if p_decision not in ('approve', 'reject') then
    raise exception 'Decision must be approve or reject.' using errcode = '22023';
  end if;

  if reason_text is not null and char_length(reason_text) > 500 then
    raise exception 'Reason must be 500 characters or fewer.' using errcode = '22001';
  end if;

  update public.job_posts
     set status = case when p_decision = 'approve' then 'open' else 'draft' end
   where id = p_job_id
     and status = 'pending_review'
  returning status into resulting_status;

  if resulting_status is null then
    return 'not_pending';
  end if;

  insert into public.agent_actions (agent, action, subject_type, subject_id, details)
  values (
    'admin',
    'job_post.' || p_decision,
    'job_post',
    p_job_id,
    jsonb_build_object('reason', reason_text)
  );

  return resulting_status;
end;
$$;

revoke execute on function public.submit_job_post(uuid) from public, anon;
grant execute on function public.submit_job_post(uuid) to authenticated;

revoke execute on function public.review_job_post(uuid, text, text) from public, anon;
grant execute on function public.review_job_post(uuid, text, text) to authenticated;

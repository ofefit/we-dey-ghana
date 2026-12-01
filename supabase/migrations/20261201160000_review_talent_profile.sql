-- Admin review of talent profiles.
-- Owners and agents cannot change talent status directly (column grants), so
-- admins use this function. It moves a profile from pending_review to approved
-- or rejected, records who decided and when, and writes an audit row.
-- It returns the resulting status, or 'not_pending' if the profile is not
-- waiting for review (or does not exist).

create or replace function public.review_talent_profile(
  p_talent_id uuid,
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
    raise exception 'Only admins can review talent profiles.' using errcode = '42501';
  end if;

  if p_decision not in ('approve', 'reject') then
    raise exception 'Decision must be approve or reject.' using errcode = '22023';
  end if;

  if reason_text is not null and char_length(reason_text) > 500 then
    raise exception 'Reason must be 500 characters or fewer.' using errcode = '22001';
  end if;

  update public.talent_profiles
     set status = case when p_decision = 'approve' then 'approved' else 'rejected' end,
         approved_by = case when p_decision = 'approve' then (select auth.uid()) else null end,
         approved_at = case when p_decision = 'approve' then now() else null end
   where id = p_talent_id
     and status = 'pending_review'
  returning status into resulting_status;

  if resulting_status is null then
    return 'not_pending';
  end if;

  insert into public.agent_actions (agent, action, subject_type, subject_id, details)
  values (
    'admin',
    'talent_profile.' || p_decision,
    'talent_profile',
    p_talent_id,
    jsonb_build_object('reason', reason_text)
  );

  return resulting_status;
end;
$$;

revoke execute on function public.review_talent_profile(uuid, text, text) from public, anon;
grant execute on function public.review_talent_profile(uuid, text, text) to authenticated;

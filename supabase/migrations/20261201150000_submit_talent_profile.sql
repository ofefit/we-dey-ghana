-- Migration: let a talent submit their own profile for review.
-- Owners cannot write the status column directly (column grants), so this
-- function moves only the caller's own profile from draft or rejected to
-- pending_review. It returns the resulting status, or 'none' if there is no profile.

create or replace function public.submit_talent_profile()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  resulting_status text;
begin
  if caller is null then
    raise exception 'not signed in';
  end if;

  update public.talent_profiles
     set status = 'pending_review'
   where user_id = caller
     and status in ('draft', 'rejected');

  select status into resulting_status
    from public.talent_profiles
   where user_id = caller;

  return coalesce(resulting_status, 'none');
end;
$$;

revoke execute on function public.submit_talent_profile() from public, anon;
grant execute on function public.submit_talent_profile() to authenticated;

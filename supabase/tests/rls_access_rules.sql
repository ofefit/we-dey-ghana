-- Access-rule test for the core marketplace schema.
-- Run in the Supabase SQL Editor (or via the CLI) against a development project.
-- Uses synthetic accounts only. The whole block raises an exception at the end
-- by design, which rolls back all fixtures. A passing run ends with
-- "RLS TEST PASSED". A failing run lists which checks failed.

do $test$
declare
  a uuid := '00000000-0000-4000-8000-00000000000a';
  b uuid := '00000000-0000-4000-8000-00000000000b';
  c uuid := '00000000-0000-4000-8000-00000000000c';
  d uuid := '00000000-0000-4000-8000-00000000000d';
  ta uuid; tb uuid; org uuid; post_open uuid; post_draft uuid;
  n int;
  failures text := '';
begin
  insert into auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
    (a, 'authenticated', 'authenticated', 'talent-a@test.invalid', '{"role":"talent","full_name":"Synthetic Talent A"}', now(), now()),
    (b, 'authenticated', 'authenticated', 'talent-b@test.invalid', '{"role":"talent","full_name":"Synthetic Talent B"}', now(), now()),
    (c, 'authenticated', 'authenticated', 'client-c@test.invalid', '{"role":"client","full_name":"Synthetic Client C"}', now(), now()),
    (d, 'authenticated', 'authenticated', 'admin-d@test.invalid', '{"full_name":"Synthetic Admin D"}', now(), now());

  update public.profiles set role = 'admin' where id = d;

  insert into public.talent_profiles (user_id, headline, status) values (a, 'Synthetic A', 'approved') returning id into ta;
  insert into public.talent_profiles (user_id, headline, status) values (b, 'Synthetic B', 'draft') returning id into tb;
  insert into public.client_organizations (owner_id, name) values (c, 'Synthetic Org C') returning id into org;
  insert into public.job_posts (client_org_id, title, description, status)
    values (org, 'Open role', 'Synthetic open role', 'open') returning id into post_open;
  insert into public.job_posts (client_org_id, title, description, status)
    values (org, 'Draft role', 'Synthetic draft role', 'draft') returning id into post_draft;
  insert into public.escalations (kind, summary) values ('test', 'Synthetic escalation');

  -- ---- Talent A ----
  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.profiles;
  if n <> 1 then failures := failures || 'A sees more than own profile; '; end if;

  select count(*) into n from public.talent_profiles where user_id = b;
  if n <> 0 then failures := failures || 'A sees B draft profile; '; end if;

  begin
    update public.talent_profiles set status = 'suspended' where user_id = a;
    failures := failures || 'A changed own status; ';
  exception when others then null;
  end;

  begin
    insert into public.resumes (talent_id, storage_path, mime_type, size_bytes)
      values (tb, 'x/y.pdf', 'application/pdf', 100);
    failures := failures || 'A inserted resume for B; ';
  exception when others then null;
  end;

  select count(*) into n from public.job_posts;
  if n <> 1 then failures := failures || 'A sees non-open posts (expected 1 open only); '; end if;

  begin
    insert into public.applications (job_post_id, talent_id) values (post_draft, ta);
    failures := failures || 'A applied to draft post; ';
  exception when others then null;
  end;

  insert into public.applications (job_post_id, talent_id) values (post_open, ta);
  select count(*) into n from public.applications;
  if n <> 1 then failures := failures || 'A cannot see own application; '; end if;

  select count(*) into n from public.escalations;
  if n <> 0 then failures := failures || 'A sees escalations; '; end if;

  begin
    insert into storage.objects (bucket_id, name) values ('resumes', b::text || '/resume.pdf');
    failures := failures || 'A uploaded into B folder; ';
  exception when others then null;
  end;

  insert into storage.objects (bucket_id, name) values ('resumes', a::text || '/resume.pdf');

  reset role;

  -- ---- Talent B ----
  perform set_config('request.jwt.claims', json_build_object('sub', b::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.talent_profiles where user_id = b;
  if n <> 1 then failures := failures || 'B cannot see own draft profile; '; end if;

  select count(*) into n from public.job_posts;
  if n <> 1 then failures := failures || 'B sees non-open posts; '; end if;

  select count(*) into n from public.applications;
  if n <> 0 then failures := failures || 'B sees A application; '; end if;

  begin
    insert into public.applications (job_post_id, talent_id) values (post_open, ta);
    failures := failures || 'B applied using A profile; ';
  exception when others then null;
  end;

  begin
    insert into storage.objects (bucket_id, name) values ('resumes', a::text || '/intruder.pdf');
    failures := failures || 'B uploaded into A folder; ';
  exception when others then null;
  end;

  reset role;

  -- ---- Client C ----
  perform set_config('request.jwt.claims', json_build_object('sub', c::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.client_organizations;
  if n <> 1 then failures := failures || 'C does not see own org; '; end if;

  select count(*) into n from public.job_posts;
  if n <> 2 then failures := failures || 'C does not see own open and draft posts; '; end if;

  select count(*) into n from public.applications;
  if n <> 1 then failures := failures || 'C does not see application to own post; '; end if;

  begin
    update public.job_posts set listing_fee_usd = 0 where id = post_open;
    failures := failures || 'C changed listing fee; ';
  exception when others then null;
  end;

  reset role;

  -- ---- Admin D ----
  perform set_config('request.jwt.claims', json_build_object('sub', d::text, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.escalations;
  if n < 1 then failures := failures || 'Admin cannot see escalations; '; end if;

  select count(*) into n from public.talent_profiles;
  if n < 2 then failures := failures || 'Admin cannot see all talent profiles; '; end if;

  reset role;

  -- ---- Behaviour checks ----
  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.talent_profiles set bio = 'Synthetic bio change' where id = ta;
  reset role;

  select count(*) into n from public.talent_profiles where id = ta and status = 'pending_review';
  if n <> 1 then failures := failures || 'Approved profile edit did not return to review; '; end if;

  insert into public.agent_actions (agent, action) values ('test', 'synthetic action');
  begin
    update public.agent_actions set action = 'tampered' where agent = 'test';
    failures := failures || 'Audit row was updated; ';
  exception when others then null;
  end;
  begin
    delete from public.agent_actions where agent = 'test';
    failures := failures || 'Audit row was deleted; ';
  exception when others then null;
  end;

  if failures = '' then
    raise exception 'RLS TEST PASSED: all checks OK. Synthetic fixtures rolled back.';
  else
    raise exception 'RLS TEST FAILED: %. Synthetic fixtures rolled back.', failures;
  end if;
end;
$test$;

-- Job post details that candidates need before applying.
-- Location is a Ghana region (or remote from anywhere), with an optional city or
-- district. Pay is an hourly range in USD (other currencies come later). Work types can combine full time,
-- part time, and contract. Education is an optional minimum level.

alter table public.job_posts
  add column location_type text not null default 'region'
    check (location_type in ('region', 'remote')),
  add column region text
    check (region in (
      'Greater Accra', 'Ashanti', 'Western', 'Western North', 'Central', 'Eastern',
      'Volta', 'Oti', 'Northern', 'Savannah', 'North East', 'Upper East', 'Upper West',
      'Bono', 'Bono East', 'Ahafo'
    )),
  add column city text check (char_length(city) <= 100),
  add column pay_min_hourly numeric(10, 2) check (pay_min_hourly >= 0),
  add column pay_max_hourly numeric(10, 2) check (pay_max_hourly >= 0),
  add column pay_currency text check (pay_currency in ('USD')),
  add column work_types text[] not null default '{}'
    check (work_types <@ array['full_time', 'part_time', 'contract']::text[]),
  add column min_education text
    check (min_education in ('secondary', 'diploma', 'degree', 'postgraduate'));

-- Roles created before this change have no location, so mark them remote.
-- They are test drafts only.
update public.job_posts set location_type = 'remote';

alter table public.job_posts
  add constraint job_posts_location_consistent check (
    (location_type = 'remote' and region is null and city is null)
    or (location_type = 'region' and region is not null)
  ),
  add constraint job_posts_pay_range check (
    pay_min_hourly is null or pay_max_hourly is null or pay_min_hourly <= pay_max_hourly
  );

-- Employers can set these while the role is a draft or in review, like title and description.
revoke insert, update on public.job_posts from authenticated;
grant insert (
  client_org_id, title, description, location_type, region, city,
  pay_min_hourly, pay_max_hourly, pay_currency, work_types, min_education
) on public.job_posts to authenticated;
grant update (
  title, description, location_type, region, city,
  pay_min_hourly, pay_max_hourly, pay_currency, work_types, min_education
) on public.job_posts to authenticated;

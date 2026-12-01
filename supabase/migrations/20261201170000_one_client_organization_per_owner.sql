-- Each client account has one organisation. The unique index also stops two
-- simultaneous saves from creating duplicates.
create unique index client_organizations_one_per_owner
  on public.client_organizations (owner_id);

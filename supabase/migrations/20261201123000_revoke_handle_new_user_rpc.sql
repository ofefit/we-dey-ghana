-- Migration: stop handle_new_user() being callable through the API.
-- The function is a sign-up trigger; it must not be invoked directly via /rest/v1/rpc.
-- Triggers fire without needing EXECUTE rights for the calling role, so this does not
-- affect sign-up.

revoke execute on function public.handle_new_user() from public, anon, authenticated;

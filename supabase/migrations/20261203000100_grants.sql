-- New Supabase projects no longer grant table privileges automatically: give the server role explicit access.
grant usage on schema public to service_role, authenticated;
grant select, insert, update, delete on public.rooms to service_role;
grant select, insert, update, delete on public.views to service_role;
grant select on public.views to authenticated;

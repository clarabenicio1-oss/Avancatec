-- Fecha a execução direta (via /rest/v1/rpc) das funções de gatilho e de apoio.
-- O privilégio padrão PUBLIC do Postgres continuava valendo mesmo após revogar de anon/authenticated.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_user_email_change() from public, anon, authenticated;
revoke all on function public.protect_profile_columns() from public, anon, authenticated;
revoke all on function public.opp_before_write() from public, anon, authenticated;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.profile_completed(public.profiles) from public, anon;
grant execute on function public.profile_completed(public.profiles) to authenticated;
alter default privileges in schema public revoke execute on functions from public, anon;

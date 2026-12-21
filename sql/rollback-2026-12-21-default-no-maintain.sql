-- Rollback of sql/2026-12-21-default-no-maintain.sql: new tables in public and the three 22.11 tables again give
-- MAINTAIN to authenticated.
alter default privileges for role postgres in schema public grant maintain on tables to authenticated;
grant maintain on public.products, public.product_shares, public.service_shares to authenticated;

-- 21.12.2026: authenticated no longer has MAINTAIN (VACUUM / ANALYZE / REINDEX / CLUSTER / REFRESH / LOCK) in public.
-- 1) The default privileges of postgres in public still gave it to every new table (since 16.11: SELECT, INSERT,
--    UPDATE, DELETE, MAINTAIN). 2) The three tables made after 2026-11-least-privilege.sql (22.11: products,
--    product_shares, service_shares) had it on the live base. anon has no default table rights already.
-- Rollback: sql/rollback-2026-12-21-default-no-maintain.sql. Check: tests/t/99-1221-default-no-maintain.js, 90-sql.
alter default privileges for role postgres in schema public revoke maintain on tables from authenticated;
revoke maintain on public.products, public.product_shares, public.service_shares from authenticated;

-- Rollback of sql/2026-12-patient-links.sql (the app then filters older patients only by the loaded weeks)
drop function if exists public.ruqya_patient_links(date);

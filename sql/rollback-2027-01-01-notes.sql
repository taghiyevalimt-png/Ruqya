-- Takes «Qeydlər» away again. ATTENTION: deletes every note and folder; make a copy first.
drop table if exists public.notes;
drop table if exists public.note_folders;
drop function if exists public.ruqya_note_rules();
drop function if exists private.ruqya_is_spec();

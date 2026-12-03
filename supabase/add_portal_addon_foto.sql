-- Portal Klien: foto addons / penambahan biaya.
-- Jalankan sekali di Supabase Studio > SQL Editor, setelah add_portal_addon.sql.
-- Aman dijalankan ulang.
--
-- portal_addon.foto
--   Daftar path foto di bucket privat 'portal-item' (add_portal_item_foto.sql).
--   Boleh kosong. Hanya admin yang melihatnya.

alter table portal_addon add column if not exists foto text[];

notify pgrst, 'reload schema';

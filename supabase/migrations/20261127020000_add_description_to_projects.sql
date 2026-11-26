-- ============================================================================
-- MIGRATION: ADD DESCRIPTION TO PROJECTS & MIGRATE FROM MASTER APPLICATIONS
-- ============================================================================
-- 1. Tambahkan kolom description TEXT pada tabel public.projects
-- 2. Pindahkan/salin seluruh data deskripsi dari master_applications ke projects
--    (Deskripsi di master_applications tetap dibiarkan ada)
-- ============================================================================

BEGIN;

-- 1. Tambahkan kolom description pada tabel public.projects jika belum ada
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS description TEXT;

-- 2. Pindahkan seluruh deskripsi master aplikasi ke deskripsi project
UPDATE public.projects p
SET description = ma.description
FROM public.master_applications ma
WHERE p.application_id = ma.id 
  AND ma.description IS NOT NULL 
  AND ma.description <> '';

COMMIT;

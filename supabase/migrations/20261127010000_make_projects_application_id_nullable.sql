-- ============================================================================
-- MIGRATION: MAKE PROJECTS APPLICATION_ID NULLABLE & SET NULL ON DELETE
-- ============================================================================
-- Memastikan project tetap ada dan muncul meskipun master aplikasi terkait dihapus.
-- 1. Ubah kolom application_id pada tabel projects menjadi nullable (DROP NOT NULL)
-- 2. Ubah Foreign Key projects_application_id_fkey menjadi ON DELETE SET NULL
-- ============================================================================

BEGIN;

-- 1. Hapus constraint NOT NULL pada kolom application_id di tabel projects
ALTER TABLE public.projects
  ALTER COLUMN application_id DROP NOT NULL;

-- 2. Perbarui Foreign Key Constraint agar ON DELETE SET NULL
ALTER TABLE public.projects
  DROP CONSTRAINT IF EXISTS projects_application_id_fkey;

ALTER TABLE public.projects
  ADD CONSTRAINT projects_application_id_fkey
  FOREIGN KEY (application_id)
  REFERENCES public.master_applications(id)
  ON DELETE SET NULL;

COMMIT;

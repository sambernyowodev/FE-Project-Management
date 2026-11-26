-- ============================================================================
-- MIGRATION: REFACTOR MASTER PROJECTS TO MASTER APPLICATIONS (1:N RELATION)
-- ============================================================================
-- 1. Tambahkan kolom name & project_code di tabel projects
-- 2. Migrasikan seluruh data nama dan kode dari master_projects ke projects (zero data loss)
-- 3. Ubah nama tabel master_projects menjadi master_applications
-- 4. Hapus kolom project_code dari master_applications (aplikasi tidak perlu kode)
-- 5. Ubah foreign key projects(project_id) menjadi projects(application_id)
-- 6. Ubah foreign key support_tickets(master_project_id) menjadi support_tickets(application_id)
-- 7. Perbarui trigger audit dan RLS policies
-- ============================================================================

BEGIN;

-- 1. Tambahkan kolom name dan project_code pada tabel public.projects jika belum ada
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS project_code VARCHAR(50);

-- 2. Migrasikan data nama dan kode dari master_projects ke projects saat ini
--    Memastikan TIDAK ADA data project yang hilang atau terhapus
UPDATE public.projects p
SET 
  name = COALESCE(mp.name, 'Project ' || p.id::text),
  project_code = COALESCE(mp.project_code, 'PRJ-' || SUBSTRING(p.id::text, 1, 8))
FROM public.master_projects mp
WHERE p.project_id = mp.id;

-- Fallback aman jika terdapat project tanpa relasi master_projects
UPDATE public.projects
SET name = 'Project ' || id::text
WHERE name IS NULL OR name = '';

-- Kunci kolom name menjadi NOT NULL setelah data terisi sempurna
ALTER TABLE public.projects
  ALTER COLUMN name SET NOT NULL;

-- 3. Ubah nama tabel master_projects menjadi master_applications
ALTER TABLE public.master_projects
  RENAME TO master_applications;

-- 4. Hapus kolom kode dari master_applications karena untuk aplikasi TIDAK DIPERLUKAN kode aplikasi
ALTER TABLE public.master_applications
  DROP CONSTRAINT IF EXISTS master_projects_project_code_key CASCADE;

ALTER TABLE public.master_applications
  DROP CONSTRAINT IF EXISTS master_applications_application_code_key CASCADE;

ALTER TABLE public.master_applications
  DROP COLUMN IF EXISTS project_code CASCADE;

ALTER TABLE public.master_applications
  DROP COLUMN IF EXISTS application_code CASCADE;

-- 5. Perbarui Foreign Key pada tabel projects
-- Hapus constraint FK lama yang merujuk ke master_projects
ALTER TABLE public.projects
  DROP CONSTRAINT IF EXISTS projects_project_id_fkey;

-- Ubah nama kolom project_id menjadi application_id
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'projects' AND column_name = 'project_id'
  ) THEN
    ALTER TABLE public.projects RENAME COLUMN project_id TO application_id;
  END IF;
END $$;

-- Tambahkan constraint FK baru ke master_applications
-- ON DELETE RESTRICT agar master aplikasi tidak bisa terhapus jika masih memiliki project terkait
ALTER TABLE public.projects
  DROP CONSTRAINT IF EXISTS projects_application_id_fkey;

ALTER TABLE public.projects
  ADD CONSTRAINT projects_application_id_fkey
  FOREIGN KEY (application_id)
  REFERENCES public.master_applications(id)
  ON DELETE RESTRICT;

-- Index untuk performa join & filter per aplikasi
CREATE INDEX IF NOT EXISTS idx_projects_application_id ON public.projects(application_id);
CREATE INDEX IF NOT EXISTS idx_projects_name ON public.projects(name);

-- 6. Perbarui Foreign Key pada tabel support_tickets
ALTER TABLE public.support_tickets
  DROP CONSTRAINT IF EXISTS support_tickets_master_project_id_fkey;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'support_tickets' AND column_name = 'master_project_id'
  ) THEN
    ALTER TABLE public.support_tickets RENAME COLUMN master_project_id TO application_id;
  END IF;
END $$;

ALTER TABLE public.support_tickets
  DROP CONSTRAINT IF EXISTS support_tickets_application_id_fkey;

ALTER TABLE public.support_tickets
  ADD CONSTRAINT support_tickets_application_id_fkey
  FOREIGN KEY (application_id)
  REFERENCES public.master_applications(id)
  ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_support_tickets_application_id ON public.support_tickets(application_id);

-- 7. Perbarui Trigger Audit pada master_applications
DROP TRIGGER IF EXISTS trg_audit_master_projects ON public.master_applications;
DROP TRIGGER IF EXISTS trg_audit_insert_master_projects ON public.master_applications;
DROP TRIGGER IF EXISTS trg_audit_update_master_projects ON public.master_applications;
DROP TRIGGER IF EXISTS trg_audit_insert_master_applications ON public.master_applications;
DROP TRIGGER IF EXISTS trg_audit_update_master_applications ON public.master_applications;

CREATE TRIGGER trg_audit_insert_master_applications
  BEFORE INSERT ON public.master_applications
  FOR EACH ROW EXECUTE FUNCTION public.set_audit_columns_on_insert();

CREATE TRIGGER trg_audit_update_master_applications
  BEFORE UPDATE ON public.master_applications
  FOR EACH ROW EXECUTE FUNCTION public.set_audit_columns_on_update();

-- 8. Perbarui Kebijakan Row Level Security (RLS)
ALTER TABLE public.master_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read for authenticated" ON public.master_applications;
DROP POLICY IF EXISTS "Allow write for authenticated" ON public.master_applications;
DROP POLICY IF EXISTS "Allow write for admin" ON public.master_applications;

CREATE POLICY "Allow read for authenticated" 
  ON public.master_applications FOR SELECT 
  TO authenticated USING (true);

CREATE POLICY "Allow write for authenticated" 
  ON public.master_applications FOR ALL 
  TO authenticated USING (true) WITH CHECK (true);

COMMIT;

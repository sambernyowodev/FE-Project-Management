-- Migration: Tambah kolom is_billed pada tabel projects
-- Digunakan untuk menandai apakah project sudah ditagihkan atau belum

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS is_billed BOOLEAN DEFAULT FALSE NOT NULL;

-- Index untuk filter cepat status penagihan
CREATE INDEX IF NOT EXISTS idx_projects_is_billed ON public.projects(is_billed);


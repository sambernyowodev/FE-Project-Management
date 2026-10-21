-- Migration: Activity Actual Dates and Date Range Integrity Constraints
-- Ensures actual_start and actual_end columns exist on project_activities,
-- backfills existing null values with start_date and end_date (Plan),
-- sanitizes any legacy anomaly rows where end_date < start_date,
-- and adds validation constraints for date integrity.

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'project_activities' AND column_name = 'actual_start'
  ) THEN
    ALTER TABLE public.project_activities ADD COLUMN actual_start DATE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'project_activities' AND column_name = 'actual_end'
  ) THEN
    ALTER TABLE public.project_activities ADD COLUMN actual_end DATE;
  END IF;
END $$;

-- 1. Normalisasi data Plan existing jika terdapat anomali (end_date < start_date)
--    Menukar (swap) posisi tanggal agar start_date <= end_date
UPDATE public.project_activities
SET 
  start_date = LEAST(start_date, end_date),
  end_date = GREATEST(start_date, end_date)
WHERE start_date IS NOT NULL 
  AND end_date IS NOT NULL 
  AND end_date < start_date;

-- 2. Backfill data existing: jika actual_start atau actual_end masih NULL, samakan dengan start_date / end_date (Plan)
UPDATE public.project_activities
SET 
  actual_start = COALESCE(actual_start, start_date),
  actual_end = COALESCE(actual_end, end_date)
WHERE actual_start IS NULL OR actual_end IS NULL;

-- 3. Normalisasi data Actual existing jika terdapat anomali (actual_end < actual_start)
UPDATE public.project_activities
SET 
  actual_start = LEAST(actual_start, actual_end),
  actual_end = GREATEST(actual_start, actual_end)
WHERE actual_start IS NOT NULL 
  AND actual_end IS NOT NULL 
  AND actual_end < actual_start;

-- 4. Tambahkan check constraints untuk memastikan tanggal selesai >= tanggal mulai
ALTER TABLE public.project_activities
  DROP CONSTRAINT IF EXISTS chk_project_activities_plan_dates,
  DROP CONSTRAINT IF EXISTS chk_project_activities_actual_dates;

ALTER TABLE public.project_activities
  ADD CONSTRAINT chk_project_activities_plan_dates 
    CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
  ADD CONSTRAINT chk_project_activities_actual_dates 
    CHECK (actual_end IS NULL OR actual_start IS NULL OR actual_end >= actual_start);


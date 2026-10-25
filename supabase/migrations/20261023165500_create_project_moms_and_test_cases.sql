-- ============================================================================
-- Migration: 20261023165500_create_project_moms_and_test_cases.sql
-- Description: Consolidated schema for Project MoMs, Project Test Cases (SIT & UT),
--              and Project Activity Parent Metrics Auto-Sync Trigger.
-- ============================================================================

-- ============================================================================
-- 1. Table: public.project_moms
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.project_moms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    meeting_date TIMESTAMPTZ NOT NULL,
    location VARCHAR(255),
    meeting_link VARCHAR(500),
    summary TEXT,
    status VARCHAR(50) DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    participants JSONB DEFAULT '[]'::jsonb NOT NULL,
    items JSONB DEFAULT '[]'::jsonb NOT NULL,
    attachments JSONB DEFAULT '[]'::jsonb NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Ensure columns exist if table was previously created
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='project_moms' AND column_name='participants') THEN
        ALTER TABLE public.project_moms ADD COLUMN participants JSONB DEFAULT '[]'::jsonb NOT NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='project_moms' AND column_name='items') THEN
        ALTER TABLE public.project_moms ADD COLUMN items JSONB DEFAULT '[]'::jsonb NOT NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='project_moms' AND column_name='attachments') THEN
        ALTER TABLE public.project_moms ADD COLUMN attachments JSONB DEFAULT '[]'::jsonb NOT NULL;
    END IF;
END $$;

-- Indexing for project_moms
CREATE INDEX IF NOT EXISTS idx_project_moms_project_id ON public.project_moms(project_id);
CREATE INDEX IF NOT EXISTS idx_project_moms_meeting_date ON public.project_moms(meeting_date DESC);

-- Enable RLS for project_moms
ALTER TABLE public.project_moms ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'project_moms' AND policyname = 'Allow all authenticated users project_moms'
    ) THEN
        CREATE POLICY "Allow all authenticated users project_moms" 
        ON public.project_moms FOR ALL USING (true);
    END IF;
END $$;


-- ============================================================================
-- 2. Table: public.project_test_cases (Pure text & document generation, no images)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.project_test_cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    sprint_name TEXT DEFAULT 'Sprint 1',
    crq_number TEXT,
    scenario_id VARCHAR(50) NOT NULL,
    test_case_id VARCHAR(50) NOT NULL,
    key_feature TEXT NOT NULL,
    scenario TEXT NOT NULL,
    test_type VARCHAR(50) NOT NULL DEFAULT 'Positive' CHECK (test_type IN ('Positive', 'Negative')),
    role TEXT,
    precondition TEXT,
    step TEXT NOT NULL,
    expected_result TEXT NOT NULL,
    actual_result TEXT,
    status VARCHAR(50) DEFAULT 'Untested' CHECK (status IN ('Untested', 'Passed', 'Failed', 'Blocker')),
    plan_execution_time DATE,
    actual_execution_time DATE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Ensure columns exist and are typed as TEXT, and ensure images/screen_reference are removed
DO $$ 
BEGIN
    -- Ensure columns are TEXT
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='project_test_cases' AND column_name='key_feature' AND data_type='character varying') THEN
        ALTER TABLE public.project_test_cases ALTER COLUMN key_feature TYPE TEXT;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='project_test_cases' AND column_name='role' AND data_type='character varying') THEN
        ALTER TABLE public.project_test_cases ALTER COLUMN role TYPE TEXT;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='project_test_cases' AND column_name='sprint_name' AND data_type='character varying') THEN
        ALTER TABLE public.project_test_cases ALTER COLUMN sprint_name TYPE TEXT;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='project_test_cases' AND column_name='crq_number' AND data_type='character varying') THEN
        ALTER TABLE public.project_test_cases ALTER COLUMN crq_number TYPE TEXT;
    END IF;

    -- Drop image columns if they exist
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='project_test_cases' AND column_name='images') THEN
        ALTER TABLE public.project_test_cases DROP COLUMN images;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='project_test_cases' AND column_name='screen_reference') THEN
        ALTER TABLE public.project_test_cases DROP COLUMN screen_reference;
    END IF;
END $$;

-- Indexing for project_test_cases
CREATE INDEX IF NOT EXISTS idx_project_test_cases_project_id ON public.project_test_cases(project_id);
CREATE INDEX IF NOT EXISTS idx_project_test_cases_scenario_id ON public.project_test_cases(scenario_id);
CREATE INDEX IF NOT EXISTS idx_project_test_cases_sort ON public.project_test_cases(project_id, sort_order ASC);

-- Enable RLS for project_test_cases
ALTER TABLE public.project_test_cases ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'project_test_cases' AND policyname = 'Allow all authenticated users project_test_cases'
    ) THEN
        CREATE POLICY "Allow all authenticated users project_test_cases" 
        ON public.project_test_cases FOR ALL USING (true);
    END IF;
END $$;


-- ============================================================================
-- 3. Auto-sync Parent Activities Metrics (Mandays, Progress, Dates, Assignment)
-- ============================================================================

-- Ensure duration_days column exists in project_activities
ALTER TABLE public.project_activities ADD COLUMN IF NOT EXISTS duration_days INTEGER DEFAULT 0;

-- Function to recalculate a parent activity's metrics
CREATE OR REPLACE FUNCTION public.recalculate_parent_activity_metrics(target_parent_id UUID)
RETURNS VOID AS $$
DECLARE
  v_subtask_count INTEGER;
  v_total_mandays DECIMAL(8, 2);
  v_calc_progress DECIMAL(5, 2);
  v_min_start DATE;
  v_max_end DATE;
  v_min_actual_start DATE;
  v_max_actual_end DATE;
  v_duration INTEGER;
BEGIN
  IF target_parent_id IS NULL THEN
    RETURN;
  END IF;

  -- Compute aggregated stats from all active subtasks
  SELECT 
    COUNT(*),
    COALESCE(SUM(mandays), 0),
    CASE 
      WHEN COALESCE(SUM(mandays), 0) > 0 THEN 
        ROUND(SUM(progress_pct * mandays) / SUM(mandays), 2)
      WHEN COUNT(*) > 0 THEN 
        ROUND(AVG(progress_pct), 2)
      ELSE 0
    END,
    MIN(start_date),
    MAX(end_date),
    MIN(actual_start),
    MAX(actual_end)
  INTO 
    v_subtask_count,
    v_total_mandays,
    v_calc_progress,
    v_min_start,
    v_max_end,
    v_min_actual_start,
    v_max_actual_end
  FROM public.project_activities
  WHERE parent_id = target_parent_id;

  -- Only update if there are subtasks under this parent
  IF v_subtask_count > 0 THEN
    -- Calculate duration days if dates exist
    IF v_min_start IS NOT NULL AND v_max_end IS NOT NULL AND v_max_end >= v_min_start THEN
      v_duration := (v_max_end - v_min_start) + 1;
    ELSE
      v_duration := 0;
    END IF;

    UPDATE public.project_activities
    SET
      mandays = v_total_mandays,
      progress_pct = v_calc_progress,
      start_date = COALESCE(v_min_start, start_date),
      end_date = COALESCE(v_max_end, end_date),
      actual_start = COALESCE(v_min_actual_start, v_min_start, actual_start),
      actual_end = COALESCE(v_max_actual_end, v_max_end, actual_end),
      duration_days = CASE WHEN v_duration > 0 THEN v_duration ELSE COALESCE(duration_days, 0) END,
      assigned_to = NULL, -- Summary container, assignment resides on subtasks
      updated_at = timezone('utc'::text, now())
    WHERE id = target_parent_id;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger Function on project_activities
CREATE OR REPLACE FUNCTION public.trg_sync_project_activity_parent_metrics()
RETURNS TRIGGER AS $$
BEGIN
  -- Prevent trigger cascading beyond depth 2
  IF pg_trigger_depth() > 2 THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  -- On INSERT
  IF TG_OP = 'INSERT' THEN
    IF NEW.parent_id IS NOT NULL THEN
      PERFORM public.recalculate_parent_activity_metrics(NEW.parent_id);
    END IF;
    RETURN NEW;
  END IF;

  -- On UPDATE
  IF TG_OP = 'UPDATE' THEN
    IF NEW.parent_id IS NOT NULL THEN
      PERFORM public.recalculate_parent_activity_metrics(NEW.parent_id);
    END IF;

    IF OLD.parent_id IS NOT NULL AND (NEW.parent_id IS NULL OR NEW.parent_id <> OLD.parent_id) THEN
      PERFORM public.recalculate_parent_activity_metrics(OLD.parent_id);
    END IF;

    RETURN NEW;
  END IF;

  -- On DELETE
  IF TG_OP = 'DELETE' THEN
    IF OLD.parent_id IS NOT NULL THEN
      PERFORM public.recalculate_parent_activity_metrics(OLD.parent_id);
    END IF;
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bind Trigger to project_activities
DROP TRIGGER IF EXISTS trg_sync_project_activity_parent_metrics ON public.project_activities;

CREATE TRIGGER trg_sync_project_activity_parent_metrics
AFTER INSERT OR UPDATE OF parent_id, mandays, progress_pct, start_date, end_date, actual_start, actual_end OR DELETE
ON public.project_activities
FOR EACH ROW
EXECUTE FUNCTION public.trg_sync_project_activity_parent_metrics();

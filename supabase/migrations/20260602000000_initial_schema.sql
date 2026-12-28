-- ============================================================================
-- Consolidated Schema: MII Project Management App
-- ============================================================================
-- Includes all active tables, enums, constraints, indexes, RLS policies,
-- functions, triggers, and seed data (without Billing & Role Rates).
-- ============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 1. Enums
-- ============================================================================
CREATE TYPE public.project_status AS ENUM (
  'PLANNING',
  'IN PROGRESS',
  'SIT',
  'UAT',
  'PENTEST',
  'CLOSED',
  'ON HOLD',
  'CANCELLED',
  'FUT'
);

CREATE TYPE public.project_phase AS ENUM (
  'FCAB',
  'REQUIREMENT',
  'ANALYSIS',
  'DESIGN',
  'SRS',
  'CRQ',
  'DEVELOPMENT',
  'UT SIT',
  'TRA TC',
  'REVIEW',
  'SIT',
  'UAT',
  'NFT',
  'SECURITY',
  'RFS',
  'FUT',
  'DEPLOYMENT'
);

CREATE TYPE public.support_ticket_status AS ENUM (
  'OPEN',
  'IN PROGRESS',
  'DEV DONE',
  'SIT DONE',
  'UAT DONE',
  'CLOSED',
  'ON HOLD',
  'CANCELLED'
);

CREATE TYPE public.support_ticket_detail_status AS ENUM (
  'OPEN',
  'IN PROGRESS',
  'CLOSED',
  'ON HOLD',
  'CANCELLED'
);

-- ============================================================================
-- 2. Auth & Master Data Tables
-- ============================================================================

-- 2.1 App Users (System logins synced from auth.users)
CREATE TABLE IF NOT EXISTS public.app_users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email VARCHAR(255) UNIQUE NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  role VARCHAR(50) DEFAULT 'ADMIN' NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2.2 Roles
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID,
  updated_by UUID
);

-- 2.3 Members (Decoupled from auth.users)
CREATE TABLE IF NOT EXISTS public.members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  employee_id VARCHAR(50) UNIQUE,
  avatar_url VARCHAR(500),
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID,
  updated_by UUID
);

-- 2.4 Member Roles Junction Table
CREATE TABLE IF NOT EXISTS public.member_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID,
  updated_by UUID,
  CONSTRAINT uk_member_role UNIQUE (member_id, role_id)
);

-- 2.5 Companies
CREATE TABLE IF NOT EXISTS public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  address TEXT,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

-- 2.6 Departments
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id),
  CONSTRAINT uk_company_department_name UNIQUE (company_id, name)
);

-- 2.7 Business Owners
CREATE TABLE IF NOT EXISTS public.business_owners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  title VARCHAR(100),
  email VARCHAR(255),
  phone VARCHAR(50),
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

-- 2.8 Master Applications (formerly master_projects)
CREATE TABLE IF NOT EXISTS public.master_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  platform VARCHAR(100),
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

-- 2.9 Master Holidays
CREATE TABLE IF NOT EXISTS public.master_holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  holiday_date DATE NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  year INT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

-- ============================================================================
-- 3. Core Project Management Tables
-- ============================================================================

-- 3.1 Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID REFERENCES public.master_applications(id) ON DELETE SET NULL,
  name VARCHAR(255) NOT NULL,
  project_code VARCHAR(50),
  description TEXT,
  pic_client VARCHAR(255),
  customer VARCHAR(255),
  pic_internal VARCHAR(255),
  parent_project_id UUID REFERENCES public.projects(id),
  company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  business_owner_id UUID REFERENCES public.business_owners(id) ON DELETE SET NULL,
  status public.project_status DEFAULT 'PLANNING'::public.project_status NOT NULL,
  total_mandays DECIMAL(8, 2) DEFAULT 0 NOT NULL,
  start_date DATE,
  end_date DATE,
  actual_start DATE,
  actual_end DATE,
  progress_pct DECIMAL(5, 2) DEFAULT 0 NOT NULL,
  repository_link VARCHAR(500),
  timeline_link VARCHAR(500),
  remarks TEXT,
  timeline_remark TEXT,
  is_billed BOOLEAN DEFAULT FALSE NOT NULL,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

-- 3.2 Project Members
CREATE TABLE IF NOT EXISTS public.project_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id),
  assigned_mandays DECIMAL(8, 2) DEFAULT 0 NOT NULL,
  actual_mandays DECIMAL(8, 2) DEFAULT 0 NOT NULL,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id),
  CONSTRAINT uk_project_member_role UNIQUE (project_id, member_id, role_id)
);

-- 3.3 Project Activities
CREATE TABLE IF NOT EXISTS public.project_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.project_activities(id) ON DELETE SET NULL,
  activity_name VARCHAR(255) NOT NULL,
  description TEXT,
  feature VARCHAR(255),
  sub_feature VARCHAR(255),
  details TEXT,
  duration_days INTEGER DEFAULT 0 NOT NULL,
  mandays DECIMAL(8, 2) DEFAULT 0 NOT NULL,
  start_date DATE,
  end_date DATE,
  actual_start DATE,
  actual_end DATE,
  progress_pct DECIMAL(5, 2) DEFAULT 0 NOT NULL,
  phase public.project_phase DEFAULT 'DEVELOPMENT'::public.project_phase NOT NULL,
  assigned_to UUID REFERENCES public.members(id),
  sort_order INTEGER DEFAULT 0 NOT NULL,
  is_milestone BOOLEAN DEFAULT FALSE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id),
  CONSTRAINT chk_project_activities_plan_dates
    CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
  CONSTRAINT chk_project_activities_actual_dates
    CHECK (actual_end IS NULL OR actual_start IS NULL OR actual_end >= actual_start)
);

-- 3.4 Project MoMs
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

-- 3.5 Project Test Cases (SIT & UT)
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

-- ============================================================================
-- 4. Purchase Orders & Support Tickets Tables
-- ============================================================================

-- 4.1 Purchase Orders
CREATE TABLE IF NOT EXISTS public.purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number VARCHAR(100) UNIQUE NOT NULL,
  po_name VARCHAR(255) NOT NULL,
  customer VARCHAR(255) NOT NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  description TEXT,
  total_mandays DECIMAL(8, 2) DEFAULT 0 NOT NULL,
  total_amount DECIMAL(15, 2) DEFAULT 0 NOT NULL,
  start_date DATE,
  end_date DATE,
  remarks TEXT,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

-- 4.2 PO Projects
CREATE TABLE IF NOT EXISTS public.po_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  po_id UUID NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  allocated_mandays DECIMAL(8, 2) DEFAULT 0 NOT NULL,
  remarks TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id),
  CONSTRAINT uk_po_project UNIQUE (po_id, project_id)
);

-- 4.3 PO Members
CREATE TABLE IF NOT EXISTS public.po_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  po_id UUID NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  project_member_id UUID NOT NULL REFERENCES public.project_members(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id),
  actual_mandays DECIMAL(8, 2) DEFAULT 0 NOT NULL,
  actual_hours DECIMAL(8, 2) DEFAULT 0 NOT NULL,
  rate_per_manday DECIMAL(12, 2) DEFAULT 0 NOT NULL,
  total_cost DECIMAL(15, 2) DEFAULT 0 NOT NULL,
  start_date DATE,
  end_date DATE,
  is_billable BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

-- 4.4 Support Tickets
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code VARCHAR(50) UNIQUE NOT NULL,
  application_id UUID REFERENCES public.master_applications(id) ON DELETE SET NULL,
  po_id UUID REFERENCES public.purchase_orders(id) ON DELETE SET NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  business_owner_id UUID REFERENCES public.business_owners(id) ON DELETE SET NULL,
  customer VARCHAR(255),
  pic_client VARCHAR(255),
  issue_title VARCHAR(500) NOT NULL,
  issue_description TEXT,
  hours_spent DECIMAL(6, 2) DEFAULT 0 NOT NULL,
  mandays_spent DECIMAL(6, 2) DEFAULT 0 NOT NULL,
  status public.support_ticket_status DEFAULT 'OPEN'::public.support_ticket_status NOT NULL,
  start_date DATE,
  end_date DATE,
  folder_attachment VARCHAR(500),
  notes TEXT,
  update_date DATE,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  support_category VARCHAR(30) DEFAULT 'GENERAL' NOT NULL,
  reported_at TIMESTAMPTZ,
  response_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  severity VARCHAR(30),
  activity_category VARCHAR(100),
  request_type VARCHAR(100),
  root_cause VARCHAR(255),
  sla_status VARCHAR(50),
  feature_module VARCHAR(500),
  case_type VARCHAR(255),
  ref_number VARCHAR(100),
  requester_initial VARCHAR(100),
  response_method VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

COMMENT ON COLUMN public.support_tickets.support_category IS 'Support ticket format category: GENERAL (legacy), WFC, MOANA, or HUM.';
COMMENT ON COLUMN public.support_tickets.reported_at IS 'Report timestamp (date for WFC, date+time for Moana).';
COMMENT ON COLUMN public.support_tickets.response_at IS 'First response timestamp for SLA tracking (WFC/Moana).';
COMMENT ON COLUMN public.support_tickets.resolved_at IS 'Resolution and fixing timestamp (WFC/Moana).';
COMMENT ON COLUMN public.support_tickets.severity IS 'SLA severity level: Critical, High, Medium, or Low.';
COMMENT ON COLUMN public.support_tickets.activity_category IS 'WFC or Moana activity category.';
COMMENT ON COLUMN public.support_tickets.request_type IS 'WFC request type: Service Request, Trouble, Availability Check.';
COMMENT ON COLUMN public.support_tickets.root_cause IS 'Root cause classification or custom note (WFC/Moana).';
COMMENT ON COLUMN public.support_tickets.sla_status IS 'SLA status: Achieved, Not Achieved, On Progress, or Closed.';
COMMENT ON COLUMN public.support_tickets.feature_module IS 'Feature or module names impacted (Moana).';
COMMENT ON COLUMN public.support_tickets.case_type IS 'Case type classification (HUM).';
COMMENT ON COLUMN public.support_tickets.ref_number IS 'Reference number / severity ref # (HUM).';
COMMENT ON COLUMN public.support_tickets.requester_initial IS 'Requester or consultant initial (HUM).';
COMMENT ON COLUMN public.support_tickets.response_method IS 'Response delivery method e.g. Remote, Onsite (HUM).';

-- 4.5 Support Ticket Assignees
CREATE TABLE IF NOT EXISTS public.support_ticket_assignees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  support_ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  role_id UUID REFERENCES public.roles(id) ON DELETE SET NULL,
  hours_spent DECIMAL(6, 2) DEFAULT 0 NOT NULL,
  status public.support_ticket_detail_status DEFAULT 'OPEN'::public.support_ticket_detail_status NOT NULL,
  start_date DATE,
  end_date DATE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id)
);

-- ============================================================================
-- 5. Indexes
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_departments_company ON public.departments(company_id);
CREATE INDEX IF NOT EXISTS idx_business_owners_department ON public.business_owners(department_id);
CREATE INDEX IF NOT EXISTS idx_master_holidays_year ON public.master_holidays(year);
CREATE INDEX IF NOT EXISTS idx_master_holidays_date ON public.master_holidays(holiday_date);
CREATE INDEX IF NOT EXISTS idx_projects_application_id ON public.projects(application_id);
CREATE INDEX IF NOT EXISTS idx_projects_name ON public.projects(name);
CREATE INDEX IF NOT EXISTS idx_projects_company ON public.projects(company_id);
CREATE INDEX IF NOT EXISTS idx_projects_department ON public.projects(department_id);
CREATE INDEX IF NOT EXISTS idx_projects_business_owner ON public.projects(business_owner_id);
CREATE INDEX IF NOT EXISTS idx_projects_is_billed ON public.projects(is_billed);
CREATE INDEX IF NOT EXISTS idx_project_moms_project_id ON public.project_moms(project_id);
CREATE INDEX IF NOT EXISTS idx_project_moms_meeting_date ON public.project_moms(meeting_date DESC);
CREATE INDEX IF NOT EXISTS idx_project_test_cases_project_id ON public.project_test_cases(project_id);
CREATE INDEX IF NOT EXISTS idx_project_test_cases_scenario_id ON public.project_test_cases(scenario_id);
CREATE INDEX IF NOT EXISTS idx_project_test_cases_sort ON public.project_test_cases(project_id, sort_order ASC);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_company ON public.purchase_orders(company_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_department ON public.purchase_orders(department_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_application_id ON public.support_tickets(application_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_po ON public.support_tickets(po_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_company ON public.support_tickets(company_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_department ON public.support_tickets(department_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_business_owner ON public.support_tickets(business_owner_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_category ON public.support_tickets(support_category);
CREATE INDEX IF NOT EXISTS idx_support_tickets_severity ON public.support_tickets(severity) WHERE severity IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_support_tickets_po_null ON public.support_tickets(created_at DESC) WHERE po_id IS NULL;

-- ============================================================================
-- 6. Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.master_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.master_holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_moms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_test_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.po_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.po_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_assignees ENABLE ROW LEVEL SECURITY;

-- Read & Write Policies for Authenticated Users
CREATE POLICY "Allow read for authenticated" ON public.app_users FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.app_users FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow read for authenticated" ON public.roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.roles FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow read for authenticated" ON public.members FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.members FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow read for authenticated" ON public.member_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.member_roles FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow read for authenticated" ON public.companies FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.companies FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow read for authenticated" ON public.departments FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.departments FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow read for authenticated" ON public.business_owners FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.business_owners FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow read for authenticated" ON public.master_applications FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.master_applications FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow public/authenticated read access on master_holidays" ON public.master_holidays FOR SELECT USING (true);
CREATE POLICY "Allow authenticated insert on master_holidays" ON public.master_holidays FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Allow authenticated update on master_holidays" ON public.master_holidays FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow authenticated delete on master_holidays" ON public.master_holidays FOR DELETE TO authenticated USING (true);
CREATE POLICY "Allow anon all on master_holidays" ON public.master_holidays FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "Allow read for authenticated" ON public.projects FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.projects FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow read for authenticated" ON public.project_members FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.project_members FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow read for authenticated" ON public.project_activities FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.project_activities FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow all authenticated users project_moms" ON public.project_moms FOR ALL USING (true);
CREATE POLICY "Allow all authenticated users project_test_cases" ON public.project_test_cases FOR ALL USING (true);

CREATE POLICY "Allow read for authenticated" ON public.purchase_orders FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.purchase_orders FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow read for authenticated" ON public.po_projects FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.po_projects FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow read for authenticated" ON public.po_members FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.po_members FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow read for authenticated" ON public.support_tickets FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.support_tickets FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Allow read for authenticated" ON public.support_ticket_assignees FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow write for authenticated" ON public.support_ticket_assignees FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ============================================================================
-- 7. Functions & Triggers
-- ============================================================================

-- 7.1 Sync auth.users to public.app_users
CREATE OR REPLACE FUNCTION public.handle_new_app_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.app_users (id, email, full_name, role)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    COALESCE(new.raw_user_meta_data->>'role', 'ADMIN')
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = EXCLUDED.full_name,
      role = EXCLUDED.role;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_app_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_app_user();

-- 7.2 Master Holidays updated_at Trigger
CREATE OR REPLACE FUNCTION public.update_master_holidays_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_master_holidays_updated_at ON public.master_holidays;
CREATE TRIGGER trg_master_holidays_updated_at
  BEFORE UPDATE ON public.master_holidays
  FOR EACH ROW
  EXECUTE FUNCTION public.update_master_holidays_updated_at();

-- 7.3 Automated Audit Triggers (created_by & updated_by)
CREATE OR REPLACE FUNCTION public.set_audit_columns_on_insert()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.created_by IS NULL AND auth.uid() IS NOT NULL THEN
    NEW.created_by = auth.uid();
  END IF;
  IF NEW.updated_by IS NULL AND auth.uid() IS NOT NULL THEN
    NEW.updated_by = auth.uid();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.set_audit_columns_on_update()
RETURNS TRIGGER AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.updated_by = auth.uid();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'master_applications',
    'projects',
    'support_tickets',
    'purchase_orders',
    'project_activities',
    'project_members',
    'companies',
    'departments',
    'business_owners',
    'roles',
    'master_holidays',
    'members'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_insert_%I ON public.%I;', t, t);
    EXECUTE format('CREATE TRIGGER trg_audit_insert_%I BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_audit_columns_on_insert();', t, t);

    EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_update_%I ON public.%I;', t, t);
    EXECUTE format('CREATE TRIGGER trg_audit_update_%I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_audit_columns_on_update();', t, t);
  END LOOP;
END;
$$;

-- 7.4 Auto-sync Parent Activities Metrics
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

  IF v_subtask_count > 0 THEN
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
      assigned_to = NULL,
      updated_at = timezone('utc'::text, now())
    WHERE id = target_parent_id;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.trg_sync_project_activity_parent_metrics()
RETURNS TRIGGER AS $$
BEGIN
  IF pg_trigger_depth() > 2 THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.parent_id IS NOT NULL THEN
      PERFORM public.recalculate_parent_activity_metrics(NEW.parent_id);
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.parent_id IS NOT NULL THEN
      PERFORM public.recalculate_parent_activity_metrics(NEW.parent_id);
    END IF;

    IF OLD.parent_id IS NOT NULL AND (NEW.parent_id IS NULL OR NEW.parent_id <> OLD.parent_id) THEN
      PERFORM public.recalculate_parent_activity_metrics(OLD.parent_id);
    END IF;

    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF OLD.parent_id IS NOT NULL THEN
      PERFORM public.recalculate_parent_activity_metrics(OLD.parent_id);
    END IF;
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_sync_project_activity_parent_metrics ON public.project_activities;
CREATE TRIGGER trg_sync_project_activity_parent_metrics
  AFTER INSERT OR UPDATE OF parent_id, mandays, progress_pct, start_date, end_date, actual_start, actual_end OR DELETE
  ON public.project_activities
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_project_activity_parent_metrics();

-- 7.5 Auto-sync Support Ticket Effort from Assignees
CREATE OR REPLACE FUNCTION public.update_ticket_effort()
RETURNS TRIGGER AS $$
DECLARE
  v_ticket_id UUID;
  v_total_hours DECIMAL(10, 2);
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.support_ticket_id IS DISTINCT FROM NEW.support_ticket_id THEN
    SELECT COALESCE(SUM(hours_spent), 0)
    INTO v_total_hours
    FROM public.support_ticket_assignees
    WHERE support_ticket_id = OLD.support_ticket_id;

    UPDATE public.support_tickets
    SET
      hours_spent = v_total_hours,
      mandays_spent = ROUND(v_total_hours / 8.0, 2)
    WHERE id = OLD.support_ticket_id;
  END IF;

  v_ticket_id := COALESCE(NEW.support_ticket_id, OLD.support_ticket_id);

  SELECT COALESCE(SUM(hours_spent), 0)
  INTO v_total_hours
  FROM public.support_ticket_assignees
  WHERE support_ticket_id = v_ticket_id;

  UPDATE public.support_tickets
  SET
    hours_spent = v_total_hours,
    mandays_spent = ROUND(v_total_hours / 8.0, 2)
  WHERE id = v_ticket_id;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_ticket_effort ON public.support_ticket_assignees;
CREATE TRIGGER trg_sync_ticket_effort
  AFTER INSERT OR UPDATE OF hours_spent, support_ticket_id OR DELETE
  ON public.support_ticket_assignees
  FOR EACH ROW
  EXECUTE FUNCTION public.update_ticket_effort();

-- ============================================================================
-- 8. Seed Data (Indonesian National Holidays 2025 - 2027)
-- ============================================================================
INSERT INTO public.master_holidays (holiday_date, name, year)
VALUES
  -- 2025
  ('2025-01-01', 'Tahun Baru 2025 Masehi', 2025),
  ('2025-01-27', 'Isra Mikraj Nabi Muhammad SAW', 2025),
  ('2025-01-29', 'Tahun Baru Imlek 2576 Kongzili', 2025),
  ('2025-03-29', 'Hari Suci Nyepi (Tahun Baru Saka 1947)', 2025),
  ('2025-03-31', 'Hari Raya Idul Fitri 1446 H', 2025),
  ('2025-04-01', 'Hari Raya Idul Fitri 1446 H (Hari Kedua)', 2025),
  ('2025-04-18', 'Wafat Yesus Kristus', 2025),
  ('2025-04-20', 'Kebangkitan Yesus Kristus (Paskah)', 2025),
  ('2025-05-01', 'Hari Buruh Internasional', 2025),
  ('2025-05-12', 'Hari Raya Waisak 2569 BE', 2025),
  ('2025-05-29', 'Kenaikan Yesus Kristus', 2025),
  ('2025-06-01', 'Hari Lahir Pancasila', 2025),
  ('2025-06-06', 'Hari Raya Idul Adha 1446 H', 2025),
  ('2025-06-27', 'Tahun Baru Islam 1447 H', 2025),
  ('2025-08-17', 'Hari Kemerdekaan Republik Indonesia', 2025),
  ('2025-09-05', 'Maulid Nabi Muhammad SAW', 2025),
  ('2025-12-25', 'Kelahiran Yesus Kristus (Hari Natal)', 2025),
  -- 2026
  ('2026-01-01', 'Tahun Baru 2026 Masehi', 2026),
  ('2026-01-16', 'Isra Mikraj Nabi Muhammad SAW', 2026),
  ('2026-02-17', 'Tahun Baru Imlek 2577 Kongzili', 2026),
  ('2026-03-19', 'Hari Suci Nyepi (Tahun Baru Saka 1948)', 2026),
  ('2026-03-20', 'Hari Raya Idul Fitri 1447 H', 2026),
  ('2026-03-21', 'Hari Raya Idul Fitri 1447 H (Hari Kedua)', 2026),
  ('2026-04-03', 'Wafat Yesus Kristus', 2026),
  ('2026-04-05', 'Kebangkitan Yesus Kristus (Paskah)', 2026),
  ('2026-05-01', 'Hari Buruh Internasional', 2026),
  ('2026-05-14', 'Kenaikan Yesus Kristus', 2026),
  ('2026-05-27', 'Hari Raya Idul Adha 1447 H', 2026),
  ('2026-05-31', 'Hari Raya Waisak 2570 BE', 2026),
  ('2026-06-01', 'Hari Lahir Pancasila', 2026),
  ('2026-06-16', 'Tahun Baru Islam 1448 H', 2026),
  ('2026-08-17', 'Hari Kemerdekaan Republik Indonesia', 2026),
  ('2026-08-25', 'Maulid Nabi Muhammad SAW', 2026),
  ('2026-12-25', 'Kelahiran Yesus Kristus (Hari Natal)', 2026),
  -- 2027
  ('2027-01-01', 'Tahun Baru 2027 Masehi', 2027),
  ('2027-01-05', 'Isra Mikraj Nabi Muhammad SAW', 2027),
  ('2027-02-06', 'Tahun Baru Imlek 2578 Kongzili', 2027),
  ('2027-03-09', 'Hari Suci Nyepi (Tahun Baru Saka 1949)', 2027),
  ('2027-03-10', 'Hari Raya Idul Fitri 1448 H', 2027),
  ('2027-03-11', 'Hari Raya Idul Fitri 1448 H (Hari Kedua)', 2027),
  ('2027-03-26', 'Wafat Yesus Kristus', 2027),
  ('2027-03-28', 'Kebangkitan Yesus Kristus (Paskah)', 2027),
  ('2027-05-01', 'Hari Buruh Internasional', 2027),
  ('2027-05-06', 'Kenaikan Yesus Kristus', 2027),
  ('2027-05-16', 'Hari Raya Idul Adha 1448 H', 2027),
  ('2027-05-20', 'Hari Raya Waisak 2571 BE', 2027),
  ('2027-06-01', 'Hari Lahir Pancasila', 2027),
  ('2027-06-06', 'Tahun Baru Islam 1449 H', 2027),
  ('2027-08-17', 'Hari Kemerdekaan Republik Indonesia', 2027),
  ('2027-08-15', 'Maulid Nabi Muhammad SAW', 2027),
  ('2027-12-25', 'Kelahiran Yesus Kristus (Hari Natal)', 2027)
ON CONFLICT (holiday_date) DO UPDATE
SET
  name = EXCLUDED.name,
  year = EXCLUDED.year,
  updated_at = timezone('utc'::text, now());

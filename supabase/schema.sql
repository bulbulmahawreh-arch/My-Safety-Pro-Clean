-- My Safety Pro - Complete Supabase Database Schema (14 Tables)
create extension if not exists "pgcrypto";

create table if not exists public.safety_records (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  reference_code text not null,
  zone_name text not null,
  hazard_title text not null,
  severity text not null check (severity in ('Low', 'Medium', 'High', 'Critical')),
  status text not null default 'Open' check (status in ('Open', 'In Progress', 'Closed')),
  corrective_action text not null default '',
  pi_auth_ref text
);

create table if not exists public.clinic_emergency_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  case_code text not null,
  incident_type text not null check (incident_type in ('First Aid', 'Emergency Drill', 'Medical Check', 'Supply Stock')),
  location_zone text not null,
  summary text not null,
  first_aid_given text not null default '',
  status text not null default 'Resolved' check (status in ('Resolved', 'Follow-up', 'Escalated')),
  pi_auth_ref text
);

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.zones (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete cascade,
  name text not null,
  tour_order int not null default 1,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references public.departments(id) on delete set null,
  zone_id uuid references public.zones(id) on delete set null,
  incident_type text not null check (incident_type in ('incident', 'near_miss', 'injury_health', 'property_damage')),
  subject_code text,
  description text not null,
  root_cause text,
  corrective_actions text,
  preventive_actions text,
  status text not null default 'open' check (status in ('open', 'in_progress', 'closed')),
  photo_url text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.audits (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references public.departments(id) on delete set null,
  zone_id uuid references public.zones(id) on delete set null,
  audit_title text not null,
  audit_scope text check (audit_scope in ('internal', 'external')),
  compliance_score numeric(5,2),
  findings text,
  corrective_plan text,
  due_date date,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'overdue')),
  audited_at date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.employee_medical_profiles (
  id uuid primary key default gen_random_uuid(),
  employee_code text not null unique,
  department_id uuid references public.departments(id) on delete set null,
  medical_history text,
  precautions text,
  last_review_date date,
  follow_up_status text,
  prescription_details text,
  referral_details text,
  first_aid_procedure text,
  updated_at timestamptz not null default now()
);

create table if not exists public.clinic_supplies (
  id uuid primary key default gen_random_uuid(),
  item_category text not null check (item_category in ('consumable', 'medication')),
  item_name text not null,
  scientific_name text,
  trade_name text,
  dosage text,
  pharmaceutical_form text,
  quantity int not null default 0,
  unit text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.emergency_drills (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references public.departments(id) on delete set null,
  zone_id uuid references public.zones(id) on delete set null,
  scenario_type text not null,
  drill_date timestamptz not null default now(),
  response_duration_minutes int,
  performance_evaluation text,
  improvement_points text,
  photo_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.work_permits (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references public.departments(id) on delete set null,
  zone_id uuid references public.zones(id) on delete set null,
  permit_type text not null,
  executor_type text not null check (executor_type in ('internal', 'external')),
  executor_name text not null,
  hazards_identified text,
  safety_precautions text,
  start_at timestamptz not null,
  end_at timestamptz,
  status text not null default 'pending' check (status in ('pending', 'approved', 'in_progress', 'closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.fire_alarm_equipment (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references public.departments(id) on delete set null,
  zone_id uuid references public.zones(id) on delete set null,
  unit_type text not null,
  panel_name text not null,
  is_main_panel boolean not null default false,
  is_addressable boolean not null default true,
  point_address text,
  loop_number text,
  programmed_location text,
  panel_read_time timestamptz,
  issue_displayed text,
  screen_photo_url text,
  status text not null default 'ok' check (status in ('ok', 'needs_maintenance', 'faulty', 'out_of_service')),
  last_checked_at timestamptz,
  next_check_at date,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.vehicle_inspections (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references public.departments(id) on delete set null,
  zone_id uuid references public.zones(id) on delete set null,
  vehicle_category text not null check (vehicle_category in ('freight_distribution', 'service', 'administrative')),
  vehicle_identifier text not null,
  exterior_body_status text not null,
  new_damage_notes text,
  alarm_horn_status text not null,
  tires_status text not null,
  load_status text not null check (load_status in ('normal', 'overweight', 'erroneous_load', 'both')),
  load_notes text,
  has_fire_extinguisher boolean not null default true,
  has_tire_repair_kit boolean not null default true,
  has_spare_tire boolean not null default true,
  other_equipment_notes text,
  environmental_status text not null,
  road_worthiness text not null check (road_worthiness in ('fit', 'conditional', 'unfit')),
  photo_url text,
  inspected_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references public.departments(id) on delete set null,
  zone_id uuid references public.zones(id) on delete set null,
  session_type text not null check (session_type in ('awareness', 'practical_training', 'briefing')),
  topic_title text not null,
  provider_type text not null check (provider_type in ('internal', 'external')),
  provider_description text,
  target_group text,
  attendees_count int not null default 0,
  duration_minutes int,
  session_date date not null default current_date,
  notes text,
  attachment_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.risk_assessments (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references public.departments(id) on delete set null,
  zone_id uuid references public.zones(id) on delete set null,
  assessment_scope text not null check (assessment_scope in ('general', 'industrial')),
  activity_or_task text not null,
  hazard_type text not null,
  likelihood int check (likelihood between 1 and 5),
  severity int check (severity between 1 and 5),
  risk_level text not null check (risk_level in ('low', 'medium', 'high', 'critical')),
  control_measures text not null,
  industrial_details text,
  created_at timestamptz not null default now()
);

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'safety_records',
    'clinic_emergency_logs',
    'departments',
    'zones',
    'incidents',
    'audits',
    'employee_medical_profiles',
    'clinic_supplies',
    'emergency_drills',
    'work_permits',
    'fire_alarm_equipment',
    'vehicle_inspections',
    'training_sessions',
    'risk_assessments'
  ]
  loop
    execute format('alter table public.%I enable row level security;', tbl);

    if not exists (
      select 1 from pg_policies where schemaname = 'public' and tablename = tbl and policyname = format('Allow read access to %s', tbl)
    ) then
      execute format('create policy "Allow read access to %s" on public.%I for select using (true);', tbl, tbl);
    end if;

    if not exists (
      select 1 from pg_policies where schemaname = 'public' and tablename = tbl and policyname = format('Allow insert access to %s', tbl)
    ) then
      execute format('create policy "Allow insert access to %s" on public.%I for insert with check (true);', tbl, tbl);
    end if;

    if not exists (
      select 1 from pg_policies where schemaname = 'public' and tablename = tbl and policyname = format('Allow update access to %s', tbl)
    ) then
      execute format('create policy "Allow update access to %s" on public.%I for update using (true);', tbl, tbl);
    end if;

    if not exists (
      select 1 from pg_policies where schemaname = 'public' and tablename = tbl and policyname = format('Allow delete access to %s', tbl)
    ) then
      execute format('create policy "Allow delete access to %s" on public.%I for delete using (true);', tbl, tbl);
    end if;
  end loop;
end $$;

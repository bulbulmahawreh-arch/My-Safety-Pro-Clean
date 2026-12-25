alter table public.clinic_logs
add column if not exists description text;

notify pgrst, 'reload schema';

-- Read-only checks after the migration. All three result sets should contain no failures.
with expected(name) as (values
 ('companies'),('job_sources'),('jobs'),('job_source_records'),
 ('user_job_states'),('saved_jobs'),('folders'),('folder_jobs'),
 ('resume_versions'),('applications'),('application_events'),
 ('user_preferences'),('saved_searches'))
select e.name as table_name, c.oid is not null as exists,
       coalesce(c.relrowsecurity,false) as rls_enabled
from expected e left join pg_namespace n on n.nspname = 'public'
left join pg_class c on c.relnamespace = n.oid and c.relname = e.name and c.relkind = 'r'
order by e.name;

select id, public = false as is_private, file_size_limit = 10485760 as size_limit_ok
from storage.buckets where id = 'resumes';

select tgname as trigger_name from pg_trigger
where tgrelid = 'public.applications'::regclass and not tgisinternal
order by tgname;

-- Transactional integration test: temporary users/records are fully rolled back.
begin;
insert into auth.users(id,email) values
('00000000-0000-4000-9000-000000000001','jobos-test-a@example.invalid'),
('00000000-0000-4000-9000-000000000002','jobos-test-b@example.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-9000-000000000001',true);
insert into public.saved_jobs(job_id) values ('00000000-0000-4000-8000-000000000101');
insert into public.user_job_states(job_id,ignored_at) values ('00000000-0000-4000-8000-000000000102',now());
insert into public.applications(job_id,status) values ('00000000-0000-4000-8000-000000000101','applied');
update public.applications set status='interview';
do $$ begin
 if (select count(*) from public.saved_jobs) <> 1 then raise exception 'Save failed'; end if;
 if (select count(*) from public.user_job_states where ignored_at is not null) <> 1 then raise exception 'Ignore failed'; end if;
 if (select count(*) from public.applications where status='interview' and applied_at is not null) <> 1 then raise exception 'Application transition failed'; end if;
 if (select count(*) from public.application_events) <> 2 then raise exception 'Atomic history failed'; end if;
 begin
   insert into public.application_events(application_id,user_id,type)
   select id,user_id,'note_added' from public.applications;
   raise exception 'Client can fabricate history';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-9000-000000000002',true);
do $$ begin
 if exists(select 1 from public.saved_jobs) or exists(select 1 from public.applications) or exists(select 1 from public.application_events) or exists(select 1 from public.user_job_states) then raise exception 'Cross-user data leak'; end if;
 begin
   insert into public.saved_jobs(user_id,job_id) values ('00000000-0000-4000-9000-000000000001','00000000-0000-4000-8000-000000000102');
   raise exception 'Cross-user write allowed';
 exception when insufficient_privilege then null; end;
end $$;
rollback;

select 'owner_flow_passed_and_rolled_back' as result
where not exists(select 1 from auth.users where id in ('00000000-0000-4000-9000-000000000001','00000000-0000-4000-9000-000000000002'));

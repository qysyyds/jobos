-- Explicit sample catalog for first-run acceptance. No verified openings.
begin;
insert into public.companies(id,name) values
('00000000-0000-4000-8000-000000000001','JobOS Sample Company') on conflict(id) do nothing;
insert into public.jobs(id,company_id,title,location,country_code,workplace,employment_type,description,apply_url,category) values
('00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000001','[Sample] Actuarial Co-op','Toronto, ON','CA','hybrid','co-op','Test fixture only. Not a verified opening.','https://example.com/jobos-demo/actuarial','Actuarial'),
('00000000-0000-4000-8000-000000000102','00000000-0000-4000-8000-000000000001','[Sample] Data Analyst Intern','Toronto, ON','CA','hybrid','internship','Test fixture only. Not a verified opening.','https://example.com/jobos-demo/data','Data'),
('00000000-0000-4000-8000-000000000103','00000000-0000-4000-8000-000000000001','[Sample] Risk Analyst Co-op','Waterloo, ON','CA','onsite','co-op','Test fixture only. Not a verified opening.','https://example.com/jobos-demo/risk','Risk')
on conflict(id) do nothing;
commit;

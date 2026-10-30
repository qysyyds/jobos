import type { Company, Job } from "@/types/domain";
export const companies: Company[] = [{id:"manulife",name:"Manulife",website:null,logoUrl:null},{id:"rbc",name:"RBC",website:null,logoUrl:null},{id:"sunlife",name:"Sun Life",website:null,logoUrl:null}];
const samples: Pick<Job, "id" | "companyId" | "title" | "location" | "workplace" | "employmentType">[] = [
 {id:"demo-1",companyId:"manulife",title:"Actuarial Co-op",location:"Toronto, ON",workplace:"hybrid",employmentType:"co-op"},
 {id:"demo-2",companyId:"rbc",title:"Data Analyst Intern",location:"Toronto, ON",workplace:"hybrid",employmentType:"internship"},
 {id:"demo-3",companyId:"sunlife",title:"Risk Analyst Co-op",location:"Waterloo, ON",workplace:"onsite",employmentType:"co-op"}
];
export const jobs: Job[] = samples.map(job => ({...job,countryCode:"CA",description:"Illustrative role for the JobOS skeleton. This is not a verified opening.",applyUrl:"",source:"demo",sourceId:job.id,postedAt:null,ingestedAt:"2026-10-29T00:00:00Z",expiresAt:null}));

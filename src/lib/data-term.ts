type Listing = {last_seen_at?:string; description?:string; title:string; employment_type:string; category?:string|null; deadline_at?:string|null};
export function dataTerm(job:Listing, now=Date.now()){
  if(job.last_seen_at && now-Date.parse(job.last_seen_at)>72*3600000 && !job.deadline_at)return '';
  const t=job.title;
  if(job.deadline_at && Date.parse(job.deadline_at)<now) return '';
  if(!/\b2027\b/.test(t+' '+(job.description||''))) return '';
  if(!['co-op','internship'].includes(job.employment_type) && !/\b(intern(ship)?|student|co[ -]?op|stagiaire)\b/i.test(t)) return '';
  if(job.category!=='Data & Analytics' && !/data (analy|scien|report|insight|management)|analytics|business intelligence|business analyst|operations analyst|research & insights|business insights|customer experience analyst|reporting analyst|CX operations|customer (insights|success operations)|analyse de données/i.test(t)) return '';
  if(/\b(winter|january|jan|hiver)\b/i.test(t)) return 'Winter';
  if(!/summer|may|mai|été/i.test(t)){
    const start=job.description?.match(/(?:start(?: date|ing)?|work term|term begins)\s*[:–-]?\s*(?:in )?(January|May|Winter|Summer)\s*(?:\d{1,2},? )?2027/i);
    return start?(/winter|january/i.test(start[1])?'Winter':'Summer'):'';
  }
  return /\b(summer|may|mai)\b|été/i.test(t)?'Summer':'';
}

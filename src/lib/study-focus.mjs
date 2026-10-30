const fold=v=>String(v||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
export function studyReasons(job){
 const title=fold(job.title),description=fold(job.description);
 const reasons=[];
 if(/actuar|actuaire|pricing|tarification|reserving/.test(title))reasons.push('Actuarial / pricing');
 if(/pension|retirement|defined benefit|retraite/.test(title))reasons.push('Pension / retirement');
 if(/\b(risk|risque|quantitative|quant|portfolio|asset.liability|investment analytics|valuation|total fund)\b/.test(title))reasons.push('Risk / quantitative finance');
 if(/\b(data|statistic\w*|statistique\w*|analytics|analytique\w*|modelling|modeling|machine learning|econometric\w*)\b/.test(title))reasons.push('Statistics / data');
 // Require education/qualification context; pension benefits boilerplate is not a match.
 if(!reasons.length&&/\b(degree|studying|enrolled|pursuing|education|qualifications|bachelor|master|etudes|baccalaureat)\b[^.\n]{0,180}\b(actuarial|actuariat|statistics|statistique\w*|mathematics|mathematique\w*|econometrics)\b/.test(description))reasons.push('Relevant degree listed');
 return reasons;
}
export function isInternship(job){return ['internship','co-op'].includes(job.employment_type)||/\b(intern(ship)?|co[ -]?op|student|stagiaire|stage|etudiant[e]?)\b/.test(fold(job.title));}
export function isStudyInternship(job){return isInternship(job)&&studyReasons(job).length>0;}

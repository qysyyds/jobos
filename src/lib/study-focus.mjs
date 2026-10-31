const fold=v=>String(v||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
export function studyReasons(job){
 const title=fold(job.title),description=fold(job.description);
 const reasons=[];
 if(/actuar|actuaire|pricing|tarification|reserving/.test(title))reasons.push('Actuarial / pricing');
 if(/\b(ratings?|credit research|credit analytics|credit risk)\b/.test(title))reasons.push('Credit / ratings analysis');
 if(/\b(catastrophe|exposure|accumulation|underwriting analytics|claims analytics)\b/.test(title))reasons.push('Insurance / catastrophe analytics');
 if(/\b(ai applications|workflow automation|process automation)\b/.test(title))reasons.push('AI applications / workflows');
 if(/pension|retirement|defined benefit|retraite/.test(title))reasons.push('Pension / retirement');
 if(/\b(risk|risque|quantitative|quant|portfolio|asset.liability|investment analytics|valuation|total fund)\b/.test(title))reasons.push('Risk / quantitative finance');
 if((!/data cent(er|re)|silicon hardware/.test(title)||/data scien|statistic|analytics/.test(title))&&/\b(data|statistic\w*|statistique\w*|analytics|analytique\w*|modelling|modeling|machine learning|econometric\w*)\b/.test(title))reasons.push('Statistics / data');
 // Require education/qualification context; pension benefits boilerplate is not a match.
 if(!reasons.length&&/\b(degree|studying|enrolled|pursuing|education|qualifications|bachelor|master|etudes|baccalaureat)\b[^.\n]{0,180}\b(actuarial|actuariat|statistics|statistique\w*|mathematics|mathematique\w*|econometrics)\b/.test(description))reasons.push('Relevant degree listed');
 return reasons;
}
export function isInternship(job){return ['internship','co-op'].includes(job.employment_type)||/\b(intern(ship)?|co[ -]?op|student|stagiaire|stage|etudiant[e]?)\b/.test(fold(job.title));}
export function isStudyInternship(job){return isInternship(job)&&studyReasons(job).length>0;}

// Conservative explicit signals, not inferred eligibility or an admission probability.
export function qualificationSignals(job){
 const title=fold(job.title),description=fold(job.description);
 const notes=[];
 if(/\bph\.?d\b/.test(title)||/currently pursuing a ph\.?d/.test(description))notes.push('PhD required — not an undergraduate match');
 if(/\b(master['’]s|masters|msc)\b/.test(title))notes.push("Title specifies a master's-level role — check degree requirement");
 if(/undergraduate students in their penultimate year of study only/.test(description))notes.push('Undergraduate penultimate year only');
 if(/\bwinter\s*2027\b/.test(title))notes.push('Title lists Winter 2027 — confirm exact dates');
 if(/\bsummer\s*2027\b/.test(title))notes.push('Title lists Summer 2027 — confirm exact dates');
 const duration=title.match(/\b(\d+)[ -]months?\b/);if(duration&&Number(duration[1])>8)notes.push(`Title lists ${duration[1]} months — longer than the January–August plan`);
 if(/\b8[ -]month|\beight[ -]month/.test(title))notes.push('Title lists 8 months — confirm start date');
 return notes;
}

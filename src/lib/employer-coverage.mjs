// Explicit mappings only. Group membership must never be inferred from fuzzy names.
export function employerSources(employer,sources,links=[]){return sources.filter(s=>s.name===employer.name||employer.aliases.includes(s.name)||links.some(l=>l.employerId===employer.id&&l.provider===s.provider&&l.board===s.board));}

export const SECTOR_LABELS={
 'Actuarial consulting':'精算／福利咨询',
 'Insurance & reinsurance':'保险／再保险',
 'Pension & investment':'养老金／投资机构',
 'Banking & credit':'银行／信贷',
 'Government & public sector':'政府／监管／公共机构',
 'Data & business analytics':'企业／科技／商业分析',
 'Health & research':'医疗／科研机构'
};
export const ROLE_CATEGORIES=[
 {id:'actuarial',label:'精算／定价／准备金',pattern:/actuarial|pricing|reserving/i},
 {id:'pension',label:'养老金／退休金',pattern:/pension|retirement/i},
 {id:'insurance',label:'保险承保／理赔',pattern:/underwriting|claims|catastrophe/i},
 {id:'risk',label:'风险／模型验证',pattern:/risk|model validation|fraud/i},
 {id:'data',label:'数据分析／商业智能',pattern:/data|analytics|business intelligence/i},
 {id:'statistics',label:'统计／生物统计',pattern:/statistic|biostatistic/i},
 {id:'investment',label:'投资／量化／ALM',pattern:/investment|portfolio|quantitative|\bALM\b/i},
 {id:'policy',label:'政策／经济研究',pattern:/policy|economic research/i},
 {id:'ai',label:'AI／机器学习／流程自动化',pattern:/\bAI\b|machine learning|automation/i},
 {id:'finance',label:'财务／金融分析',pattern:/finance|financial|accounting|audit/i},
 {id:'benefits',label:'福利／健康咨询',pattern:/benefits|health analytics/i}
];
export const foldEmployerText=s=>String(s).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
export function employerRoleIds(employer){return ROLE_CATEGORIES.filter(r=>r.pattern.test(employer.roles)).map(r=>r.id);}
export function matchesEmployerTaxonomy(employer,filters,hasActuarialEvidence){
 if(filters.affiliation==='actuarial'&&!hasActuarialEvidence||filters.affiliation==='other'&&hasActuarialEvidence)return false;
 if(filters.sector!=='all'&&employer.sector!==filters.sector)return false;
 const ids=employerRoleIds(employer);if(filters.role!=='all'&&!ids.includes(filters.role))return false;
 const searchable=[employer.name,...employer.aliases,employer.sector,SECTOR_LABELS[employer.sector]||'',employer.roles,...ROLE_CATEGORIES.filter(r=>ids.includes(r.id)).map(r=>r.label)].join(' ');
 return foldEmployerText(searchable).includes(foldEmployerText(filters.query.trim()));
}

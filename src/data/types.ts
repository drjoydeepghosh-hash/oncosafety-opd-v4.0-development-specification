export type SettingId = 'neo' | 'adj' | 'locally' | 'def' | 'metastatic' | 'relapse' | 'maint';
export type DrugType = 'cytotoxic' | 'adc' | 'ici' | 'targeted' | 'antibody' | 'bispecific' | 'cellular' | 'endocrine' | 'imid' | 'proteasome' | 'supportive' | 'other';
export interface Toxicity { id: string; clinician: string; patient: string; advice: string; urgent: string; monitor: string }
export interface Drug { id: string; name: string; cls: string; type: DrugType; common: string[]; serious: string[]; modules: string[] }
export interface Diagnosis { id: string; name: string; group: string; cargSite: 'gi' | 'gu' | 'other' | 'heme'; khoranaSite: 'very_high' | 'high' | 'standard' | 'na'; staging: string; family: 'solid' | 'heme'; v32: string[]; aliases: string[] }
export interface Component { drug: string; dose: string; schedule: string; confirmedIn?: string | null }
export interface Regimen { id: string; name: string; cycle: string; components: Component[]; indications: { dx: string; setting: SettingId }[]; aliases: string[]; radiation: boolean; specialist: boolean; note: string }
export interface Rate { group: 'overall' | 'specific' | 'serious'; endpoint: string; label: string; value: string; comparator: string }
export interface Evidence { id: string; pmid: string; regimens: string[]; match: 'exact' | 'related'; note: string; population: string; dx: string[]; comparatorArm: string; rates: Rate[]; source: string; doseText: string | null; followUp: string | null; reviewed: string }
export interface Publication { pmid: string; title: string; journal: string; year: string; doi: string; authors: string; cite: string }
export interface SafetyModule { id: string; title: string; relevance: string; risks: [string, string][]; baseline: string[]; monitoring: string[]; refs: string[] }

import type { Diagnosis, Drug, Evidence, Publication, Regimen, SafetyModule, SettingId, Toxicity } from './types';
import dx from './generated/diagnoses.json';
import rg from './generated/regimens.json';
import dr from './generated/drugs.json';
import tx from './generated/toxicities.json';
import ev from './generated/evidence.json';
import pb from './generated/publications.json';
import md from './generated/modules.json';
export * from './types';
export const DIAGNOSES = dx as unknown as Diagnosis[];
export const REGIMENS = rg as unknown as Regimen[];
export const DRUGS = dr as unknown as Record<string, Drug>;
export const TOXICITIES = tx as unknown as Record<string, Toxicity>;
export const EVIDENCE = ev as unknown as Evidence[];
export const PUBLICATIONS = pb as unknown as Record<string, Publication>;
export const MODULES = md as unknown as Record<string, SafetyModule>;
export const DX = Object.fromEntries(DIAGNOSES.map((d) => [d.id, d])) as Record<string, Diagnosis | undefined>;
export const REG = Object.fromEntries(REGIMENS.map((r) => [r.id, r])) as Record<string, Regimen | undefined>;

export const SETTING_LABEL: Record<SettingId, string> = {
  neo: 'Neoadjuvant / perioperative', adj: 'Adjuvant', locally: 'Locally advanced / unresectable', def: 'Definitive / curative-intent',
  metastatic: 'Metastatic / advanced', relapse: 'Relapsed / refractory / later line', maint: 'Maintenance / consolidation',
};
export function settingsFor(d: Diagnosis | undefined): { id: SettingId; label: string }[] {
  const ids: SettingId[] = d?.family === 'heme' ? ['def', 'relapse', 'maint'] : ['neo', 'adj', 'locally', 'def', 'metastatic', 'relapse', 'maint'];
  return ids.map((id) => ({ id, label: d?.family === 'heme' && id === 'def' ? 'First line / induction' : SETTING_LABEL[id] }));
}
export function regimensFor(dxId: string, setting: string): Regimen[] {
  return REGIMENS.filter((r) => r.indications.some((i) => i.dx === dxId && (!setting || i.setting === setting)));
}

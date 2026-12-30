import { readFileSync } from 'node:fs'; import { join } from 'node:path';
import type { Diagnosis, Regimen } from '../../src/data/types';
const j = (f: string) => JSON.parse(readFileSync(join(process.cwd(), 'src/data/generated', f + '.json'), 'utf8'));
export const DIAGNOSES = j('diagnoses') as Diagnosis[]; export const REGIMENS = j('regimens') as Regimen[];
export const DX = Object.fromEntries(DIAGNOSES.map((d) => [d.id, d])); export const REG = Object.fromEntries(REGIMENS.map((r) => [r.id, r]));

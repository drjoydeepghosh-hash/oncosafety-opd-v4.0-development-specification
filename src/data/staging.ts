// Staging frameworks. Automatic stage groups exist ONLY where the full grouping table was checked against a published source.
export interface StagingSystem {
  id: string; label: string; edition: string; kind: 'tnm-auto' | 'tnm' | 'list';
  T?: string[]; N?: string[]; M?: string[]; stages: string[]; stageLabel: string; note?: string; ref?: string;
  group?: (t: string, n: string, m: string) => string | null;
}
const GEN_T = ['TX', 'T0', 'Tis', 'T1', 'T1a', 'T1b', 'T1c', 'T2', 'T2a', 'T2b', 'T3', 'T3a', 'T3b', 'T4', 'T4a', 'T4b'];
const GEN_N = ['NX', 'N0', 'N1', 'N1a', 'N1b', 'N1c', 'N2', 'N2a', 'N2b', 'N2c', 'N3', 'N3a', 'N3b'];
const GEN_M = ['M0', 'M1', 'M1a', 'M1b', 'M1c'];
const GEN_S = ['0', 'I', 'IA', 'IB', 'IC', 'II', 'IIA', 'IIB', 'IIC', 'III', 'IIIA', 'IIIB', 'IIIC', 'IV', 'IVA', 'IVB', 'IVC', 'Not staged / pending'];
const EXTENT = ['Localised', 'Locally advanced', 'Metastatic', 'Recurrent', 'Not staged / pending'];
const CLIN = 'The stage group is chosen by the clinician. This app does not calculate it for this cancer.';

/** AJCC 8 exocrine pancreas. */
export function pancreas8(t: string, n: string, m: string): string | null {
  if (m === 'M1') return 'IV';
  if (m !== 'M0' || !t || !n || t === 'TX' || n === 'NX') return null;
  if (t === 'Tis') return n === 'N0' ? '0' : null;
  if (t === 'T4' || (n === 'N2' && /^T[123]$/.test(t))) return 'III';
  if (n === 'N1' && /^T[123]$/.test(t)) return 'IIB';
  return n === 'N0' ? ({ T1: 'IA', T2: 'IB', T3: 'IIA' } as Record<string, string>)[t] ?? null : null;
}
/** AJCC 8 distal bile duct. */
export function distalBileDuct8(t: string, n: string, m: string): string | null {
  if (m === 'M1') return 'IV';
  if (m !== 'M0' || !t || !n || t === 'TX' || n === 'NX') return null;
  if (t === 'Tis') return n === 'N0' ? '0' : null;
  if (t === 'T4') return 'IIIB';
  if (n === 'N2') return 'IIIA';
  const k = t + n;
  return ({ T1N0: 'I', T1N1: 'IIA', T2N0: 'IIA', T2N1: 'IIB', T3N0: 'IIB', T3N1: 'IIB' } as Record<string, string>)[k] ?? null;
}
const LUNG9: Record<string, string[]> = { // N0, N1, N2a, N2b, N3
  T1a: ['IA1', 'IIA', 'IIB', 'IIIA', 'IIIB'], T1b: ['IA2', 'IIA', 'IIB', 'IIIA', 'IIIB'], T1c: ['IA3', 'IIA', 'IIB', 'IIIA', 'IIIB'],
  T2a: ['IB', 'IIB', 'IIIA', 'IIIB', 'IIIB'], T2b: ['IIA', 'IIB', 'IIIA', 'IIIB', 'IIIB'],
  T3: ['IIB', 'IIIA', 'IIIA', 'IIIB', 'IIIC'], T4: ['IIIA', 'IIIA', 'IIIB', 'IIIB', 'IIIC'],
};
/** TNM 9th edition, lung. */
export function lung9(t: string, n: string, m: string): string | null {
  if (m === 'M1a' || m === 'M1b') return 'IVA';
  if (m === 'M1c1' || m === 'M1c2') return 'IVB';
  if (m !== 'M0') return null;
  const i = ['N0', 'N1', 'N2a', 'N2b', 'N3'].indexOf(n);
  return i < 0 ? null : LUNG9[t]?.[i] ?? null;
}
const FIGO = ['I', 'IA', 'IB', 'IC', 'II', 'IIA', 'IIB', 'IIIA', 'IIIB', 'IIIC', 'IVA', 'IVB', 'Not staged / pending'];
const S = (id: string, label: string, edition: string, stages: string[], note = CLIN, stageLabel = 'Stage / risk group'): StagingSystem => ({ id, label, edition, kind: 'list', stages, stageLabel, note });
const TNM = (id: string, label: string, edition: string, o: Partial<StagingSystem> = {}): StagingSystem => ({ id, label, edition, kind: 'tnm', T: GEN_T, N: GEN_N, M: GEN_M, stages: GEN_S, stageLabel: 'Stage group', note: CLIN + ' T, N and M options are generic. Use only the categories your site-specific manual defines.', ...o });

export const STAGING: Record<string, StagingSystem> = Object.fromEntries([
  { id: 'tnm_pancreas8', label: 'AJCC TNM – exocrine pancreas', edition: 'AJCC 8th edition', kind: 'tnm-auto', T: ['TX', 'Tis', 'T1', 'T2', 'T3', 'T4'], N: ['NX', 'N0', 'N1', 'N2'], M: ['M0', 'M1'], stages: ['0', 'IA', 'IB', 'IIA', 'IIB', 'III', 'IV'], stageLabel: 'Stage group', group: pancreas8, ref: '40507371', note: 'Stage group is calculated from T, N and M.' },
  { id: 'tnm_distalbd8', label: 'AJCC TNM – distal bile duct', edition: 'AJCC 8th edition', kind: 'tnm-auto', T: ['TX', 'Tis', 'T1', 'T2', 'T3', 'T4'], N: ['NX', 'N0', 'N1', 'N2'], M: ['M0', 'M1'], stages: ['0', 'I', 'IIA', 'IIB', 'IIIA', 'IIIB', 'IV'], stageLabel: 'Stage group', group: distalBileDuct8, ref: '29510611', note: 'Stage group is calculated from T, N and M.' },
  { id: 'tnm_lung9', label: 'TNM – lung', edition: 'TNM 9th edition', kind: 'tnm-auto', T: ['TX', 'Tis', 'T1a', 'T1b', 'T1c', 'T2a', 'T2b', 'T3', 'T4'], N: ['NX', 'N0', 'N1', 'N2a', 'N2b', 'N3'], M: ['M0', 'M1a', 'M1b', 'M1c1', 'M1c2'], stages: ['0', 'IA1', 'IA2', 'IA3', 'IB', 'IIA', 'IIB', 'IIIA', 'IIIB', 'IIIC', 'IVA', 'IVB'], stageLabel: 'Stage group', group: lung9, ref: '40663374', note: 'Stage group is calculated from T, N and M. TX and Tis are not grouped automatically.' },
  TNM('tnm_ajcc8', 'AJCC / UICC TNM (site-specific)', 'Edition in use at your centre: AJCC 8th, or Version 9 where released'),
  TNM('tnm_crc', 'AJCC TNM – colon and rectum', 'AJCC 8th edition (diagnoses to 2026) or Version 9 (from 2027)', { T: ['TX', 'T0', 'Tis', 'T1', 'T2', 'T3', 'T4a', 'T4b'], N: ['NX', 'N0', 'N1a', 'N1b', 'N1c', 'N2a', 'N2b'], M: ['M0', 'M1a', 'M1b', 'M1c'], stages: ['0', 'I', 'IIA', 'IIB', 'IIC', 'IIIA', 'IIIB', 'IIIC', 'IVA', 'IVB', 'IVC', 'Not staged / pending'], note: CLIN + ' AJCC Version 9 changes colon and rectal stage groups, so confirm which edition applies.' }),
  TNM('tnm_clin', 'AJCC TNM – anal canal', 'AJCC 8th edition or Version 9', { T: ['TX', 'T0', 'Tis', 'T1', 'T2', 'T3', 'T4'], N: ['NX', 'N0', 'N1a', 'N1b', 'N1c'], M: ['M0', 'M1'] }),
  TNM('tnm_npc', 'AJCC TNM – nasopharynx', 'AJCC 8th edition or Version 9'),
  TNM('tnm_rcc', 'AJCC TNM – kidney', 'AJCC 8th edition', { stages: ['I', 'II', 'III', 'IV', 'Not staged / pending'] }),
  TNM('breast8', 'AJCC TNM – breast (anatomic and prognostic stage)', 'AJCC 8th edition', { note: CLIN + ' Prognostic stage also needs grade, ER, PR, HER2 and sometimes a genomic score. Record which stage you use in the details box.' }),
  TNM('prostate', 'AJCC TNM – prostate, with PSA and Grade Group', 'AJCC 8th edition', { stages: ['Low risk', 'Intermediate risk', 'High risk', 'I', 'II', 'III', 'IVA', 'IVB', 'mHSPC – low volume', 'mHSPC – high volume', 'mCRPC', 'Not staged / pending'], note: CLIN + ' Record PSA and Grade Group in the details box.' }),
  TNM('sarcoma', 'AJCC TNM with grade – sarcoma', 'AJCC 8th edition', { note: CLIN + ' Record tumour grade and site in the details box.' }),
  TNM('net', 'AJCC / ENETS TNM with WHO grade – neuroendocrine', 'AJCC 8th edition / ENETS; WHO 2022 grade', { note: CLIN + ' Record WHO grade and Ki-67 in the details box.' }),
  TNM('igcccg', 'AJCC TNM-S with IGCCCG risk – germ cell', 'AJCC 8th edition; IGCCCG', { stages: ['Stage I', 'Stage II', 'Stage III', 'IGCCCG good risk', 'IGCCCG intermediate risk', 'IGCCCG poor risk', 'Not staged / pending'] }),
  S('bclc', 'BCLC – hepatocellular carcinoma', 'BCLC 2022', ['0 (very early)', 'A (early)', 'B (intermediate)', 'C (advanced)', 'D (terminal)', 'Not staged / pending'], CLIN + ' Record Child-Pugh class in the details box.', 'BCLC stage'),
  S('gist', 'GIST – extent and risk group', 'Size, mitotic count and site', ['Localised – low risk', 'Localised – intermediate risk', 'Localised – high risk', 'Metastatic / unresectable', 'Not staged / pending']),
  S('vaLung', 'Limited / extensive stage', 'Two-stage clinical system; TNM may be added in details', ['Limited stage', 'Extensive stage', 'Not staged / pending'], CLIN, 'Disease extent'),
  S('masaoka', 'Masaoka–Koga / TNM – thymic tumours', 'Masaoka–Koga', ['I', 'IIa', 'IIb', 'III', 'IVa', 'IVb', 'Not staged / pending']),
  S('figo_ovary', 'FIGO – ovary, fallopian tube, peritoneum', 'FIGO 2014', ['IA', 'IB', 'IC1', 'IC2', 'IC3', 'IIA', 'IIB', 'IIIA1', 'IIIA2', 'IIIB', 'IIIC', 'IVA', 'IVB', 'Not staged / pending'], CLIN, 'FIGO stage'),
  S('figo_endo', 'FIGO – endometrium', 'FIGO 2023 or 2009 (state which)', ['IA', 'IB', 'IC', 'II', 'IIIA', 'IIIB', 'IIIC1', 'IIIC2', 'IVA', 'IVB', 'IVC', 'Not staged / pending'], CLIN, 'FIGO stage'),
  S('figo_cervix', 'FIGO – cervix', 'FIGO 2018', ['IA1', 'IA2', 'IB1', 'IB2', 'IB3', 'IIA1', 'IIA2', 'IIB', 'IIIA', 'IIIB', 'IIIC1', 'IIIC2', 'IVA', 'IVB', 'Not staged / pending'], CLIN, 'FIGO stage'),
  S('figo_generic', 'FIGO – site-specific', 'Current FIGO edition for the site', FIGO, CLIN, 'FIGO stage'),
  S('figo_gtn', 'FIGO stage with WHO risk score – GTN', 'FIGO / WHO', ['I – low risk (score 0–6)', 'II – low risk (score 0–6)', 'III – low risk (score 0–6)', 'I – high risk (score ≥7)', 'II – high risk (score ≥7)', 'III – high risk (score ≥7)', 'IV', 'Not staged / pending']),
  S('lugano', 'Lugano / Ann Arbor – lymphoma', 'Lugano 2014', ['I', 'IE', 'II', 'IIE', 'II bulky', 'III', 'IV', 'Not staged / pending'], CLIN + ' Record B symptoms, bulk and IPI / FLIPI / IPS in the details box.'),
  S('rai_binet', 'Rai / Binet – CLL', 'Modified Rai; Binet', ['Rai 0', 'Rai I', 'Rai II', 'Rai III', 'Rai IV', 'Binet A', 'Binet B', 'Binet C', 'Not staged / pending']),
  S('riss', 'R-ISS / ISS – myeloma', 'R-ISS 2015', ['R-ISS I', 'R-ISS II', 'R-ISS III', 'ISS I', 'ISS II', 'ISS III', 'Not staged / pending']),
  S('eln_aml', 'ELN risk and disease status – AML', 'ELN 2022', ['Favourable', 'Intermediate', 'Adverse', 'In remission – MRD negative', 'In remission – MRD positive', 'Relapsed / refractory', 'Pending']),
  S('apl', 'Sanz risk – APL', 'White-cell based risk', ['Low / intermediate risk (WBC ≤10 ×10⁹/L)', 'High risk (WBC >10 ×10⁹/L)', 'Relapsed', 'Pending']),
  S('all_risk', 'Risk, Ph status and MRD – ALL', 'Clinician-assigned', ['Standard risk', 'High risk', 'Ph-positive', 'In remission – MRD negative', 'In remission – MRD positive', 'Relapsed / refractory', 'Pending']),
  S('cml', 'Disease phase – CML', 'WHO / ELN', ['Chronic phase', 'Accelerated phase', 'Blast phase', 'Major molecular response', 'Pending'], CLIN, 'Disease phase'),
  S('ipss', 'IPSS-R / IPSS-M – MDS', 'IPSS-R 2012; IPSS-M 2022', ['Very low', 'Low', 'Intermediate / moderate', 'High', 'Very high', 'Pending'], CLIN, 'Risk group'),
  S('mpn', 'Subtype risk score – MPN', 'DIPSS / MIPSS70 / ELN risk (state which)', ['Low', 'Intermediate-1', 'Intermediate-2', 'High', 'Pending'], CLIN, 'Risk group'),
  S('tnmb', 'TNMB stage – cutaneous T-cell lymphoma', 'ISCL / EORTC', ['IA', 'IB', 'IIA', 'IIB', 'IIIA', 'IIIB', 'IVA1', 'IVA2', 'IVB', 'Not staged / pending']),
  S('who_cns', 'WHO CNS grade', 'WHO CNS 2021', ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Pending'], CLIN + ' TNM staging is not used. Record IDH, MGMT and 1p/19q in the details box.', 'WHO grade'),
  S('disease', 'Disease status', 'No anatomic stage group', ['Newly diagnosed', 'Smouldering / asymptomatic', 'Active disease', 'In remission', 'Relapsed / refractory', 'Pending'], CLIN, 'Disease status'),
  S('generic', 'Disease extent', 'No site-specific system built in', EXTENT, CLIN, 'Disease extent'),
].map((s) => [s.id, s as StagingSystem]));

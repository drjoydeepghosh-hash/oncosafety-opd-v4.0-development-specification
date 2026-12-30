import { expect, type Page } from '@playwright/test';
import { DX, REG } from './data';
import { STAGING } from '../../src/data/staging';
import { CHARLSON } from '../../src/engine/calc';
import { FLAG_LABEL } from '../../src/engine/flags';
import type { Scenario } from '../scenarios';
export async function pick(page: Page, id: string, text: string, optionId: string) {
  const c = page.locator('#' + id); await c.click(); await c.fill(text); await page.locator(`#${id}-o-${optionId}`).click();
}
export const openDetails = async (page: Page) => { const t = page.locator('#tab-details'); if (await t.isVisible()) await t.click(); };
export const generate = (page: Page) => page.getByRole('button', { name: 'Generate Assessment' }).click();
export async function fillScenario(page: Page, s: Scenario) {
  await pick(page, 'dx', DX[s.dx]!.name.replace(/[()]/g, ' ').slice(0, 24), s.dx);
  if (s.setting) await page.locator('#setting').selectOption(s.setting);
  if (s.tnm) for (const [i, k] of (['t', 'n', 'm'] as const).entries()) await page.locator('#' + k).selectOption(s.tnm[i]!);
  if (s.stage && !STAGING[DX[s.dx]!.staging]!.group) await page.locator('#stage').selectOption(s.stage);
  await pick(page, 'regimen', REG[s.regimen]!.name.slice(0, 20), s.regimen);
  if (s.intensity) await page.locator('#intensity').selectOption(s.intensity);
  await page.locator('#age').fill(s.age); await page.locator('#sex').selectOption(s.sex);
  if (s.h) await page.locator('#height').fill(s.h); if (s.w) await page.locator('#weight').fill(s.w);
  if (s.ecog) await page.locator('#ecog').selectOption(s.ecog);
  const Q = { fall: /^Fall in/, adl: /^Needs assistance/, weight: /^Significant recent/, mobility: /^Reduced mobility/, tox: /^Significant toxicity/ } as const;
  for (const [k, v] of Object.entries(s.q ?? {})) await page.getByRole('group', { name: Q[k as keyof typeof Q] }).getByRole('radio', { name: v![0]!.toUpperCase() + v!.slice(1), exact: true }).check({ force: true });
  for (const [k, v] of Object.entries(s.labs ?? {})) { const [n, u] = v.split(' '); await page.locator('#lab-' + k).fill(n!); if (u) await page.locator('#lab-' + k).locator('..').locator('select').selectOption(u); }
  if (s.labs?.ast) { await page.locator('#astUln').fill('40'); await page.locator('#altUln').fill('40'); }
  for (const [k, v] of Object.entries(s.carg ?? {})) await page.locator('#carg-' + k).selectOption(v);
  for (const c of s.charlson ?? []) await page.getByRole('checkbox', { name: CHARLSON.find((x) => x.id === c)!.label }).check();
  for (const f of s.flags ?? []) await page.getByRole('checkbox', { name: FLAG_LABEL[f]!, exact: true }).check();
}
/** Nothing may push the page sideways. */
export async function noSideScroll(page: Page) {
  const bad = await page.evaluate(() => { const w = document.documentElement.clientWidth; const o: string[] = []; if (document.documentElement.scrollWidth > w) o.push('document'); document.querySelectorAll('.pane').forEach((p) => { if (p.clientWidth && p.scrollWidth > p.clientWidth + 1) o.push(p.id); }); return o; });
  expect(bad).toEqual([]);
}

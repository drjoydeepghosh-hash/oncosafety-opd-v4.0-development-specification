// Characterises the supplied V3.2 file, so that V4 can be checked for lost functions. Known V3.2 defects are recorded as they are.
import { expect, test } from '@playwright/test'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const URL32 = pathToFileURL('baseline/OncoSafety_OPD_v3.2.html').href; const cat = JSON.parse(readFileSync('baseline/v32-catalogue.json', 'utf8'));
const T = (page: import('@playwright/test').Page, f: string) => page.evaluate(f);
test.beforeEach(async ({ page }) => { await page.goto(URL32); });
test('loads with a filled diagnosis list and no script error', async ({ page }) => { const errs: string[] = []; page.on('pageerror', (e) => errs.push(e.message)); await page.reload(); expect(await page.locator('#cancer option').count()).toBeGreaterThan(100); expect(errs).toEqual([]); });
test('catalogue snapshot is unchanged', async ({ page }) => { const n = await T(page, 'Object.values(ONCO_TEST.cancerCategories).flat().length'); expect(n).toBe(Object.values(cat.cats).flat().length); });
test('regimen list follows diagnosis and setting', async ({ page }) => { await page.locator('#cancer').selectOption('Pancreatic ductal adenocarcinoma'); const a = await page.locator('#regimen option').allTextContents(); await page.locator('#cancer').selectOption('Diffuse large B-cell lymphoma'); const b = await page.locator('#regimen option').allTextContents(); expect(a.join()).not.toBe(b.join()); });
test('pancreatic stage grouping', async ({ page }) => { expect(await T(page, "JSON.stringify([ONCO_TEST.pancreaticStage('T2','N1','M0'),ONCO_TEST.pancreaticStage('T4','N0','M0'),ONCO_TEST.pancreaticStage('T1','N0','M1')])")).toMatch(/IIB.*III.*IV/); });
test('generates both reports; copy, print and clear controls exist', async ({ page }) => {
  await page.locator('#cancer').selectOption('Pancreatic ductal adenocarcinoma'); await page.locator('#regimen').selectOption({ index: 1 }); await page.locator('#age').fill('60'); await page.locator('#generate').click();
  await expect(page.locator('#doctorText')).not.toBeEmpty(); await expect(page.locator('#patientText')).not.toBeEmpty(); for (const id of ['copyDoctor', 'printDoctor', 'copyPatient', 'printPatient', 'reset']) await expect(page.locator('#' + id)).toBeVisible();
});
test('known defect: many diagnoses have no regimen', async ({ page }) => { const names = Object.values(cat.cats).flat() as string[]; const none = names.filter((n) => !Object.values(cat.reg[n] ?? {}).some((x) => (x as string[]).length)); expect(none.length).toBeGreaterThan(40); expect(await page.title()).toBeTruthy(); });
test('known defect: Upper tract urothelial carcinoma option is corrupted by a line break', async ({ page }) => { const v = await page.locator('#cancer option').evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value)); expect(v).not.toContain('Upper tract urothelial carcinoma'); });

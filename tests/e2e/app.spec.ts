import { expect, test, type Page } from '@playwright/test'; import JSZip from 'jszip'; import { readFile } from 'node:fs/promises';
import { DIAGNOSES, DX, REG, REGIMENS } from './data'; import { STAGING } from '../../src/data/staging'; import { SCENARIOS } from '../scenarios'; import { fillScenario, generate, noSideScroll, openDetails, pick } from './helpers';
const clin = (p: Page) => p.getByTestId('report-clinician').locator('.report'), pat = (p: Page) => p.getByTestId('report-patient').locator('.report');
const crc = SCENARIOS.find((s) => s.id === 'crc')!;
const external: string[] = [], errors: string[] = [];
test.beforeEach(async ({ page, baseURL }) => { external.length = errors.length = 0; page.on('request', (r) => { if (!r.url().startsWith(baseURL!) && !/^(blob|data):/.test(r.url())) external.push(r.url()); }); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(`${m.text()} ${m.location().url}`); }); await page.goto('/'); });
test.afterEach(() => { expect(external, 'no request may leave the app').toEqual([]); expect(errors).toEqual([]); });

for (const s of SCENARIOS) test(`scenario ${s.id}: ${s.title}`, async ({ page }) => {
  await fillScenario(page, s); await generate(page); await expect(clin(page)).toBeVisible();
  if (await page.locator('#tab-assessment').isVisible()) await expect(page.locator('#tab-assessment')).toHaveAttribute('aria-selected', 'true');
  const c = await clin(page).innerText(), t = await pat(page).innerText();
  // Section headings are checked case-insensitively; layout differs between table and stacked view, so text is checked, not position.
  for (const e of s.expect.clinician) typeof e === 'string' ? expect(c).toContain(e) : /Not entered|Hb, TLC|Still needed/.test(e.source) ? expect(c.replace(/\s+/g, ' ')).toMatch(e) : expect(c.replace(/\s+/g, ' ')).toMatch(e);
  (s.expect.notClinician ?? []).forEach((e) => expect(c).not.toMatch(e)); s.expect.patient.forEach((e) => expect(t).toMatch(e)); (s.expect.notPatient ?? []).forEach((e) => expect(t).not.toMatch(e));
  expect(c + t).not.toMatch(/\\n|undefined|NaN|\*\*/); expect(t).not.toMatch(/how likely are serious side effects/i); await noSideScroll(page);
});

test.describe('dropdowns', () => {
  test('every diagnosis: own staging, regimen list, no pancreatic rule elsewhere', async ({ page }, info) => {
    test.setTimeout(240_000); test.skip(!info.project.name.endsWith('desktop'), 'exhaustive sweep runs on desktop projects');
    for (const d of DIAGNOSES) {
      await page.locator('#dx').click(); await page.locator('#dx').fill(d.name); await page.locator(`#dx-o-${d.id}`).click(); await expect(page.locator('#dx')).toHaveValue(d.name);
      const sys = STAGING[d.staging]!; await expect(page.getByTestId('staging').locator('h3')).toHaveText(sys.label); if (d.id !== 'pdac') await expect(page.getByTestId('staging')).not.toContainText(/pancreas/i);
      await page.locator('#regimen').click(); const ids = await page.locator('#regimen-list [role=option]').evaluateAll((o) => o.map((x) => x.id.replace('regimen-o-', ''))); await page.keyboard.press('Escape');
      const want = REGIMENS.filter((r) => r.indications.some((i) => i.dx === d.id)).map((r) => r.id); expect(ids.sort(), d.id).toEqual([...want, 'custom'].sort());
      if (!want.length) await expect(page.getByTestId('no-regimen')).toBeVisible();
    }
  });
  test('every native select has options and accepts each of them', async ({ page }) => {
    await fillScenario(page, SCENARIOS.find((s) => s.id === 'older')!); await page.locator('.left summary').click();
    for (const sel of await page.locator('.left select').all()) { const v = await sel.locator('option').evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value)); expect(v.length).toBeGreaterThan(1); const id = await sel.getAttribute('id'); if (id === 'setting') continue; const keep = await sel.inputValue(); for (const x of v) { await sel.selectOption(x); await expect(sel).toHaveValue(x); } await sel.selectOption(keep); }
  });
  test('five quick questions offer Yes, No and Unknown', async ({ page }) => { const g = page.locator('section', { hasText: 'Five quick questions' }).getByRole('group'); await expect(g).toHaveCount(5); for (const x of await g.all()) { await expect(x.getByRole('radio')).toHaveCount(3); for (const n of ['Yes', 'No', 'Unknown']) { await x.getByText(n, { exact: true }).click(); await expect(x.getByRole('radio', { name: n, exact: true })).toBeChecked(); } } });
  test('setting filters regimens; changing diagnosis clears what no longer fits', async ({ page }) => {
    await pick(page, 'dx', 'Pancreatic', 'pdac'); await page.locator('#setting').selectOption('adj'); await page.locator('#regimen').click(); const n = await page.locator('#regimen-list [role=option]').count(); await page.keyboard.press('Escape'); expect(n).toBeGreaterThan(1);
    await page.locator('#setting').selectOption(''); await page.locator('#regimen').click(); expect(await page.locator('#regimen-list [role=option]').count()).toBeGreaterThan(n); await page.keyboard.press('Escape');
    await pick(page, 'regimen', 'mFOLFIRINOX', 'mfolfirinox'); await page.locator('#t').selectOption('T2'); await page.locator('#n').selectOption('N1'); await page.locator('#m').selectOption('M0'); await expect(page.getByTestId('auto-stage')).toHaveText('Stage IIB');
    await pick(page, 'dx', 'Diffuse', 'dlbcl'); await expect(page.getByText(/Diagnosis changed/)).toBeVisible(); await expect(page.locator('#regimen')).toHaveValue(''); await expect(page.getByTestId('auto-stage')).toHaveCount(0); await expect(page.locator('#t')).toHaveCount(0);
  });
  test('search all regimens', async ({ page }) => { await pick(page, 'dx', 'Colon', 'colon'); await page.locator('#regimen').click(); await page.locator('#regimen').fill('R-CHOP-21'); await expect(page.locator('#regimen-list')).toContainText('No match'); await page.keyboard.press('Escape'); await page.getByRole('checkbox', { name: 'Search all regimens' }).check(); await pick(page, 'regimen', 'R-CHOP-21', 'rchop'); await expect(page.getByText(/not listed in this app for/)).toBeVisible(); });
});
test('diagnosis without a curated regimen leads to a custom regimen', async ({ page }) => {
  const d = DIAGNOSES.find((x) => x.id !== 'other' && !REGIMENS.some((r) => r.indications.some((i) => i.dx === x.id))) ?? DX.other!;
  await pick(page, 'dx', d.name.replace(/[()]/g, ' '), d.id); if (d.id === 'other') await page.locator('#customDx').fill('Rare tumour');
  if (!REGIMENS.some((r) => r.indications.some((i) => i.dx === d.id))) await expect(page.getByTestId('no-regimen')).toBeVisible();
  await page.getByRole('button', { name: 'Build custom regimen' }).click(); await pick(page, 'cd-0', 'Docetaxel', 'docetaxel'); await page.getByTestId('custom').getByLabel('Dose').fill('60 mg/m² IV'); await page.getByTestId('custom').getByLabel('Days / schedule').fill('Day 1');
  await page.getByRole('button', { name: 'Add drug' }).click(); await pick(page, 'cd-1', 'not listed', 'other'); await page.getByLabel('Drug name').fill('Study drug X'); await page.locator('#age').fill('50'); await page.locator('#sex').selectOption('female');
  await generate(page); await expect(page.getByText(/Choose a drug type for/).first()).toBeVisible(); await page.getByLabel('Drug class').selectOption('targeted'); await generate(page);
  await expect(clin(page)).toContainText('Docetaxel 60 mg/m² IV, day 1'); await expect(clin(page)).toContainText('Study drug X'); await expect(clin(page)).toContainText('No published rates are shown for custom regimens');
});
test('editing a curated regimen turns it into a custom one', async ({ page }) => { await fillScenario(page, crc); await page.getByRole('button', { name: 'Change drugs, doses or schedule' }).click(); await page.getByTestId('custom').getByLabel('Dose').first().fill('65 mg/m² IV'); await generate(page); await expect(clin(page)).toContainText('Oxaliplatin 65 mg/m² IV'); await expect(clin(page)).toContainText('No published rates are shown for custom regimens'); });
test('missing required fields are listed and nothing is generated', async ({ page }) => { await generate(page); await expect(page.getByText('Select a diagnosis.')).toBeVisible(); await expect(page.getByText('Enter age.')).toBeVisible(); await expect(page.getByTestId('report-clinician')).toHaveCount(0); await expect(page.locator('#dx')).toBeFocused(); });
test('invalid values block the report', async ({ page }) => { await fillScenario(page, crc); await page.locator('#lab-hb').fill('125'); await expect(page.getByText(/outside the plausible range/)).toBeVisible(); await generate(page); await expect(page.getByTestId('report-clinician')).toHaveCount(0); await page.locator('#lab-hb').locator('..').locator('select').selectOption('g/L'); await expect(page.getByText(/outside the plausible range/)).toHaveCount(0); await page.locator('#age').fill('abc'); await expect(page.getByText('Age: use digits only.')).toBeVisible(); });
test('live calculations', async ({ page }) => { await fillScenario(page, SCENARIOS.find((s) => s.id === 'older')!); await expect(page.getByTestId('bmi')).toContainText('20.2'); await expect(page.getByTestId('renal')).toContainText('CrCl 25 mL/min'); await expect(page.getByTestId('renal')).toContainText('eGFR 36'); await expect(page.getByTestId('charlson')).toContainText('3'); await page.getByRole('checkbox', { name: /^Diabetes – with/ }).check(); await expect(page.getByRole('checkbox', { name: /^Diabetes – unc/ })).not.toBeChecked(); });
test('stale reports cannot be exported', async ({ page }) => { await fillScenario(page, crc); await generate(page); const b = page.getByRole('button', { name: 'Copy Clinician Report', exact: true }); await expect(b).toBeEnabled(); await openDetails(page); await page.locator('#age').fill('62'); const t = page.locator('#tab-assessment'); if (await t.isVisible()) await t.click(); await expect(page.getByText('Details have changed.')).toBeVisible(); await expect(b).toBeDisabled(); await generate(page); await expect(b).toBeEnabled(); await expect(clin(page)).toContainText('62 years'); });

test('Word downloads', async ({ page }) => {
  await page.getByLabel('Name or ID (optional)').fill('SYNTHETIC-01'); await fillScenario(page, crc); await generate(page);
  for (const [name, file, word] of [['Download Clinician Report as Word', /^OncoSafety_Clinician_Report_\d{4}-\d\d-\d\d\.docx$/, 'mFOLFOX6'], ['Download Patient Counselling as Word', /^OncoSafety_Patient_Counselling_\d{4}-\d\d-\d\d\.docx$/, 'Common side effects']] as const) {
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name, exact: true }).click()]); expect(d.suggestedFilename()).toMatch(file); expect(d.suggestedFilename()).not.toContain('SYNTHETIC');
    const z = await JSZip.loadAsync(await readFile((await d.path())!)); const x = await z.file('word/document.xml')!.async('string'); expect(x).toContain(word); expect(x).toContain('w:w="11906"'); expect(x).not.toContain('\\n');
  }
});
test('copy gives formatted text and a plain-text version', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'clipboard contents can only be read back in Chromium'); await fillScenario(page, crc); await generate(page);
  for (const [n, h] of [['Copy Clinician Report', '1. Patient summary'], ['Copy Patient Counselling', 'Common side effects']] as const) await expect(async () => { /* the system clipboard is shared by parallel tests, so retry */ await page.getByRole('button', { name: n, exact: true }).click(); await expect(page.locator('.toast')).toContainText('copied'); const c = await page.evaluate(async () => { const i = (await navigator.clipboard.read())[0]!; return { h: await (await i.getType('text/html')).text(), t: await (await i.getType('text/plain')).text() }; }); expect(c.h).toContain(`>${h}</h2>`); expect(c.h).toMatch(/style=/); expect(c.t).toContain(h.toUpperCase()); expect(c.t.split('\n').length).toBeGreaterThan(20); expect(c.t).not.toMatch(/\\n|<[a-z]/); }).toPass({ timeout: 20_000 });
});
test('copy buttons confirm in every engine', async ({ page }) => { await fillScenario(page, crc); await generate(page); await page.getByRole('button', { name: 'Copy Patient Counselling', exact: true }).click(); await expect(page.locator('.toast')).toContainText('copied'); });
test('print shows only the chosen report on A4', async ({ page, browserName }) => {
  await page.evaluate(() => { window.print = () => undefined; }); await fillScenario(page, crc); await generate(page); await page.getByRole('button', { name: 'Print Patient Counselling' }).click(); await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#root')).toBeHidden(); await expect(page.locator('#print-root')).toBeVisible(); await expect(page.locator('#print-root')).toContainText('About your cancer treatment'); await expect(page.locator('#print-root')).not.toContainText('Treatment toxicity assessment'); await expect(page.locator('#print-root button')).toHaveCount(0);
  if (browserName === 'chromium') { const pdf = (await page.pdf({ preferCSSPageSize: true, path: 'test-results/print-patient.pdf' })).toString('latin1'); expect(pdf).toMatch(/MediaBox \[0 0 59[45](\.\d+)? 84[12]/); expect((pdf.match(/\/Type \/Page\b/g) ?? []).length).toBe(1); }
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await expect(page.locator('#print-root')).toBeEmpty();
});
test('clinician print', async ({ page, browserName }) => { test.skip(browserName !== 'chromium', 'PDF output is Chromium only'); await page.evaluate(() => { window.print = () => undefined; }); await fillScenario(page, SCENARIOS.find((s) => s.id === 'older')!); await generate(page); await page.getByRole('button', { name: 'Print Clinician Report' }).click(); await page.emulateMedia({ media: 'print' }); expect(await page.locator('#print-root thead').first().evaluate((e) => getComputedStyle(e).display), 'tables print as tables, not as the stacked phone layout').toBe('table-header-group'); const pdf = (await page.pdf({ preferCSSPageSize: true, path: 'test-results/print-clinician.pdf' })).toString('latin1'); const n = (pdf.match(/\/Type \/Page\b/g) ?? []).length; expect(n).toBeGreaterThan(0); expect(n).toBeLessThanOrEqual(2); });
test('clear all data, refresh and storage', async ({ page }) => {
  await page.getByLabel('Name or ID (optional)').fill('SYNTHETIC-02'); await fillScenario(page, crc); await generate(page); expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, '']); expect(page.url()).not.toMatch(/[?#]/);
  const cached = await page.evaluate(async () => { let s = ''; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) s += r.url + '\n'; return s; }); expect(cached).not.toContain('SYNTHETIC');
  await page.getByRole('button', { name: 'Clear All Data' }).click(); await page.getByRole('button', { name: 'Clear everything' }).click(); await expect(page.locator('#dx')).toHaveValue(''); await expect(page.locator('#age')).toHaveValue(''); await expect(page.getByTestId('report-clinician')).toHaveCount(0);
  await page.locator('#age').fill('55'); await page.reload(); await expect(page.locator('#age')).toHaveValue('');
});
test('keyboard only', async ({ page }, info) => {
  test.skip(!info.project.name.endsWith('desktop'), 'keyboard journey runs on desktop projects');
  await page.locator('#dx').focus(); await page.keyboard.type('hodgkin'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); await expect(page.locator('#dx')).toHaveValue(/Hodgkin/);
  await page.locator('#regimen').focus(); await page.keyboard.type('ABVD'); await page.keyboard.press('Enter'); await expect(page.locator('#regimen')).toHaveValue(REG.abvd!.name); await page.locator('#age').focus(); await page.keyboard.type('30'); await page.locator('#sex').selectOption('female');
  await page.getByRole('group', { name: /^Fall in/ }).getByRole('radio').first().focus(); await page.keyboard.press('ArrowRight'); await expect(page.getByRole('group', { name: /^Fall in/ }).getByRole('radio', { name: 'No', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Generate Assessment' }).focus(); await page.keyboard.press('Enter'); await expect(clin(page)).toBeVisible();
});
test('layout: panels, tabs, Generate button', async ({ page }) => {
  await noSideScroll(page); const g = page.getByRole('button', { name: 'Generate Assessment' }); await expect(g).toBeInViewport(); const narrow = page.viewportSize()!.width < 900;
  if (narrow) { await expect(page.getByRole('tab')).toHaveText(['Patient Details', 'Assessment']); await expect(page.locator('#panel-assessment')).toBeHidden(); } else { await expect(page.locator('#panel-details')).toBeVisible(); await expect(page.locator('#panel-assessment')).toBeVisible(); }
  const last = page.getByLabel('Hospital emergency number for the patient sheet'); await last.scrollIntoViewIfNeeded(); const a = (await last.boundingBox())!, b = (await page.locator('.bar').boundingBox())!; expect(a.y + a.height).toBeLessThanOrEqual(b.y + 1);
  if (narrow) for (const el of await page.locator('.bar .btn, .tabs button, .topbtns button, #dx, #age, #sex').all()) expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(43);
});
test('works offline after the first visit', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright WebKit does not support service workers with offline emulation'); await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined)); await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true); await page.reload(); await fillScenario(page, crc); await generate(page); await expect(clin(page)).toContainText('mFOLFOX6'); const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download Patient Counselling as Word' }).click()]); expect(d.suggestedFilename()).toMatch(/docx$/); await context.setOffline(false);
});
test('manifest and icons', async ({ page, request }) => { const m = await (await request.get('/manifest.webmanifest')).json(); expect(m.display).toBe('standalone'); for (const i of m.icons) expect((await request.get('/' + i.src)).ok()).toBe(true); await expect(page.locator('link[rel=apple-touch-icon]')).toHaveCount(1); });

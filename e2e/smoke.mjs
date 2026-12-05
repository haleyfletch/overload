// End-to-end smoke test of the built web app in an iPhone-sized Chrome.
// Usage: node e2e/smoke.mjs <url> <screenshot-dir>
// Fails (exit 1) on any page error or if a step can't find what it expects.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:8080/overload/';
const out = process.argv[3] ?? 'e2e-shots';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

let n = 0;
const shot = async (name) => { await page.waitForTimeout(400); await page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}.jpg`, type: 'jpeg', quality: 60 }); };
const step = (name) => console.log('STEP', name);
const btn = (name) => page.locator(`role=button[name="${name}"i] >> visible=true`).first();
const vis = (text) => page.locator(`text=${text} >> visible=true`).first();

// Seed one finished workout 3 days ago: bench 100x8, 100x8, 95x8 (lb).
const day = 86400000, t0 = Date.now() - 3 * day;
const seed = {
  id: 'seed1', ownerId: null, createdAt: t0, updatedAt: t0, deletedAt: null, name: 'Seeded upper', templateId: null,
  startedAt: t0, finishedAt: t0 + 3600000, unit: 'lb', notes: '',
  exercises: [{ id: 'e1', exerciseId: 'b-bench-press-barbell', sets: [
    { id: 's0', type: 'warmup', weight: 45, reps: 10, done: true },
    { id: 's1', type: 'working', weight: 100, reps: 8, done: true },
    { id: 's2', type: 'working', weight: 100, reps: 8, done: true },
    { id: 's3', type: 'working', weight: 95, reps: 8, done: true }] },
    { id: 'e2', exerciseId: 'b-bulgarian-split-squat-dumbbell', sets: [
    { id: 'u1', type: 'working', weight: 25, reps: 10, repsRight: 9, done: true },
    { id: 'u2', type: 'working', weight: 25, reps: 10, repsRight: 9, done: true }] }],
};
// Test in on-device mode (no sign-in), whether or not this build has accounts configured.
await page.addInitScript((w) => {
  localStorage.setItem('overload:localMode', '1');
  if (!localStorage.getItem('ov:w:seed1')) localStorage.setItem('ov:w:seed1', JSON.stringify(w));
}, seed);

try {
step('open');
await page.goto(url, { waitUntil: 'networkidle' });
await page.getByText('Start workout').filter({ visible: true }).first().waitFor();
await shot('start-empty');

step('add example templates');
await btn('Add two examples').click();
await page.getByText('Upper body').filter({ visible: true }).first().waitFor();
await shot('start-templates');

step('start Upper body');
await btn('Start').first().click();
await page.getByText('Bench Press (Barbell)').filter({ visible: true }).first().waitFor();
await page.getByText(/Next: 100 lb × 9/).filter({ visible: true }).first().waitFor();
await shot('workout-suggestions');

step('swap option on set 1');
await page.getByRole('button', { name: /Previous 100 × 8, suggestion/ }).first().click();
await page.getByText(/Next: 105 lb × 8/).filter({ visible: true }).first().waitFor();
await shot('workout-swapped');

step('log set 1 from suggestion (empty boxes)');
await page.getByRole('checkbox', { name: 'Complete set' }).first().click();
await page.getByText(/rest/).filter({ visible: true }).first().waitFor();
await shot('workout-set-logged-rest');

step('type set 2 manually');
await page.getByLabel('Weight').nth(1).fill('100');
await page.getByLabel('Reps').nth(1).fill('10');
await page.getByRole('checkbox', { name: 'Complete set' }).nth(1).click();
await btn('Skip').click();

step('single-leg exercise');
{
  const add = page.getByText('+ Add exercises').filter({ visible: true }).first();
  await add.scrollIntoViewIfNeeded().catch(() => {});
  await add.click({ timeout: 5000 }).catch(() => add.evaluate((el) => (el.closest('[role=button]') ?? el).click()));
}
await page.locator('[placeholder="Search exercises"] >> visible=true').first().fill('bulgarian');
await page.waitForTimeout(700); // let the sheet finish sliding up
{
  const row = page.getByText('Bulgarian Split Squat (Dumbbell)').filter({ visible: true }).first();
  await row.scrollIntoViewIfNeeded().catch(() => {});
  await row.click({ timeout: 5000 }).catch(() => row.evaluate((el) => (el.closest('[role=button]') ?? el).click()));
}
await page.locator('role=button[name=/^Add \\(1\\)/] >> visible=true').first().click();
await page.getByText(/Next: 25 lb × 10 per side/).filter({ visible: true }).first().waitFor();
await page.getByText(/Right side was 1 rep behind/).filter({ visible: true }).first().waitFor();
await page.getByText(/Next: 25 lb × 10 per side/).filter({ visible: true }).first().scrollIntoViewIfNeeded();
await shot('single-leg-suggestion');
await page.getByLabel('Left reps').first().fill('11');
await page.getByLabel('Right reps').first().fill('10');
await page.getByLabel('Left reps').first().locator('xpath=ancestor::div[.//*[@aria-label="Complete set"]][1]').getByRole('checkbox', { name: 'Complete set' }).click();
await btn('Skip').click().catch(() => {});
await shot('single-leg-logged');

step('exercise menu');
await page.getByRole('button', { name: 'Exercise options' }).first().click();
await page.getByText('Target rep range (drives suggestions)').filter({ visible: true }).first().waitFor();
await shot('exercise-menu');
await btn('Done').click();

step('finish');
await btn('Finish').click();
await page.getByText('Finish workout?').filter({ visible: true }).first().waitFor();
await shot('finish-dialog');
await page.getByRole('button', { name: 'Finish', exact: true }).last().click();
await page.getByText('Update template?').filter({ visible: true }).first().waitFor({ timeout: 3000 }).then(() => btn('Keep original').click()).catch(() => {});
await page.getByText('Workout complete').filter({ visible: true }).first().waitFor();
await shot('workout-complete');
await btn('Done').click();

step('history');
await vis('Seeded upper').waitFor();
await shot('history');
await vis('Upper body').click();
await vis('Do this workout again').waitFor();
await shot('history-detail');
await btn('Back').click();

step('exercises tab');
await page.getByRole('tab', { name: /Exercises/ }).click().catch(async () => page.getByText('Exercises').last().click());
await page.locator('[placeholder="Search exercises"] >> visible=true').first().fill('bench');
await vis('Bench Press (Barbell)').click({ force: true });
await vis('Est. 1-rep max').waitFor();
await shot('exercise-detail');
await btn('Back').click({ force: true });

step('settings');
await page.getByRole('tab', { name: /Settings/ }).click().catch(async () => page.getByText('Settings').last().click());
await vis('Units & progression').waitFor();
await shot('settings');

step('dark mode start screen');
await page.emulateMedia({ colorScheme: 'dark' });
await page.getByRole('tab', { name: /Workout/ }).click().catch(async () => page.getByText('Workout').last().click());
await shot('start-dark');

} catch (e) {
  await page.screenshot({ path: `${out}/99-failure.jpg`, type: 'jpeg', quality: 60 }).catch(() => {});
  console.error('FAILED:', e.message.split('\n')[0]);
  await browser.close();
  process.exit(1);
}
await browser.close();
const real = errors.filter((e) => !/favicon|fonts\.g/.test(e));
if (real.length) { console.error('PAGE ERRORS:\n' + real.join('\n')); process.exit(1); }
console.log('SMOKE OK');

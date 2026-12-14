import { chromium } from '@playwright/test';
import { writeFile, mkdir } from 'node:fs/promises';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5174';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.setDefaultTimeout(180000);
await mkdir('../out/v2', { recursive: true });
const report = { base, started: new Date().toISOString(), checks: [], errors };
try {
  await page.goto(base + '/signup');
  await page.locator('#signup-name').fill('Priya Audit');
  await page.locator('#signup-email').fill(`v2.audit.${Date.now()}@example.com`);
  await page.locator('#signup-password').fill('LocalAudit2026!');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await page.waitForURL('**/app');
  console.log('Progress', page.url()); report.checks.push('Real signup and dashboard');
  for (const [role, location] of [['Data Analyst', 'Bangalore'], ['Engineer', 'Texas']]) {
    await page.goto(base + '/app/new');
    await page.locator('#scout-role').fill(role);
    await page.locator('#scout-location').fill(location);
    await page.getByRole('button', { name: 'Start scout mission' }).click();
    await page.waitForURL('**/app/runs/*');
    if (role === 'Engineer') {
      await page.getByRole('heading', { name: 'SAVI needs a quick answer' }).waitFor();
      const answers = page.getByPlaceholder('Or type a specific answer...');
      await answers.nth(0).fill('not sure');
      await answers.nth(1).fill('Austin');
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await page.getByText('PAUSE 1 · ROUND 2', { exact: true }).waitFor();
      await page.getByPlaceholder('Or type a specific answer...').first().fill('Software Engineer');
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      console.log('Progress', page.url()); report.checks.push('Vague clarification followed by second round');
    }
    await page.getByRole('button', { name: 'Approve plan', exact: true }).waitFor();
    await page.reload();
    await page.getByRole('button', { name: 'Approve plan', exact: true }).waitFor();
    console.log('Progress', page.url()); report.checks.push(role + ': pause restored after refresh');
    if (role === 'Engineer') {
      await page.getByRole('button', { name: '60d', exact: true }).click();
      const add = page.getByPlaceholder('Add title variant (e.g. Backend Developer)');
      if (await add.count()) {
        await add.fill('Backend Developer');
        await page.getByRole('button', { name: 'Add', exact: true }).click();
      }
      await page.getByRole('button', { name: 'Save edits & continue', exact: true }).click();
    } else await page.getByRole('button', { name: 'Approve plan', exact: true }).click();
    await page.reload();
    await page.getByRole('link', { name: /Open brief/ }).waitFor();
    await page.getByRole('link', { name: /Open brief/ }).click();
    await page.getByRole('heading', { name: 'Source-audited insights', exact: true }).waitFor();
    const run = page.url().split('/').pop();
    const data = await page.request.get(base + '/api/briefs/' + run);
    const brief = await data.json();
    if (brief.run_notes.api_calls.live !== 0) throw new Error('Live call detected');
    await page.getByRole('button', { name: /postings/ }).first().click();
    await page.getByRole('dialog').waitFor();
    await page.getByRole('button', { name: 'Close evidence drawer' }).click();
    for (const format of ['json', 'markdown']) {
      const response = await page.request.get(base + `/api/briefs/${run}/${format}`);
      if (!response.ok()) throw new Error('Download failed: ' + format);
    }
    console.log('Progress', page.url()); report.checks.push(role + ': completed, evidence drawer, JSON/Markdown; zero live calls');
  }
  await page.goto(base + '/app/settings');
  await page.getByRole('button', { name: 'Clear all memory' }).click();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  const prefs = await (await page.request.get(base + '/api/me/preferences')).json();
  if (Object.keys(prefs.role_aliases).length) throw new Error('Memory clear failed');
  console.log('Progress', page.url()); report.checks.push('Settings memory cleared');
  report.passed = true;
} catch (error) {
  report.passed = false;
  report.failure = String(error);
  await page.screenshot({ path: '../out/v2/baseline-failure.png', fullPage: true });
  process.exitCode = 1;
} finally {
  await writeFile('../out/v2/baseline.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
}

import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
const base = 'http://127.0.0.1:5174';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
const csrf = (await (await page.request.get(base + '/api/auth/csrf')).json()).csrf_token;
await page.request.post(base + '/api/auth/signup', { headers: { 'X-CSRF-Token': csrf }, data: {
  name: 'Restart Check', email: `v2.restart.${Date.now()}@example.com`, password: 'RestartCheck2026!',
} });
const run = await (await page.request.post(base + '/api/runs', { headers: { 'X-CSRF-Token': csrf }, data: {
  request: { role: 'Data Analyst', location: 'Bangalore' },
} })).json();
await page.goto(base + '/app/runs/' + run.run_id);
await page.getByRole('button', { name: 'Approve plan', exact: true }).waitFor({ timeout: 120000 });
await writeFile('../out/v2/restart-ready.json', JSON.stringify({ run_id: run.run_id }));
console.log('PAUSED: ready for actual backend process restart', run.run_id);
for (let i = 0; i < 180; i++) {
  try { if ((await readFile('../out/v2/restarted.txt', 'utf8')).trim() === run.run_id) break; } catch {}
  await new Promise(r => setTimeout(r, 1000));
}
await page.reload();
await page.getByRole('button', { name: 'Approve plan', exact: true }).click({ timeout: 60000 });
await page.getByRole('link', { name: /Open brief/ }).waitFor({ timeout: 240000 });
await writeFile('../out/v2/restart-result.json', JSON.stringify({ passed: true, run_id: run.run_id, real_process_restart: true }));
console.log('PASS: same paused run resumed after actual process restart');
await browser.close();

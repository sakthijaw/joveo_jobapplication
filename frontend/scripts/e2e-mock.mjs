// Mock-mode browser journey. Runs against a Vite instance started with VITE_USE_MOCKS=true.
// It asserts that NO /api request ever leaves the page (proving the mock layer is the one in use).
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:5175',label='mock';
await mkdir('../out/v2',{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
const page=await context.newPage();page.setDefaultTimeout(60000);
const errors=[],apiRequests=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text());});
page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))apiRequests.push(r.url());});
const report={base,label,started:new Date().toISOString(),checks:[],errors};
const check=s=>{report.checks.push(s);console.log('PASS',s);};
const btn=(name)=>page.getByRole('button',{name,exact:true});
const shot=n=>page.screenshot({path:`../out/v2/mock-${n}.png`,fullPage:true});
async function openBrief(){await page.getByRole('link',{name:'Open brief',exact:true}).first().click();await page.getByRole('heading',{name:'Source-audited insights'}).waitFor();}
async function evidenceAndDownloads(tag){
  await page.getByRole('button',{name:/Inspect .* postings? for insight/}).first().click();await page.getByRole('dialog').waitFor();await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
  for(const f of ['JSON','Markdown']){const dl=page.waitForEvent('download');await btn('Download '+f).click();const d=await dl;const p=`../out/v2/mock-${tag}.${f==='JSON'?'json':'md'}`;await d.saveAs(p);}
}
try{
  // fresh state: ensure no saved mock state
  await page.goto(base+'/login');await page.evaluate(()=>localStorage.clear());await page.reload();
  await page.getByRole('button',{name:/Try the demo/}).click();
  await page.waitForURL('**/app**');
  // welcome overlay / onboarding may appear; skip politely
  await page.waitForTimeout(2500);
  check('Mock demo entry reaches the app without a backend');

  // ---------- A. clear request ----------
  await page.goto(base+'/app/new');await page.locator('#scout-role').fill('Data Analyst');await page.locator('#scout-location').fill('Bangalore');await page.locator('#scout-location').press('Enter');
  await page.waitForURL('**/app/runs/*');const runA=page.url().split('/').pop();
  await btn('Approve plan').waitFor({timeout:60000});
  if(await page.getByText('SAVI needs a quick answer').count())throw new Error('Clear request asked an unnecessary clarification');
  check('A: clear request goes straight to the approval pause');
  await page.reload();await btn('Approve plan').waitFor();check('A: refresh while paused restores the plan');
  await btn('Approve plan').click();
  await page.waitForTimeout(600);await page.reload(); // refresh while collecting
  await page.getByRole('link',{name:'Open brief',exact:true}).waitFor({timeout:90000});
  check('A: refresh during collection recovers and the run completes');
  await openBrief();await evidenceAndDownloads('clear');await shot('brief-clear');
  check('A: brief, evidence drawer (Escape closes), JSON and Markdown downloads');

  // ---------- B. ambiguous request ----------
  await page.goto(base+'/app/new');await page.locator('#scout-role').fill('Engineer');await page.locator('#scout-location').fill('Texas');await page.locator('#scout-location').press('Enter');
  await page.waitForURL('**/app/runs/*');const runB=page.url().split('/').pop();
  if(runA===runB)throw new Error('Runs share an id');
  await page.getByRole('heading',{name:'SAVI needs a quick answer'}).waitFor({timeout:60000});
  const answers=page.getByPlaceholder('Or type a specific answer...');
  await answers.nth(0).fill('not sure');await answers.nth(1).fill('Austin');await btn('Continue').click();
  await page.getByText('PAUSE 1 · ROUND 2',{exact:true}).waitFor({timeout:30000});
  check('B: a vague answer produces a narrower second clarification round');
  await page.reload();await page.getByText('PAUSE 1 · ROUND 2',{exact:true}).waitFor();check('B: refresh while paused keeps the second round');
  await page.getByPlaceholder('Or type a specific answer...').first().fill('Software Engineer');await btn('Continue').click();
  await btn('Approve plan').waitFor({timeout:60000});
  await page.reload();await btn('Approve plan').waitFor();
  await btn('60d').click();
  const add=page.getByPlaceholder('Add title variant (e.g. Backend Developer)');
  let added=false;if(await add.count()){await add.fill('Backend Developer');await btn('Add').click();added=true;}
  await shot('edited-plan');
  const pressed=await btn('60d').getAttribute('aria-pressed');if(pressed!=='true')throw new Error('60d chip does not expose aria-pressed=true');
  await btn('Save edits & continue').click();
  await page.waitForTimeout(500);await page.reload();
  await page.getByRole('link',{name:'Open brief',exact:true}).waitFor({timeout:90000});
  check(`B: edited plan (60d${added?' + Backend Developer':''}) resumes; refresh while running recovers`);
  await openBrief();await evidenceAndDownloads('ambiguous');await shot('brief-ambiguous');
  check('B: ambiguous brief, evidence and downloads');

  // templates are not shared between runs: a new clear run still has its own untouched brief
  await page.goto(base+'/app/new');await page.locator('#scout-role').fill('Data Analyst');await page.locator('#scout-location').fill('Bangalore');await page.locator('#scout-location').press('Enter');
  await page.waitForURL('**/app/runs/*');await btn('Approve plan').waitFor({timeout:60000});await btn('Approve plan').click();
  await page.getByRole('link',{name:'Open brief',exact:true}).waitFor({timeout:90000});await openBrief();
  check('Third run after an ambiguous run completes with its own brief');

  // ---------- memory ----------
  await page.goto(base+'/app/settings?tab=memory');await page.getByRole('heading',{name:'What SaVi remembers about you'}).waitFor();
  const forget=page.getByRole('button',{name:/^Forget /});const n=await forget.count();
  if(n>0){await forget.first().click();await page.waitForTimeout(400);if(await forget.count()!==n-1)throw new Error('Individual alias was not removed');check('Individual memory removal');}
  await btn('Clear all memory').click();await btn('Confirm delete').click();await page.getByRole('dialog').waitFor({state:'hidden'});
  if(await page.getByRole('button',{name:/^Forget /}).count())throw new Error('Memory not cleared');
  check('Complete memory clearing');
  // persistence of mock state across refresh
  await page.reload();await page.getByRole('heading',{name:'What SaVi remembers about you'}).waitFor();
  if(apiRequests.length)throw new Error('Real /api requests were made in mock mode: '+apiRequests.slice(0,3).join(', '));
  check('Zero /api requests: the mock implementation was active throughout');
  report.passed=errors.length===0;if(errors.length)throw new Error('Console errors: '+errors.slice(0,3).join(' | '));
}catch(e){report.passed=false;report.failure=String(e);await page.screenshot({path:'../out/v2/mock-failure.png',fullPage:true});process.exitCode=1;}
finally{report.finished=new Date().toISOString();await writeFile('../out/v2/e2e-mock.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser.close();}

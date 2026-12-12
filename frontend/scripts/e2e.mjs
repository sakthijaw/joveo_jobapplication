import { chromium } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:5174',label=process.env.TEST_LABEL||'dev';
await mkdir('../out/v2',{recursive:true});await mkdir('../docs/screenshots/v2',{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce',acceptDownloads:true});const page=await context.newPage();
page.setDefaultTimeout(120000);const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text());});
const report={base,label,started:new Date().toISOString(),checks:[],runs:[],errors};
const check=s=>{report.checks.push(s);console.log('PASS',s);};
const screenshot=async(name)=>page.screenshot({path:`../docs/screenshots/v2/${label}-${name}-1440.png`,fullPage:true});
try{
  report.budget_before=await(await page.request.get(base+'/api/system/budget')).json();
  if(report.budget_before.adzuna_mode!=='fixtures')throw new Error('Validation requires fixture mode');
  await page.goto(base+'/signup?role=Data%20Analyst&location=Bangalore');
  await page.locator('#signup-name').focus();await page.keyboard.type('Priya Validation');await page.keyboard.press('Tab');
  report.email=`savi.v2.${label}.${Date.now()}@example.com`;
  await page.keyboard.type(report.email);await page.keyboard.press('Tab');await page.keyboard.type('LocalValidation2026!');
  await page.keyboard.press('Tab');await page.keyboard.press('Tab');await page.keyboard.press('Enter');
  await page.waitForURL('**/app/onboarding**');await page.locator('.welcome-overlay').waitFor({state:'hidden'});
  await page.getByRole('button',{name:'INR',exact:true}).click();await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByRole('button',{name:'India',exact:true}).click();await page.getByRole('button',{name:'Continue',exact:true}).click();
  await screenshot('onboarding');await page.getByRole('button',{name:'Write my own question'}).click();await page.waitForURL('**/app/new**');
  await page.goto(base+'/app');await page.getByRole('heading',{name:/Good (morning|afternoon|evening)/}).waitFor();check('Keyboard signup, welcome, all onboarding steps and dashboard');
  for(const [role,location] of [['Data Analyst','Bangalore'],['Engineer','Texas']]){
    await page.goto(base+'/app/new');await page.locator('#scout-role').fill(role);await page.locator('#scout-location').fill(location);await page.locator('#scout-location').press('Enter');
    await page.waitForURL('**/app/runs/*');const run=page.url().split('/').pop();report.runs.push(run);
    if(role==='Engineer'){
      await page.getByRole('heading',{name:'SAVI needs a quick answer'}).waitFor();await screenshot('clarify');
      const answers=page.getByPlaceholder('Or type a specific answer...');await answers.nth(0).fill('not sure');await answers.nth(1).fill('Austin');
      await page.getByRole('button',{name:'Continue',exact:true}).click();await page.getByText('PAUSE 1 · ROUND 2',{exact:true}).waitFor();
      await page.getByPlaceholder('Or type a specific answer...').first().fill('Software Engineer');await page.getByRole('button',{name:'Continue',exact:true}).click();check('Vague answer leads to a narrower second clarification');
    }
    await page.getByRole('button',{name:'Approve plan',exact:true}).waitFor();await page.reload();await page.getByRole('button',{name:'Approve plan',exact:true}).waitFor();check(role+': paused refresh restores the plan');
    if(role==='Engineer'&&process.env.NO_RESTART!=='1'){
      await writeFile(`../out/v2/${label}-paused.json`,JSON.stringify({run_id:run}));console.log('RESTART_READY',run);
      let restarted=false;for(let i=0;i<180;i++){try{if((await readFile(`../out/v2/${label}-restarted.txt`,'utf8')).trim()===run){restarted=true;break;}}catch{}await page.waitForTimeout(1000);}if(!restarted)throw new Error('Actual restart marker not received');
      await page.reload();await page.getByRole('button',{name:'Approve plan',exact:true}).waitFor();check('Real backend process restart preserves the same paused run');
    }
    await screenshot(role==='Engineer'?'edited-plan':'plan');
    if(role==='Engineer'){
      await page.getByRole('button',{name:'60d',exact:true}).click();const add=page.getByPlaceholder('Add title variant (e.g. Backend Developer)');
      if(await add.count()){await add.fill('Backend Developer');await page.getByRole('button',{name:'Add',exact:true}).click();}
      await page.getByRole('button',{name:'Save edits & continue',exact:true}).click();
    }else await page.getByRole('button',{name:'Approve plan',exact:true}).click();
    await page.reload();await page.getByRole('link',{name:'Open brief',exact:true}).waitFor({timeout:240000});await screenshot(role==='Engineer'?'ambiguous-complete':'clear-complete');
    await page.getByRole('link',{name:'Open brief',exact:true}).click();await page.getByRole('heading',{name:'Source-audited insights'}).waitFor();
    const brief=await(await page.request.get(base+'/api/briefs/'+run)).json();if(brief.run_notes.api_calls.live!==0)throw new Error('Live posting calls were spent');if(!brief.charts)throw new Error('Chart contract extension missing');
    if(role==='Engineer'&&!brief.run_notes.questions_asked.some(q=>q.round===2))throw new Error('Second-round clarification not in brief');
    if(role==='Engineer'&&brief.run_notes.plan.max_days_old!==60)throw new Error('Plan edits were not preserved');
    await page.getByRole('button',{name:/Inspect .* postings for insight/}).first().click();await page.getByRole('dialog').waitFor();await page.getByRole('button',{name:'Close evidence drawer'}).waitFor();await screenshot('evidence-'+(role==='Engineer'?'ambiguous':'clear'));await page.keyboard.press('Escape');
    for(const format of ['JSON','Markdown']){const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download '+format,exact:true}).click();const d=await download;await d.saveAs(`../out/v2/${label}-${run}.${format==='JSON'?'json':'md'}`);}
    await screenshot('brief-'+(role==='Engineer'?'ambiguous':'clear'));check(role+': collecting refresh, checked brief, source drawer and both browser downloads');
    await context.storageState({path:`../out/v2/auth-${label}.json`});
  }
  await page.goto(base+'/app/settings?tab=memory');await page.getByRole('heading',{name:'What SaVi remembers about you'}).waitFor();await page.getByRole('button',{name:'Forget engineer',exact:true}).click();
  await page.getByRole('button',{name:'Forget engineer',exact:true}).waitFor({state:'hidden'});await page.getByRole('button',{name:'Clear all memory',exact:true}).click();await page.getByRole('button',{name:'Confirm delete',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});
  const prefs=await(await page.request.get(base+'/api/me/preferences')).json();if(Object.keys(prefs.role_aliases).length||Object.keys(prefs.location_aliases).length||prefs.currency)throw new Error('Memory was not deleted');check('Individual memory removal and confirmed complete preference deletion');
  report.budget_after=await(await page.request.get(base+'/api/system/budget')).json();if(report.budget_after.calls_used!==report.budget_before.calls_used)throw new Error('Ledger changed during validation');
  await context.storageState({path:`../out/v2/auth-${label}.json`});report.passed=errors.length===0;if(errors.length)throw new Error('Console errors or warnings were observed');
}catch(error){report.passed=false;report.failure=String(error);await page.screenshot({path:`../out/v2/${label}-e2e-failure.png`,fullPage:true});process.exitCode=1;}
finally{report.finished=new Date().toISOString();await writeFile(`../out/v2/e2e-${label}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser.close();}

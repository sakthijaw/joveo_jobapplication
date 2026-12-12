// Keyboard-only accessibility pass against a production-style build (real backend, fixtures).
// Every interaction below uses the keyboard; the mouse is never used to operate controls.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const base=process.env.TEST_BASE_URL||'http://localhost:8002';
await mkdir('../out/v2',{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const report={base,started:new Date().toISOString(),results:[],failures:[],tabOrders:{}};
const errors=[];
const ok=(name,detail='')=>{report.results.push({name,pass:true,detail});console.log('PASS',name,detail);};
const bad=(name,detail)=>{report.failures.push({name,detail});report.results.push({name,pass:false,detail});console.log('FAIL',name,detail);};
const expect=(cond,name,detail='')=>cond?ok(name,detail):bad(name,detail);
const label=`document.activeElement&&(document.activeElement.getAttribute('aria-label')||document.activeElement.innerText||document.activeElement.placeholder||document.activeElement.id||document.activeElement.tagName).trim().replace(/\\s+/g,' ').slice(0,40)`;

async function run(viewport,fn){
  const context=await browser.newContext({viewport,acceptDownloads:true});const page=await context.newPage();page.setDefaultTimeout(60000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text());});
  await context.addInitScript(()=>sessionStorage.setItem('savi:intro','1'));
  try{await fn(page,context);}catch(e){bad('Script aborted',String(e).slice(0,300));await page.screenshot({path:'../out/v2/a11y-failure.png',fullPage:true});}
  await context.close();
}
const act=(page)=>page.evaluate(label);
async function tabUntil(page,test,max=60,key='Tab'){const seen=[];for(let i=0;i<max;i++){await page.keyboard.press(key);const l=await act(page);seen.push(l);if(test(l))return {found:true,seen};}return {found:false,seen};}
const focusRing=(page)=>page.evaluate(()=>{const e=document.activeElement;if(!e)return false;const s=getComputedStyle(e);return (s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0)||(s.boxShadow&&s.boxShadow!=='none');});
const insideDialog=(page)=>page.evaluate(()=>{const d=document.querySelector('[role=dialog]');return !!d&&d.contains(document.activeElement);});

await run({width:1440,height:900},async(page)=>{
  const email=`savi.kbd.${Date.now()}@example.com`;
  // ---- Signup
  await page.goto(base+'/signup');await page.locator('#signup-name').waitFor();
  let r=await tabUntil(page,l=>l==='signup-name'||/name/i.test(l),20);report.tabOrders.signupStart=r.seen;
  await page.locator('#signup-name').focus();expect(await focusRing(page),'Signup: name field has a visible focus indicator');
  await page.keyboard.type('Keyboard Tester');await page.keyboard.press('Tab');await page.keyboard.type(email);await page.keyboard.press('Tab');await page.keyboard.type('short');
  const pw=page.locator('#signup-password');await page.keyboard.press('Tab');
  const toggle=await act(page);expect(/show|hide|password/i.test(toggle),'Signup: Tab reaches the password show/hide control',toggle);
  const before=await pw.getAttribute('type');await page.keyboard.press('Space');const after=await pw.getAttribute('type');
  expect(before==='password'&&after==='text','Signup: Space toggles password visibility',`${before}->${after}`);
  await page.keyboard.press('Enter');expect(await pw.getAttribute('type')==='password','Signup: Enter toggles it back');
  await page.keyboard.press('Tab');await page.keyboard.press('Enter'); // submit with invalid password
  await page.waitForTimeout(800);
  const err=await page.locator('[role=alert],.field-error,.form-error').allInnerTexts();
  expect(page.url().includes('/signup')&&err.join('').length>0,'Signup: invalid password is rejected with an inline message',err.join(' | ').slice(0,100));
  await pw.focus();await page.keyboard.press('Control+A');await page.keyboard.type('KeyboardTest2026!');
  await page.keyboard.press('Tab');await page.keyboard.press('Tab');await page.keyboard.press('Enter');
  await page.waitForURL('**/app/onboarding**');await page.locator('.welcome-overlay').waitFor({state:'hidden'});
  ok('Signup: valid form submits with Enter and lands on onboarding');
  // ---- Onboarding
  const inr=page.getByRole('button',{name:'INR',exact:true});await inr.focus();await page.keyboard.press('Space');
  expect(await inr.getAttribute('aria-pressed')==='true'||/accent|selected|active/.test(await inr.getAttribute('class')||''),'Onboarding: Space selects the currency chip');
  r=await tabUntil(page,l=>l==='Continue',10);expect(r.found,'Onboarding: Tab reaches Continue',r.seen.join(' > '));await page.keyboard.press('Enter');
  const india=page.getByRole('button',{name:'India',exact:true});await india.focus();await page.keyboard.press('Enter');
  r=await tabUntil(page,l=>l==='Continue',10);await page.keyboard.press('Enter');
  const own=page.getByRole('button',{name:'Write my own question'});await own.waitFor();await own.focus();await page.keyboard.press('Enter');
  await page.waitForURL('**/app/new**');ok('Onboarding: all three steps operable from the keyboard');
  // ---- New scout
  await page.locator('#scout-role').focus();await page.keyboard.type('Data Analyst');await page.keyboard.press('Tab');await page.keyboard.type('Bangalore');
  const more=page.getByRole('button',{name:/More options/i});
  if(await more.count()){await more.focus();const ex0=await more.getAttribute('aria-expanded');await page.keyboard.press('Enter');const ex1=await more.getAttribute('aria-expanded');expect(ex0==='false'&&ex1==='true','New scout: More options toggles with Enter and exposes aria-expanded',`${ex0}->${ex1}`);await page.keyboard.press('Space');}
  else bad('New scout: More options control not found','');
  await page.locator('#scout-location').focus();await page.keyboard.press('Enter');
  await page.waitForURL('**/app/runs/*');
  // ---- Plan pause
  const approve=page.getByRole('button',{name:'Approve plan',exact:true});await approve.waitFor({timeout:120000});
  const d60=page.getByRole('button',{name:'60d',exact:true});await d60.focus();await page.keyboard.press('Space');
  expect(await d60.getAttribute('aria-pressed')==='true','Plan: window chip exposes aria-pressed after Space');
  expect(await focusRing(page),'Plan: window chip has visible focus');
  // live region
  const live=await page.locator('[aria-live]').count();expect(live>0,'Run: an aria-live region exists for progress',`${live} region(s)`);
  await approve.focus();await page.keyboard.press('Enter');
  await page.getByRole('link',{name:'Open brief',exact:true}).waitFor({timeout:240000});
  const polite=await page.locator('[aria-live=polite]').count(),assertive=await page.locator('[aria-live=assertive]').count();
  ok('Run: completes after keyboard approval',`polite=${polite} assertive=${assertive}`);
  await page.getByRole('link',{name:'Open brief',exact:true}).focus();await page.keyboard.press('Enter');
  await page.getByRole('heading',{name:'Source-audited insights'}).waitFor();
  // ---- Evidence drawer focus trap
  const trig=page.getByRole('button',{name:/Inspect .* postings? for insight/}).first();await trig.focus();
  const trigName=await act(page);await page.keyboard.press('Enter');await page.getByRole('dialog').waitFor();
  expect(await insideDialog(page),'Drawer: focus moves into the dialog on open');
  let escaped=false;for(let i=0;i<25;i++){await page.keyboard.press('Tab');if(!await insideDialog(page)){escaped=true;break;}}
  expect(!escaped,'Drawer: 25 Tab presses never leave the dialog (trap holds)');
  escaped=false;for(let i=0;i<6;i++){await page.keyboard.press('Shift+Tab');if(!await insideDialog(page)){escaped=true;break;}}
  expect(!escaped,'Drawer: Shift+Tab stays inside the dialog');
  const ariaModal=await page.getByRole('dialog').getAttribute('aria-modal');expect(ariaModal==='true','Drawer: aria-modal="true"',String(ariaModal));
  await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
  expect(await act(page)===trigName,'Drawer: Escape closes it and focus returns to the trigger',`${trigName} vs ${await act(page)}`);
  // ---- Downloads / print
  for(const f of ['JSON','Markdown']){const b=page.getByRole('button',{name:'Download '+f,exact:true});await b.focus();const dl=page.waitForEvent('download');await page.keyboard.press('Enter');await dl;ok(`Brief: Download ${f} works from the keyboard`);}
  const pr=page.getByRole('button',{name:/Print/});expect(await pr.count()>0,'Brief: Print / Save as PDF control is a focusable button');
  // ---- Settings
  await page.goto(base+'/app/settings');await page.getByRole('heading',{level:1}).waitFor();
  const navItems=await page.locator('.settings-nav button, .settings-nav a').count();expect(navItems>=5,'Settings: five section controls present',String(navItems));
  const mem=page.locator('.settings-nav').getByText('Memory',{exact:true});await mem.focus();await page.keyboard.press('Enter');
  await page.getByRole('heading',{name:'What SaVi remembers about you'}).waitFor();ok('Settings: Memory panel opens with Enter');
  const forget=page.getByRole('button',{name:/^Forget /});
  if(await forget.count()){await forget.first().focus();await page.keyboard.press('Enter');ok('Settings: individual memory removal via keyboard');}
  const clear=page.getByRole('button',{name:'Clear all memory',exact:true});await clear.focus();await page.keyboard.press('Enter');await page.getByRole('dialog').waitFor();
  expect(await insideDialog(page),'Clear memory: focus is placed inside the confirmation dialog');
  escaped=false;for(let i=0;i<12;i++){await page.keyboard.press('Tab');if(!await insideDialog(page)){escaped=true;break;}}
  expect(!escaped,'Clear memory: Tab is trapped in the dialog');
  const bg=await page.evaluate(()=>{const d=document.querySelector('[role=dialog]');const main=document.querySelector('main');return {inert:!!(main&&(main.inert||main.getAttribute('aria-hidden')==='true'))};});
  report.tabOrders.clearMemoryBackgroundInert=bg;
  await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
  expect(await act(page)==='Clear all memory','Clear memory: Escape closes and returns focus to the trigger',await act(page));
  // ---- Skip link / nav order
  await page.goto(base+'/app');await page.getByRole('heading',{name:/Good (morning|afternoon|evening)/}).waitFor();
  const seen=[];for(let i=0;i<8;i++){await page.keyboard.press('Tab');seen.push(await act(page));}report.tabOrders.dashboardFirst8=seen;
  expect(seen[0]&&seen.length===8,'Dashboard: first eight Tab stops recorded',seen.join(' > '));
  // dashboard command bar
  await page.locator('input').first().focus();await page.keyboard.type('Nurse');await page.keyboard.press('Tab');await page.keyboard.type('London');await page.keyboard.press('Enter');
  await page.waitForURL(/\/app\/(runs|new)/);ok('Dashboard: command bar submits with Enter');
});

// ---- Mobile navigation
await run({width:390,height:844},async(page)=>{
  await page.goto(base+'/');await page.waitForTimeout(1500);
  const menu=page.getByRole('button',{name:/menu/i}).first();await menu.focus();await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  const open=await menu.getAttribute('aria-expanded');expect(open==='true','Mobile nav: Enter opens the menu with aria-expanded=true',String(open));
  const inSheet=await page.evaluate(()=>{const s=document.querySelector('.mobile-sheet,[class*=sheet]');return !!s&&s.contains(document.activeElement);});
  expect(inSheet,'Mobile nav: focus moves into the sheet');
  let esc=false;for(let i=0;i<14;i++){await page.keyboard.press('Tab');const inS=await page.evaluate(()=>{const s=document.querySelector('.mobile-sheet,[class*=sheet]');return !!s&&(s.contains(document.activeElement)||document.activeElement===document.querySelector('.mobile-toggle'));});if(!inS){esc=true;break;}}
  expect(!esc,'Mobile nav: Tab stays within the sheet and its toggle');
  await page.keyboard.press('Escape');await page.waitForTimeout(400);
  expect(await menu.getAttribute('aria-expanded')==='false','Mobile nav: Escape closes the menu');
  expect(await page.evaluate(()=>document.activeElement?.className?.includes?.('mobile-toggle')||document.activeElement?.getAttribute('aria-label')?.toLowerCase().includes('menu')),'Mobile nav: focus returns to the menu button');
});

report.consoleErrors=errors;report.finished=new Date().toISOString();report.passed=report.failures.length===0&&errors.length===0;
await writeFile('../out/v2/a11y-keyboard.json',JSON.stringify(report,null,2));
console.log(`\n${report.results.filter(r=>r.pass).length} passed, ${report.failures.length} failed, ${errors.length} console issues`);
await browser.close();process.exitCode=report.passed?0:1;

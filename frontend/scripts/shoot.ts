import { chromium } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const base=process.env.TEST_BASE_URL||'http://localhost:8000',label=process.env.TEST_LABEL||'production';
const dir='../docs/screenshots/v2';await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const report: {screenshots:string[];errors:string[];overflow:string[];banned:string[]}={screenshots:[],errors:[],overflow:[],banned:[]};
const e2e=JSON.parse(await readFile(`../out/v2/e2e-${label}.json`,'utf8'));
const publicPages=[['landing','/'],['how-it-works','/how-it-works'],['use-cases','/use-cases'],['trust','/trust'],['about','/about'],['terms','/terms'],['login','/login'],['signup','/signup'],['404','/missing-scout-page']];
const appPages=[['dashboard','/app'],['new-scout','/app/new'],['briefs','/app/briefs'],['onboarding','/app/onboarding'],['mission',`/app/runs/${e2e.runs[0]}`],['brief',`/app/briefs/${e2e.runs[0]}`],...['profile','preferences','memory','privacy','session'].map(t=>['settings-'+t,'/app/settings?tab='+t])];
for(const width of [1440,1024,390]){
  for(const authenticated of [false,true]){
    const context=await browser.newContext({viewport:{width,height:width===390?844:1000},reducedMotion:'reduce',...(authenticated?{storageState:`../out/v2/auth-${label}.json`}:{})});
    const page=await context.newPage();let route='';
    page.on('pageerror',e=>report.errors.push(`${width} ${route}: ${e.message}`));page.on('console',m=>{if(['warning','error'].includes(m.type()))report.errors.push(`${width} ${route}: ${m.text()}`);});
    for(const [name,path] of authenticated?appPages:publicPages){
      route=path;await page.goto(base+path);await page.locator('h1').first().waitFor();await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(450);
      const height=await page.evaluate(()=>document.documentElement.scrollHeight);
      for(let y=0;y<height;y+=800){await page.evaluate(y=>window.scrollTo(0,y),y);await page.waitForTimeout(40);}
      await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(250);
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(overflow>2)report.overflow.push(`${width} ${path}: ${overflow}px`);
      if(!authenticated){const text=await page.locator('body').innerText();const hits=text.match(/\b(LangGraph|NVIDIA|NIM|MongoDB|FastAPI|Adzuna|LLM|node|GitHub|assessment|revolutionize|seamless|leverage|cutting-edge)\b/gi);if(hits)report.banned.push(`${path}: ${hits.join(', ')}`);}
      const file=`${name}-${width}.png`;await page.screenshot({path:dir+'/'+file,fullPage:true});report.screenshots.push(file);console.log('Captured',file);
      if(name==='brief'){await page.getByRole('button',{name:/Inspect .* postings for insight/}).first().click();await page.getByRole('dialog').waitFor();await page.waitForTimeout(300);const file=`evidence-${width}.png`;await page.screenshot({path:dir+'/'+file,fullPage:true});report.screenshots.push(file);await page.keyboard.press('Escape');}
    }
    await context.close();
  }
}
await writeFile('../out/v2/screenshots.json',JSON.stringify(report,null,2));await browser.close();console.log(JSON.stringify({count:report.screenshots.length,errors:report.errors,overflow:report.overflow,banned:report.banned},null,2));
if(report.errors.length||report.overflow.length||report.banned.length)process.exitCode=1;

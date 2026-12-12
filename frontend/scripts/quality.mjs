import lighthouse from 'lighthouse';
import desktop from 'lighthouse/core/config/desktop-config.js';
import { launch } from 'chrome-launcher';
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
const base=process.env.TEST_BASE_URL||'http://localhost:8000';
const chrome=await launch({chromePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',chromeFlags:['--headless=new','--no-sandbox','--enable-unsafe-swiftshader']});
try{
  const result=await lighthouse(base+'/',{port:chrome.port,output:['json','html'],logLevel:'error',onlyCategories:['performance','accessibility','best-practices']},desktop);
  await writeFile('../docs/screenshots/v2/lighthouse-desktop.html',result.report[1]);await writeFile('../out/v2/lighthouse.json',result.report[0]);
  const lhr=result.lhr;const scores=Object.fromEntries(Object.entries(lhr.categories).map(([k,v])=>[k,Math.round(v.score*100)]));
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});const js=new Set();
  page.on('response',r=>{if(r.request().resourceType()==='script'&&r.url().includes('/assets/'))js.add(r.url().split('/').pop());});await page.goto(base);await page.waitForTimeout(1500);
  let bytes=0;for(const file of js){if(!/vendor-three|SilkRibbon/.test(file))bytes+=gzipSync(await readFile('dist/assets/'+file)).length;}
  await browser.close();const summary={scores,cls:lhr.audits['cumulative-layout-shift'].numericValue,lcp_ms:lhr.audits['largest-contentful-paint'].numericValue,initial_js_gzip_bytes:bytes,initial_js_files:[...js],failed_audits:Object.entries(lhr.audits).filter(([,v])=>v.score!==null&&v.score<1&&v.scoreDisplayMode!=='informative').map(([id,a])=>({id,title:a.title,score:a.score,description:a.description})),timestamp:new Date().toISOString()};
  await writeFile('../out/v2/quality.json',JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));
  if(scores.performance<90||scores.accessibility<95||scores['best-practices']<95||summary.cls>=.05||bytes>220000)process.exitCode=1;
}finally{await chrome.kill();}

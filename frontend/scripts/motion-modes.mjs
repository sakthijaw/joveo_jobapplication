// No-WebGL, reduced-motion and live preference-switch checks on a production-style build.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const base=process.env.TEST_BASE_URL||'http://localhost:8002';
await mkdir('../out/v2',{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const report={base,started:new Date().toISOString(),results:[],failures:[]};
const ok=(n,d='')=>{report.results.push({name:n,pass:true,detail:d});console.log('PASS',n,d);};
const bad=(n,d)=>{report.failures.push({name:n,detail:d});report.results.push({name:n,pass:false,detail:d});console.log('FAIL',n,d);};
const expect=(c,n,d='')=>c?ok(n,d):bad(n,d);
async function open(opts,init,w=1440,h=900){
  const ctx=await browser.newContext({viewport:{width:w,height:h},...opts});
  await ctx.addInitScript(()=>sessionStorage.removeItem('savi:intro'));
  if(init)await ctx.addInitScript(init);
  const page=await ctx.newPage();const errors=[],reqs=[];
  page.on('pageerror',e=>errors.push('pageerror: '+e.message));page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text());});
  page.on('request',r=>{if(/\.js(\?|$)/.test(r.url()))reqs.push(r.url().split('/').pop());});
  return {ctx,page,errors,reqs};
}
const heroFits=(page,h)=>page.evaluate((h)=>{const q=s=>document.querySelector(s)?.getBoundingClientRect();const t=q('.hero h1'),c=q('.hero-actions'),b=q('.command-preview');return {h1:t&&Math.round(t.bottom),actions:c&&Math.round(c.bottom),cmd:b&&Math.round(b.bottom),vh:h};},h);

// ---------- 1. No WebGL ----------
{
  const noGl=()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...a){if(/webgl/i.test(String(type)))return null;return orig.call(this,type,...a);};};
  const {ctx,page,errors,reqs}=await open({},noGl);
  await page.goto(base+'/');await page.waitForTimeout(5000);
  const probe=await page.evaluate(()=>{const c=document.createElement('canvas');return {webgl:!!c.getContext('webgl'),webgl2:!!c.getContext('webgl2'),twoD:!!c.getContext('2d')};});
  expect(!probe.webgl&&!probe.webgl2&&probe.twoD,'No-WebGL: injected condition really removes webgl/webgl2 and keeps 2D',JSON.stringify(probe));
  const img=await page.evaluate(()=>{const i=document.querySelector('.hero-art img');return i?{w:i.naturalWidth,visible:i.getBoundingClientRect().height>100&&getComputedStyle(i).opacity!=='0'}:null;});
  expect(img&&img.w>0&&img.visible,'No-WebGL: static fallback image is rendered (hero is not blank)',JSON.stringify(img));
  expect(await page.locator('[data-silk-canvas] canvas').count()===0,'No-WebGL: no WebGL canvas is mounted');
  const three=reqs.filter(r=>/SilkRibbon/i.test(r));expect(three.length===0,'No-WebGL: the 3D chunk is not fetched',three.join(',')||'none requested');
  const fit=await heroFits(page,900);expect(fit.h1<900&&fit.actions<900,'No-WebGL: hero headline and actions fit the first screen',JSON.stringify(fit));
  expect(await page.getByRole('link',{name:'Start free'}).first().isVisible(),'No-WebGL: primary action is visible and usable');
  expect(errors.length===0,'No-WebGL: no console errors or uncaught exceptions',errors.slice(0,3).join(' | '));
  await page.screenshot({path:'../out/v2/nowebgl-landing.png'});await ctx.close();
}
// ---------- 2. WebGL present: lazy chunk is deferred, not preloaded ----------
{
  const {ctx,page,reqs}=await open({});
  const html=await (await page.request.get(base+'/')).text();
  expect(!/modulepreload[^>]*(vendor-three|SilkRibbon)/.test(html),'Network: index.html does not preload the 3D chunk');
  await page.goto(base+'/');await page.waitForLoadState('domcontentloaded');
  const early=[...reqs];await page.waitForTimeout(6000);
  report.waterfall={initial:early,afterIdle:[...reqs]};
  expect(!early.some(r=>/SilkRibbon/i.test(r)),'Network: 3D chunk is not among the initial script requests',`${early.length} initial js request(s)`);
  expect(reqs.some(r=>/SilkRibbon/i.test(r)),'Network: 3D chunk loads lazily after first render when WebGL exists');
  await ctx.close();
}
// ---------- 3. Reduced motion ----------
{
  const {ctx,page,errors}=await open({reducedMotion:'reduce'});
  await page.goto(base+'/');await page.waitForTimeout(1800);
  const intro=await page.evaluate(()=>{const e=document.querySelector('.intro,.intro-overlay,[data-intro]');return e?getComputedStyle(e).display+'/'+getComputedStyle(e).opacity:'absent';});
  expect(intro==='absent'||/none|\/0/.test(intro),'Reduced motion: grand intro is skipped (or finished within a short fade)',intro);
  expect(!await page.evaluate(()=>document.documentElement.classList.contains('lenis')),'Reduced motion: no Lenis smooth scrolling');
  const total=await page.evaluate(()=>document.documentElement.scrollHeight);
  for(let y=0;y<total;y+=600){await page.mouse.wheel(0,600);await page.waitForTimeout(120);}
  const st=await page.evaluate(()=>{
    const bar=[...document.body.children].find(e=>e.style&&e.style.position==='fixed'&&e.style.height==='3px');
    const split=document.querySelectorAll('.h2-title span[style*="will-change"]').length;
    const transformed=[...document.querySelectorAll('.product-row,.step,.usecase-card,.trust-item,.sample-brief,.hero-art,.hero-copy')].filter(e=>/matrix|translate|scale/.test(e.style.transform||'')).length;
    const hidden=[...document.querySelectorAll('h1,h2,.product-row,.step,.usecase-card,.trust-item,.faq-list>*')].filter(e=>getComputedStyle(e).opacity==='0'||getComputedStyle(e).visibility==='hidden').length;
    const aura=[...document.querySelectorAll('.aura')].map(a=>getComputedStyle(a,'::before').animationName);
    return {barHidden:!bar||getComputedStyle(bar).display==='none',split,transformed,hidden,aura:[...new Set(aura)]};});
  expect(st.barHidden,'Reduced motion: reading-progress line is not shown');
  expect(st.split===0&&st.transformed===0,'Reduced motion: no scroll-driven transforms or word-splitting applied',JSON.stringify({split:st.split,transformed:st.transformed}));
  expect(st.hidden===0,'Reduced motion: every heading and container is visible after scrolling',String(st.hidden));
  expect(st.aura.every(a=>a==='none'),'Reduced motion: auras do not drift',JSON.stringify(st.aura));
  expect(await page.locator('[data-silk-canvas] canvas').count()===0,'Reduced motion: no continuously rendering 3D canvas');
  await page.goto(base+'/#faq');await page.waitForTimeout(900);
  const inView=await page.evaluate(()=>{const r=document.querySelector('#faq')?.getBoundingClientRect();return r&&r.top<innerHeight&&r.bottom>0;});
  expect(inView,'Reduced motion: direct hash link #faq lands on the section');
  await page.goto(base+'/#top');await page.getByRole('link',{name:'Trust'}).first().click();await page.waitForURL('**/trust');ok('Reduced motion: navigation links work');
  expect(errors.length===0,'Reduced motion: no console errors',errors.slice(0,3).join(' | '));
  await ctx.close();
}
// ---------- 4. Switching the preference while the page is open ----------
{
  const {ctx,page,errors}=await open({reducedMotion:'no-preference'});
  await page.goto(base+'/');await page.waitForTimeout(3500);
  await page.mouse.wheel(0,1500);await page.waitForTimeout(1200);
  const hasBar=()=>page.evaluate(()=>{const bar=[...document.body.children].find(e=>e.style&&e.style.position==='fixed'&&e.style.height==='3px');return !!bar&&getComputedStyle(bar).display!=='none';});
  expect(await hasBar(),'Live switch: with motion allowed the progress line is active');
  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(1200);
  const after=await page.evaluate(()=>({bar:(()=>{const b=[...document.body.children].find(e=>e.style&&e.style.position==='fixed'&&e.style.height==='3px');return !!b&&getComputedStyle(b).display!=='none';})(),split:document.querySelectorAll('.h2-title span[style*="will-change"]').length,lenis:document.documentElement.classList.contains('lenis')}));
  report.liveSwitch=after;
  expect(!after.bar,'Live switch: progress line stops when reduced motion is enabled mid-session',JSON.stringify(after));
  expect(!after.lenis,'Live switch: smooth scrolling is released',JSON.stringify(after));
  expect(errors.length===0,'Live switch: no console errors',errors.slice(0,3).join(' | '));
  await ctx.close();
}
report.finished=new Date().toISOString();report.passed=report.failures.length===0;
await writeFile('../out/v2/motion-modes.json',JSON.stringify(report,null,2));
console.log(`\n${report.results.filter(r=>r.pass).length} passed, ${report.failures.length} failed`);
await browser.close();process.exitCode=report.passed?0:1;

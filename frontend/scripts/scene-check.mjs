import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text());});
await page.goto((process.env.TEST_BASE_URL||'http://127.0.0.1:5174')+'/?exportScene=1');
await page.locator('[data-silk-ready="true"]').waitFor({timeout:120000});
await page.waitForTimeout(4000);
const result=await page.evaluate(async()=>{
  const canvas=document.querySelector('[data-silk-canvas] canvas');
  const intervals=[];let prev=performance.now();
  await new Promise(resolve=>{const end=prev+4000;const frame=t=>{intervals.push(t-prev);prev=t;if(t<end)requestAnimationFrame(frame);else resolve();};requestAnimationFrame(frame);});
  return {renderer:canvas.getContext('webgl2')?.getParameter(0x1F01),fps:Math.round(1000/(intervals.reduce((a,b)=>a+b,0)/intervals.length)),p95_ms:intervals.sort((a,b)=>a-b)[Math.floor(intervals.length*.95)],image:canvas.toDataURL('image/png')};
});
await writeFile('../out/v2/silk-live.png',Buffer.from(result.image.split(',')[1],'base64'));
await sharp('../out/v2/silk-live.png').webp({quality:90}).toFile('../out/v2/silk-scene-candidate.webp');
// Accepted public assets are replaced only by an explicit, reviewed action: npm run test:scene -- --accept
if(process.argv.includes('--accept')){await writeFile('public/images/silk-scene-frame.png',Buffer.from(result.image.split(',')[1],'base64'));await sharp('../out/v2/silk-live.png').webp({quality:90}).toFile('public/images/silk-scene-frame.webp');}
const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
const throttled=await page.evaluate(async()=>{const intervals=[],longTasks=[];const o=new PerformanceObserver(list=>longTasks.push(...list.getEntries().map(e=>e.duration)));o.observe({type:'longtask',buffered:false});let prev=performance.now();await new Promise(resolve=>{const end=prev+5000;const frame=t=>{intervals.push(t-prev);prev=t;if(t<end)requestAnimationFrame(frame);else resolve();};requestAnimationFrame(frame);});o.disconnect();return {raf_fps:Math.round(1000/(intervals.reduce((a,b)=>a+b,0)/intervals.length)),long_tasks_ms:longTasks};});
delete result.image;const report={...result,throttled,errors,environment:'Headless Chrome on this Windows host; software renderer may differ from hardware devices',timestamp:new Date().toISOString()};
await writeFile('../out/v2/scene-performance.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
await browser.close();

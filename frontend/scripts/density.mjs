// First-screen density and no-scroll checks at the viewports named in the brief.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const base=process.env.TEST_BASE_URL||'http://localhost:8002';await mkdir('../out/v2',{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const out=[];
for(const [w,h] of [[1366,768],[390,844],[390,667]]){
  const ctx=await browser.newContext({viewport:{width:w,height:h}});await ctx.addInitScript(()=>sessionStorage.setItem('savi:intro','1'));const p=await ctx.newPage();
  await p.goto(base+'/');await p.waitForTimeout(2500);
  const hero=await p.evaluate(()=>{const q=s=>document.querySelector(s)?.getBoundingClientRect();return {h1Bottom:Math.round(q('.hero h1').bottom),actionsBottom:Math.round(q('.hero-actions').bottom),cmdBottom:Math.round(q('.command-preview')?.bottom||0)};});
  await p.screenshot({path:`../out/v2/density-landing-${w}x${h}.png`});
  const row={viewport:`${w}x${h}`,hero,actionsInFirstScreen:hero.actionsBottom<=h};
  for(const route of ['/login','/signup']){await p.goto(base+route);await p.waitForTimeout(1200);
    const m=await p.evaluate(()=>({docH:document.documentElement.scrollHeight,vh:innerHeight,overflowX:document.documentElement.scrollWidth-innerWidth}));
    row[route]={...m,noVerticalScroll:m.docH<=m.vh+1,noHorizontalOverflow:m.overflowX<=0};await p.screenshot({path:`../out/v2/density${route.replace('/','-')}-${w}x${h}.png`});}
  out.push(row);await ctx.close();}
await writeFile('../out/v2/density.json',JSON.stringify(out,null,2));console.log(JSON.stringify(out,null,1));await browser.close();

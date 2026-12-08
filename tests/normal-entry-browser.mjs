import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repo = fileURLToPath(new URL("../", import.meta.url));
const results = new URL("../test-results/normal-entry/", import.meta.url);
await mkdir(results, {recursive:true});
let server, browser, page;
const errors = [];
const visible = sel => page.locator(sel).first().isVisible();
const wait = (sel, timeout=60000) => page.locator(sel).first().waitFor({state:"visible",timeout});
const log = (phase, details={}) => console.log(phase, JSON.stringify(details));
const state = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage)
  .filter(k=>/ro-survivors\.(?:characters|account|run)\./.test(k))
  .map(k=>[k,JSON.parse(localStorage.getItem(k))])));
const run = data => Object.entries(data).find(([k])=>k.includes(".run.v1."))?.[1];
const secs = async () => {
  const parts=(await page.locator("#timer").innerText()).match(/\d+/g);
  return parts?.length>=2 ? Number(parts[0])*60+Number(parts[1]) : 0;
};
async function chooseSkill() {
  const card=page.locator("#picker:not(.hidden):not(.closing) .pk-slot:not([aria-hidden]) .pk-card").first();
  if(await card.isVisible()) {await card.click({timeout:4000}).catch(()=>page.keyboard.press("1"));return true;}
  if(await visible("#drop-reveal:not(.hidden)")) {await page.keyboard.press("Space");return true;}
  return false;
}
async function playUntil(target, timeout=180000, walk=false) {
  const deadline=Date.now()+timeout;
  let choices=0, moves=0;
  while(Date.now()<deadline) {
    if(await visible("#gameover")) return {dead:true,choices,moves,time:await secs()};
    if(await chooseSkill()) {choices++;await page.waitForTimeout(900);continue;}
    const time=await secs();
    if(time>=target) return {dead:false,choices,moves,time};
    if(walk) {
      const key=["d","s","a","w"][moves++%4];
      await page.keyboard.down(key);try{await page.waitForTimeout(950);}finally{await page.keyboard.up(key);}
    } else await page.waitForTimeout(700);
  }
  throw Error("Real-time battle did not reach "+target+"s; timer="+await secs());
}
async function firstExpedition() {
  const captain=page.locator("#lobby-labels .npc").filter({hasText:/遠征|Expedition|Capitán/i}).first();
  await captain.waitFor({state:"visible",timeout:60000});
  const rect=await captain.boundingBox();
  assert.ok(rect,"Captain label must have a screen location");
  // Click the NPC sprite below its overhead label and wait for the UI to finish
  // opening. Do not send repeated Space presses into an already-opening menu.
  for(const dy of [30,45,15,60]) {
    if(await visible("#stg-list")) break;
    const r=await captain.boundingBox({timeout:4000});
    if(!r) break;
    await page.mouse.click(r.x+r.width/2,r.y+r.height+dy);
    try { await wait("#stg-list",5000); break; } catch {}
    if(await visible("#npc-dialog")) {
      log("NPC dialog", {name:await page.locator("#npc-name").innerText(),buttons:await page.locator("#npc-options button").allTextContents()});
      const open=page.locator("#npc-options button").filter({hasText:/遠征|關卡|出發|Expedition|Adventure/i}).first();
      if(await open.isVisible()) await open.click();
      try { await wait("#stg-list",2500); break; } catch {}
      throw Error("Unexpected NPC dialog instead of expedition selection");
    }
    if(await visible("#lobby-prompt")) {
      await page.keyboard.press("Space");
      try { await wait("#stg-list",5000); break; } catch {}
    }
  }
  await wait("#stg-list",15000);
  const first=page.locator("#stg-list [data-i]").first();
  await first.click();
  log("First expedition", {stage:await first.innerText(),detail:(await page.locator("#stg-detail").innerText()).slice(0,600)});
  assert.ok(await page.locator("#stg-go").isEnabled(),"First expedition must be unlocked");
  await page.locator("#stg-go").click();
  await wait("#npc-text .diff");
  if(await visible("#npc-text [data-speed='3']")) await page.locator("#npc-text [data-speed='3']").click();
  await page.locator("#npc-options button.primary").click();
  await wait("#hud",120000);
  await page.waitForFunction(()=>!document.querySelector("#loading")||document.querySelector("#loading").classList.contains("hidden"),undefined,{timeout:120000});
  log("Battle started", {timer:await page.locator("#timer").innerText(),map:await page.locator("#minimap-name").innerText()});
}
try {
  server=spawn(process.env.PYTHON_PATH??"python3",["serve_local.py","--no-browser","--port","0"],{cwd:repo,stdio:["ignore","pipe","pipe"]});
  const url=await new Promise((resolve,reject)=>{
    let out=""; const timer=setTimeout(()=>reject(Error("Local server start timed out")),15000);
    server.once("error",e=>{clearTimeout(timer);reject(e);});
    server.once("exit",code=>{clearTimeout(timer);reject(Error("Local server exited "+code));});
    server.stdout.on("data",chunk=>{out+=chunk;const m=out.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m){clearTimeout(timer);resolve(m[0]);}});
    server.stderr.on("data",chunk=>process.stderr.write(chunk));
  });
  const chrome=process.env.CHROME_PATH;
  browser=await chromium.launch({...(chrome&&existsSync(chrome)?{executablePath:chrome}:{}),headless:true,args:["--enable-unsafe-swiftshader"]});
  const context=await browser.newContext({viewport:{width:1440,height:1000},locale:"zh-TW",serviceWorkers:"block"});
  page=await context.newPage();
  const missingAssets=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",res=>{if(res.status()>=400&&res.url().startsWith(url)&&res.url().includes("/assets/")) missingAssets.push({status:res.status(),url:res.url()});});
  await page.goto(url,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>!document.querySelector("#sp-play").disabled,undefined,{timeout:120000});
  const initial=await state();
  const initialChars=Object.entries(initial).find(([k])=>k.includes(".characters."))?.[1];
  log("Fresh browser storage",{characters:initialChars});
  assert.ok(initialChars==null || (Array.isArray(initialChars)&&initialChars.length===0) || Object.keys(initialChars).length===0,"Use a fresh browser profile");
  await page.locator("#sp-play").click();
  await wait("#charselect");
  await page.locator("#btn-create").click();
  await wait("#charcreate");
  const sword=page.locator("#cc-jobs button").filter({hasText:/劍士|Swordsman|Espadach/i}).first();
  if(await sword.count()) await sword.click();
  else await page.locator("#cc-jobs button:not(.locked)").first().click();
  const job=await page.locator("#cc-jobs button.active").innerText();
  await page.locator("#cc-name").fill("ConvergeTest");
  await page.locator("#cc-ok").click();
  await wait("#charselect",30000);
  assert.match(await page.locator("#slots").innerText(),/ConvergeTest/);
  log("Fresh character created",{job,slots:(await page.locator("#slots").innerText()).slice(0,200)});
  await page.locator("#btn-play").click();
  await wait("#lobby-ui",120000);
  await page.waitForFunction(()=>document.querySelector("#loading").classList.contains("hidden"),undefined,{timeout:120000});
  log("Prontera entered",{labels:await page.locator("#lobby-labels .npc").allTextContents()});
  await firstExpedition();
  const first=await playUntil(45,150000,true);
  assert.equal(first.dead,false,"First battle ended before checkpoint");
  log("Real-time movement and combat",first);
  await page.keyboard.press("Escape");
  await wait("#pause",10000);
  await page.locator("#btn-quit").click();
  await wait("#lobby-ui",120000);
  const saved=run(await state());
  assert.ok(saved&&saved.time>=30,"Checkpoint must persist actual run progress");
  log("Checkpoint saved",{stage:saved.stage,time:saved.time,level:saved.level,kills:saved.kills});
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>!document.querySelector("#sp-play").disabled,undefined,{timeout:120000});
  if(await visible("#sp-play")) await page.locator("#sp-play").click();
  if(await visible("#charselect")) await page.locator("#btn-play").click();
  await wait("#npc-dialog",120000);
  log("Reloaded checkpoint prompt",{name:await page.locator("#npc-name").innerText(),text:await page.locator("#npc-text").innerText(),buttons:await page.locator("#npc-options button").allTextContents()});
  await page.locator("#npc-options button.primary").click();
  await wait("#hud",120000);
  await page.waitForFunction(()=>document.querySelector("#loading").classList.contains("hidden"),undefined,{timeout:120000});
  const restored=await secs();
  assert.ok(restored>=Math.floor(saved.time)-2,"Resumed timer reset: "+restored);
  const after=await playUntil(Math.floor(saved.time)+30,150000,true);
  log("Real-time continuation",{restored,...after});
  if(after.dead) {
    await wait("#gameover");
    log("Natural battle settlement",{summary:await page.locator("#go-stats").innerText()});
    await page.locator("#btn-restart").click();
  } else {
    await page.keyboard.press("Escape");await wait("#pause");
    await page.locator("#btn-quit").click();
    await wait("#npc-dialog",120000);
    const discard=page.locator("#npc-options button").filter({hasText:/放棄|捨棄|丟棄|Discard|Descartar/i}).first();
    if(await discard.count()) await discard.click();else await page.locator("#npc-options button").first().click();
    await wait("#npc-dialog",30000);
    log("Checkpoint discard settlement",{title:await page.locator("#npc-name").innerText(),text:await page.locator("#npc-text").innerText()});
    await page.locator("#npc-options button.primary").click();
  }
  await wait("#lobby-ui",120000);
  const final=await state();
  assert.equal(run(final),undefined,"Settled checkpoint must be removed");
  const chars=Object.entries(final).find(([k])=>k.includes(".characters."))?.[1];
  assert.ok(JSON.stringify(chars).includes("ConvergeTest"),"Character lost after settlement");
  log("Persisted character after settlement",{character:JSON.stringify(chars).slice(0,900)});
  const settled=chars.find(c=>c.name==="ConvergeTest");
  assert.equal(settled.record.runs,1);
  assert.equal(settled.record.standaloneStages.prontera.runs,1);
  assert.ok(settled.record.totalTime>=60 && settled.record.totalKills>0,"Battle records must preserve actual results");
  assert.ok(settled.exp>0 && settled.jobExp>0,"Settlement must credit experience");
  log("Asset responses",{missingAssets});
  assert.deepEqual(missingAssets,[]);
  assert.deepEqual(errors,[]);
  console.log("PASS normal UI entry, character creation, first expedition, actual timed combat, checkpoint reload/resume and settlement; no missing asset responses or production code instrumentation.");
  await context.close();
} catch(error) {
  if(page) {
    await page.screenshot({path:fileURLToPath(new URL("failure.png",results))}).catch(()=>{});
    console.error("Visible overlays",await page.locator(".overlay:not(.hidden)").evaluateAll(rows=>rows.map(e=>({id:e.id,text:e.innerText.slice(0,900)}))).catch(()=>[]));
    console.error("Page errors",errors);
  }
  throw error;
} finally {
  await browser?.close();
  if(server&&server.exitCode===null) {server.kill();await Promise.race([once(server,"exit"),new Promise(r=>setTimeout(r,2000))]);}
}

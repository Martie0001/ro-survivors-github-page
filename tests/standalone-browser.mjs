import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { STANDALONE_GEAR_IDS, STANDALONE_CARD_IDS, ARENA_PRIZE_CARD, STANDALONE_STAGE_ENCOUNTERS } from "../ro-survivors-frontend-2026-12-02/standalone-content.js";
import { verifyTalentGates } from "./talent-gates-browser.mjs";
import { verifyPyramid } from "./pyramid-browser.mjs";
import { PYRAMID_WAVES } from "../ro-survivors-frontend-2026-12-02/standalone-pyramid.js";

import { verifyFalcon } from "./falcon-browser.mjs";
import { verifyMount } from "./mount-browser.mjs";
import { verifyInventoryEquip } from "./inventory-equip-browser.mjs";
import { verifyCardScores, verifyMonsterCards } from "./monster-cards-browser.mjs";
import { verifyGearDrops } from "./gear-drops-browser.mjs";
import { verifyPyramidGameplay } from "./pyramid-gameplay-browser.mjs";
import { verifyPyramidEdges } from "./pyramid-edge-browser.mjs";
import { verifyPyramidModifiers } from "./pyramid-modifier-browser.mjs";
import { verifyPyramidAssets } from "./pyramid-assets-browser.mjs";
import { verifyPyramidNativeCombat } from "./pyramid-native-combat-browser.mjs";
import { verifyPyramidSkillSafety } from "./pyramid-skill-safety-browser.mjs";
import { verifyPyramidDashWalls } from "./pyramid-dash-walls-browser.mjs";
import { verifyPyramidBoundaryResources } from "./pyramid-boundary-resources-browser.mjs";
import { verifyPyramidStatusPull } from "./pyramid-status-pull-browser.mjs";
import { verifyPyramidPlayerContinuity } from "./pyramid-player-continuity-browser.mjs";
import { verifyPyramidPacking } from "./pyramid-packing-browser.mjs";
import { verifyPyramidPartyFlow } from "./pyramid-party-flow-browser.mjs";

const repo = fileURLToPath(new URL("../", import.meta.url));
const results = new URL("../test-results/", import.meta.url);
await mkdir(results, { recursive: true });
const server = spawn(process.env.PYTHON_PATH ?? "python3", ["serve_local.py", "--no-browser", "--port", "0"], { cwd: repo });
const url = await new Promise((resolve, reject) => {
  let output = "";
  const timeout = setTimeout(() => reject(new Error("Local test server did not start")), 10000);
  server.stdout.on("data", data => {
    output += data;
    const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//);
    if (match) { clearTimeout(timeout); resolve(match[0]); }
  });
  server.once("error", reject);
  server.once("exit", code => { if (code) reject(new Error(`Server exited: ${code}`)); });
});

// Instrument only the response in an isolated browser context. These helpers
// are never written into the shipped game or the user's browser profile.
const hook = `
window.__roTest={camera:ut,movementScale:pm,skillDeityMinimum:Hu.level,
 OI,II,BI,Aw,vg,yg,st,io,Yo,Pt,js,za,Wt,Ae,Zt,It,we,Gr,na,f_,PB,qB,QU,A3,giveStarter:rC,
 Rw,ao,ob,Rk,ub,Lh,ig,kn,X5,LG,Ta,RE,Cn,Qs,ox,I1,e3,sC,MI,Bc,ww,D5,b9,g9,$h,ug,Rc,Lv,
 achievements:aC,saveAchievements:ad,closeStylist:t3,
 talentTreeHtml:FA,talentTooltip:zf,
 showArmorer:VU,openCollection,collectionAdapters,createStandaloneCollectionStore,Ri,Xo,Wl,Ca,
 openFestival:()=>x9(localFestivalControls,()=>{}),festivalInfo:localFestivalControls.info,festivalDefs:()=>({balls:Fc,frags:vi,incense:ku,cost:$b.incense,cosmetics:Xl.map(dx),cards:oR}),festivalOwned:()=>[...Jv()],festivalSlot:id=>_a[id].slot,festivalWorn:id=>og(id),festivalOdds:()=>({normal:pt.louyang.rare.chance,boost:$b.incenseChance}),festivalLight:uT,useLocalFestivalIncense,openCharacter:LG,
 saveLocalJewelSocket,jewelRecipeTable,nativeJewelRecipes:()=>Gr,Vu,pg,Eh,tx,app:Es,scene:()=>re,getWorld:()=>W,close:cl,start:Zi,An,normalizeDifficulty:Sn,
 expectedJobProgress:(c,gain)=>Qu(c.jobLevel,c.jobExp,gain,xh,Wi(c.job)),
 settle:Pc,saveRun:kI,savedRun:Ah,discardRun:V1,pauseBattle:_c,hideGameover:()=>ve('gameover'),arenaPrize:eB,openMailbox:C9,openPresets:k9,presetSnapshot:v9,
 hideSplash:()=>Gt.hide(),showOptions:Df,openWiki:i3,showStages:EG,showDifficulty:Hg,stageEntries:()=>We.map((s,i)=>({id:s.id,i,map:!!s.map,season:!!s.season})),saveStandaloneStash,
 make(job,id='browser-test',gender='m'){
  const c={...OI(job),id,name:'測試角色',slot:0,job,look:{gender,hair:1,hairColor:0,cloth:0},
   record:II(),createdAt:Date.now(),level:60,jobLevel:50};
  if((_e(job).rank??1)===2)c.promotion=job;
  io(c);return st(id);
 },
 classes:()=>za.map(j=>({id:j.id,base:j.base,skills:[...new Set(Object.values(It).filter(t=>t.job===j.id&&t.learn).map(t=>t.learn))]})),
 extended:()=>Wt.filter(j=>j.tier==='extended').map(j=>({id:j.id,skills:Object.values(we).filter(s=>s.job===j.id&&s.create).map(s=>s.id)})),
 stage:id=>pt[id],classDef:_e,We,Ym,Xe,eb,gearDrops:qi,gearRate:ry,dropEnemyGear:Is.prototype.dropEnemyGear,translate:d,getSpecialHitUntil:enemy=>B2.get(enemy)??0,
 cardName:jt,cardImage:Ca,socketCard:vb,settings:Be,
 cardScore:Wl,gearScore:hl,jewelScore:nI,equippedStats:K5,
 bonusScore:gg,affixBonuses:Vv,removeCard:Xu,
 setMode(fn){const previous=isStandaloneGame;isStandaloneGame=fn;return previous;}
};`;

const chrome = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
let browser;
const report = {};
try {
  browser = await chromium.launch({
    ...(existsSync(chrome) ? { executablePath: chrome } : {}),
    headless: true, args: ["--enable-unsafe-swiftshader"],
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => { errors.push(error.message); console.error("Page error:",error.message); });
  const main = await readFile(new URL("../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js", import.meta.url), "utf8");
  const petRoll="ge()<un(!!e.def.boss)*c";
  assert.equal(main.split(petRoll).length-1,1);
  // Deterministically exercise both RNG outcomes without changing production
  // randomness or writing any test controls into the shipped bundle.
  const bossRoll = "ge() < bossChance", mobRoll = "ge() < ry(id, rate, false)", gearPick = "bP(ge(), weights)";
  for (const roll of [bossRoll, mobRoll, gearPick]) assert.equal(main.split(roll).length-1,1);
  const cardRoll="o&&ge()<u&&";
  assert.equal(main.split(cardRoll).length-1,1);
  const curseRoll="if (ge() >= chance) return;";
  assert.equal(main.split(curseRoll).length-1,1);
  const gemRoll="ge() < chance ? E(M) : 0";
  assert.equal(main.split(gemRoll).length-1,1);
  const pullRoll="const i=ge()*Math.PI*2,r=ge()*s*.18;";
  assert.equal(main.split(pullRoll).length-1,1);
  const instrumented=main.replace(petRoll,"(window.__roPetDropRoll??ge())<un(!!e.def.boss)*c")
    .replace(cardRoll,"o&&(window.__roCardDropRoll??ge())<u&&")
    .replace(curseRoll,"if ((window.__roCurseRoll ?? ge()) >= chance) return;")
    .replace(gemRoll,"(window.__roExtraGemRoll??ge()) < chance ? E(M) : 0")
    .replace(bossRoll, "(window.__roGearDropRoll ?? ge()) < bossChance")
    .replace(mobRoll, "(window.__roGearDropRoll ?? ge()) < ry(id, rate, false)")
    .replace(gearPick, "bP(window.__roGearPick ?? ge(), weights)")
    .replace(pullRoll,"const i=(window.__roPullRoll??ge())*Math.PI*2,r=(window.__roPullRoll??ge())*s*.18;");
  await page.route("**/build/main-B5fPZH1M.js", route => route.fulfill({ contentType: "text/javascript", body: instrumented + hook }));
  const ready = async () => {
    await page.waitForFunction(() => window.__roTest && !document.querySelector("#sp-play").disabled, undefined, { timeout: 120000 });
    await page.evaluate(() => { window.__roTest.app.ticker.stop(); window.__roTest.hideSplash(); });
  };
  await page.goto(url, { waitUntil: "domcontentloaded" });
  try { await ready(); } catch(error) {
    console.error('Boot errors',errors);
    console.error(await page.locator('body').innerText());
    await page.screenshot({path:fileURLToPath(new URL('boot-failure.png',results))});
    throw error;
  }

  if (process.argv.includes("--story-flow-only")) {
    page.on("console",m=>{if(m.text().startsWith("Story checkpoint:"))console.log(m.text());});
    const indexes=await page.evaluate(()=>{
      const t=window.__roTest,c=t.make("swordsman","story-flow");
      t.showStages(c,()=>{},{});
      return {sunken:t.We.findIndex(s=>s.story==="sunken_story"),castle:t.We.findIndex(s=>s.id==="prt_castle")};
    });
    for(const [key,id,count] of [["sunken","sunken_story",4],["castle","prt_castle",3]]){
      await page.locator(`#stg-list [data-i="${indexes[key]}"]`).click();
      const guide=page.locator(`[data-story-guide="${id}"]`);
      await guide.locator("summary").click();
      assert.equal(await guide.locator("li").count(),count);
      assert.equal(await guide.locator("li").first().isVisible(),true);
    }
    await page.locator("#stg-close").click();
    report.storyFlow=await page.evaluate(async()=>{
      const t=window.__roTest;
      const c=t.st("story-flow");
      t.close();await t.start(c,undefined,{...t.An,bank:1},"sunken_story");
      let w=t.getWorld();await w.world3d.whenReady();
      let story=w.story;await story.ready;
      const picked=[];
      const advanceUntil=async(predicate,label)=>{
        let picks=0;
        for(let i=0;i<4000;i++){
          if(predicate()){console.info("Story checkpoint:",label);return;}
          story.update(.15);
          if(story.sayDone){story.advance();story.advance();}
          const picker=document.querySelector("#picker:not(.hidden):not(.closing)");
          if(picker){
            const card=picker.querySelector(".pk-slot:not([aria-hidden]) .pk-card");
            if(card){
              if(++picks>4)throw Error(label+": picker did not complete");
              await new Promise(r=>setTimeout(r,1000));
              picked.push(card.querySelector(".pk-name")?.textContent);
              window.dispatchEvent(new KeyboardEvent("keydown",{key:"1"}));
              await new Promise(r=>setTimeout(r,900));
            }
          }
          if(i%50===0)await new Promise(r=>setTimeout(r,0));
          else await Promise.resolve();
        }
        throw Error(label+": "+story.phase+"/"+w.state);
      };
      await advanceUntil(()=>story.phase==="explore"&&w.state==="playing","Native intro");
      // Drive real scene triggers at controlled player coordinates. Skip the
      // separate skill-choice UI in this fixture only, not the story script.
      w.storyLevels=(n,items,done)=>done?.();
      [w.player.x,w.player.y]=[story.target.x,story.target.y];story.checkPhase(.1);
      await advanceUntil(()=>story.phase==="rescue"&&w.state==="playing"&&story.target,"Kidnap sequence");
      [w.player.x,w.player.y]=[story.target.x,story.target.y];story.checkPhase(.1);
      await advanceUntil(()=>story.phase==="ghostring"&&w.state==="playing"&&story.boss,"Ghostring encounter");
      if(story.boss.def.id!=="ghostring")throw Error("Wrong rescue boss");
      w.forceKill(story.boss);
      if(story.phase!=="freeing"||w.state!=="cutscene")throw Error("Rescue did not immediately lock the phase");
      if(!w.gate)throw Error("Native basement gate missing");
      w.gate.crossed=true;story.checkPhase(.1);
      if(!w.lowerFloor||story.phase!=="freeing")throw Error("Basement triggered during rescue delay");
      w.gate.crossed=false;
      await advanceUntil(()=>story.phase==="descend"&&w.state==="playing","Rescue completion");
      if(!story.following||!story.target)throw Error("Companion or descent quest missing");
      w.gate.crossed=true;story.checkPhase(.1);
      if(story.phase!=="barrier")throw Error("Basement quest did not activate after rescue");
      [w.player.x,w.player.y]=[story.target.x,story.target.y];story.checkPhase(.1);
      await advanceUntil(()=>story.phase==="locks"&&w.state==="playing","Barrier dialogue");
      for(let i=0;i<3;i++){
        const lock=story.locks[i];
        [w.player.x,w.player.y]=[lock.x,lock.y];
        await advanceUntil(()=>lock.on&&w.state==="playing","Rune "+(i+1));
        if(story.locks.filter(l=>l.on).length!==i+1)throw Error("Wrong rune count");
      }
      if(story.phase!=="enter")throw Error("Drake door did not unlock");
      [w.player.x,w.player.y]=[story.target.x,story.target.y];story.checkPhase(.1);
      await advanceUntil(()=>story.phase==="drake"&&w.state==="playing"&&story.boss,"Drake intro");
      if(story.boss.def.id!=="drake"||story.boss.hpFloor<=0)throw Error("Wrong native Drake encounter");
      // Damage through the native engine; the boss floor must trigger the ending.
      w.damageEnemy(story.boss,story.boss.maxHp*10,{part:"test",fromX:w.player.x,fromY:w.player.y});
      await advanceUntil(()=>w.state==="over","Drake ending and reward");
      if(!w.mvpsKilled.includes("drake")||w.storyLoot?.length!==1)throw Error("Drake clear or reward missing");
      const sunkenLoot=w.storyLoot[0].id;
      const sunkenSaved=t.st(c.id);
      // Drake escapes during the original story; only the separate combat
      // stage may credit his permanent MVP defeat and unlock the next map.
      if(!sunkenSaved.stagesCleared?.includes("sunken_story")||sunkenSaved.mvpsDefeated?.includes("drake")||!sunkenSaved.inventory.some(i=>i.itemId===sunkenLoot)||t.R3(sunkenSaved,"sunken_story").length)throw Error("Sunken settlement or one-time reward lock mismatch: "+JSON.stringify({stages:sunkenSaved.stagesCleared,mvps:sunkenSaved.mvpsDefeated,reward:sunkenSaved.inventory.some(i=>i.itemId===sunkenLoot),remaining:t.R3(sunkenSaved,"sunken_story").length}));
      t.close();
      const castleChar=t.make("swordsman","castle-story-flow");
      await t.start(castleChar,undefined,{...t.An,bank:1},"prt_castle");
      w=t.getWorld();await w.world3d.whenReady();story=w.story;await story.ready;
      w.storyLevels=(n,items,done)=>done?.();
      await advanceUntil(()=>story.phase==="defend"&&w.state==="playing","Castle wedding and assault");
      if(!w.enemies.some(e=>!e.dead&&["orc_warrior","orc_lady"].includes(e.def.id)))throw Error("Native assault mobs missing");
      // Controlled game time, not a full real-time survival playthrough.
      w.time=89;story.update(.1);
      if(story.phase!=="defend")throw Error("Assault ended early");
      w.time=90;story.update(.1);
      await advanceUntil(()=>w.state==="over","Castle elite rescue, promotion and reward");
      if(!w.mvpsKilled.includes("high_orc")||!w.promotion||w.storyLoot?.length!==1)throw Error("Castle clear, promotion or reward missing");
      const castleSaved=t.st(castleChar.id),castleLoot=w.storyLoot[0].id;
      if(castleSaved.job!==w.promotion||!castleSaved.stagesCleared?.includes("prt_castle")||!castleSaved.mvpsDefeated?.includes("high_orc")||!castleSaved.inventory.some(i=>i.itemId===castleLoot)||t.R3(castleSaved,"prt_castle").length)throw Error("Castle settlement or one-time reward lock missing");
      const out={intro:true,kidnap:true,ghostring:true,rescuePhaseGuard:true,descent:true,runes:3,drake:true,sunkenLoot,castleAssault:true,promotion:w.promotion,castleLoot,picked,settlementPersisted:true,oneTimeRewardLock:true,guideCount:2,controlledCoordinates:true,controlledCombatAndTime:true,skillChoicesBypassed:true};
      t.close();return out;
    });
    assert.deepEqual(errors,[]);
    await writeFile(new URL("standalone-story-flow-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: native Sunken Ship and Prontera Castle story flows, settlement and one-time rewards.",JSON.stringify(report.storyFlow));
  } else if (process.argv.includes("--encounter-resume-only")) {
    report.encounterResume=await page.evaluate(async (cue)=>{
      const t=window.__roTest;
      const c=t.make("knight","encounter-resume");
      await t.start(c,undefined,{...t.An,bank:1},"prontera");
      let w=t.getWorld();await w.world3d.whenReady();
      w.god=true;w.nextBoss=1;w.nextHordeAt=Infinity;
      w.walk?.updateFlow(w.player.x,w.player.y);
      w.time=cue.from;
      w.spawn(2);
      w.spawn(.05);
      const snap=w.snapshot();
      if(snap.standaloneEncounter?.from!==cue.from||snap.standaloneEncounter.lastAt!==cue.from)
        throw Error("Elite encounter cooldown missing from actual snapshot: "+JSON.stringify({time:w.time,waveTime:w.waveTime,key:w.localEncounterKey,last:w.localEncounterLastAt,saved:snap.standaloneEncounter,stage:w.stageId,closeAt:w.closeAt,bossArena:w.bossArena,spawnHold:w.spawnHold,lullUntil:w.lullUntil,enemies:w.enemies.length}));
      t.close();
      await t.start(t.st(c.id),snap,{...t.An,bank:1},"prontera");
      w=t.getWorld();await w.world3d.whenReady();
      w.god=true;w.nextBoss=1;w.nextHordeAt=Infinity;
      w.walk?.updateFlow(w.player.x,w.player.y);
      if(w.localEncounterKey!==cue.from||w.localEncounterLastAt!==cue.from)
        throw Error("Elite encounter cooldown was not restored");
      const spawned=[],announced=[];
      const spawn=w.spawnEnemy.bind(w),announce=w.events.onAnnounce.bind(w.events);
      w.spawnEnemy=(...args)=>{const enemy=spawn(...args);if(enemy&&args[4]===true)spawned.push(enemy.def.id);return enemy;};
      w.events.onAnnounce=(name)=>{announced.push(name);announce(name);};
      w.spawn(2);
      if(spawned.length||announced.length)throw Error("Saved elite encounter restarted immediately");
      w.time+=12;
      w.spawn(2);
      if(spawned.length!==1||spawned[0]!==cue.leader||announced.length)
        throw Error("Elite encounter did not resume after its original cooldown: "+JSON.stringify({spawned,announced,time:w.time,waveTime:w.waveTime,last:w.localEncounterLastAt,enemies:w.enemies.length,spawnHold:w.spawnHold,closeAt:w.closeAt}));
      const output={stage:"prontera",windowStart:cue.from,savedLastAt:snap.standaloneEncounter.lastAt,
        resumedLastAt:w.localEncounterLastAt,forcedSpawnsAfterResume:spawned.length,duplicateAnnouncements:announced.length};
      t.close();return output;
    },STANDALONE_STAGE_ENCOUNTERS.prontera[0]);
    assert.deepEqual(errors,[]);
    console.log("Passed: native standalone elite encounter cooldown survives browser resume.",JSON.stringify(report.encounterResume));
  } else if (process.argv.includes("--stage-encounters-only")) {
    report.stageEncounters = [];
    const selected = process.argv.find(arg => arg.startsWith("--stages="))?.slice(9).split(",");
    if (selected) assert.ok(selected.every(id=>Object.hasOwn(STANDALONE_STAGE_ENCOUNTERS,id)));
    for (const [stageId, cues] of Object.entries(STANDALONE_STAGE_ENCOUNTERS)) {
      if (selected && !selected.includes(stageId)) continue;
      const result = await page.evaluate(async ({stageId,cues}) => {
        const t=window.__roTest;
        t.close();
        const c=t.make("knight","encounters-"+stageId);
        await t.start(c,undefined,{...t.An,bank:1},stageId);
        const w=t.getWorld(); await w.world3d.whenReady();
        // Exercise the actual spawn loop at controlled game times without
        // playing the entire stage or changing any shipped game code.
        w.god=true; w.nextHordeAt=Infinity;
        w.walk?.updateFlow(w.player.x,w.player.y);
        const throne=stageId==="goblin_throne";
        if(throne){
          w.time=1; w.spawn(.05);
          if(!w.bosses.some(b=>b.def.id==="goblin_king_t"&&!b.dead))throw Error("Native throne boss did not spawn");
        }else w.nextBoss=w.script.bosses.length;
        const spawns=[], banners=[];
        const original=w.spawnEnemy.bind(w),announce=w.events.onAnnounce.bind(w.events);
        w.spawnEnemy=(...args)=>{
          const enemy=original(...args);
          if(enemy&&!enemy.def.boss)spawns.push({id:enemy.def.id,forced:args[4]===true,elite:!!enemy.elite,
            reachable:!w.walk||w.walk.reachable(enemy.x,enemy.y)});
          return enemy;
        };
        w.events.onAnnounce=(...args)=>{banners.push(args[0]);announce(...args);};
        const windows=[];
        for(const cue of cues){
          const wave=w.script.waves.find(row=>cue.from>=row.from&&cue.from<row.to);
          w.time=cue.from;
          if(throne){
            w.fadeMobs(); // Isolate each controlled-time sample from earlier hordes.
            // The native royal duel suppresses both ordinary and wall-horde spawns.
            w.spawnHold=true; w.nextHordeAt=w.time;
            const held=spawns.length;
            w.spawn(2);
            if(spawns.length!==held)throw Error("Throne reinforcement spawned during duel");
            w.spawnHold=false; w.nextHordeAt=Infinity;
          }
          const begin=spawns.length;
          w.spawn(2);
          w.spawn(.05);
          const first=spawns.slice(begin);
          w.time=cue.from+12;
          const next=spawns.length;
          w.spawn(2);
          const second=spawns.slice(next);
          let horde=[];
          if(throne){
            const hordeStart=spawns.length;
            w.nextHordeAt=w.time; w.spawn(0); w.nextHordeAt=Infinity;
            horde=spawns.slice(hordeStart);
          }
          windows.push({cue:cue.leader,pool:wave.pool,first,second,horde,banner:cue.name});
        }
        t.close();
        return {stageId,windows,banners};
      },{stageId,cues});
      for(const row of result.windows){
        assert.equal(result.banners.filter(x=>x===row.banner).length,1);
        if(stageId==="goblin_throne"){
          assert.ok(row.horde.length>0,"Actual wall horde must spawn");
          assert.ok(row.horde.every(x=>row.pool.includes(x.id)&&x.reachable),"Wall horde must use current wave and reachable positions");
        }
        for(const sample of [row.first,row.second]){
          const forced=sample.filter(x=>x.forced);
          assert.equal(forced.length,1,`${stageId} ${row.cue} elite count`);
          assert.equal(forced[0].id,row.cue);
          assert.ok(forced[0].elite&&forced[0].reachable);
          assert.ok(sample.some(x=>!x.forced),`${stageId} ${row.cue} ordinary waves`);
          assert.ok(sample.every(x=>row.pool.includes(x.id)));
        }
      }
      report.stageEncounters.push({stageId,windows:result.windows.length,banners:result.banners.length});
    }
    assert.deepEqual(errors,[]);
    console.log("Passed: standalone stage wave pools and "+report.stageEncounters.reduce((n,row)=>n+row.windows,0)+" native elite encounter windows.",JSON.stringify(report.stageEncounters));
    await context.close();
  } else if (process.argv.includes("--stage-timeline-only")) {
    throw Error("Legacy stage timeline scenario requires adapting to the upstream stage-selection UI; not validated by this release.");
    const entries=await page.evaluate(()=>{
      const t=window.__roTest,c=t.make("knight","timeline-test");
      t.showStages(c,()=>{},{});
      return t.stageEntries().filter(s=>!s.season).map(s=>{const stage=t.stage(s.id);return {...s,
        waves:stage.waves.filter(w=>w.from<stage.runLength).map(w=>w.from),
        bosses:stage.throne?[]:(stage.bosses??[]).filter(b=>b.t>=0&&b.t<=stage.runLength).map(b=>b.t),
        rare:stage.rare?.t>=0&&stage.rare.t<=stage.runLength&&!stage.throne?stage.rare.t:null};});
    });
    let count=0;
    for(const entry of entries){
      await page.locator(`#stg-list [data-i="${entry.i}"]`).click();
      const cues=STANDALONE_STAGE_ENCOUNTERS[entry.id];
      const timeline=page.locator(`[data-stage-timeline="${entry.id}"]`);
      if(!cues){assert.equal(await timeline.count(),0);continue;}
      await timeline.locator("summary").click();
      assert.deepEqual(await timeline.locator("[data-wave-from]").evaluateAll(rows=>rows.map(row=>Number(row.dataset.waveFrom))),entry.waves);
      assert.deepEqual(await timeline.locator("[data-encounter-from]").evaluateAll(rows=>rows.map(row=>Number(row.dataset.encounterFrom))),cues.map(c=>c.from));
      assert.deepEqual(await timeline.locator("[data-boss-at]").evaluateAll(rows=>rows.map(row=>Number(row.dataset.bossAt))),entry.bosses);
      assert.deepEqual(await timeline.locator("[data-rare-at]").evaluateAll(rows=>rows.map(row=>Number(row.dataset.rareAt))),entry.rare===null?[]:[entry.rare]);
      count++;
    }
    await page.setViewportSize({width:390,height:844});
    const pyramid=page.locator('[data-stage-timeline="pyramid"]');
    assert.ok(await pyramid.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.locator("#stg-close").click();
    await page.evaluate(()=>{const t=window.__roTest;t.showDifficulty(t.st("timeline-test"),"louyang");});
    const festival=page.locator('#npc-text [data-stage-timeline="louyang"]');
    await festival.locator("summary").click();
    assert.equal(await festival.locator("[data-wave-from]").count(),6);
    assert.equal(await festival.locator("[data-encounter-from]").count(),3);
    assert.ok(await festival.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    const onlineHidden=await page.evaluate(()=>{const t=window.__roTest,old=t.setMode(()=>false);try{return t.stageTimeline("prontera")==="";}finally{t.setMode(old);}});
    assert.equal(onlineHidden,true);
    const pools=await page.evaluate(async()=>{
      const t=window.__roTest;t.close();
      await t.start(t.st("timeline-test"),undefined,{...t.An,bank:1},"pyramid");
      const w=t.getWorld();await w.world3d.whenReady();
      w.god=true;w.nextBoss=w.script.bosses.length;w.nextHordeAt=Infinity;
      w.walk?.updateFlow(w.player.x,w.player.y);
      const original=w.spawnEnemy.bind(w),spawns=[];
      w.spawnEnemy=(...args)=>{const enemy=original(...args);if(enemy&&!enemy.def.boss&&!args[4])spawns.push(enemy.def.id);return enemy;};
      const rows=[];
      for(const wave of w.script.waves){
        w.fadeMobs();w.time=wave.from+1;
        const start=spawns.length;w.spawn(10); // Enough accumulated spawn budget even during the opening ramp.
        rows.push({from:wave.from,ids:spawns.slice(start)});
      }
      t.close();return rows;
    });
    assert.equal(pools.length,PYRAMID_WAVES.length);
    for(const row of pools){
      const wave=PYRAMID_WAVES.find(w=>w.from===row.from);
      assert.ok(row.ids.length>0,`Pyramid wave ${row.from}: no ordinary enemy`);
      assert.ok(row.ids.every(id=>wave.pool.includes(id)),`Pyramid wave ${row.from}: unexpected enemy ${row.ids}`);
    }
    assert.deepEqual(errors,[]);
    console.log("Passed: stage timeline UI",JSON.stringify({expedition:count,festival:1,pyramidPools:pools.length,mobileOverflow:false,onlineHidden}));
    await context.close();
  } else if (process.argv.includes("--battle-defaults-only")) {
    const id="battle-defaults-test";
    const defaults=key=>page.locator(`[data-battle-default="${key}"]`);
    const control=key=>page.locator(`[data-battle-control="${key}"]`);
    const openOptions=async()=>{
      await page.evaluate(()=>window.__roTest.showOptions());
      await page.locator('[data-opt-tab="game"]').click();
    };
    const start=async(saved)=>page.evaluate(async({id,saved})=>{
      const t=window.__roTest;t.close();
      await t.start(t.st(id),saved,t.An,"prontera");
      const w=t.getWorld();await w.world3d.whenReady();
      return [w.autoPick,w.autoChest];
    },{id,saved});
    await page.evaluate(id=>window.__roTest.make("swordsman",id),id);
    await openOptions();
    assert.equal(await defaults("autoPick").isChecked(),false);
    assert.equal(await defaults("autoChest").isChecked(),false);
    for(const key of ["autoPick","autoChest"]){
      await page.locator(`label:has([data-battle-default="${key}"])`).click();
      assert.equal(await defaults(key).isChecked(),true);
    }
    await page.locator("#opt-close").click();
    assert.deepEqual(await start(),[true,true]);
    assert.equal(await control("autoPick").getAttribute("aria-pressed"),"true");
    assert.equal(await control("autoChest").getAttribute("aria-pressed"),"true");
    await control("autoPick").click();
    const saved=await page.evaluate(()=>window.__roTest.getWorld().snapshot());
    assert.equal(saved.autoPick,undefined);
    assert.equal(saved.autoChest,1);
    assert.deepEqual(await start(saved),[false,true]);
    await page.evaluate(()=>window.__roTest.close());
    await page.reload({waitUntil:"domcontentloaded"});
    await ready();
    await page.setViewportSize({width:390,height:844});
    await openOptions();
    assert.equal(await defaults("autoPick").isChecked(),true);
    assert.equal(await defaults("autoChest").isChecked(),true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.locator("#opt-defaults").click();
    assert.equal(await defaults("autoPick").isChecked(),false);
    assert.equal(await defaults("autoChest").isChecked(),false);
    await page.locator("#opt-close").click();
    assert.deepEqual(await start(),[false,false]);
    await page.evaluate(()=>window.__roTest.close());
    assert.deepEqual(errors,[]);
    report.battleDefaults={initialManual:true,explicitDefaultsApplied:true,resumePreserved:true,reloadPreserved:true,resetManual:true,mobileOverflow:false,pageErrors:errors};
    await writeFile(new URL("standalone-battle-defaults-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: opt-in battle defaults, saved-run priority, browser reload and reset.",JSON.stringify(report.battleDefaults));
    await context.close();
  } else if (process.argv.includes("--checkpoint-arena-only")) {
    const id="checkpoint-arena-test",accountKey="ro-survivors.account.v1",runKey="ro-survivors.run.v1."+id,characterKey="ro-survivors.characters.v1";
    const raw=key=>page.evaluate(key=>localStorage.getItem(key),key);
    const fail=key=>page.evaluate(key=>{
      const set=Storage.prototype.setItem;
      window.__restoreCheckpointStorage=()=>{Storage.prototype.setItem=set};
      Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException("test quota","QuotaExceededError");return set.call(this,k,v)};
    },key);
    const restore=()=>page.evaluate(()=>window.__restoreCheckpointStorage());
    await page.evaluate(async id=>{
      const t=window.__roTest,c=t.make("knight",id);
      await t.start(c,undefined,{...t.An,bank:1},"louyang");
      const w=t.getWorld();await w.world3d.whenReady();
      t.pauseBattle();w.time=30;t.saveRun(id,w.snapshot());w.time=60;
    },id);
    const baseline=await raw(runKey);
    assert.ok(baseline);
    await fail(runKey);
    try{
      await page.locator("#btn-quit").click();
      assert.match(await page.locator("#npc-text").innerText(),/Battle was not saved|戰鬥進度尚未儲存|No se ha guardado/);
      assert.equal(await raw(runKey),baseline);
      assert.equal(await page.evaluate(()=>window.__roTest.getWorld().state),"paused");
      await page.locator("#npc-options button").first().click();
      await page.locator("#pause").waitFor({state:"visible"});
      await page.locator("#btn-quit").click();
      await page.locator("#npc-dialog").waitFor({state:"visible"});
    }finally{await restore()}
    await page.locator("#npc-options button").last().click();
    assert.equal(await page.evaluate(()=>window.__roTest.getWorld()===null),true);
    assert.equal(JSON.parse(await raw(runKey)).time,60);
    // Controlled arena outcome through the actual battle settlement, not a full playthrough.
    await page.evaluate(async id=>{
      const t=window.__roTest;await t.start(t.st(id),undefined,{...t.An,bank:1},"mvp_arena");
      const w=t.getWorld();await w.world3d.whenReady();
      t.pauseBattle();w.time=Math.max(...w.script.bosses.map(b=>b.t))+1;
      for(const boss of w.script.bosses)w.killsBy.set(boss.id,1);
      w.kills=w.script.bosses.length;t.saveRun(id,w.snapshot());
    },id);
    const before=[await raw(accountKey),await raw(characterKey),await raw(runKey)];
    await fail(characterKey);
    try{
      await page.evaluate(()=>window.__roTest.settle(true));
      assert.match(await page.locator("#npc-text").innerText(),/Rewards were not credited|獎勵尚未入帳|No se han cobrado/);
      assert.deepEqual([await raw(accountKey),await raw(characterKey),await raw(runKey)],before);
    }finally{await restore()}
    await page.locator("#npc-options button").last().click();
    const savedAccount=await raw(accountKey),savedCharacter=await raw(characterKey);
    assert.equal(JSON.parse(savedAccount).standaloneArenaMail.claimed,false);
    assert.equal(JSON.parse(savedAccount).standaloneArenaMail.deleted,false);
    assert.equal(await raw(runKey),null);
    assert.equal(JSON.parse(savedCharacter).find(c=>c.id===id).record.standaloneStages.mvp_arena.wins,1);
    await page.evaluate(()=>window.__roTest.settle(true));
    assert.equal(await raw(accountKey),savedAccount);
    assert.equal(await raw(characterKey),savedCharacter);
    assert.deepEqual(errors,[]);
    report.checkpointArena={checkpointRollback:true,cancelPreservesBattle:true,retrySavedTime:60,arenaRollback:true,arenaMailOnRetry:true,duplicateRejected:true,pageErrors:errors};
    await writeFile(new URL("standalone-checkpoint-arena-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: checkpoint exit and arena settlement.",JSON.stringify(report.checkpointArena));
    await context.close();
  } else if (process.argv.includes("--settlement-save-only")) {
    const id="settlement-save-test",keys=["ro-survivors.account.v1","ro-survivors.characters.v1","ro-survivors.achievements.v1","ro-survivors.pets.v1","ro-survivors.run.v1."+id];
    const raw=()=>page.evaluate(keys=>keys.map(key=>localStorage.getItem(key)),keys);
    const fail=key=>page.evaluate(key=>{
      const set=Storage.prototype.setItem,remove=Storage.prototype.removeItem;
      window.__restoreSettlementStorage=()=>{Storage.prototype.setItem=set;Storage.prototype.removeItem=remove};
      Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException("test quota","QuotaExceededError");return set.call(this,k,v)};
      Storage.prototype.removeItem=function(k){if(k===key)throw new DOMException("test removal","QuotaExceededError");return remove.call(this,k)};
    },key);
    const restore=()=>page.evaluate(()=>window.__restoreSettlementStorage());
    // Controlled rewards in an isolated test profile; exercise the production
    // world, checkpoint, settlement dialog and all five persisted stores.
    const defs=await page.evaluate(async id=>{
      const t=window.__roTest,c=t.make("knight",id);
      t.ww({pets:{poring:{intimacy:100,at:1}}});
      c.pet="poring";c.jobLevel=2;c.jobExp=0;c.exp=0;t.io(c);
      await t.start(t.st(id),undefined,{...t.An,bank:1},"louyang");
      const w=t.getWorld();await w.world3d.whenReady();
      w.time=180;w.level=5;w.kills=3;w.killsBy.set("dancing_dragon",3);
      w.charExp.base=25;w.charExp.job=15;
      w.runLoot.push({id:2311,quality:0,tier:1,ilvl:1,affixes:[]});
      w.runCards.push(4003);w.runEggs.push(9148);w.runBalls.push(0);
      t.achievementState();t.saveRun(id,w.snapshot());
      return t.festivalDefs();
    },id);
    const before=await raw();
    assert.ok(before.every(value=>value!==null),"test has all five baseline stores");
    const retry=page.locator("#npc-options button").last();
    for(let i=0;i<keys.length;i++){
      await fail(keys[i]);
      try{
        if(i===0)await page.evaluate(()=>window.__roTest.settle(false));
        else await retry.click();
        await page.locator("#npc-dialog").waitFor({state:"visible"});
        assert.match(await page.locator("#npc-text").innerText(),/Rewards were not credited|獎勵尚未入帳|No se han cobrado/);
        assert.deepEqual(await raw(),before,"failure restored "+keys[i]);
      }finally{await restore()}
    }
    await retry.click();
    await page.locator("#gameover").waitFor({state:"visible"});
    const after=await raw(),account=JSON.parse(after[0]),prior=JSON.parse(before[0]),hero=JSON.parse(after[1]).find(c=>c.id===id),oldHero=JSON.parse(before[1]).find(c=>c.id===id),ach=JSON.parse(after[2]),oldAch=JSON.parse(before[2]),pets=JSON.parse(after[3]);
    assert.equal(after[4],null);
    assert.equal(account.inventory.filter(x=>x.itemId===2311).length,prior.inventory.filter(x=>x.itemId===2311).length+1);
    assert.equal(account.cards[4003],(prior.cards[4003]??0)+1);
    assert.equal(account.materials[defs.balls[0]],(prior.materials[defs.balls[0]]??0)+1);
    assert.equal(hero.record.runs,oldHero.record.runs+1);
    assert.equal(hero.record.standaloneStages.louyang.runs,1);
    assert.equal(hero.record.standaloneStages.louyang.totalKills,3);
    assert.equal(hero.exp,oldHero.exp+25);
    const expectedJob=await page.evaluate(c=>window.__roTest.expectedJobProgress(c,15),oldHero);
    assert.deepEqual([hero.jobLevel,hero.jobExp],expectedJob);
    assert.equal(ach.runs,oldAch.runs+1);
    assert.equal(ach.totalKills,oldAch.totalKills+3);
    assert.equal(ach.kills.dancing_dragon,(oldAch.kills.dancing_dragon??0)+3);
    assert.ok(pets.pets.dark_snake_lord);
    assert.ok(pets.pets.poring.intimacy>100);
    await page.evaluate(()=>window.__roTest.settle(false));
    assert.deepEqual(await raw(),after,"repeated settlement cannot credit rewards twice");
    const saved=JSON.parse(before[4]);
    Object.assign(saved,{runLoot:[],runCards:[4003],runEggs:[],runJewels:[],runBalls:[],time:60,kills:0,killsBy:[],mvpsKilled:[],charExp:{base:0,job:0}});
    await page.evaluate(({id,saved})=>{const t=window.__roTest;t.hideGameover();t.close();t.saveRun(id,saved)},{id,saved});
    const discardBefore=await raw();
    await fail(keys[1]);
    try{
      const failed=await page.evaluate(id=>{const t=window.__roTest;try{t.discardRun(t.st(id),t.savedRun(id));return false}catch(error){return error.rollbackFailed===false}},id);
      assert.equal(failed,true);
      assert.deepEqual(await raw(),discardBefore);
    }finally{await restore()}
    await page.evaluate(id=>{const t=window.__roTest;t.discardRun(t.st(id),t.savedRun(id))},id);
    const discarded=await raw();
    assert.equal(discarded[4],null);
    assert.equal(JSON.parse(discarded[0]).cards[4003],account.cards[4003]+1);
    const stale=await page.evaluate(({id,saved})=>{const t=window.__roTest;try{t.discardRun(t.st(id),saved);return false}catch{return true}},{id,saved});
    assert.equal(stale,true);
    assert.deepEqual(await raw(),discarded);
    assert.deepEqual(errors,[]);
    report.settlementSave={failureKeys:keys.length,exactRollback:true,retry:true,gear:1,card:1,ball:1,petHatched:true,petIntimacy:true,baseExp:25,jobExp:15,achievementKills:3,checkpointRemoved:true,noDuplicate:true,discardRollback:true,discardRetry:true,staleDiscardRejected:true,pageErrors:errors};
    await writeFile(new URL("standalone-settlement-save-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: local battle settlement rollback and retry.",JSON.stringify(report.settlementSave));
    await context.close();
  } else if (process.argv.includes("--stage-compare-only")) {
    const entries=await page.evaluate(()=>{
      const t=window.__roTest,a=t.make("swordsman","compare-alpha");
      t.io({...a,id:"compare-beta",slot:1,name:"Beta",record:t.II()});
      t.io({...a,id:"compare-legacy",slot:2,name:"Legacy",record:t.II()});
      const result={time:80,level:5,kills:20,win:false,stage:"prontera",mvps:[],loot:[],cards:[],eggs:[],baseExp:0,jobExp:0,killsBy:{}};
      t.Rw(t.st(a.id),result);
      t.Rw(t.st("compare-beta"),{...result,kills:30,win:true});
      t.Rw(t.st("compare-beta"),{...result,stage:"sunken_story",kills:99});
      t.showStages(t.st(a.id),()=>{},{});
      return {normal:t.We.findIndex(s=>s.id==="prontera"),story:t.We.findIndex(s=>s.story==="sunken_story"||s.id==="sunken_story")};
    });
    await page.locator(`#stg-list [data-i="${entries.normal}"]`).click();
    const rows=page.locator('[data-stage-compare="prontera"] [data-record-character]');
    assert.deepEqual(await rows.evaluateAll(els=>els.map(el=>el.dataset.recordCharacter)),["compare-beta","compare-alpha"]);
    assert.equal(await page.locator('[data-stage-compare="prontera"] .stage-compare-row.active[data-record-character="compare-alpha"]').count(),1);
    assert.equal(await rows.filter({hasText:"Beta"}).count(),1);
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.locator('[data-stage-compare="prontera"]').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    assert.ok(entries.story>=0);
    await page.locator(`#stg-list [data-i="${entries.story}"]`).click();
    const storyRows=page.locator('[data-stage-compare="sunken_story"] [data-record-character]');
    assert.deepEqual(await storyRows.evaluateAll(els=>els.map(el=>el.dataset.recordCharacter)),["compare-beta"]);
    await page.locator("#stg-close").click();
    await page.reload({waitUntil:"domcontentloaded"});
    await ready();
    await page.evaluate(()=>{const t=window.__roTest;t.showStages(t.st("compare-legacy"),()=>{},{});});
    await page.locator(`#stg-list [data-i="${entries.normal}"]`).click();
    assert.equal(await page.locator('[data-stage-record="prontera"] .muted').count(),1);
    assert.deepEqual(await rows.evaluateAll(els=>els.map(el=>el.dataset.recordCharacter)),["compare-beta","compare-alpha"]);
    assert.equal(await page.locator('[data-stage-compare="prontera"] .stage-compare-row.active').count(),0);
    assert.deepEqual(errors,[]);
    report.stageCompare={characters:2,sortedByKills:true,storySeparate:true,legacyExcluded:true,reloaded:true,mobileOverflow:false,pageErrors:errors};
    await writeFile(new URL("standalone-stage-compare-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: local stage character comparison.",JSON.stringify(report.stageCompare));
    await context.close();
  } else if (process.argv.includes("--stage-records-only")) {
    const id="stage-records-test";
    const open=async()=>page.evaluate(id=>{
      const t=window.__roTest;
      t.showStages(t.st(id),()=>{},{});
      return {normal:t.We.findIndex(s=>s.id==="prontera"),story:t.We.findIndex(s=>s.story==="sunken_story"||s.id==="sunken_story")};
    },id);
    await page.evaluate(id=>window.__roTest.make("swordsman",id),id);
    const entries=await open();
    await page.locator(`#stg-list [data-i="${entries.normal}"]`).click();
    const prontera=page.locator('[data-stage-record="prontera"]');
    assert.equal(await prontera.locator(".muted").count(),1);
    await page.locator("#stg-close").click();
    // Isolated settlement fixtures through the production settlement function;
    // these are not claims about actual player history.
    const recorded=await page.evaluate(id=>{
      const t=window.__roTest;
      const result={time:91.7,level:5,kills:12,win:false,stage:"prontera",mvps:[],loot:[],cards:[],eggs:[],baseExp:0,jobExp:0,killsBy:{}};
      t.Rw(t.st(id),result);
      t.Rw(t.st(id),{...result,time:60,level:7,kills:20,win:true});
      t.Rw(t.st(id),{...result,stage:"sunken_story"});
      t.Rw(t.st(id),{...result,skipped:true,time:300,kills:99});
      return t.st(id).record.standaloneStages;
    },id);
    assert.deepEqual(recorded.prontera,{runs:2,wins:1,bestTime:91,bestKills:20,bestLevel:7,totalTime:151,totalKills:32});
    assert.equal(recorded.sunken_story.runs,1);
    await page.reload({waitUntil:"domcontentloaded"});
    await ready();
    await page.setViewportSize({width:390,height:844});
    await open();
    await page.locator(`#stg-list [data-i="${entries.normal}"]`).click();
    assert.equal(await prontera.locator(".muted").count(),0);
    assert.match(await prontera.innerText(),/1:31/);
    assert.match(await prontera.innerText(),/2:31/);
    assert.match(await prontera.innerText(),/32/);
    if(entries.story>=0){
      await page.locator(`#stg-list [data-i="${entries.story}"]`).click();
      const story=page.locator('[data-stage-record="sunken_story"]');
      assert.equal(await story.count(),1);
      assert.match(await story.innerText(),/1:31/);
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);
    await page.locator("#stg-close").click();
    await page.evaluate(()=>document.getElementById("charselect").classList.remove("hidden"));
    await page.locator("#save-export").click();
    assert.match(await page.locator("#npc-text").innerText(),/(Stage records|個人關卡紀錄).*2/);
    const download=page.waitForEvent("download");
    await page.locator("#npc-options button").last().click();
    const bytes=await readFile(await (await download).path());
    const exported=JSON.parse(bytes);
    const saved=exported.data["ro-survivors.characters.v1"].find(c=>c.id===id);
    assert.deepEqual(saved.record.standaloneStages,recorded);
    // Clear only the isolated browser fixture, then restore via the real import UI.
    await page.evaluate(id=>{
      const key="ro-survivors.characters.v1",characters=JSON.parse(localStorage.getItem(key));
      delete characters.find(c=>c.id===id).record.standaloneStages;
      localStorage.setItem(key,JSON.stringify(characters));
    },id);
    await page.locator("#save-import-file").setInputFiles({name:"stage-records.json",mimeType:"application/json",buffer:bytes});
    await page.locator(".save-preview-overview").waitFor({state:"visible"});
    assert.match(await page.locator("#npc-text").innerText(),/(Stage records|個人關卡紀錄).*2/);
    const backup=page.waitForEvent("download");
    await page.locator("#npc-options button").last().click();
    const previous=JSON.parse(await readFile(await (await backup).path()));
    assert.equal(previous.data["ro-survivors.characters.v1"].find(c=>c.id===id).record.standaloneStages,undefined);
    const restored=await page.evaluate(id=>JSON.parse(localStorage.getItem("ro-survivors.characters.v1")).find(c=>c.id===id).record.standaloneStages,id);
    assert.deepEqual(restored,recorded);
    assert.deepEqual(errors,[]);
    report.stageRecords={fixtureSettlements:recorded,reloaded:true,mobileOverflow:false,storyShown:entries.story>=0,saveRoundtrip:true,backupPreserved:true,pageErrors:errors};
    await writeFile(new URL("standalone-stage-records-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: isolated stage settlement, distinct story record, persistent stage guide.",JSON.stringify(report.stageRecords));
    await context.close();
  } else if (process.argv.includes("--save-import-rollback-only")) {
    const id=await page.evaluate(()=>{
      const t=window.__roTest,c=t.make("swordsman","save-import-rollback");
      t.saveStandaloneStash({...t.Pt(),kafra:1000});
      document.getElementById("charselect").classList.remove("hidden");
      return c.id;
    });
    await page.locator("#save-export").click();
    const exportDownload=page.waitForEvent("download");
    await page.locator("#npc-options button").last().click();
    const bytes=await readFile(await (await exportDownload).path());
    await page.evaluate(id=>{
      const t=window.__roTest;
      t.saveStandaloneStash({...t.Pt(),kafra:42});
      const key="ro-survivors.characters.v1",heroes=JSON.parse(localStorage.getItem(key));
      heroes.find(hero=>hero.id===id).name="後續進度";
      localStorage.setItem(key,JSON.stringify(heroes));
    },id);
    const snapshot=()=>page.evaluate(()=>Object.fromEntries(Object.keys(localStorage)
      .filter(key=>/^ro-survivors\.(?:characters|account|run|stages-seen|pets|achievements|cosmetics)\./.test(key))
      .sort().map(key=>[key,localStorage.getItem(key)])));
    const before=await snapshot();
    await page.evaluate(()=>{
      const native=Storage.prototype.setItem;
      window.__restoreSaveImportStorage=()=>{Storage.prototype.setItem=native;};
      Storage.prototype.setItem=function(key,value){
        if(key==="ro-survivors.account.v1" && value.includes('"kafra":1000'))
          throw new DOMException("quota","QuotaExceededError");
        return native.call(this,key,value);
      };
    });
    try{
      await page.locator("#save-import-file").setInputFiles({name:"rollback-test.json",mimeType:"application/json",buffer:bytes});
      await page.locator(".save-preview-overview").waitFor({state:"visible"});
      const backup=page.waitForEvent("download");
      await page.locator("#npc-options button").last().click();
      await backup;
      assert.match(await page.locator("#npc-text").innerText(),/原有進度已保留/);
      assert.deepEqual(await snapshot(),before,"failed import cannot destroy existing character or account");
    }finally{
      await page.evaluate(()=>window.__restoreSaveImportStorage?.());
    }
    await page.locator("#save-import-file").setInputFiles({name:"recovered-test.json",mimeType:"application/json",buffer:bytes});
    await page.locator(".save-preview-overview").waitFor({state:"visible"});
    const recoveryBackup=page.waitForEvent("download");
    await page.locator("#npc-options button").last().click();
    await recoveryBackup;
    assert.equal(await page.evaluate(()=>window.__roTest.Pt().kafra),1000);
    assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem("ro-survivors.characters.v1")).find(c=>c.id===id).name,id),"測試角色");
    assert.deepEqual(errors,[]);
    report.saveImportRollback={failedImportPreserved:true,retryImported:true,pageErrors:errors};
    await writeFile(new URL("standalone-save-import-rollback-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: failed save import preserves old progress and successful retry restores the new save.");
    await context.close();
  } else if (process.argv.includes("--merchant-batch-only")) {
    const initial=await page.evaluate(()=>{
      const t=window.__roTest,c=t.make("swordsman","merchant-batch");
      const first=4003,second=4007,prize=94147,ore=1010;
      t.saveStandaloneStash({...t.Pt(),kafra:1000000,cards:{[first]:120,[second]:4,[prize]:1},materials:{}});
      t.openShop(()=>{},c.id);
      return {first,second,prize,ore,firstPrice:t.Vd(first),secondPrice:t.Vd(second),orePrice:t.orePrice(ore),kafra:t.Pt().kafra};
    });
    const card=id=>page.locator(`#shop-items [data-card="${id}"]`);
    const amount=page.locator("[data-card-sell-quantity]");
    const action=key=>page.locator(`[data-card-sell-action="${key}"]`);
    await page.locator('#shop-filters [data-f="cards"]').click();
    assert.equal(await card(initial.prize).count(),0);
    await card(initial.first).click();
    assert.equal(await amount.inputValue(),"1");
    await action("max").click();
    assert.equal(await amount.inputValue(),"120");
    await amount.fill("121");
    await action("apply").click();
    assert.equal(await amount.evaluate(el=>el.validity.valid),false);
    await action("clear").click();
    assert.equal(await amount.inputValue(),"0");
    await amount.fill("100");
    await action("apply").click();
    assert.equal(await amount.inputValue(),"100");
    await card(initial.second).click();
    await action("max").click();
    assert.equal(await amount.inputValue(),"4");
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.locator(".standalone-card-sale").evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    await page.locator("#shop-sell-btn").click();
    await page.locator("#npc-options button").first().click();
    assert.equal(await page.evaluate(()=>window.__roTest.Pt().cards[4003]),120);
    await page.locator("#shop-sell-btn").click();
    await page.locator("#npc-options button").last().click();
    const sold=await page.evaluate(()=>window.__roTest.Pt());
    assert.equal(sold.cards[initial.first],20);
    assert.equal(sold.cards[initial.second],undefined);
    assert.equal(sold.cards[initial.prize],1);
    assert.equal(sold.kafra,initial.kafra+100*initial.firstPrice+4*initial.secondPrice);
    await page.locator('#shop [data-shop="buy"]').click();
    await page.locator(`[data-ore="${initial.ore}"][data-n="100"]`).click();
    const bought=await page.evaluate(()=>window.__roTest.Pt());
    assert.equal(bought.materials[initial.ore],100);
    assert.equal(bought.kafra,sold.kafra-100*initial.orePrice);
    assert.deepEqual(errors,[]);
    report.merchantBatch={sold:104,remaining:20,protectedPrize:1,oreBought:100,exactPrice:true,cancelPreserved:true,invalidQuantityRejected:true,mobileOverflow:false,pageErrors:errors};
    await writeFile(new URL("standalone-merchant-batch-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: merchant batch card sale and ore purchase.",JSON.stringify(report.merchantBatch));
    await context.close();
  } else if (process.argv.includes("--collection-batch-only")) {
    const initial=await page.evaluate(()=>{
      const t=window.__roTest,c=t.make("swordsman","collection-batch");
      const price=t.createStandaloneCollectionStore(t.collectionAdapters).catalog(c.id).cards.find(row=>row.id===4003).price;
      t.saveStandaloneStash({...t.Pt(),kafra:price*6,cards:{}});
      t.showArmorer(c.id);
      return {price,id:c.id};
    });
    await page.locator("[data-standalone-collection]").click();
    await page.locator('[data-sc-category="card"]').click();
    const select=page.locator("[data-sc-quantity]"),button=page.locator('[data-sc-buy="4003"]');
    await select.selectOption("5");
    assert.match(await button.innerText(),/×5/);
    assert.equal(Number((await button.innerText()).split("·").at(-1).replace(/[^0-9]/g,"")),initial.price*5);
    await select.selectOption("10");
    assert.equal(await button.isDisabled(),true);
    await page.locator('[data-sc-filter="affordable"]').click();
    assert.equal(await button.count(),0);
    await page.locator('[data-sc-filter="affordable"]').click();
    await select.selectOption("5");
    await page.locator("[data-sc-search]").fill("4003");
    await button.click();
    const bought=await page.evaluate(()=>window.__roTest.Pt());
    assert.equal(bought.cards[4003],5);
    assert.equal(bought.kafra,initial.price);
    assert.equal(await button.isDisabled(),true);
    await select.selectOption("1");
    await button.click();
    const final=await page.evaluate(()=>window.__roTest.Pt());
    assert.equal(final.cards[4003],6);
    assert.equal(final.kafra,0);
    const custom=page.locator("[data-sc-custom-quantity]"),apply=page.locator("[data-sc-apply-quantity]");
    await custom.fill("101");
    await apply.click();
    assert.equal(await custom.evaluate(el=>el.validity.valid),false);
    await custom.fill("11");
    await apply.click();
    assert.equal(await select.inputValue(),"11");
    assert.match(await button.innerText(),/×11/);
    const missing=await page.evaluate(id=>{
      const t=window.__roTest,offers=t.createStandaloneCollectionStore(t.collectionAdapters).catalog(id).cards.filter(row=>row.owned===0&&row.socketed===0);
      const total=offers.reduce((sum,row)=>sum+row.price,0);
      t.saveStandaloneStash({...t.Pt(),kafra:total});
      return {ids:offers.map(row=>row.id),total};
    },initial.id);
    await page.locator('[data-sc-category="gear"]').click();
    await page.locator('[data-sc-category="card"]').click();
    await page.locator("[data-sc-batch]").click();
    assert.equal(await page.locator(".standalone-collection li").count(),missing.ids.length);
    await page.locator("#npc-options button").last().click();
    assert.equal(await page.evaluate(()=>window.__roTest.Pt().kafra),missing.total);
    await page.locator("[data-sc-batch]").click();
    await page.locator("#npc-options button").first().click();
    const completed=await page.evaluate(()=>window.__roTest.Pt());
    assert.equal(completed.kafra,0);
    assert.equal(completed.cards[4003],6);
    for(const id of missing.ids)assert.equal(completed.cards[id],1);
    const partial=await page.evaluate(id=>{
      const t=window.__roTest,offers=t.createStandaloneCollectionStore(t.collectionAdapters)
        .catalog(id).gear.filter(row=>row.owned===0);
      t.saveStandaloneStash({...t.Pt(),kafra:offers[0].price});
      return {id:offers[0].id,price:offers[0].price,skipped:offers.length-1};
    },initial.id);
    await page.locator('[data-sc-category="gear"]').click();
    await page.locator('[data-sc-batch]').click();
    assert.match(await page.locator('.standalone-collection').innerText(),/預算內部分購買/);
    assert.equal(await page.locator('.standalone-collection li').count(),1);
    assert.match(await page.locator('.standalone-collection').innerText(),new RegExp(`略過 ${partial.skipped} 件`));
    await page.locator('#npc-options button').first().click();
    const afterPartial=await page.evaluate(()=>window.__roTest.Pt());
    assert.equal(afterPartial.kafra,0);
    assert.equal(afterPartial.inventory.filter(row=>row.itemId===partial.id).length,1);
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.locator(".standalone-collection").evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    assert.equal(await select.count(),0);
    assert.deepEqual(errors,[]);
    report.collectionBatch={quantity:6,unitPrice:initial.price,exactCosts:true,customQuantity:11,invalidQuantityRejected:true,missingBought:missing.ids.length,missingCost:missing.total,cancelPreserved:true,mobileOverflow:false,pageErrors:errors};
    await writeFile(new URL("standalone-collection-batch-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: bulk card purchase, affordability filter, exact charges, single purchase and mobile layout.",JSON.stringify(report.collectionBatch));
    await context.close();
  } else if (process.argv.includes("--jewel-batch-only")) {
    const id=await page.evaluate(()=>{
      const t=window.__roTest,c=t.make("knight","jewel-batch");
      t.saveStandaloneStash({...t.Pt(),dust:10300,kafra:103000,jewels:{}});
      t.QU(c.id,()=>{});
      return c.id;
    });
    await page.locator('#jw-tabs [data-tab="craft"]').click();
    await page.locator('#jw-content [data-col="r"]').click();
    await page.locator('#jw-content [data-jewel-job="knight"]').click();
    await page.locator('#jw-content [data-what="brandish_spear"]').click();
    const before=await page.evaluate(()=>window.__roTest.Pt());
    await page.locator('[data-craft-count="100"]').first().click();
    assert.match(await page.locator('#jw-go').innerText(),/100/);
    await page.locator('#jw-go').click();
    await page.locator('[data-jewel-batch-result]').waitFor({state:"visible"});
    const batch=await page.evaluate(()=>{
      const t=window.__roTest,s=t.Pt();
      return {dust:s.dust,kafra:s.kafra,jewels:s.jewels,qualities:[...document.querySelectorAll("[data-batch-quality]")].map(el=>[Number(el.dataset.batchQuality),Number(el.textContent.split("×").at(-1))])};
    });
    assert.equal(batch.dust,before.dust-10000);
    assert.equal(batch.kafra,before.kafra-100000);
    assert.equal(Object.values(batch.jewels).reduce((a,b)=>a+b,0),100);
    assert.equal(batch.qualities.reduce((a,[,b])=>a+b,0),100);
    for(const [quality,count] of batch.qualities) assert.equal(batch.jewels["r.brandish_spear."+quality],count);
    assert.equal(await page.locator('[data-craft-count="100"]').first().isDisabled(),true);
    assert.equal(await page.locator('#jw-go').isDisabled(),true);
    await page.locator('[data-craft-count="3"]').click();
    await page.locator('#jw-go').click();
    await page.locator('[data-jewel-batch-result]').waitFor({state:"visible"});
    const final=await page.evaluate(()=>window.__roTest.Pt());
    assert.equal(final.dust,0);
    assert.equal(final.kafra,0);
    assert.equal(Object.values(final.jewels).reduce((a,b)=>a+b,0),103);
    assert.equal(await page.locator('#jw-go').isDisabled(),true);
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.locator("[data-jewel-batch]").evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    await page.locator("#jw-close").click();
    await page.reload({waitUntil:"domcontentloaded"});await ready();
    const persisted=await page.evaluate(()=>window.__roTest.Pt());
    assert.deepEqual(persisted.jewels,final.jewels);
    assert.equal(persisted.dust,0);
    assert.equal(persisted.kafra,0);
    assert.deepEqual(errors,[]);
    report.jewelBatch={id,count:103,firstBatch:batch.qualities,exactCosts:true,persisted:true,mobileOverflow:false,pageErrors:errors};
    await writeFile(new URL("standalone-jewel-batch-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: batch crafting, exact costs, quality display, max, mobile layout and persistence.",JSON.stringify(report.jewelBatch));
    await context.close();
  } else if (process.argv.includes("--jewel-break-quantity-only")) {
    await page.evaluate(()=>{
      const t=window.__roTest,c=t.make("knight","jewel-break-quantity");
      t.saveStandaloneStash({...t.Pt(),dust:0,kafra:500,jewels:{"g.str.0":8,"r.brandish_spear.4":5}});
      t.QU(c.id,()=>{});
    });
    await page.setViewportSize({width:390,height:844});
    await page.locator('#jw-tabs [data-tab="break"]').click();
    await page.locator('#jw-content [data-color="all"]').click();
    await page.locator('#jw-grid [data-key="g.str.0"]').click();
    await page.locator('#jw-grid [data-key="r.brandish_spear.4"]').click();
    const green=page.locator('[data-break-count="g.str.0"]'),red=page.locator('[data-break-count="r.brandish_spear.4"]');
    assert.equal(await green.inputValue(),"8");
    assert.equal(await red.inputValue(),"5");
    await green.fill("2");await green.dispatchEvent("change");
    await red.fill("1");await red.dispatchEvent("change");
    await page.locator('#jw-content [data-color="g"]').click();
    assert.equal(await green.inputValue(),"2");
    assert.equal(await red.inputValue(),"1");
    assert.equal(await page.locator(".jw-break-selection").evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    await page.locator('#jw-go').click();
    await page.locator('#npc-options button').first().click();
    assert.deepEqual(await page.evaluate(()=>window.__roTest.Pt().jewels),{"g.str.0":8,"r.brandish_spear.4":5});
    await page.locator('#jw-go').click();
    await page.locator('#npc-options button').last().click();
    await page.locator('#jw-content .ref-result.ok').waitFor({state:"visible"});
    const final=await page.evaluate(()=>window.__roTest.Pt());
    assert.deepEqual(final.jewels,{"g.str.0":6,"r.brandish_spear.4":4});
    assert.equal(final.dust,200);
    assert.equal(final.kafra,500);
    assert.equal(await page.locator("[data-break-count]").count(),0);
    assert.deepEqual(errors,[]);
    report.jewelBreak={removed:3,dust:final.dust,remaining:final.jewels,mobileOverflow:false,cancelPreserved:true,pageErrors:errors};
    await writeFile(new URL("standalone-jewel-break-quantity-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: mobile exact quantities, cross-filter selection, cancel, confirmation and dust.",JSON.stringify(report.jewelBreak));
    await context.close();
  } else if (process.argv.includes("--jewel-recipes-only")) {
    const integrated=await page.evaluate(async()=>{
      const t=window.__roTest, table=t.jewelRecipeTable(), native=t.nativeJewelRecipes();
      const extensions=Object.entries(table).filter(([job])=>!Object.hasOwn(native,job));
      const records=[],seen=new Set();
      const compare=(got,want,why)=>{if(Math.abs(got-want)>1e-9)throw Error(why+": "+got+" != "+want)};
      for(const [job,group] of Object.entries(native))if(table[job]!==group)throw Error("Original recipes replaced");
      t.saveStandaloneStash({...t.Pt(),kafra:1000000,dust:100000});
      for(const [job,group] of extensions){
        const c=t.make(job,"jewel-hero");
        const gear=[2104,2614].map(id=>({...t.Lh(id,t.ig(id,0)),tier:3,quality:0,affixes:[]}));
        t.saveStandaloneStash({...t.Pt(),inventory:[...t.Pt().inventory,...gear]});
        const equipped=t.st(c.id);
        for(const item of gear)t.X5(equipped,item.uid);
        t.io(equipped);
        const rows=[];
        for(const [id,recipe] of Object.entries(group)){
          if(seen.has(id))throw Error("Duplicate skill "+id);seen.add(id);
          const aspects=t.we[id].create().aspects();
          const recipes=[...(recipe.dmg?[["r."+id,"dmg",gear[0]]]:[]),...recipe.utils.map(util=>["y."+id+"."+util,util==="haste"?"cd":util,gear[1]])];
          for(const [spec,aspect,item] of recipes){
            if(!aspects.includes(aspect))throw Error("Unsupported aspect "+spec);
            const before=t.Pt(),base=t.yg(t.st(c.id)).mods[id]?.[aspect]??0;
            const key=await t.PB(spec),jewel=t.na(key),after=t.Pt();
            if(!jewel||t.Vu(id)?.job!==job||after.kafra!==before.kafra-1000||after.dust!==before.dust-100||after.jewels[key]!==1)throw Error("Incorrect craft "+spec);
            t.saveLocalJewelSocket(c.id,item.uid,0,key);
            const mod=t.yg(t.st(c.id)).mods[id]?.[aspect]??0;
            compare(mod-base,t.pg(jewel,t.Eh(item.itemId)),spec);
            t.saveLocalJewelSocket(c.id,item.uid,0,null);
            compare(t.yg(t.st(c.id)).mods[id]?.[aspect]??0,base,"Removal "+spec);
            if(t.Pt().jewels?.[key])throw Error("Removed jewel returned to inventory");
            rows.push(spec);
          }
        }
        records.push({job,skills:Object.keys(group).length,recipes:rows.length,damage:rows.filter(x=>x.startsWith("r.")).length,utility:rows.filter(x=>x.startsWith("y.")).length});
      }
      const nativeBefore=JSON.stringify(native);
      const old=t.setMode(()=>false);
      try{
        if(t.na("r.brandish_spear.0")||!t.na("r.bash.0")||JSON.stringify(t.jewelRecipeTable())!==nativeBefore)throw Error("Online recipe isolation");
      }finally{t.setMode(old)}
      const c=t.make("knight","jewel-ui");
      t.QU(c.id,()=>{});
      return {records,skills:seen.size,recipes:records.reduce((sum,row)=>sum+row.recipes,0)};
    });
    assert.equal(integrated.records.length,17);
    assert.equal(integrated.skills,100);
    await page.locator('#jw-tabs [data-tab="craft"]').click();
    await page.locator('#jw-content [data-col="r"]').click();
    assert.equal(await page.locator('#jw-content [data-jewel-job="swordsman"]').count(),1);
    await page.locator('#jw-content [data-jewel-job="knight"]').click();
    await page.locator('#jw-content [data-what="brandish_spear"]').click();
    await page.locator('#jw-go').click();
    await page.locator('#jw-content .jw-got').waitFor({state:"visible"});
    const crafted=await page.evaluate(()=>Object.keys(window.__roTest.Pt().jewels??{}).find(key=>key.startsWith("r.brandish_spear.")));
    assert.ok(crafted);
    await page.locator('#jw-content [data-jewel-job="swordsman"]').click();
    assert.equal(await page.locator('#jw-content [data-what="bash"]').count(),1);
    assert.deepEqual(errors,[]);
    report.jewelRecipes={...integrated,crafted,pageErrors:errors};
    await writeFile(new URL("standalone-jewel-recipes-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: extended skill jewel transactions, actual loadout modifiers, removal, mode isolation and NPC UI.",JSON.stringify(report.jewelRecipes));
    await context.close();
  } else if (process.argv.includes("--waghnak-jewel-save-only")) {
    const initial=await page.evaluate(()=>{
      const t=window.__roTest,c=t.make("taekwon","waghnak-test");
      t.giveStarter(c);t.io(c);
      const native=t.st(c.id),starter=native.inventory.find(row=>row.uid===native.equipped.weapon);
      if(starter?.itemId!==1801||!t.Ae[1801].starter||!t.Ae[1801].wtype)throw Error("Native starter missing");
      const legacy={...t.Lh(1801,2),quality:0,tier:1,affixes:[]};
      t.saveStandaloneStash({...t.Pt(),inventory:[...t.Pt().inventory,legacy],kafra:100000,dust:1000});
      const store=t.createStandaloneCollectionStore(t.collectionAdapters);
      if(store.catalog(c.id).gear.some(row=>row.id===1801))throw Error("Starter sold in collection");
      const offer=store.catalog(c.id).gear.find(row=>row.id===1805);
      if(!offer)throw Error("Purchasable knuckle unavailable");
      const base=t.equippedStats(t.st(c.id));t.showArmorer(c.id);
      return {id:c.id,starter:starter.uid,legacy:legacy.uid,price:offer.price,before:t.Pt().kafra,damage:base.damageMult,crit:base.critChance};
    });
    await page.locator("[data-standalone-collection]").click();
    await page.locator("[data-sc-search]").fill("1801");
    assert.equal(await page.locator('[data-sc-buy="1801"]').count(),0);
    await page.locator("[data-sc-search]").fill("1805");
    const purchase=page.locator('[data-sc-buy="1805"]');
    assert.equal(await purchase.count(),1);await purchase.click();
    const equipped=await page.evaluate(async initial=>{
      const t=window.__roTest,c=t.st(initial.id),stash=t.Pt(),item=stash.inventory.find(row=>row.itemId===1805);
      if(!item||stash.kafra!==initial.before-initial.price)throw Error("Knuckle purchase");
      t.X5(c,item.uid);t.io(c);
      const current=t.st(c.id),stats=t.equippedStats(current),look=t.Qs(current);
      if(current.equipped.weapon!==item.uid||t.yg(current).weapon?.itemId!==1805)throw Error("Knuckle equip");
      if(Math.abs(stats.damageMult-initial.damage-.08)>1e-9||Math.abs(stats.critChance-initial.crit-.03)>1e-9)throw Error("Native knuckle bonuses");
      await t.Ta(t.Cn(current),current.look,look);
      const other=t.make("swordsman","waghnak-other");
      if(t.createStandaloneCollectionStore(t.collectionAdapters).catalog(other.id).gear.some(row=>[1801,1805].includes(row.id)))throw Error("Knuckle leaked to another class");
      const gear=[2104,2614].map(id=>({...t.Lh(id,t.ig(id,0)),tier:3,quality:0,affixes:[]}));
      t.saveStandaloneStash({...t.Pt(),inventory:[...t.Pt().inventory,...gear]});
      const character=t.st(c.id);
      for(const row of gear)t.X5(character,row.uid);
      t.io(character);
      const red=await t.PB("r.tornado_kick"),yellow=await t.PB("y.tornado_kick.haste");
      t.saveLocalJewelSocket(c.id,gear[0].uid,0,red);
      t.saveLocalJewelSocket(c.id,gear[1].uid,0,yellow);
      const ready=t.st(c.id),mods=t.yg(ready).mods.tornado_kick;
      if(Math.abs(mods.dmg-t.pg(t.na(red)))>1e-9||Math.abs(mods.cd-t.pg(t.na(yellow)))>1e-9)throw Error("Saved jewel modifiers");
      return {uid:item.uid,gear:gear.map(x=>x.uid),red,yellow,damage:stats.damageMult-initial.damage,crit:stats.critChance-initial.crit,mods:{dmg:mods.dmg,cd:mods.cd},base:t.kn(item)};
    },initial);
    await page.reload({waitUntil:"domcontentloaded"});
    await ready();
    const restored=await page.evaluate(async ({initial,equipped})=>{
      const t=window.__roTest,c=t.st(initial.id),mods=t.yg(c).mods.tornado_kick;
      if(c.equipped.weapon!==equipped.uid||Math.abs(mods.dmg-equipped.mods.dmg)>1e-9||Math.abs(mods.cd-equipped.mods.cd)>1e-9)throw Error("Jewel or weapon did not survive reload");
      if(![initial.starter,initial.legacy].every(uid=>t.Pt().inventory.some(row=>row.uid===uid&&row.itemId===1801)))throw Error("Starter or legacy Waghnak lost during save");
      try{
        t.close();await t.start(c,undefined,{...t.An,bank:1},"prontera");
        const world=t.getWorld();await world.world3d.whenReady();
        if(world.loadout.weapon?.itemId!==1805)throw Error("Combat weapon: "+JSON.stringify(world.loadout.weapon));
        if(!world.weapons.some(skill=>skill.id==="tornado_kick"))world.addWeapon("tornado_kick");
        const skill=world.weapons.find(skill=>skill.id==="tornado_kick"),actual=skill.mod(world);
        const loaded=world.loadout.mods.tornado_kick;
        if(Math.abs(loaded.dmg-equipped.mods.dmg)>1e-9||Math.abs(loaded.cd-equipped.mods.cd)>1e-9)throw Error("Combat loadout jewel modifiers");
        let base;
        try{world.loadout.mods.tornado_kick={...loaded,dmg:0,cd:0};base=skill.mod(world);}finally{world.loadout.mods.tornado_kick=loaded;}
        if(!(actual.dmg>base.dmg)||!(actual.cd>base.cd))throw Error("Jewels did not affect actual combat modifiers: "+JSON.stringify({actual,base}));
        const enemy=world.spawnEnemy("poring",1,false,{x:world.player.x+40,y:world.player.y+20});
        if(!enemy)throw Error("Combat target missing");
        const hp=enemy.hp=enemy.maxHp=1e9;
        world.god=true;world.freeCast("tornado_kick");
        for(let tick=0;tick<40;tick++){world.state="playing";world.tick(.05);}
        if(!(enemy.hp<hp))throw Error("Tornado Kick did not damage target");
        return {weapon:world.loadout.weapon.itemId,damage:hp-enemy.hp,mods:{dmg:actual.dmg,cd:actual.cd}};
      }finally{t.close()}
    },{initial,equipped});
    assert.deepEqual(errors,[]);
    report.waghnak={initial,equipped,restored,pageErrors:errors};
    await writeFile(new URL("standalone-waghnak-jewel-save-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: native starter, legacy Waghnak retention, knuckle purchase, class restriction, jewels reload and combat.",JSON.stringify(report.waghnak));
    await context.close();
  } else if (process.argv.includes("--pyramid-only")) {
    report.pyramid=await verifyPyramid(page);
    assert.deepEqual(errors,[]);
    report.pageErrors=errors;
    await writeFile(new URL("standalone-pyramid-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: native Pyramid stage, waves, bosses, save/resume, rewards.",JSON.stringify(report.pyramid.ending));
    await context.close();
  } else if (process.argv.includes("--festival-stage-chronicle-only")) {
    // Use genuine stage and NPC handlers with seeded local progress and a scoped RNG.
    const points=await page.evaluate(()=>{
      const t=window.__roTest;t.make("swordsman","chronicle-test");
      t.saveAchievements({...t.achievementState(),totalKills:100000,runs:1000,wins:1000});
      t.openChronicle(()=>{});
      return t.perkPoints();
    });
    assert.ok(points>=3);
    await page.locator('#chronicle [data-chr="perks"]').click();
    const upgrade=page.locator('#chr-perks [data-perk="reroll"]');
    await page.evaluate(()=>{
      const set=Storage.prototype.setItem;
      window.__restoreAchievementStorage=()=>{Storage.prototype.setItem=set};
      Storage.prototype.setItem=function(key,value){
        if(key==="ro-survivors.achievements.v1")throw new DOMException("test quota","QuotaExceededError");
        return set.call(this,key,value);
      };
    });
    try{
      await upgrade.click();
      assert.equal(await page.locator("#chr-perks .err").count(),1);
      assert.equal(await page.evaluate(()=>window.__roTest.perkUses().reroll),0);
      assert.equal(await page.evaluate(()=>window.__roTest.perkPoints()),points);
    }finally{await page.evaluate(()=>window.__restoreAchievementStorage())}
    await upgrade.click();
    assert.equal(await page.evaluate(()=>window.__roTest.perkUses().reroll),1);
    assert.equal(await page.evaluate(()=>window.__roTest.perkPoints()),points-3);
    await page.locator("#chr-close").click();
    report.chronicle={initialPoints:points,remainingPoints:points-3,reroll:1};
    const stage=await page.evaluate(async()=>{
      const t=window.__roTest,c=t.st("chronicle-test"),defs=t.festivalDefs(),odds=t.festivalOdds();
      if(!(odds.boost>odds.normal))throw Error("Festival odds do not differ");
      t.saveStandaloneStash({...t.Pt(),materials:{...t.Pt().materials,[defs.incense]:1}});
      t.festivalLight(true);window.__roRareRoll=(odds.normal+odds.boost)/2;
      const set=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){
        if(key==="ro-survivors.account.v1")throw new DOMException("test quota","QuotaExceededError");
        return set.call(this,key,value);
      };
      let failed;
      try{
        t.close();await t.start(c,undefined,{...t.An,bank:1},"louyang");
        const w=t.getWorld();
        failed={rare:w.rareId??null,incense:t.Pt().materials[defs.incense],note:w.incenseNote,toast:document.getElementById("toasts").textContent};
      }finally{Storage.prototype.setItem=set}
      t.close();await t.start(t.st(c.id),undefined,{...t.An,bank:1},"louyang");
      const w=t.getWorld();
      const success={rare:w.rareId??null,incense:t.Pt().materials[defs.incense],note:w.incenseNote,reroll:w.perksLeft.reroll};
      return {odds,failed,success,expectedRare:t.stage("louyang").rare.id};
    });
    assert.equal(stage.failed.rare,null);
    assert.equal(stage.failed.incense,1);
    assert.equal(stage.failed.note,null);
    assert.match(stage.failed.toast,/燃香存檔失敗|Incense could not be consumed|No se pudo gastar/);
    assert.equal(stage.success.rare,stage.expectedRare);
    assert.equal(stage.success.incense,0);
    assert.equal(stage.success.note,"測試角色");
    assert.equal(stage.success.reroll,1);
    assert.deepEqual(errors,[]);
    report.festivalStage={...stage,pageErrors:errors};
    await writeFile(new URL("standalone-festival-stage-chronicle-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: chronicle upgrade and failed/successful festival stage incense.",JSON.stringify(report));
    await context.close();
  } else if (process.argv.includes("--festival-batch-only")) {
    const defs=await page.evaluate(()=>{
      const t=window.__roTest,defs=t.festivalDefs();
      t.make("swordsman","festival-batch-test");
      t.saveStandaloneStash({...t.Pt(),materials:{[defs.balls[0]]:105},cards:{},standaloneFestivalCosmetics:[]});
      t.openFestival();
      return defs;
    });
    const quick=page.locator('#fe-gacha [data-open="0"][data-n="100"]');
    await quick.waitFor({state:"visible"});
    await page.setViewportSize({width:390,height:844});
    assert.equal(await quick.evaluate(el=>el.getBoundingClientRect().right<=innerWidth),true);
    // Use controlled RNG only in the isolated fixture; production odds unchanged.
    await page.evaluate(()=>{
      window.__roFestivalRolls=[.5,0,0,0,...Array.from({length:98},()=>[.5,0]).flat()];
      const set=Storage.prototype.setItem;
      window.__restoreFestivalStorage=()=>{Storage.prototype.setItem=set};
      Storage.prototype.setItem=function(key,value){
        if(key==="ro-survivors.account.v1")throw new DOMException("test quota","QuotaExceededError");
        return set.call(this,key,value);
      };
    });
    await quick.click();
    await page.locator("#fe-gacha .err").waitFor({state:"visible"});
    assert.equal((await page.evaluate(()=>window.__roTest.festivalInfo())).balls[0],105);
    await page.evaluate(()=>{
      window.__restoreFestivalStorage();
      window.__roFestivalRolls=[.5,0,0,0,...Array.from({length:98},()=>[.5,0]).flat()];
    });
    await quick.click();
    const summary=page.locator("[data-festival-batch-result]");
    await summary.waitFor({state:"visible"});
    assert.equal(await summary.locator(".festival-batch-row").count(),3);
    assert.deepEqual(await summary.locator(".festival-batch-row > b").allTextContents(),["×1","×1","×98"]);
    const saved=await page.evaluate(()=>window.__roTest.Pt());
    assert.equal(saved.materials[defs.balls[0]],5);
    assert.equal(saved.materials[defs.frags[0]],98);
    assert.equal(saved.cards[defs.cards[0][0]],1);
    assert.deepEqual(saved.standaloneFestivalCosmetics,[defs.cosmetics[0][0]]);
    assert.equal(await page.locator("#fe-reveal .fe-slot").count(),0);
    assert.equal(await summary.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    await page.locator('#festival [data-fe="col"]').click();
    assert.equal(await page.locator('#fe-col [data-cos="'+defs.cosmetics[0][0]+'"].own').count(),1);
    await page.locator('#festival [data-fe="gacha"]').click();
    assert.equal(await quick.count(),0);
    await page.reload({waitUntil:"domcontentloaded"});
    await ready();
    const reloaded=await page.evaluate(()=>window.__roTest.Pt());
    assert.deepEqual(reloaded.materials,saved.materials);
    assert.deepEqual(reloaded.cards,saved.cards);
    assert.deepEqual(reloaded.standaloneFestivalCosmetics,saved.standaloneFestivalCosmetics);
    await page.evaluate(()=>window.__roTest.openFestival());
    await page.locator('#festival [data-fe="inc"]').click();
    const quantity=page.locator('[data-craft-quantity="0"]');
    const custom=page.locator('[data-craft-custom="0"]');
    await quantity.waitFor({state:"visible"});
    const max=Math.floor(98/defs.cost[0]);
    assert.equal(await quantity.getAttribute("max"),String(max));
    await quantity.fill(String(max+1));
    await custom.click();
    assert.equal(await quantity.evaluate(el=>el.validity.valid),false);
    assert.equal((await page.evaluate(()=>window.__roTest.festivalInfo())).frags[0],98);
    assert.equal(await quantity.evaluate(el=>el.getBoundingClientRect().right<=innerWidth),true);
    await quantity.fill("2");
    await custom.click();
    await page.waitForFunction(()=>document.querySelector('#fe-inc .gc-result').textContent.includes("+2"));
    const crafted=await page.evaluate(()=>window.__roTest.festivalInfo());
    assert.equal(crafted.frags[0],98-2*defs.cost[0]);
    assert.equal(crafted.incense,2);
    assert.equal(await quantity.count(),Math.floor(crafted.frags[0]/defs.cost[0])>2?1:0);
    assert.deepEqual(errors,[]);
    report.festivalBatch={opened:100,newCosmetics:1,cards:1,fragments:98,remaining:5,failedWritePreserved:true,reloaded:true,customCraft:2,craftCost:2*defs.cost[0],mobileOverflow:false,pageErrors:errors};
    await writeFile(new URL("standalone-festival-batch-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: festival quick-open and exact grouped rewards.",JSON.stringify(report.festivalBatch));
    await context.close();
  } else if (process.argv.includes("--festival-only")) {
    const defs=await page.evaluate(()=>{
      const t=window.__roTest,defs=t.festivalDefs();
      t.make("swordsman","festival-test");
      t.saveStandaloneStash({...t.Pt(),materials:{[defs.balls[0]]:4,[defs.frags[0]]:defs.cost[0], [defs.incense]:0}});
      t.openFestival();
      return defs;
    });
    const open=page.locator('#fe-gacha [data-open="0"][data-n="1"]');
    await open.waitFor({state:"visible"});
    const fail=()=>page.evaluate(()=>{
      const set=Storage.prototype.setItem;
      window.__restoreFestivalStorage=()=>{Storage.prototype.setItem=set};
      Storage.prototype.setItem=function(key,value){
        if(key==="ro-survivors.account.v1")throw new DOMException("test quota","QuotaExceededError");
        return set.call(this,key,value);
      };
    });
    const restore=()=>page.evaluate(()=>window.__restoreFestivalStorage());
    const info=()=>page.evaluate(()=>window.__roTest.festivalInfo());
    const roll=async(values,selector)=>{
      await page.evaluate(v=>window.__roFestivalRolls=v,values);
      await open.click();
      await page.locator(selector).waitFor({state:"visible"});
      await page.waitForFunction(()=>!document.querySelector('#fe-gacha [data-open="0"][data-n="1"]').disabled);
    };
    await fail();
    try{
      await roll([.5,0],"#fe-gacha .err");
      assert.equal((await info()).balls[0],4);
    }finally{await restore()}
    await roll([.5,0],"#fe-reveal .fe-slot.new");
    assert.equal((await info()).balls[0],3);
    assert.ok((await page.evaluate(()=>window.__roTest.festivalOwned())).includes(defs.cosmetics[0][0]));
    await roll([.5,0],"#fe-reveal .fe-slot.dup");
    assert.equal((await info()).frags[0],defs.cost[0]+1);
    await roll([0,0],"#fe-reveal .fe-slot.card");
    assert.equal(await page.evaluate(id=>window.__roTest.Pt().cards[id],defs.cards[0][0]),1);
    assert.equal((await info()).balls[0],1);
    // Desktop reveal is intentionally pointer-events:none; tabs remain accessible.
    await page.locator('#festival [data-fe="col"]').click();
    assert.equal(await page.locator('#fe-col [data-cos="'+defs.cosmetics[0][0]+'"].own').count(),1);
    await page.locator('#festival [data-fe="inc"]').click();
    const craft=page.locator('#fe-inc .fe-frag-btn[data-craft="0"][data-n="1"]');
    await fail();
    try{
      await craft.click();
      await page.locator("#fe-inc .err").waitFor({state:"visible"});
      assert.equal((await info()).frags[0],defs.cost[0]+1);
      assert.equal((await info()).incense,0);
    }finally{await restore()}
    await craft.click();
    await page.waitForFunction(()=>document.querySelector("#festival-inc-cb")&&!document.querySelector("#festival-inc-cb").disabled);
    assert.equal((await info()).frags[0],1);
    assert.equal((await info()).incense,1);
    await page.locator("#festival-inc-cb").check();
    await fail();
    try{
      assert.equal(await page.evaluate(()=>window.__roTest.useLocalFestivalIncense()),false);
      assert.equal((await info()).incense,1);
    }finally{await restore()}
    assert.equal(await page.evaluate(()=>window.__roTest.useLocalFestivalIncense()),true);
    assert.equal((await info()).incense,0);
    await page.locator("#festival-close").click();
    const cosmetic=defs.cosmetics[0][0];
    const slot=await page.evaluate(id=>window.__roTest.festivalSlot(id),cosmetic);
    await page.evaluate(()=>window.__roTest.openCharacter("festival-test",{onBack:()=>{}}));
    await page.locator('#charpanel [data-tab="cos"]').click();
    await page.locator('#cp-cos-filters [data-s="'+slot+'"]').click();
    await page.locator('#cp-cos [data-cos="'+cosmetic+'"]').click();
    await page.locator('#cp-cos-detail [data-cos-use]').click();
    assert.equal(await page.evaluate(s=>window.__roTest.festivalWorn("festival-test")[s],slot),cosmetic);
    await page.locator("#cp-back").click();
    await page.evaluate(()=>document.getElementById("charselect").classList.remove("hidden"));
    await page.locator("#save-export").click();
    const download=page.waitForEvent("download");
    await page.locator("#npc-options button").last().click();
    const bytes=await readFile(await (await download).path());
    const exported=JSON.parse(bytes);
    assert.deepEqual(exported.data["ro-survivors.account.v1"].standaloneFestivalCosmetics,[defs.cosmetics[0][0]]);
    await page.evaluate(()=>{const t=window.__roTest;t.saveStandaloneStash({...t.Pt(),standaloneFestivalCosmetics:[],materials:{},cards:{}})});
    await page.locator("#save-import-file").setInputFiles({name:"festival-roundtrip.json",mimeType:"application/json",buffer:bytes});
    await page.locator(".save-preview-overview").waitFor({state:"visible"});
    const backup=page.waitForEvent("download");
    await page.locator("#npc-options button").last().click();
    assert.deepEqual(JSON.parse(await readFile(await (await backup).path())).data["ro-survivors.account.v1"].standaloneFestivalCosmetics,[]);
    await page.reload({waitUntil:"domcontentloaded"});
    await ready();
    report.festival=await page.evaluate(()=>{const t=window.__roTest;return {owned:t.festivalOwned(),materials:t.Pt().materials,cards:t.Pt().cards}});
    assert.ok(report.festival.owned.includes(defs.cosmetics[0][0]));
    assert.equal(await page.evaluate(s=>window.__roTest.festivalWorn("festival-test")[s],slot),cosmetic);
    assert.equal(report.festival.materials[defs.balls[0]],1);
    assert.equal(report.festival.materials[defs.frags[0]],1);
    assert.equal(report.festival.cards[defs.cards[0][0]],1);
    assert.deepEqual(errors,[]);
    report.festival.pageErrors=errors;
    await writeFile(new URL("standalone-festival-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: festival NPC rewards, crafting, quota failures, incense consumption and save roundtrip.",JSON.stringify(report.festival));
    await context.close();
  } else if (process.argv.includes("--pet-npc-only")) {
    // Seed only an isolated browser profile; all purchases/evolution use shipped NPC handlers.
    await page.evaluate(()=>{
      const t=window.__roTest;
      t.make("swordsman","pet-npc-test");
      t.ww({pets:{poring:{intimacy:910,at:1}}});
      t.saveStandaloneStash({...t.Pt(),kafra:500});
      const progress=t.achievementState();
      t.saveAchievements({...progress,kills:{...progress.kills,mastering:4}});
      t.openPetKeeper(()=>{});
    });
    const accessory=page.locator('[data-acc="poring"]');
    await accessory.waitFor({state:"visible"});
    // Test a real storage exception in the isolated browser, never in user storage.
    await page.evaluate(()=>{
      const set=Storage.prototype.setItem;
      window.__restorePetStorage=()=>{Storage.prototype.setItem=set};
      Storage.prototype.setItem=function(key,value){
        if(key==="ro-survivors.account.v1")throw new DOMException("test quota","QuotaExceededError");
        return set.call(this,key,value);
      };
    });
    try{
      await accessory.click();
      assert.equal(await page.locator("#pk-note .err").count(),1);
      assert.deepEqual(await page.evaluate(()=>{const t=window.__roTest;return [t.Pt().kafra,!!t.Bc().pets.poring.acc]}),[500,false]);
    }finally{await page.evaluate(()=>window.__restorePetStorage())}
    await accessory.click();
    assert.deepEqual(await page.evaluate(()=>{const t=window.__roTest;return [t.Pt().kafra,t.Pt().standalonePetAccessories,!!t.Bc().pets.poring.acc]}),[300,["poring"],true]);
    assert.equal(await accessory.count(),0);
    await page.locator('#petkeeper [data-pk="evo"]').click();
    const evolution=page.locator('[data-evo="mastering"]');
    assert.equal(await evolution.isDisabled(),true);
    await page.evaluate(()=>{
      const t=window.__roTest,p=t.achievementState();
      t.saveAchievements({...p,kills:{...p.kills,mastering:5}});
    });
    await page.locator('#petkeeper [data-pk="acc"]').click();
    await page.locator('#petkeeper [data-pk="evo"]').click();
    await page.evaluate(()=>{
      const set=Storage.prototype.setItem;
      window.__restorePetStorage=()=>{Storage.prototype.setItem=set};
      Storage.prototype.setItem=function(key,value){
        if(key==="ro-survivors.pets.v1")throw new DOMException("test quota","QuotaExceededError");
        return set.call(this,key,value);
      };
    });
    try{
      await evolution.click();
      assert.equal(await page.locator("#pk-note .err").count(),1);
      assert.equal(await page.evaluate(()=>!!window.__roTest.Bc().pets.mastering),false);
    }finally{await page.evaluate(()=>window.__restorePetStorage())}
    await evolution.click();
    assert.deepEqual(await page.evaluate(()=>{const t=window.__roTest;return [t.Bc().pets.poring.intimacy,t.Bc().pets.mastering.intimacy]}),[910,250]);
    await page.locator("#pk-close").click();
    await page.evaluate(()=>{
      const t=window.__roTest;
      t.saveStandaloneStash({...t.Pt(),kafra:350});
      document.getElementById("charselect").classList.remove("hidden");
    });
    await page.locator("#save-export").click();
    const download=page.waitForEvent("download");
    await page.locator("#npc-options button").last().click();
    const bytes=await readFile(await (await download).path());
    const exported=JSON.parse(bytes);
    assert.deepEqual(exported.data["ro-survivors.account.v1"].standalonePetAccessories,["poring"]);
    assert.equal(exported.data["ro-survivors.account.v1"].kafra,350);
    assert.equal(exported.data["ro-survivors.pets.v1"].pets.mastering.intimacy,250);
    await page.evaluate(()=>{
      const t=window.__roTest;
      t.saveStandaloneStash({...t.Pt(),kafra:5,standalonePetAccessories:[]});
      t.ww({pets:{}});
    });
    await page.locator("#save-import-file").setInputFiles({name:"pet-roundtrip.json",mimeType:"application/json",buffer:bytes});
    await page.locator(".save-preview-overview").waitFor({state:"visible"});
    const backup=page.waitForEvent("download");
    await page.locator("#npc-options button").last().click();
    assert.equal(JSON.parse(await readFile(await (await backup).path())).data["ro-survivors.account.v1"].kafra,5);
    await page.reload({waitUntil:"domcontentloaded"});
    await ready();
    report.petNpc=await page.evaluate(()=>{
      const t=window.__roTest;
      return {kafra:t.Pt().kafra,accessories:t.Pt().standalonePetAccessories,poring:t.Bc().pets.poring,mastering:t.Bc().pets.mastering};
    });
    assert.equal(report.petNpc.kafra,350);
    assert.deepEqual(report.petNpc.accessories,["poring"]);
    assert.equal(report.petNpc.poring.acc,true);
    assert.equal(report.petNpc.mastering.intimacy,250);
    assert.deepEqual(errors,[]);
    report.petNpc.pageErrors=errors;
    await writeFile(new URL("standalone-pet-npc-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: pet NPC purchase/evolution, quota failures, export/import and restart.",JSON.stringify(report.petNpc));
    await context.close();
  } else if (process.argv.includes("--smith-only")) {
    const setup=await page.evaluate(()=>{
      const t=window.__roTest,c=t.make("swordsman","smith-test");
      const items=[0,4,0].map(refine=>({...t.Lh(2311,t.ig(2311,4)),quality:4,tier:3,affixes:[],refine}));
      items[1].cards[0]=4001;items[1].jewels=["g.str.0"];
      const initial=t.Pt();
      t.saveStandaloneStash({...initial,kafra:1000,materials:{1011:1},inventory:[...initial.inventory,...items]});
      t.openShop(()=>{},c.id);
      return {id:c.id,uids:items.map(item=>item.uid)};
    });
    await page.locator('[data-shop="buy"]').click();
    await page.locator('[data-ore="1010"][data-n="10"]').click();
    assert.deepEqual(await page.evaluate(()=>{const a=window.__roTest.Pt();return [a.kafra,a.materials[1010]]}),[850,10]);
    await page.locator("#shop-close").click();
    await page.evaluate(id=>window.__roTest.openSmith(id,()=>{}),setup.id);
    await page.locator(`#smith-list [data-uid="${setup.uids[0]}"]`).click();
    await page.locator("#smith-go").click();
    const success=await page.evaluate(uid=>{const a=window.__roTest.Pt();return [a.inventory.find(i=>i.uid===uid).refine,a.materials[1010]]},setup.uids[0]);
    assert.deepEqual(success,[1,9]);
    await page.locator("#smith-close").click();
    const outcome=await page.evaluate(({id,uids})=>{
      const t=window.__roTest;
      const c=t.st(id);t.X5(c,uids[1]);t.io(c);
      const before=t.Pt(),originalRandom=Math.random;
      let stale=false,failedWrite=false;
      try{t.refineStandaloneGear(id,uids[0],0)}catch{stale=true}
      if(!stale||JSON.stringify(t.Pt())!==JSON.stringify(before))throw Error("Stale refinement mutated account");
      // The browser storage failure is injected only in this isolated test.
      const set=Storage.prototype.setItem;
      try {
        Storage.prototype.setItem=function(key,value){if(key==="ro-survivors.account.v1")throw new DOMException("test quota","QuotaExceededError");return set.call(this,key,value)};
        try{t.refineStandaloneGear(id,uids[0],1)}catch{failedWrite=true}
      }finally{Storage.prototype.setItem=set}
      if(!failedWrite||JSON.stringify(t.Pt())!==JSON.stringify(before))throw Error("Storage failure did not preserve item and ore");
      let result;
      try{Math.random=()=>.999999;result=t.refineStandaloneGear(id,uids[1],4)}finally{Math.random=originalRandom}
      const after=t.Pt(),character=t.st(id);
      if(result||after.inventory.some(i=>i.uid===uids[1])||after.materials[1011]||Object.values(character.equipped).includes(uids[1]))throw Error("Failed refine did not destroy item and consume correct ore");
      if(JSON.stringify(after.cards)!==JSON.stringify(before.cards)||JSON.stringify(after.jewels)!==JSON.stringify(before.jewels))throw Error("Failed refine returned destroyed sockets");
      t.openShop(()=>{},id);
      return {staleRejected:stale,failedWritePreserved:failedWrite,destroyed:true,soldPrice:t.Kd(after.inventory.find(i=>i.uid===uids[2])),wallet:after.kafra};
    },setup);
    await page.locator(`#shop-items [data-uid="${setup.uids[2]}"]`).click();
    await page.locator("#shop-sell-btn").click();
    await page.locator("#npc-options button").last().click();
    const sold=await page.evaluate(uid=>{const a=window.__roTest.Pt();return {exists:a.inventory.some(i=>i.uid===uid),wallet:a.kafra}},setup.uids[2]);
    assert.equal(sold.exists,false);assert.equal(sold.wallet,outcome.wallet+outcome.soldPrice);
    await page.locator("#shop-close").click();
    assert.deepEqual(errors,[]);
    report.smith={success, ...outcome,sold,pageErrors:errors};
    await writeFile(new URL("standalone-smith-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: ore shop, original refinement, failed-write preservation, destruction and item sale.",JSON.stringify(report.smith));
    await context.close();
  } else if (process.argv.includes("--growth-only")) {
    const id="growth-thief";
    await page.evaluate(id=>{
      const t=window.__roTest,c=t.make("thief",id);
      t.saveStandaloneStash({...t.Pt(),kafra:1000});
      t.showArmorer(c.id);
    },id);
    await page.locator('[data-weapon="1701"]').click();
    await page.locator('#npc-options button').last().click();
    report.growth=await page.evaluate(id=>{
      const t=window.__roTest,c=t.st(id);
      const bow=c.inventory.find(i=>i.itemId===1701&&i.owner===id);
      const dagger=c.inventory.find(i=>i.itemId===1201&&i.owner===id);
      if(!bow||!dagger||!t.Ao(c,t.Ae[1701]))throw Error("Thief starter weapon route unavailable");
      t.X5(c,bow.uid);t.io(c);
      if(t.st(id).equipped.weapon!==bow.uid)throw Error("Thief cannot equip original bow");
      if(!t.Aw(t.st(id),"assassin"))throw Error("Promotion failed");
      const promoted=t.st(id);
      if(promoted.job!=="assassin"||promoted.jobLevel!==1||promoted.equipped.weapon)throw Error("Disallowed bow survived promotion");
      if(!promoted.inventory.some(i=>i.uid===bow.uid)||!promoted.inventory.some(i=>i.uid===dagger.uid))throw Error("Inventory lost after promotion");
      t.X5(promoted,dagger.uid);t.io(promoted);
      if(t.st(id).equipped.weapon!==dagger.uid)throw Error("Valid weapon cannot be re-equipped");
      const castle=t.We.findIndex(x=>x.id==="prt_castle"),geffen=t.We.findIndex(x=>x.id==="geffen");
      const actual=t.st(id),oldMvp=JSON.stringify(actual.mvpsDefeated??[]);
      const history=t.Ym(actual,castle,0);
      if(!history.cleared||!history.closed||!history.unlocked||!history.jobOk)throw Error("Completed castle displayed as locked");
      const blocked=t.Ym(actual,geffen,t.We[geffen].gsMin-1);
      const allowed=t.Ym(actual,geffen,t.We[geffen].gsMin);
      if(blocked.unlocked||!allowed.unlocked||!allowed.mvpOk||JSON.stringify(actual.mvpsDefeated??[])!==oldMvp)throw Error("Legacy progression or gear score gate broken");
      // A first job with the previous MVP still needs the original Job Lv 50.
      const first={...actual,job:"thief",promotion:undefined,standalonePromotion:undefined,stagesCleared:[],mvpsDefeated:[t.We[castle-1].mvp.id],jobLevel:49};
      if(t.Ym(first,castle,1000).unlocked||!t.Ym({...first,jobLevel:50},castle,1000).unlocked)throw Error("First-job castle requirement bypassed");
      // Another character cannot benefit from owner-bound gear in imported saves.
      const other=t.make("ninja","growth-ninja");
      other.equipped.weapon=dagger.uid;other.equipped.armor=bow.uid;t.io(other);
      const repaired=t.st(other.id);
      if(repaired.equipped.weapon||repaired.equipped.armor||t.st(id).equipped.weapon!==dagger.uid)throw Error("Foreign owner or incorrect slot was retained");
      const starterRoutes=[];
      for(const job of ["ninja","gunslinger","taekwon"]){
        const char=t.make(job,"growth-"+job);
        const initial=t.zu[job]??[];
        const actualIds=char.inventory.filter(i=>i.owner===char.id).map(i=>i.itemId);
        if(!initial.every(i=>actualIds.includes(i)))throw Error("Missing starter equipment: "+job);
        if(job!=="taekwon"&&t.bb(char))throw Error("Required starter weapon unavailable: "+job);
        const rewards=t.R3(char,"sunken_story");
        if(!rewards.length||!rewards.every(r=>t.Ae[r.id]&&t.Ao(char,t.Ae[r.id])))throw Error("Invalid story weapon: "+job);
        const reward=rewards[0];
        t.Tw(char,reward.id);
        t.Rw(char,{time:0,level:1,kills:0,win:true,stage:"sunken_story",mvps:[t.stage("sunken_story").bosses.at(-1).id],loot:[reward],cards:[],eggs:[],baseExp:0,jobExp:0,killsBy:{},skipped:true});
        const saved=t.st(char.id);
        if(t.R3(saved,"sunken_story").length||!saved.inventory.some(i=>i.itemId===reward.id))throw Error("Story award missing or repeatable: "+job);
        starterRoutes.push({job,starter:initial,reward:reward.id});
      }
      t.showStages(t.st(id),()=>{},{});
      return {promotion:actual.job,jobLevel:actual.jobLevel,bowPreserved:true,daggerEquipped:true,castleClosed:true,geffenGearScore:t.We[geffen].gsMin,starterRoutes};
    },id);
    const castle=await page.evaluate(()=>window.__roTest.We.findIndex(x=>x.id==="prt_castle"));
    await page.locator(`#stg-list [data-i="${castle}"]`).click();
    assert.ok(await page.locator(`#stg-list [data-i="${castle}"].cleared`).count());
    assert.equal(await page.locator("#stg-story").isDisabled(),true);
    await page.locator("#stg-close").click();
    assert.deepEqual(errors,[]);
    await writeFile(new URL("standalone-growth-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: equipment and promotion continuity, castle history and extended job rewards.",JSON.stringify(report.growth));
    await context.close();
  } else if (process.argv.includes("--progress-only")) {
    report.progress=await page.evaluate(async()=>{
      const t=window.__roTest;
      const c=t.make("swordsman","progress-test");
      const result={time:10,level:3,kills:5,win:true,stage:"prontera",mvps:["mastering"],loot:[],cards:[],eggs:[],baseExp:0,jobExp:0,killsBy:{mastering:1,poring:4}};
      const key="ro-survivors.achievements.v1";
      // A new browser profile may already have initialized an empty achievement record.
      for(const k of Object.keys(localStorage))if(k.includes(key))localStorage.removeItem(k);
      t.Rw(c,result);
      let a=t.achievements();
      if(a.runs!==1||a.wins!==1||a.totalKills!==5||a.kills.mastering!==1||a.kills.poring!==4)throw Error("First settlement double counted: "+JSON.stringify(a));
      t.Rw(t.st(c.id),result);
      a=t.achievements();
      if(a.runs!==2||a.wins!==2||a.totalKills!==10||a.kills.mastering!==2)throw Error("Second settlement miscounted: "+JSON.stringify(a));
      const promoted=t.st(c.id);if(!t.Aw(promoted,"knight"))throw Error("Promotion failed");
      t.Rw(t.st(c.id),{...result,win:false,mvps:[],kills:0,killsBy:{}});
      a=t.achievements();
      if(a.jobs.includes("knight")||!a.jobs.includes("swordsman")||a.maxJobLevel<50)throw Error("Promotion lost classic job progress");
      const difficulty={...t.An,bank:1};
      try{
        t.close();await t.start(t.st(c.id),undefined,difficulty,"prontera");
        let w=t.getWorld();await w.world3d.whenReady();
        if(!w.localStageLoot)throw Error("Not a local stage");
        const x=w.player.x+40,y=w.player.y+40;
        for(const [kind,value] of [["gem_blue",2],["gem_yellow",8],["gem_red",25],["zeny",123],["meat",15],["magnet",0]])w.dropPickup(kind,x,y,value);
        w.dropPickup("egg",x,y,0,9001,0);
        w.dropPickup("gem_red",x,y,200);w.pickups.at(-1).dead=true;
        const saved=w.snapshot(),kinds=["gem_blue","gem_yellow","gem_red","zeny","meat","magnet"];
        const values=saved.pickups.filter(p=>kinds.includes(p.kind)).map(p=>[p.kind,p.value]);
        if(values.length!==6||values.some(p=>p[1]===200))throw Error("Pickup snapshot incomplete: "+JSON.stringify(values));
        t.close();await t.start(t.st(c.id),saved,difficulty,"prontera");
        w=t.getWorld();await w.world3d.whenReady();
        const restored=w.pickups.filter(p=>kinds.includes(p.kind)).map(p=>[p.kind,p.value]);
        if(JSON.stringify(values)!==JSON.stringify(restored)||!w.noEgg.has("poring"))throw Error("Pickup restore mismatch: "+JSON.stringify(restored));
        return {runs:a.runs,wins:a.wins,kills:a.totalKills,bossKills:a.kills.mastering,job:a.jobs,maxJobLevel:a.maxJobLevel,restoredPickups:restored,eggLock:true};
      }finally{t.close();}
    });
    assert.deepEqual(errors,[]);
    await writeFile(new URL("standalone-progress-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: run settlement, promotion history, six pickup types and egg lock.",JSON.stringify(report.progress));
    await context.close();
  } else if (process.argv.includes("--festival-collection-only")) {
    const wanted=[1118,1209,1213,1352,1409,1461,1506,2227,2506,2623,2625,5167,13435];
    const purchases=await page.evaluate(async wanted=>{
      const t=window.__roTest,store=t.createStandaloneCollectionStore(t.collectionAdapters);
      t.saveStandaloneStash({...t.Pt(),kafra:10000000});
      const bought=[];
      for(const job of ['swordsman','merchant','acolyte','thief']) {
        const c=t.make(job,'festival-collection-test');
        for(const offer of store.catalog(c.id).gear.filter(o=>wanted.includes(o.id))) {
          if(bought.some(b=>b.id===offer.id))continue;
          const before=t.Pt().kafra, purchase=store.buyGear(c.id,offer.id);
          const current=t.st(c.id);t.X5(current,purchase.item.uid);t.io(current);
          const actual=t.st(c.id),base=t.kn(purchase.item),loadout=t.yg(actual);
          if(t.Pt().kafra!==before-purchase.price||!Object.values(actual.equipped).includes(purchase.item.uid)||Object.values(base).some(n=>!Number.isFinite(n))||!loadout)throw Error('Unusable festival gear '+offer.id);
          await t.Ta(t.Cn(actual),actual.look,t.Qs(actual));
          bought.push({id:offer.id,job,price:purchase.price,uid:purchase.item.uid});
        }
      }
      return bought;
    },wanted);
    assert.deepEqual(purchases.map(x=>x.id).sort((a,b)=>a-b),[...wanted].sort((a,b)=>a-b));
    await page.evaluate(()=>window.__roTest.openWiki());
    await page.locator('#wk-nav [data-sec="equip"]').click();
    for(const id of wanted)assert.equal(await page.locator(`#wk-detail [data-local-collection-item="${id}"]`).count(),1);
    assert.deepEqual(errors,[]);
    report.festivalCollection={purchases,pageErrors:errors};
    await writeFile(new URL('standalone-festival-collection-browser.json',results),JSON.stringify(report,null,2));
    console.log('Passed: 13 festival gear purchases/equips and Wiki entries.',JSON.stringify(report.festivalCollection));
    await context.close();
  } else if (process.argv.includes("--shop-save-only")) {
    const initial=await page.evaluate(()=>{
      const t=window.__roTest,c=t.make("swordsman","shop-save-test");
      t.saveStandaloneStash({...t.Pt(),kafra:1000000});
      t.showArmorer(c.id);
      return {id:c.id};
    });
    await page.locator("[data-standalone-collection]").click();
    const rows=page.locator("[data-sc-entry]:not([hidden]) [data-sc-buy]");
    const total=await rows.count();
    assert.ok(total>1);
    const originalOrder=await rows.evaluateAll(buttons=>buttons.map(button=>button.dataset.scBuy));
    const gearPreview=await page.evaluate(id=>{
      const t=window.__roTest, c=t.st(id);
      const offers=t.createStandaloneCollectionStore(t.collectionAdapters).catalog(id).gear;
      return offers.map(offer=>{
        const row=document.querySelector(`[data-sc-buy="${offer.id}"]`).closest("[data-sc-entry]");
        const expected=t.Ri(offer.prototype).map(b=>b.text(1)).filter(s=>typeof s==="string"&&s.trim()).join(" · ");
        const actual=row.querySelector("[data-sc-bonuses]")?.textContent??"";
        return actual===expected && row.querySelector("[data-sc-score]")?.textContent==="GS "+t.collectionAdapters.formatAmount(t.Xo(offer.prototype,c.promotion??c.job));
      });
    },initial.id);
    assert.equal(gearPreview.length,total);
    assert.ok(gearPreview.every(Boolean));
    const prices=()=>rows.evaluateAll(buttons=>buttons.map(button=>Number(button.textContent.split("·").at(-1).replace(/[^0-9]/g,""))));
    await page.locator("[data-sc-sort]").selectOption("price-asc");
    const ascending=await prices();
    assert.deepEqual(ascending,[...ascending].sort((a,b)=>a-b));
    await page.locator("[data-sc-sort]").selectOption("price-desc");
    assert.deepEqual(await prices(),[...ascending].reverse());
    await page.locator("[data-sc-sort]").selectOption("default");
    assert.deepEqual(await rows.evaluateAll(buttons=>buttons.map(button=>button.dataset.scBuy)),originalOrder);
    const search=page.locator("[data-sc-search]");
    const composition=await search.evaluate(input=>{
      input.focus();
      input.dispatchEvent(new CompositionEvent("compositionstart",{bubbles:true}));
      input.value="沒有符合的物品";
      input.dispatchEvent(new InputEvent("input",{bubbles:true,isComposing:true}));
      const during=document.querySelectorAll("[data-sc-entry]:not([hidden])").length;
      input.dispatchEvent(new CompositionEvent("compositionend",{bubbles:true,data:input.value}));
      return {during,after:document.querySelectorAll("[data-sc-entry]:not([hidden])").length,
        same:document.querySelector("[data-sc-search]")===input,focus:document.activeElement===input};
    });
    assert.deepEqual(composition,{during:total,after:0,same:true,focus:true});
    assert.equal(await page.locator("[data-sc-empty]").isVisible(),true);
    assert.equal(await page.locator("[data-sc-count]").textContent(),"0");
    await search.fill("");
    assert.equal(await rows.count(),total);
    assert.equal(await page.locator("[data-sc-empty]").isVisible(),false);
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.locator(".standalone-collection").evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    await page.setViewportSize({width:1280,height:900});
    await page.evaluate(()=>{const t=window.__roTest;t.saveStandaloneStash({...t.Pt(),kafra:0});});
    await page.locator('[data-sc-filter="affordable"]').click();
    assert.equal(await rows.count(),0);
    await page.evaluate(()=>{const t=window.__roTest;t.saveStandaloneStash({...t.Pt(),kafra:1000000});});
    await page.locator('[data-sc-filter="affordable"]').click();
    assert.equal(await rows.count(),total);
    await page.locator('[data-sc-slot="weapon"]').click();
    const weaponCount=await rows.count();
    assert.ok(weaponCount>0&&weaponCount<total);
    await page.locator('[data-sc-slot=""]').click();
    const id=Number(await rows.first().getAttribute("data-sc-buy"));
    await page.locator("[data-sc-search]").fill(String(id));
    assert.equal(await rows.count(),1);
    await page.locator('[data-sc-filter="unowned"]').click();
    assert.equal(await rows.count(),1);
    await rows.first().click();
    assert.equal(await rows.count(),0);
    await page.locator('[data-sc-filter="unowned"]').click();
    assert.equal(await rows.count(),1);
    await page.locator('[data-sc-category="card"]').click();
    const cardPreview=await page.evaluate(id=>{
      const t=window.__roTest,c=t.st(id);
      return t.createStandaloneCollectionStore(t.collectionAdapters).catalog(id).cards.map(offer=>{
        const row=document.querySelector(`[data-sc-buy="${offer.id}"]`).closest("[data-sc-entry]");
        const expected=t.Zt[offer.id].bonuses.map(b=>b.text(1)).filter(s=>typeof s==="string"&&s.trim()).join(" · ");
        return (row.querySelector("[data-sc-bonuses]")?.textContent??"")===expected
          && row.querySelector("[data-sc-score]")?.textContent==="GS "+t.collectionAdapters.formatAmount(t.Wl(offer.id,c.promotion??c.job))
          && row.querySelector("img")?.getAttribute("src")===(t.Ca(offer.id)??"");
      });
    },initial.id);
    assert.equal(cardPreview.length,5);
    assert.ok(cardPreview.every(Boolean));
    await page.locator("[data-sc-search]").fill("4003");
    assert.equal(await rows.count(),1);
    await rows.first().click();
    await page.locator('[data-sc-filter="unowned"]').click();
    assert.equal(await rows.count(),0);
    await page.locator('[data-sc-filter="unowned"]').click();
    await page.locator('#npc-options button').last().click();
    await page.locator('#npc-options button').last().click();
    const before=await page.evaluate(({id,initial})=>{
      const t=window.__roTest,c=t.st(initial.id),item=t.Pt().inventory.find(i=>i.itemId===id);
      if(!item)throw Error("Purchase missing");
      t.X5(c,item.uid);t.io(c);
      const account=t.Pt();
      document.getElementById("charselect").classList.remove("hidden");
      return {kafra:account.kafra,gear:item.uid,cards:account.cards[4003]};
    },{id,initial});
    assert.equal(before.cards,1);
    await page.locator("#save-export").click();
    assert.equal(await page.locator(".save-preview-characters details").count(),1);
    const downloadPromise=page.waitForEvent("download");
    await page.locator("#npc-options button").last().click();
    const downloaded=await downloadPromise;
    const bytes=await readFile(await downloaded.path());
    const exported=JSON.parse(bytes);
    assert.equal(exported.data["ro-survivors.account.v1"].kafra,before.kafra);
    assert.equal(exported.data["ro-survivors.account.v1"].cards[4003],1);
    await page.evaluate(()=>{const t=window.__roTest;t.saveStandaloneStash({...t.Pt(),kafra:5});});
    await page.locator("#save-import-file").setInputFiles({name:"roundtrip.json",mimeType:"application/json",buffer:bytes});
    await page.locator(".save-preview-overview").waitFor({state:"visible"});
    assert.equal(await page.locator(".save-preview-characters details").count(),1);
    assert.match(await page.locator(".save-preview-characters summary").innerText(),/Job Lv/);
    const backupPromise=page.waitForEvent("download");
    await page.locator("#npc-options button").last().click();
    const backup=JSON.parse(await readFile(await (await backupPromise).path()));
    assert.equal(backup.data["ro-survivors.account.v1"].kafra,5);
    const restored=await page.evaluate(initial=>{
      const t=window.__roTest,account=t.Pt(),c=t.st(initial.id);
      return {kafra:account.kafra,cards:account.cards[4003],equipped:Object.values(c.equipped??{})};
    },initial);
    assert.equal(restored.kafra,before.kafra);
    assert.equal(restored.cards,before.cards);
    assert.ok(restored.equipped.includes(before.gear));
    assert.deepEqual(errors,[]);
    report.shopSave={total,weaponCount,gear:id,card:4003,backupKafra:5,restoredKafra:restored.kafra,composition,sorting:true,nativeGearPreviews:gearPreview.length,nativeCardPreviews:cardPreview.length,mobileOverflow:false,pageErrors:errors};
    await writeFile(new URL("standalone-shop-save-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: collection filters, purchases, equipment, export, backup, import.",JSON.stringify(report.shopSave));
    await context.close();
  } else if (process.argv.includes("--batch-only")) {
    const entries=await page.evaluate(()=>{
      const t=window.__roTest,c=t.make("swordsman","batch-test");
      t.showStages(c,()=>{},{});return t.stageEntries().filter(s=>!s.season);
    });
    const stages=[];
    for(const entry of entries){
      await page.locator(`#stg-list [data-i="${entry.i}"]`).click();
      const guide=await page.locator("#stg-detail .standalone-stage-guide").count();
      if(!entry.map)assert.equal(await page.locator("#stg-go").isDisabled(),true);
      stages.push({id:entry.id,guide,playableMap:entry.map});
    }
    assert.ok(stages.some(s=>s.id==="prontera"&&s.guide>0));
    assert.ok(stages.some(s=>s.id==="pyramid"&&s.playableMap&&s.guide>0));
    await page.locator("#stg-close").click();
    await page.evaluate(()=>{
      const t=window.__roTest,stash=t.Pt();t.saveStandaloneStash({...stash,kafra:1234});
      if(t.Pt().kafra!==1234)throw Error("Stash write failed");
      document.getElementById("charselect").classList.remove("hidden");
    });
    await page.locator("#save-export").click();
    assert.equal(await page.locator(".save-preview-overview").count(),1);
    assert.match(await page.locator(".save-preview-overview").innerText(),/1[,.]?234/);
    assert.deepEqual(errors,[]);
    report.batch={stages,savePreview:true,stashWrite:true,pageErrors:errors};
    await writeFile(new URL("standalone-batch-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: stage guide, unavailable stage, stash persistence, save preview.");
    await context.close();
  } else if (process.argv.includes("--wiki-only")) {
    await page.evaluate(()=>window.__roTest.openWiki());
    await page.locator('#wk-nav [data-sec="equip"]').click();
    const gear=await page.locator('#wk-detail [data-local-collection-item]').evaluateAll(rows=>rows.map(r=>Number(r.dataset.localCollectionItem)));
    assert.deepEqual(gear,STANDALONE_GEAR_IDS);
    await page.locator('#wk-nav [data-sec="cards"]').click();
    const cards=await page.locator('#wk-detail [data-local-collection-item]').evaluateAll(rows=>rows.map(r=>Number(r.dataset.localCollectionItem)));
    assert.deepEqual(cards,STANDALONE_CARD_IDS);
    assert.equal(await page.locator(`#wk-detail [data-local-arena-prize="${ARENA_PRIZE_CARD}"]`).count(),1);
    assert.deepEqual(errors,[]);
    report.wiki={gear:gear.length,cards:cards.length,arenaPrize:ARENA_PRIZE_CARD,pageErrors:errors};
    await writeFile(new URL("standalone-wiki-browser.json",results),JSON.stringify(report,null,2));
    console.log("Passed: wiki collection gear, cards and arena reward.");
    await context.close();
  } else if (process.argv.includes("--presets-only")) {
    const presetRequests=[];
    page.on("request", request=>{if(/\/presets(?:[/?]|$)/.test(request.url()))presetRequests.push(request.url());});
    const initial=await page.evaluate(()=>{
      const t=window.__roTest,c=t.make("swordsman","preset-test");
      t.openPresets(c.id,()=>{});
      return t.presetSnapshot(c);
    });
    assert.equal(initial.s.length,6);
    await page.locator('#ps-list [data-save="0"]').click();
    await page.waitForFunction(()=>window.__roTest.Pt().standalonePresets?.["preset-test"]?.length===1);
    const changed=await page.evaluate(()=>{
      const t=window.__roTest,c=t.st("preset-test");
      c.stats.str+=1;t.io(c);
      return t.presetSnapshot(t.st(c.id));
    });
    assert.notDeepEqual(changed.s,initial.s);
    await page.locator('#ps-list [data-save="1"]').click();
    await page.waitForFunction(()=>window.__roTest.Pt().standalonePresets?.["preset-test"]?.length===2);
    await page.locator('#ps-list [data-name="0"]').click();
    await page.locator('#ps-name-input').fill("Battle");
    await page.locator('#ps-name-input').press("Enter");
    await page.waitForFunction(()=>window.__roTest.Pt().standalonePresets["preset-test"][0].name==="Battle");
    await page.reload({waitUntil:"domcontentloaded"});await ready();
    await page.evaluate(()=>window.__roTest.openPresets("preset-test",()=>{}));
    await page.locator('#ps-list [data-load="0"]').click();
    await page.waitForFunction(expected=>JSON.stringify(window.__roTest.presetSnapshot(window.__roTest.st("preset-test")).s)===JSON.stringify(expected),initial.s);
    await page.locator('#ps-list [data-load="1"]').click();
    await page.waitForFunction(expected=>JSON.stringify(window.__roTest.presetSnapshot(window.__roTest.st("preset-test")).s)===JSON.stringify(expected),changed.s);
    await page.locator('#ps-list [data-save="2"]').click();
    await page.waitForFunction(()=>window.__roTest.Pt().standalonePresets["preset-test"].length===3);
    assert.deepEqual(presetRequests,[]);
    assert.deepEqual(errors,[]);
    report.presets={slots:3,renamed:true,reloaded:true,switchedStats:true,onlineRequests:presetRequests.length,pageErrors:errors};
    await writeFile(new URL("standalone-presets-browser.json",results),JSON.stringify(report,null,2));
    console.log("Standalone presets passed: three slots, rename, reload, stat switching, no preset API requests.");
    await context.close();
  } else {
  report.gearDrops = await verifyGearDrops(page);
  console.log("Gear drop tables:", report.gearDrops);
  if (process.env.RO_PACKING_BASELINE) {
    report.pyramidPacking = await verifyPyramidPacking(page, url, process.env.RO_PACKING_BASELINE);
    console.log("Pyramid packing:", JSON.stringify(report.pyramidPacking));
  }
  report.attackSpeedGS = await page.evaluate(() => {
    const t = window.__roTest;
    const [agi] = t.affixBonuses([{stat:"agi",value:1}]);
    const jobs = ["knight","hunter","wizard"].map(job => [
      t.bonusScore(agi,job), t.cardScore(4142,job), t.cardScore(4077,job),
    ]);
    const weaponGain = itemId => {
      const item = {uid:"test",itemId,tier:4,quality:2,refine:0,cards:[null,null]};
      const hero = {job:"knight",inventory:[item],equipped:{weapon:item.uid}};
      const before = t.gearScore(hero);
      item.cards[0] = 4142;
      const single = t.gearScore(hero) - before;
      item.cards[1] = 4142;
      return [single,t.gearScore(hero) - before];
    };
    const dagger = uid => ({uid,itemId:1234,tier:4,quality:3,refine:0,cards:[null,null,null]});
    const assassin = {...t.OI("assassin"),job:"assassin",inventory:[dagger("off"),dagger("main")],
      equipped:{shield:"off",weapon:"main"},cards:{4142:3,4023:2}};
    const baseline = t.gearScore(assassin);
    const check = () => [t.equippedStats(assassin).ext.basicAttackSpeed ?? 0,t.gearScore(assassin)-baseline];
    const dual = [check()];
    for (const [uid,index] of [["off",0],["main",0],["main",1]]) {
      if (t.socketCard(assassin,uid,index,4142)) throw Error("Failed to socket Doppelganger");
      dual.push(check());
    }
    for (const [uid,index] of [["main",0],["main",1],["off",0]]) {
      t.removeCard(assassin,uid,index);
      dual.push(check());
    }
    // Ordinary cards still stack across both weapons.
    for (const uid of ["main","off"]) t.socketCard(assassin,uid,0,4023);
    return {jobs,oneHand:weaponGain(1105),twoHand:weaponGain(1163),dual,
      returned:assassin.cards[4142],ordinary:check()};
  });
  // AGI, direct basic attack speed and general haste are scored independently.
  assert.deepEqual(report.attackSpeedGS, {
    jobs:[[2.1,20,10],[2.1,20,10],[2.1,20,10]],oneHand:[20,20],twoHand:[32,32],
    dual:[[0,0],[.2,20],[.2,20],[.2,20],[.2,20],[.2,20],[0,0]],returned:3,ordinary:[0,16],
  });
  report.migration = await page.evaluate(() => {
    const t = window.__roTest, outcomes = [];
    for (const job of t.classes()) {
      const c = t.make(job.base);
      const talent = Object.values(t.It).find(n => n.job === job.base && n.row === 0 && !n.req);
      c.talents[talent.id] = 1; c.jobExp = 17; t.io(c);
      const before = JSON.stringify(t.st(c.id));
      if (!t.Aw(c, job.id)) throw Error(`Promotion failed: ${job.id}`);
      let current = t.st(c.id);
      if (current.job !== job.id || current.promotion !== job.id || current.jobLevel !== 1
          || current.talents[talent.id] !== 1 || t.Rk(job.id, 1, job.base) !== 50) throw Error(`Migration lost state: ${job.id}`);
      current.jobLevel = 2; current.jobExp = 9; t.io(current); current = t.st(c.id);
      if (current.jobLevel !== 2 || current.jobExp !== 9 || t.vg(current) !== 2) throw Error(`Migration repeated: ${job.id}`);
      const summary = {time:1,level:1,kills:0,win:false,stage:'prontera',mvps:[],loot:[],cards:[],eggs:[],baseExp:0,jobExp:100,killsBy:{}};
      const earned = t.Rw(current,summary);
      if (earned.jobExp !== 100) throw Error(`Second-job EXP suppressed: ${job.id}`);
      outcomes.push({job:job.id,preservedFirstTalent:talent.id,baseBackup:current.standalonePromotion,originalBytes:before.length});
    }
    const extended = t.Wt.filter(j => j.tier === 'extended');
    if (extended.length !== 3 || extended.some(j => t.ox(j.id) !== undefined || !t.I1(j))) throw Error('Extended jobs still locked');
    return outcomes;
  });
  assert.equal(report.migration.length, 14);
  report.talentGates = await verifyTalentGates(page, context, url);
  report.falcon = await verifyFalcon(page);
  report.mount = await verifyMount(page);

  report.combatRules = await page.evaluate(async () => {
    const t = window.__roTest, c = t.make('swordsman');
    const difficulty = {...t.An, bank:1, pace:3};
    if (t.normalizeDifficulty(difficulty,true).pace !== 3
        || t.normalizeDifficulty({...difficulty,pace:4},true).pace !== 4
        || t.normalizeDifficulty({...difficulty,pace:5},true).pace !== 5
        || t.normalizeDifficulty({...difficulty,pace:5},false).pace !== 1) {
      throw Error('Standalone speed must support 1–5x while non-extended settings retain the original limit');
    }
    try {
      t.close();await t.start(c,undefined,difficulty,'prontera');
      let w=t.getWorld();await w.world3d.whenReady();
      if (w.god || w.player.dead || w.difficulty.pace !== 3) throw Error('Fresh combat fixture is invalid');
      const before=w.hp;
      w.hurtPlayer(10,undefined,true);
      if (w.hp !== before-10) throw Error('A normal standalone run must lose HP when hit');
      const hp=w.hp, saved=w.snapshot();
      const boss=w.spawnBoss('dark_snake_lord',w.player.x+80,w.player.y+80);
      if (!boss) throw Error('Combat target did not spawn');
      const targetHp=boss.hp;let baseHit;
      w.damageEnemy(boss,10,{final:true,part:'combat regression',bossTaken:true,
        afterHit(_world,_enemy,damage){baseHit=damage;}});
      if (!(baseHit>0) || targetHp-boss.hp !== baseHit) throw Error('Direct damage has an extra test multiplier');
      const afterHit=boss.hp;
      w.procDamage(boss,10,'combat regression','proc',0xffffff);
      if (afterHit-boss.hp !== 10) throw Error('Proc damage has an extra test multiplier');
      t.close();await t.start(c,saved,difficulty,'prontera');
      w=t.getWorld();await w.world3d.whenReady();
      if (w.hp !== hp) throw Error('Resuming a normal run must preserve its saved HP');
      return {hpLost:before-hp,directDamage:baseHit,procDamage:10,resumedHp:w.hp,maxSpeed:5};
    } finally {t.close();}
  });

  console.log('Combat rules:',JSON.stringify(report.combatRules));

  report.jeweler = await page.evaluate(async () => {
    const t = window.__roTest, c = t.make('swordsman');
    t.Yo({...t.Pt(),kafra:10000,dust:500});
    const key = await t.PB('g.str');
    if (t.Pt().kafra !== 9000 || t.Pt().dust !== 400 || t.Pt().jewels[key] !== 1) throw Error('Incorrect craft transaction');
    const gear = {...t.Lh(2311,t.ig(2311,4)),tier:3,quality:4,affixes:[]};
    t.Yo({...t.Pt(),inventory:[...t.Pt().inventory,gear]});
    t.saveLocalJewelSocket(c.id,gear.uid,0,key);
    const before = JSON.stringify(t.Pt());
    let rejected = false;try {await t.qB([[key,1]]);} catch {rejected=true;}
    if (!rejected || JSON.stringify(t.Pt()) !== before) throw Error('Fitted jewel was broken');
    t.saveLocalJewelSocket(c.id,gear.uid,0,null);
    if(t.Pt().jewels[key] || t.Pt().inventory.find(i=>i.uid===gear.uid).jewels[0])throw Error('Removing a fitted gem should destroy it, following the existing rule');
    const looseKey=await t.PB('g.str'),dustBefore=t.Pt().dust;
    const gained = await t.qB([[looseKey,1]]);
    if (t.Pt().dust !== dustBefore+gained) throw Error('Incorrect break transaction');
    let legacyRejected=false;try {await t.PB('y.shield_bash.pierce');}catch {legacyRejected=true;}
    if(!legacyRejected)throw Error('Retired recipe reopened');
    t.QU(c.id,()=>{});
    return {key,gained,tabs:[...document.querySelectorAll('#jw-tabs .tab-btn')].map(e=>({tab:e.dataset.tab,hidden:e.classList.contains('hidden')}))};
  });
  assert.ok(report.jeweler.tabs.every(t => !t.hidden));
  await page.locator("#jw-close").click();

  report.collection = await page.evaluate(async () => {
    const t=window.__roTest, store=t.createStandaloneCollectionStore(t.collectionAdapters);
    const seen=new Set(), bought=[];
    // Seed an already-owned pet in this isolated test profile. The collection
    // must neither offer a new pet nor alter an existing pet's saved state.
    const existingPet={intimacy:910,at:1,name:'Existing snake pet'};
    t.ww({pets:{...t.Bc().pets,dark_snake_lord:existingPet}});
    t.Yo({...t.Pt(),kafra:100000000});
    for(const job of [...t.Wt,...t.za]) for(const sex of ['m','f']) {
      const c=t.make(job.id,'browser-test',sex);
      for(const offer of store.catalog(c.id).gear) {
        if(seen.has(offer.id))continue;
        const purchased=store.buyGear(c.id,offer.id);seen.add(offer.id);
        const current=t.st(c.id);t.X5(current,purchased.item.uid);t.io(current);
        const actual=t.st(c.id), base=t.kn(purchased.item), loadout=t.yg(actual);
        if(!Object.values(actual.equipped).includes(purchased.item.uid)||Object.values(base).some(n=>!Number.isFinite(n)))throw Error('Unusable purchased equipment '+offer.id);
        await t.Ta(t.Cn(actual),actual.look,t.Qs(actual));
        if(!loadout)throw Error('Missing loadout');
        bought.push({id:offer.id,job:job.id,sex,price:purchased.price});
      }
    }
    const c=t.make('swordsman');
    for(const offer of store.catalog(c.id).cards)store.buyCard(c.id,offer.id);
    if(typeof store.claimPet!=='undefined'||'pet' in store.catalog(c.id))throw Error('Pet reward still exposed');
    if(typeof store.claimDye!=='undefined'||'dyes' in store.catalog(c.id))throw Error('Free dye rewards are still exposed');
    // Preserve previously-owned dyes as a legacy-save fixture. New milestone
    // eligibility is tested separately against a fresh tower save.
    for(const name of ['Bronze Sentry','Black Guard','Shadow'])t.MI(name);
    if(JSON.stringify(t.Bc().pets.dark_snake_lord)!==JSON.stringify(existingPet))throw Error('Existing snake pet was modified');
    if(!['Bronze Sentry','Black Guard','Shadow'].every(t.e3))throw Error('Previously owned dyes remain locked');
    const before=JSON.stringify(t.Pt());let excluded=false;
    try{store.buyGear(c.id,1801);}catch{excluded=true;}
    if(!excluded||JSON.stringify(t.Pt())!==before)throw Error('Incomplete item became available');
    const old=t.setMode(()=>false);let onlineRejected=false;
    try{
      const onlineStore=t.createStandaloneCollectionStore({...t.collectionAdapters,isStandalone:()=>false});
      try{onlineStore.catalog(c.id);}catch{onlineRejected=true;}
      if(t.ox('ninja')!==null||t.I1(t.Wt.find(j=>j.id==='ninja'))||t.e3('Shadow'))throw Error('Standalone class/dye guard leaked');
    }finally{t.setMode(old);}
    if(!onlineRejected)throw Error('Collection leaked outside standalone');
    return {bought,cards:store.catalog(c.id).cards.map(o=>o.id),pets:t.Bc(),dyes:t.sC()};
  });
  assert.deepEqual(report.collection.bought.map(e=>e.id).sort((a,b)=>a-b), [...STANDALONE_GEAR_IDS].sort((a,b)=>a-b));

  report.petDrop=await page.evaluate(async()=>{
    const t=window.__roTest,originalPets=structuredClone(t.Bc());
    const withoutSnake={pets:{...originalPets.pets}};delete withoutSnake.pets.dark_snake_lord;
    const clearShadow=()=>t.saveAchievements({...t.achievements(),dyes:t.sC().filter(name=>name!=='Shadow')});
    const eggs=w=>w.pickups.filter(p=>!p.dead&&p.kind==='egg'&&p.ref===9148);
    const start=async(stage='louyang',saved)=>{
      t.close();const c=t.make('knight');
      await t.start(c,saved,{...t.An,bank:1},stage);
      const w=t.getWorld();await w.world3d.whenReady();w.god=true;w.nextBoss=w.script.bosses.length;
      return {c,w};
    };
    const defeat=w=>{
      const boss=w.spawnBoss('dark_snake_lord',w.player.x+80,w.player.y+80);
      if(!boss)throw Error('Snake Lord did not spawn');
      boss.hp=0;w.killEnemy(boss);return boss;
    };
    try{
      clearShadow();
      let current=await start('mvp_arena');
      let w=current.w;
      const hint=t.Lv(t.Cn(current.c),current.c.look,22,current.c.look.cloth);
      if(typeof hint!=='string'||!/Evil Snake Lord|蛇王/.test(hint)||hint.includes('Shadow Niff'))throw Error('Shadow requirement hint is outdated');
      window.__roPetDropRoll=0;
      defeat(w);
      if(t.sC().includes('Shadow'))throw Error('Challenge awarded Shadow');
      ({w}=await start());defeat(w);
      if(eggs(w).length)throw Error('Already-owned snake pet dropped again');
      if(!t.sC().includes('Shadow'))throw Error('Owning the pet blocked the Shadow unlock');
      t.close();t.ww(structuredClone(withoutSnake));
      clearShadow();
      window.__roPetDropRoll=.5;
      ({w}=await start());defeat(w);
      if(eggs(w).length||t.Bc().pets.dark_snake_lord)throw Error('Failed roll granted a pet');
      if(!t.sC().includes('Shadow'))throw Error('Shadow unlock incorrectly depends on the pet egg roll');
      if(t.st('browser-test').look.cloth!==0)throw Error('Unlocking Shadow changed the current appearance');
      clearShadow();
      window.__roPetDropRoll=0;
      ({w}=await start('mvp_arena'));defeat(w);
      if(eggs(w).length)throw Error('Challenge awarded pet loot');
      if(t.sC().includes('Shadow'))throw Error('Challenge awarded Shadow');
      current=await start();w=current.w;defeat(w);
      if(eggs(w).length!==1||t.Bc().pets.dark_snake_lord)throw Error('Wrong pet drop before collection');
      const dropped=w.snapshot();
      if(!dropped.pickups.some(p=>p.kind==='egg'&&p.ref===9148))throw Error('Dropped egg was not saved');
      current=await start('louyang',dropped);w=current.w;
      const egg=eggs(w)[0];if(!egg||!w.noEgg.has('dark_snake_lord'))throw Error('Dropped egg or its drop lock did not survive resume');
      w.collect(egg,undefined,true);egg.dead=true;
      if(w.runEggs.filter(id=>id===9148).length!==1||t.Bc().pets.dark_snake_lord)throw Error('Egg hatched before settlement');
      const collected=w.snapshot();
      current=await start('louyang',collected);w=current.w;
      if(!w.noEgg.has('dark_snake_lord')||w.runEggs.filter(id=>id===9148).length!==1)throw Error('Collected egg lock did not survive resume');
      defeat(w);if(eggs(w).length)throw Error('Resumed run dropped a duplicate pet egg');
      t.settle(true);
      const pet=structuredClone(t.Bc().pets.dark_snake_lord);
      if(!pet||pet.intimacy!==250)throw Error('Run settlement did not hatch the snake pet');
      t.close();t.hideGameover();
      clearShadow();t.b9('browser-test',()=>{});
      if(!t.sC().includes('Shadow'))throw Error('An existing snake kill record did not unlock Shadow at the Stylist');
      t.closeStylist();
      return {failedRollRejected:true,ownedPetSuppressed:true,challengeExcluded:true,uncollectedEggResumed:true,collectedEggResumed:true,noDuplicateOnResume:true,settledPet:pet,shadowGuaranteedWithoutEgg:true,shadowRetroactive:true};
    }finally{
      window.__roPetDropRoll=undefined;t.close();t.hideGameover();t.ww(originalPets);
    }
  });

  await page.evaluate(() => {const t=window.__roTest;t.showArmorer('browser-test');});
  await page.locator("[data-standalone-collection]").click();
  assert.equal(await page.locator('[data-sc-category="pet"]').count(),0);
  assert.equal(await page.locator('[data-sc-category="dye"]').count(),0);
  assert.equal(await page.locator('[data-sc-buy="dark_snake_lord"]').count(),0);
  const searchableId=await page.locator("[data-sc-buy]").first().getAttribute("data-sc-buy");
  assert.ok(searchableId);
  await page.locator("[data-sc-search]").fill(searchableId);
  assert.equal(await page.locator("[data-sc-entry]:not([hidden]) [data-sc-buy]").count(),1);
  await page.locator("[data-sc-search]").fill("");
  await page.screenshot({path:fileURLToPath(new URL('collection-desktop.png',results))});
  await page.setViewportSize({width:390,height:844});
  await page.locator("[data-sc-search]").fill("");
  await page.screenshot({path:fileURLToPath(new URL('collection-mobile.png',results))});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
  await page.setViewportSize({width:1280,height:900});
  await page.locator('#npc-options button').last().click();
  await page.locator('#npc-options button').last().click();

  report.dyes = [];
  for(const [name,row] of [['Bronze Sentry',24],['Black Guard',21],['Shadow',22]]) {
    await page.evaluate(()=>window.__roTest.b9('browser-test',()=>{}));
    const index=await page.evaluate(row=>{const t=window.__roTest,c=t.st('browser-test');return t.g9(t.Cn(c),c.look).indexOf(row)},row);
    await page.locator('#st-clothcolors button').nth(index).click();
    assert.equal(await page.locator('#st-ok').isEnabled(),true);
    await page.locator('#st-ok').click();
    report.dyes.push({name,row,stored:await page.evaluate(()=>window.__roTest.st('browser-test').look.cloth)});
    await page.locator('#st-close').click();
  }

  await page.reload({waitUntil:'domcontentloaded'});await ready();
  assert.equal(await page.evaluate(()=>window.__roTest.st('browser-test').look.cloth),22);
  report.dyesPersistAcrossReload=true;
  await page.evaluate(()=>window.__roTest.showOptions());
  await page.locator('[data-opt-tab="graphics"]').click();
  await page.locator('label:has([data-local-perf])').click();
  assert.equal(await page.locator('[data-local-perf]').isChecked(),true);
  await page.locator('#perf').waitFor({state:'visible'});
  await page.locator('label:has([data-local-perf])').click();
  assert.equal(await page.locator('[data-local-perf]').isChecked(),false);
  await page.locator('#perf').waitFor({state:'hidden'});
  await page.locator('[data-local-diag]').click();
  await page.locator('#npc-options button').last().click();
  await page.locator('#opt-close').click();
  report.diagnostics=true;
  report.combat=[];
  const classes=await page.evaluate(()=>{const t=window.__roTest;return [...t.classes(),...t.Wt.filter(j=>j.tier==='extended').map(j=>({id:j.id,skills:(t.Rc[j.id]??t.ug[j.id]??[]).filter(id=>t.we[id]?.create)}))]});
  // Taekwon 5, Ninja 5 and Gunslinger 6 drawn from the start; Ninja learns Mirror Image from a talent.
  assert.equal(classes.slice(14).reduce((n,j)=>n+j.skills.length,0),16);
  for(const job of classes) {
    const outcome=await page.evaluate(async job=>{
      const t=window.__roTest;t.close();const c=t.make(job.id);
      c.pet='dark_snake_lord';t.io(c);await t.start(c,undefined,{...t.An,bank:1},'prontera');
      const w=t.getWorld();if(!w)throw Error('World did not initialize');await w.world3d.whenReady();w.god=true;
      for(const skill of job.skills)if(!w.weapons.some(s=>s.id===skill))w.addWeapon(skill);
      for(let i=0;i<6;i++){const e=w.spawnEnemy('poring',1,false,{x:w.player.x+40+i*8,y:w.player.y+20});if(e)e.hp=e.maxHp=1e9;}
      for(const skill of job.skills)w.freeCast(skill);
      for(let tick=0;tick<400;tick++){w.state='playing';w.tick(.05);}
      w.renderWorld();const outcome={job:job.id,skills:job.skills.length,ticks:w.ticks,pet:!!w.pet};t.close();return outcome;
    },job);
    report.combat.push(outcome);console.log('Combat:',JSON.stringify(outcome));
  }
  assert.equal(report.combat.slice(0,14).reduce((n,j)=>n+j.skills,0),84);

  report.bosses=await page.evaluate(async()=>{
    const t=window.__roTest;
    const outcomes=[];
    for(const id of ['gef_dragon_fly','goblin_steamrider','osiris','orc_hero','baphomet','abysmal_knight','dark_lord']){
      for(const position of ['center','edge']){
        const c=t.make('knight');await t.start(c,undefined,{...t.An,bank:1},'mvp_arena');
        const w=t.getWorld();await w.world3d.whenReady();w.god=true;w.nextBoss=w.script.bosses.length;
        if(!w.script.bosses.some(b=>b.id===id))throw Error('Boss missing from challenge '+id);
        const target=position==='edge'?[w.bounds.x0+35,w.bounds.y0+35]:[w.player.x,w.player.y];
        const [x,y]=w.walk?w.walk.nearestWalkable(...target):target;
        w.player.x=x;w.player.y=y;
        const boss=w.spawnBoss(id,x+80,y+80);if(!boss)throw Error('Boss failed to spawn');boss.hp=boss.maxHp=1e9;
        const brain=w.bossBrain(boss);w.bossBrains.delete(boss);
        for(let i=0;i<brain.skills.length;i++){
          boss.x=x+80;boss.y=y+80;
          boss.busyUntil=w.time+brain.skills[i].run(w,boss,{aim:()=>({x,y}),rnd:()=>.25});
          for(let tick=0;tick<200;tick++){w.state='playing';w.tick(.05);}
          if(!Number.isFinite(boss.x)||!Number.isFinite(boss.y))throw Error('Non-finite boss coordinates');
          const nearest=w.walk?w.walk.nearestWalkable(boss.x,boss.y):[boss.x,boss.y];
          if(Math.hypot(nearest[0]-boss.x,nearest[1]-boss.y)>90)throw Error('Boss stuck outside walkable arena '+id);
        }
        w.bossBrains.set(boss,brain);
        for(let tick=0;tick<400;tick++){w.state='playing';w.tick(.05);}
        w.renderWorld();outcomes.push({id,position,skills:brain.skills.length});t.close();
      }
    }
    for(const id of ['osiris','orc_hero','baphomet','dark_lord'])if(!t.stage('mvp_arena').bosses.some(b=>b.id===id))throw Error(id+' missing from the MVP challenge');
    return outcomes;
  });

  report.pyramidPartyFlow=await verifyPyramidPartyFlow(page);
  report.orcVillagePartyFlow=await verifyPyramidPartyFlow(page,"orc_village");
  report.labyrinthPartyFlow=await verifyPyramidPartyFlow(page,"labyrinth");
  report.glastHeimPartyFlow=await verifyPyramidPartyFlow(page,"glast_heim");
  report.geffenDungeonPartyFlow=await verifyPyramidPartyFlow(page,"geffen_dungeon");
  report.pyramidPlayerContinuity=await verifyPyramidPlayerContinuity(page);
  report.pyramidStatusPull=await verifyPyramidStatusPull(page);
  report.pyramidBoundaryResources=await verifyPyramidBoundaryResources(page);
  report.pyramidSkillSafety=await verifyPyramidSkillSafety(page);
  report.pyramidDashWalls=await verifyPyramidDashWalls(page);
  report.pyramidNativeCombat=await verifyPyramidNativeCombat(page);
  report.pyramidAssets=await verifyPyramidAssets(page);
  report.pyramidModifiers=await verifyPyramidModifiers(page);
  report.pyramidEdges=await verifyPyramidEdges(page);
  await page.screenshot({path:fileURLToPath(new URL('pyramid-hard-mode.png',results))});
  report.pyramidGameplay=await verifyPyramidGameplay(page);
  report.pyramid=await verifyPyramid(page);
  await page.waitForTimeout(1500);
  await page.screenshot({path:fileURLToPath(new URL('pyramid.png',results))});
  await page.evaluate(()=>{window.__roTest.close();window.__roTest.hideGameover();});
  console.log('Pyramid:',JSON.stringify(report.pyramid.ending));

  report.orcVillage=await page.evaluate(async()=>{
    const t=window.__roTest;t.close();
    const stage=t.stage('orc_village');
    if(stage?.map!=='gef_fild10'||stage.bosses.map(b=>b.id).join()!=='high_orc,goblin_leader,orc_hero')throw Error('Orc Village stage definition is incomplete');
    // Orc Village is open in the stage picker (a card without a map shows as coming soon).
    const index=t.We.findIndex(s=>s.id==='orc_village');
    if(!t.We[index].map)throw Error('Orc Village should not be coming soon');
    const gated=t.make('knight','orc-village-gate'),gate=gs=>t.Ym(gated,index,gs);
    if(gate(400).unlocked)throw Error('Orc Village opened before Osiris was beaten');
    gated.mvpsDefeated=['osiris'];
    if(gate(399).unlocked||!gate(400).unlocked)throw Error('Orc Village does not unlock at GS 400 after Osiris');
    const c=t.make('knight');await t.start(c,undefined,{...t.An,bank:1},'orc_village');
    const w=t.getWorld();await w.world3d.whenReady();w.god=true;
    if(w.map.name!=='gef_fild10'||!w.walk)throw Error('Orc Village map did not load');
    w.waveTime=400;
    for(let tick=0;tick<600;tick++){w.state='playing';w.tick(.05);}
    const mobs=w.enemies.filter(e=>!e.dead&&!e.def.boss);
    if(!mobs.some(e=>e.def.id.startsWith('orc_')))throw Error('Orc Village waves did not spawn orcs');
    if(mobs.some(e=>!e.def.id.startsWith('orc_')))throw Error('Orc Village spawned non-orc regulars: '+[...new Set(mobs.map(e=>e.def.id))]);
    if(w.script.bgm!=='orc_village')throw Error('Orc Village is not using its native BGM');
    for(const id of ['orc_baby','orc_archer']){const e=w.spawnEnemy(id,1,false,{x:w.player.x+60,y:w.player.y});if(!e)throw Error('Native '+id+' failed to spawn');}
    const [x,y]=w.walk.nearestWalkable(w.player.x,w.player.y);
    const damage={},levels={};
    for(const id of ['high_orc','goblin_leader','orc_hero']){
      const boss=w.spawnBoss(id,x+80,y+80);if(!boss)throw Error('Orc Village boss failed to spawn '+id);
      damage[id]=boss.damage;levels[id]=boss.def.level;boss.hp=boss.maxHp=1e9;
    }
    if(damage.high_orc<damage.orc_hero*.5||damage.goblin_leader<damage.orc_hero*.5)throw Error('Orc Village mini-bosses were not scaled: '+JSON.stringify(damage));
    for(let tick=0;tick<1200;tick++){w.state='playing';w.tick(.05);}
    const hero=w.bosses.find(b=>b.def.id==='orc_hero');
    const nearest=w.walk.nearestWalkable(hero.x,hero.y);
    if(!Number.isFinite(hero.x)||Math.hypot(nearest[0]-hero.x,nearest[1]-hero.y)>90)throw Error('Orc Hero left the village');
    const summoned=w.enemies.filter(e=>!e.dead&&e.def.id==='orc_warrior').length;
    // Orc Village counts its residents as Lv 44–48, so a Lv 45 character earns full, stage-scaled base EXP from an Orc Warrior.
    const warrior=w.spawnEnemy('orc_warrior',1,false,{x:x+40,y});
    w.charExp.level=45;const expBefore=w.charExp.base;w.killEnemy(warrior);
    const expGained=w.charExp.base-expBefore,fullExp=warrior.def.exp*w.charExp.baseMult*w.script.mobExp;
    if(Math.abs(expGained-fullExp)>1e-6)throw Error('Orc Warrior EXP was not at full rate: '+expGained+' of '+fullExp);
    w.renderWorld();
    if(levels.high_orc!==46||levels.goblin_leader!==47||levels.orc_hero!==48)throw Error('Orc Village boss levels: '+JSON.stringify(levels));
    return {map:w.map.name,mobs:mobs.length,mobKinds:[...new Set(mobs.map(e=>e.def.id))],damage,orcWarriors:summoned,warriorExp:expGained,levels};
  });
  await page.waitForTimeout(1500);
  await page.screenshot({path:fileURLToPath(new URL('orc-village.png',results))});
  await page.evaluate(()=>window.__roTest.close());
  console.log('Orc Village:',JSON.stringify(report.orcVillage));

  report.orcHeroSkills=await page.evaluate(async()=>{
    const t=window.__roTest;t.close();
    const c=t.make('knight');await t.start(c,undefined,{...t.An,bank:1},'orc_village');
    const w=t.getWorld();await w.world3d.whenReady();
    // Standalone runs make the player invulnerable; switch that off so each hit can be measured.
    w.localCombatBoost=false;w.noSummons=true;
    const [x,y]=w.walk.nearestWalkable(w.player.x,w.player.y);w.player.x=x;w.player.y=y;
    const boss=w.spawnBoss('orc_hero',x+120,y);boss.hp=boss.maxHp=1e9;
    const brain=w.bossBrain(boss);w.bossBrains.delete(boss);
    const full=w.hp,hits={};
    for(const name of ['Grieta del héroe','Pisotón de guerra','Piel de hierro','Estocada espiral']){
      const skill=brain.skills.find(k=>k.name===name);
      if(!skill)throw Error('Orc Hero is missing '+name);
      boss.x=x+120;boss.y=y;boss.hp=boss.maxHp;
      boss.busyUntil=w.time+skill.run(w,boss,{aim:()=>({x,y}),rnd:()=>.25});
      let lost=0,blocked=true,struck=0,held=false;
      for(let tick=0;tick<80;tick++){
        w.state='playing';w.player.x=x;w.player.y=y;w.hp=full;
        // Iron Skin only counters when struck: keep hitting the boss while the stance lasts.
        if(name==='Piel de hierro'&&tick<50){boss.hp-=1000;w.tick(.05);blocked&&=boss.hp===boss.maxHp;}
        else w.tick(.05);
        if(w.hp<full)struck++;
        held||=w.buffValue('slow')>=.85;
        lost+=full-w.hp;
      }
      const nearest=w.walk.nearestWalkable(boss.x,boss.y);
      if(!Number.isFinite(boss.x)||Math.hypot(nearest[0]-boss.x,nearest[1]-boss.y)>90)throw Error('Orc Hero left the village during '+name);
      if(!(lost>0))throw Error(name+' never hit the player');
      if(name==='Piel de hierro'&&!blocked)throw Error('Iron Skin did not block damage');
      // Spiral Pierce drills one straight thrust several times and holds the target in place.
      if(name==='Estocada espiral'&&(struck<5||!held))throw Error('Spiral Pierce did not drill and hold: '+struck+' hits, held '+held);
      hits[name]=Math.round(lost);
    }
    // The two HP-threshold skills fire once each, and the second one speeds up his casting.
    w.bossBrains.set(boss,brain);
    const phases=[];
    for(const at of [.55,.25]){
      boss.hp=boss.maxHp*at;boss.busyUntil=0;
      for(let tick=0;tick<120;tick++){w.state='playing';w.player.x=x;w.player.y=y;w.hp=full;w.tick(.05);}
      phases.push(brain.phase);
    }
    if(phases.join()!=='1,2')throw Error('Orc Hero HP phases did not fire: '+phases);
    if(brain.haste!==.6)throw Error('Warlord\'s Roar did not haste Orc Hero');
    const nearest=w.walk.nearestWalkable(boss.x,boss.y);
    if(!Number.isFinite(boss.x)||Math.hypot(nearest[0]-boss.x,nearest[1]-boss.y)>90)throw Error('Orc Hero left the village during his HP phases');
    t.close();
    return {skills:brain.skills.length,hits,phases};
  });
  console.log('Orc Hero skills:',JSON.stringify(report.orcHeroSkills));

  report.labyrinth=await page.evaluate(async()=>{
    const t=window.__roTest;t.close();
    const stage=t.stage('labyrinth');
    if(stage?.map!=='prt_maze02'||stage.bosses.map(b=>b.id).join()!=='vagabond_wolf,ghostring,baphomet')throw Error('Labyrinth stage definition is incomplete');
    // Labyrinth Forest is open in the solo stage picker and unlocks after Orc Hero at GS 430.
    const index=t.We.findIndex(s=>s.id==='labyrinth');
    if(!t.We[index].map)throw Error('Labyrinth Forest should not be coming soon');
    const gated=t.make('knight','labyrinth-gate'),gate=gs=>t.Ym(gated,index,gs);
    if(gate(430).unlocked)throw Error('Labyrinth Forest opened before Orc Hero was beaten');
    gated.mvpsDefeated=['orc_hero'];
    if(gate(429).unlocked||!gate(430).unlocked)throw Error('Labyrinth Forest does not unlock at GS 430 after Orc Hero');
    const c=t.make('knight');await t.start(c,undefined,{...t.An,bank:1},'labyrinth');
    const w=t.getWorld();await w.world3d.whenReady();w.god=true;
    if(w.map.name!=='prt_maze02'||!w.walk)throw Error('Labyrinth map did not load');
    if(w.script.bgm!=='labyrinth')throw Error('Labyrinth is not using its native BGM');
    const natives=['stem_worm','side_winder','hunter_fly','mantis','killer_mantis','baphomet_jr'];
    w.waveTime=400;
    for(let tick=0;tick<600;tick++){w.state='playing';w.tick(.05);}
    const mobs=w.enemies.filter(e=>!e.dead&&!e.def.boss);
    if(!mobs.length)throw Error('Labyrinth waves did not spawn');
    if(mobs.some(e=>!natives.includes(e.def.id)))throw Error('Labyrinth spawned non-native regulars: '+[...new Set(mobs.map(e=>e.def.id))]);
    for(const id of natives.filter(id=>id!=='baphomet_jr')){const e=w.spawnEnemy(id,1,false,{x:w.player.x+60,y:w.player.y});if(!e)throw Error('Native '+id+' failed to spawn');}
    const [x,y]=w.walk.nearestWalkable(w.player.x,w.player.y);
    const damage={},levels={};
    for(const id of ['vagabond_wolf','ghostring','baphomet']){
      const boss=w.spawnBoss(id,x+80,y+80);if(!boss)throw Error('Labyrinth boss failed to spawn '+id);
      damage[id]=boss.damage;levels[id]=boss.def.level;boss.hp=boss.maxHp=1e9;
    }
    if(damage.vagabond_wolf<damage.baphomet*.5||damage.ghostring<damage.baphomet*.5)throw Error('Labyrinth mini-bosses were not scaled: '+JSON.stringify(damage));
    for(let tick=0;tick<1200;tick++){w.state='playing';w.tick(.05);}
    const bapho=w.bosses.find(b=>b.def.id==='baphomet');
    const nearest=w.walk.nearestWalkable(bapho.x,bapho.y);
    if(!Number.isFinite(bapho.x)||Math.hypot(nearest[0]-bapho.x,nearest[1]-bapho.y)>90)throw Error('Baphomet left the labyrinth');
    const juniors=w.enemies.filter(e=>!e.dead&&e.def.id==='baphomet_jr').length;
    if(!juniors)throw Error('Baphomet Jr. never appeared');
    // Baphomet's charge reaches 700 and leaves a dark trail that keeps hurting whoever stands on it.
    const charge=w.bossBrain(bapho).skills.find(skill=>skill.name==='Embestida');
    if(charge?.range!==700)throw Error('Baphomet charge range is not 700');
    const cell=w.map.width*64/w.walk.w,reach=760;let lane=null;
    for(let gy=4;gy<w.walk.h-4&&!lane;gy+=3)for(let gx=4;gx<w.walk.w-4&&!lane;gx+=3)for(let k=0;k<8&&!lane;k++){
      const x=(gx+.5)*cell,y=(gy+.5)*cell,ang=k*Math.PI/4,ex=x+Math.cos(ang)*reach,ey=y+Math.sin(ang)*reach;
      if(w.walk.walkable(x,y)&&w.walk.walkable(ex,ey)&&w.walk.lineClear(x,y,ex,ey))lane={x,y,ang};}
    if(!lane)throw Error('No open lane for the charge in the labyrinth');
    const along=d=>({x:lane.x+Math.cos(lane.ang)*d,y:lane.y+Math.sin(lane.ang)*d});
    const brain=w.bossBrains.get(bapho),home={x:bapho.x,y:bapho.y};w.bossBrains.delete(bapho);bapho.x=lane.x;bapho.y=lane.y;
    const hits=[],hurt=w.hurtPlayer;w.hurtPlayer=(amount,source)=>{if(source===bapho)hits.push(w.time);};
    const playerHome={x:w.player.x,y:w.player.y},park=()=>{w.player.x=lane.x-Math.sin(lane.ang)*600;w.player.y=lane.y+Math.cos(lane.ang)*600;};
    const run=secs=>{for(let i=0;i<secs/.05;i++){w.state='playing';bapho.busyUntil=w.time+60;w.tick(.05);}};
    park();charge.run(w,bapho,{aim:()=>along(reach),rnd:()=>.5});run(1.4);
    const travelled=Math.hypot(bapho.x-lane.x,bapho.y-lane.y);
    Object.assign(w.player,along(350));run(2);const onTrail=hits.length;
    park();run(2);hits.length=0;Object.assign(w.player,along(350));run(1);const afterFade=hits.length;
    w.hurtPlayer=hurt;Object.assign(w.player,playerHome);Object.assign(bapho,home);bapho.busyUntil=0;if(brain)w.bossBrains.set(bapho,brain);
    if(travelled<650)throw Error('Baphomet charge travelled only '+Math.round(travelled));
    if(onTrail<3)throw Error('Dark trail hit only '+onTrail+' times in 2 s');
    if(afterFade)throw Error('Dark trail still hurts after it faded');
    const chargeCheck={travelled:Math.round(travelled),onTrail,afterFade};
    // Baphomet's own summon calls up Baphomet Jr. three times as strong as a wave one.
    const children=w.bossBrain(bapho).skills.find(skill=>skill.name==='¡Hijos míos!');
    if(!children)throw Error('Baphomet has no summon skill');
    const known=new Set(w.enemies);
    children.run(w,bapho,{aim:()=>w.player,rnd:()=>.5});
    const summoned=w.enemies.filter(e=>!known.has(e)&&e.def.id==='baphomet_jr');
    const wave=w.spawnEnemy('baphomet_jr',(1+w.waveTime/(w.script.hpGrowth??240))*w.mobHp,false,{x:bapho.x,y:bapho.y});
    const summonPower={count:summoned.length,hp:summoned.map(e=>e.maxHp/wave.maxHp),damage:summoned.map(e=>e.damage/wave.damage),marked:summoned.every(e=>e.summonPower===3),wavePower:wave.summonPower??1};
    if(summonPower.count!==3||summonPower.hp.concat(summonPower.damage).some(r=>Math.abs(r-3)>.02)||!summonPower.marked||summonPower.wavePower!==1)throw Error('Summoned Baphomet Jr. are not three times as strong: '+JSON.stringify(summonPower));
    w.renderWorld();
    // Labyrinth counts its residents as Lv 48–52, so a Lv 48 character earns full, stage-scaled base EXP from a Stem Worm.
    const worm=w.spawnEnemy('stem_worm',1,false,{x:w.player.x+60,y:w.player.y});
    w.charExp.level=48;const wormBefore=w.charExp.base;w.killEnemy(worm);
    const wormExp=w.charExp.base-wormBefore,wormFull=worm.def.exp*w.charExp.baseMult*w.script.mobExp;
    if(Math.abs(wormExp-wormFull)>1e-6)throw Error('Stem Worm EXP was not at full rate: '+wormExp+' of '+wormFull);
    if(levels.vagabond_wolf!==50||levels.ghostring!==51||levels.baphomet!==52)throw Error('Labyrinth boss levels: '+JSON.stringify(levels));
    return {map:w.map.name,mobs:mobs.length,mobKinds:[...new Set(mobs.map(e=>e.def.id))],damage,baphometJr:juniors,levels,wormExp,summonPower,charge:chargeCheck};
  });
  await page.waitForTimeout(1500);
  await page.screenshot({path:fileURLToPath(new URL('labyrinth.png',results))});
  await page.evaluate(()=>window.__roTest.close());
  console.log('Labyrinth:',JSON.stringify(report.labyrinth));
  report.glastHeim=await page.evaluate(async()=>{
    const t=window.__roTest;t.close();
    const stage=t.stage('glast_heim');
    if(stage?.map!=='gl_chyard'||stage.bosses.map(b=>b.id).join()!=='skeleton_general,abysmal_knight,dark_lord')throw Error('Glast Heim stage definition is incomplete');
    // Glast Heim follows Labyrinth Forest in the solo stage picker and unlocks after Baphomet at GS 460.
    const index=t.We.findIndex(s=>s.id==='glast_heim');
    if(t.We[index-1]?.id!=='labyrinth'||!t.We[index].map)throw Error('Glast Heim is not open right after Labyrinth Forest');
    const gated=t.make('knight','glast-heim-gate'),gate=gs=>t.Ym(gated,index,gs);
    if(gate(460).unlocked)throw Error('Glast Heim opened before Baphomet was beaten');
    gated.mvpsDefeated=['baphomet'];
    if(gate(459).unlocked||!gate(460).unlocked)throw Error('Glast Heim does not unlock at GS 460 after Baphomet');
    const c=t.make('knight');c.glastRescued=true;c.advancedJob='lord_knight';await t.start(c,undefined,{...t.An,bank:1},'glast_heim');
    const w=t.getWorld();await w.world3d.whenReady();w.god=true;
    if(w.map.name!=='gl_chyard'||!w.walk)throw Error('Glast Heim map did not load');
    if(w.script.bgm!=='glast_heim')throw Error('Glast Heim is not using its native BGM');
    if(w.script.mood)throw Error('Glast Heim should show the native map without a mood overlay');
    // Ghoul, Wraith, Khalitzburg, Abysmal Knight and Dark Lord use their own client sprites, untinted.
    const natives=['ghoul','wraith','khalitzburg','abysmal_knight','dark_lord'];
    for(const id of natives){
      const def=t.Xe[id];if(def.sprite||def.tint||def.scale)throw Error(id+' still borrows a recoloured sprite');
      if(!t.scene().sheets.get(id))throw Error(id+' sprite was not preloaded');
    }
    w.waveTime=400;
    for(let tick=0;tick<600;tick++){w.state='playing';w.tick(.05);}
    const mobs=w.enemies.filter(e=>!e.dead&&!e.def.boss);
    if(!mobs.some(e=>['ghoul','wraith','khalitzburg'].includes(e.def.id)))throw Error('Glast Heim waves did not spawn its undead');
    const [x,y]=w.walk.nearestWalkable(w.player.x,w.player.y);
    const damage={},levels={};
    for(const {id} of stage.bosses){
      const boss=w.spawnBoss(id,x+80,y+80);if(!boss)throw Error('Glast Heim boss failed to spawn '+id);
      damage[id]=boss.damage;levels[id]=boss.def.level;boss.hp=boss.maxHp=1e9;
    }
    if(damage.skeleton_general!==49||damage.abysmal_knight!==51||damage.dark_lord!==68)throw Error('Glast Heim mini-bosses were not scaled: '+JSON.stringify(damage));
    for(let tick=0;tick<1200;tick++){w.state='playing';w.tick(.05);}
    const lord=w.bosses.find(b=>b.def.id==='dark_lord');
    const nearest=w.walk.nearestWalkable(lord.x,lord.y);
    if(!Number.isFinite(lord.x)||Math.hypot(nearest[0]-lord.x,nearest[1]-lord.y)>90)throw Error('Dark Lord left the castle');
    const summoned=w.enemies.filter(e=>!e.dead&&['wraith','khalitzburg'].includes(e.def.id)).length;
    // Glast Heim counts its residents as Lv 52–56, so a Lv 52 character earns full, stage-scaled base EXP from a Skeleton.
    const skeleton=w.spawnEnemy('skeleton',1,false,{x:w.player.x+60,y:w.player.y});
    w.charExp.level=52;const before=w.charExp.base;w.killEnemy(skeleton);
    const skeletonExp=w.charExp.base-before,skeletonFull=skeleton.def.exp*w.charExp.baseMult*w.script.mobExp;
    if(Math.abs(skeletonExp-skeletonFull)>1e-6)throw Error('Skeleton EXP was not at full rate: '+skeletonExp+' of '+skeletonFull);
    if(levels.abysmal_knight!==55||levels.skeleton_general!==54||levels.dark_lord!==56)throw Error('Glast Heim boss levels: '+JSON.stringify(levels));
    w.renderWorld();
    return {map:w.map.name,mobs:mobs.length,mobKinds:[...new Set(mobs.map(e=>e.def.id))],damage,levels,summoned,skeletonExp};
  });
  await page.waitForTimeout(1500);
  await page.screenshot({path:fileURLToPath(new URL('glast-heim.png',results))});
  await page.evaluate(()=>window.__roTest.close());
  console.log('Glast Heim:',JSON.stringify(report.glastHeim));
  // Average base EXP per regular kill keeps rising from Goblin Throne through the fork stages.
  report.stageExp=await page.evaluate(()=>{const t=window.__roTest;return ['goblin_throne','pyramid','orc_village','labyrinth','glast_heim','geffen_dungeon'].map(id=>{const stage=t.stage(id),ids=[...new Set(stage.waves.flatMap(w=>w.pool))].filter(m=>t.Xe[m]&&!t.Xe[m].boss);return {id,exp:ids.reduce((sum,m)=>sum+t.Xe[m].exp,0)/ids.length*(stage.mobExp??1)};});});
  for(let i=1;i<report.stageExp.length;i++)assert.ok(report.stageExp[i].exp>report.stageExp[i-1].exp*1.08,`${report.stageExp[i].id} gives less EXP per kill than ${report.stageExp[i-1].id}: ${JSON.stringify(report.stageExp)}`);
  console.log('EXP per regular kill:',JSON.stringify(report.stageExp));


  report.hardBosses=await page.evaluate(async()=>{
    const t=window.__roTest,outcomes=[];
    for(const [stage,id,skill] of [['pyramid','osiris','Anillos de la tumba'],['orc_village','orc_hero','Furia orca'],['labyrinth','baphomet','Rayos del abismo'],['glast_heim','dark_lord','Juicio oscuro']]){
      t.close();
      const c=t.make('knight');if(stage==='glast_heim')Object.assign(c,{glastRescued:true,advancedJob:'lord_knight'});
      await t.start(c,undefined,{...t.An,bank:1,bossUp:1},stage);
      const w=t.getWorld();await w.world3d.whenReady();
      if(!w.t3Boss)throw Error('Stronger bosses were not enabled on '+stage);
      // Standalone runs make the player invulnerable; switch that off so the hit can be measured.
      w.localCombatBoost=false;w.noSummons=true;
      const [x,y]=w.walk.nearestWalkable(w.player.x,w.player.y);w.player.x=x;w.player.y=y;
      const boss=w.spawnBoss(id,x+120,y);boss.hp=boss.maxHp=1e9;
      const brain=w.bossBrain(boss);w.bossBrains.delete(boss);
      const extra=brain.skills.find(k=>k.name===skill);
      if(!extra)throw Error('Missing stronger-boss skill '+skill);
      const before=w.hp;
      boss.busyUntil=w.time+extra.run(w,boss,{aim:()=>({x,y}),rnd:()=>.25});
      for(let tick=0;tick<120;tick++){w.state='playing';w.player.x=x;w.player.y=y;w.tick(.05);}
      const nearest=w.walk.nearestWalkable(boss.x,boss.y);
      if(!Number.isFinite(boss.x)||Math.hypot(nearest[0]-boss.x,nearest[1]-boss.y)>90)throw Error(id+' left the map');
      if(!(w.hp<before))throw Error(skill+' never hit the player');
      outcomes.push({stage,id,skill,skills:brain.skills.length,hpLost:+(1-w.hp/before).toFixed(2)});
      t.close();
    }
    return outcomes;
  });
  console.log('Stronger bosses:',JSON.stringify(report.hardBosses));

  await page.reload({waitUntil:'domcontentloaded'});await ready();
  report.arenaPrize = await page.evaluate(() => {
    const t = window.__roTest;
    const before = t.Pt(), count = before.cards[94147] ?? 0;
    const previouslyAwarded = before.unlocks.includes('ms008-prize') || before.standaloneArenaMail?.claimed;
    const settlement = { arena: {stageId:'mvp_arena', won:true}, consumeRun:false };
    const first = t.io(t.st('browser-test'), [], [], settlement);
    const second = t.io(t.st('browser-test'), [], [], settlement);
    const after = t.Pt(), expected = count + (previouslyAwarded ? 0 : 1);
    if (first !== (previouslyAwarded ? 'had' : 'sent') || second !== 'had' ||
        (after.cards[94147] ?? 0) !== expected || !after.unlocks.includes('ms008-prize')) {
      throw Error('Upstream direct prize was not committed exactly once');
    }
    return {first,second,expected,direct:true};
  });
  await page.reload({waitUntil:'domcontentloaded'});await ready();
  report.arenaPrize.persisted = await page.evaluate(expected => {
    const a = window.__roTest.Pt();
    return (a.cards[94147] ?? 0) === expected && a.unlocks.includes('ms008-prize');
  },report.arenaPrize.expected);
  assert.equal(report.arenaPrize.persisted, true);
  report.persisted=await page.evaluate(()=>{const t=window.__roTest,c=t.st('browser-test');return {job:c.job,cloth:c.look.cloth,pet:t.Bc().pets.dark_snake_lord,dyes:t.sC(),cards:Object.keys(t.Pt().cards)}});
  assert.equal(report.persisted.cloth,0); // Combat fixtures never auto-apply a claimed dye.
  assert.deepEqual(report.persisted.pet,{intimacy:910,at:1,name:'Existing snake pet'});
  assert.ok(report.persisted.dyes.includes('Shadow'));
  report.cardScores = await verifyCardScores(page);
  report.inventoryEquip = await verifyInventoryEquip(page);
  // This fixture adds cards and socketed gear to the shared stash. Run it last.
  for (const stage of ["labyrinth", "orc_village", "glast_heim", "geffen_dungeon"]) {
    report[stage + "Cards"] = await verifyMonsterCards(page, stage);
  }
  assert.deepEqual(errors,[]);
  report.pageErrors=errors;
  await context.close();

  const cached=await browser.newContext({viewport:{width:1280,height:900}});
  const offline=await cached.newPage();await offline.goto(url,{waitUntil:'domcontentloaded'});
  await offline.waitForFunction(()=>document.querySelector('#sp-play')?.disabled===false,undefined,{timeout:120000});
  await offline.waitForFunction(()=>!!navigator.serviceWorker.controller,undefined,{timeout:120000});
  report.cache=await offline.evaluate(async()=>{
    await navigator.serviceWorker.ready;
    const names=(await caches.keys()).filter(n=>n.startsWith('ro-shell-'));
    const cache=await caches.open(names[0]);
    const cachedModule = async file => !!await cache.match(new URL(file,location.href));
    const assets = await caches.open((await caches.keys()).find(name => name.startsWith("ro-assets-")));
    const index = await (await assets.match("assets/startup-packs.json")).json();
    const startup = await Promise.all(index.startup.packs.map(pack => assets.match("assets/" + pack.file)));
    return {names, startup: startup.every(Boolean), registry: await cachedModule('extensions/registry.js'),
      content:await cachedModule('standalone-content.js'),jeweler:await cachedModule('standalone-jeweler.js'),
      geffen:await cachedModule('standalone-geffen-dungeon.js'),fury:await cachedModule('standalone-boss-fury.js')};
  });
  assert.ok(report.cache.startup && report.cache.registry);
  assert.ok(report.cache.content&&report.cache.jeweler&&report.cache.geffen&&report.cache.fury);
  await cached.setOffline(true);await offline.reload({waitUntil:'domcontentloaded'});
  await offline.waitForFunction(()=>document.querySelector('#sp-play')?.disabled===false,undefined,{timeout:120000});
  report.cache.offlineReload=true;await cached.close();
  await writeFile(new URL('standalone-browser.json',results),JSON.stringify(report,null,2));
  console.log(`Passed: 14 second jobs, ${report.combat.reduce((n,j)=>n+j.skills,0)} skill casts, ${STANDALONE_GEAR_IDS.length} gear purchases/equips, jewels, dyes, pet, challenge, responsive UI and offline cache.`);
  }
} finally {
  // Stop the isolated HTTP server even if browser shutdown fails or stalls.
  server.kill('SIGTERM');
  await browser?.close();
}

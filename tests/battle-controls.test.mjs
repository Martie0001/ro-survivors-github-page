import { readFileSync } from "node:fs";
import { nextEnemySpeed } from "../ro-survivors-frontend-2026-12-02/standalone-battle-controls.js";
import { extraEnemySpawnFactor } from "../ro-survivors-frontend-2026-12-02/standalone-battle-controls.js";
import { enemySpeedLimit } from "../ro-survivors-frontend-2026-12-02/standalone-battle-controls.js";
import { battleStepBudget } from "../ro-survivors-frontend-2026-12-02/standalone-battle-controls.js";
import { battleSpeedOptions } from "../ro-survivors-frontend-2026-12-02/standalone-battle-controls.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { nextBattleSpeed, resolveBattleAutoChoice, canSimplifyBattleDrop, battleControlKeys, pickSkillDeity, wantsAutoDeity } from "../ro-survivors-frontend-2026-12-02/standalone-battle-controls.js";

test("party speed and skip controls stay absent before coop initialization while auto choices remain available",()=>{
  assert.deepEqual(battleControlKeys({standaloneParty:{}}),["autoPick","autoChest","autoDeity"]);
  assert.deepEqual(battleControlKeys({}),["speed","enemySpeed","compact","autoPick","autoChest","autoDeity"]);
  // A world boss run keeps its fixed speed: no speed button (practice keeps it).
  assert.deepEqual(battleControlKeys({script:{worldRun:true}}),["autoPick","autoChest","autoDeity"]);
  assert.deepEqual(battleControlKeys({script:{}}),["speed","enemySpeed","compact","autoPick","autoChest","autoDeity"]);
});

test("direct duel drafting cannot bypass its counted choices with expedition auto controls",()=>{
 const game={standaloneParty:{room:{pvpRules:"duel"}},state:"levelup",autoPick:true,pendingLevelUps:1,hand:{level:[{id:"bash"}]}};
 assert.deepEqual(battleControlKeys(game),[]);
 assert.equal(resolveBattleAutoChoice(game,"autoPick",{closePicker:()=>assert.fail("Must retain the counted draft offer")}),false);
});

test("auto chest keeps replacement-only choices manual, even with a deity missing", () => {
  const game = {state:"levelup",autoChest:true,autoDeity:true,runItems:{slots:new Map([["artifact",{item:"old"}]])},
    hand:{chest:[{slot:"artifact",item:"replacement"}]},needsSkillDeity:()=>true,skillDeitySkills:()=>["bash"],
    chooseSkillDeity:()=>assert.fail("Must not settle the deity under an open chest")};
  const unexpected = () => assert.fail("Must not consume the offer");
  assert.equal(resolveBattleAutoChoice(game,"autoChest",{pickChest:unexpected,closePicker:unexpected}),false);
});

const deityGame = extra => {
  const game = {state:"levelup",hand:null,pendingLevelUps:0,focused:new Set(),
    weapons:[{id:"bash",rank:3},{id:"magnum",rank:5},{id:"provoke",rank:5}],
    needsSkillDeity:()=>!game.deity,skillDeitySkills:()=>["bash","magnum","provoke"],
    chooseSkillDeity:id=>{game.deity=id;game.state="playing";},...extra};
  return game;
};

test("auto deity goes to the most-upgraded skill, a marked one first among equals", () => {
  const game = deityGame();
  assert.equal(pickSkillDeity(game,["bash","magnum","provoke"],()=>0),"magnum");
  assert.equal(pickSkillDeity(game,["bash","magnum","provoke"],()=>0.99),"provoke");
  game.focused.add("provoke");
  assert.equal(pickSkillDeity(game,["bash","magnum","provoke"],()=>0),"provoke");
  game.focused=new Set(["bash"]);
  assert.equal(pickSkillDeity(game,["bash","magnum","provoke"],()=>0),"magnum");
  assert.equal(pickSkillDeity(game,[]),null);
});

test("the deity has its own auto switch: it settles the open picker or the pending slot", () => {
  let closed=0;
  const game = deityGame({autoDeity:true,focused:new Set(["magnum"])});
  assert.equal(wantsAutoDeity(game),true);
  assert.equal(resolveBattleAutoChoice(game,"autoDeity",{closePicker:()=>closed++}),true);
  assert.deepEqual([game.deity,game.state,closed],["magnum","playing",1]);
  const later = deityGame({autoDeity:true,state:"playing",focused:new Set(["provoke"])});
  assert.equal(resolveBattleAutoChoice(later,"autoDeity",{closePicker:()=>assert.fail("No picker open")}),true);
  assert.equal(later.deity,"provoke");
  for (const key of ["autoPick","autoChest"]) {
    const other = deityGame({[key]:true});
    assert.equal(wantsAutoDeity(other),false, `${key} must not pick the deity`);
    assert.equal(resolveBattleAutoChoice(other,key,{closePicker:()=>assert.fail()}),false);
    assert.equal(other.deity,undefined);
  }
  const off = deityGame({state:"playing"});
  assert.equal(resolveBattleAutoChoice(off,"autoDeity",{closePicker:()=>assert.fail()}),false);
  assert.equal(off.deity,undefined);
});

test("auto choice uses the latest hand and matching item refinements", () => {
  const choice={slot:"artifact",item:"current",refine:2};let closed=0,picked;
  const game={state:"levelup",autoChest:true,runItems:{slots:new Map([["artifact",{item:"current"}]])},
    hand:{chest:[{slot:"artifact",item:"replacement"},choice]},chooseChest:value=>picked=value};
  assert.equal(resolveBattleAutoChoice(game,"autoChest",{
    pickChest:(_game,choices)=>{assert.deepEqual(choices,[choice]);return choices[0]},closePicker:()=>closed++,
  }),true);
  assert.equal(picked,choice);assert.equal(closed,1);
});

test("drop simplification preserves roll decisions and unlock presentations", () => {
  for(const kind of ["gear","card","egg"]) {
    assert.equal(canSimplifyBattleDrop({kind}),true);
    assert.equal(canSimplifyBattleDrop({kind,roll:{}}),false);
    assert.equal(canSimplifyBattleDrop({kind,result:{}}),false);
  }
  for(const kind of ["dye","cosmetic"])assert.equal(canSimplifyBattleDrop({kind}),false);
  assert.deepEqual([1,2,3,4,5].map(value=>nextBattleSpeed(value)),[2,3,4,5,1]);
});

test("extended speed is limited to the local solo mode; original spawning and loot formula stay intact", () => {
  assert.deepEqual(battleSpeedOptions(false), [1,2,3]);
  assert.deepEqual(battleSpeedOptions(true), [1,2,3,4,5]);
  assert.deepEqual([1,1.5,1.75,2,3,4,5].map(nextEnemySpeed), [1.5,1.75,2,3,4,5,1]);
  assert.equal(nextEnemySpeed(1.6),1.75);
  for (const speed of [1,1.5,1.75]) assert.equal(extraEnemySpawnFactor(speed),1);
  for (const speed of [2,3,4,5]) assert.equal(extraEnemySpawnFactor(speed),speed/1.75);
  assert.equal(extraEnemySpawnFactor(5,false),1);
  assert.equal(enemySpeedLimit(1.75,false),1.75);
  assert.equal(enemySpeedLimit(1.75,true),5);
  assert.deepEqual([1,2,3,4,5].map(pace=>battleStepBudget(pace)),[5,5,5,12,15]);
  assert.equal(battleStepBudget(5,false),5);

  // Exercise the difficulty code shipped in the packed game rather than a copy.
  const source=readFileSync(new URL("../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js",import.meta.url),"utf8");
  const start=source.lastIndexOf("const ",source.indexOf("MN=2.5,Fi=["));
  const end=source.indexOf("const hn=78",start);
  assert.ok(start>=0&&end>start);
  const makeDifficulty = new Function("Yv","Br","isStandaloneGame","battleSpeedOptions","enemySpeedLimit",
    source.slice(start,end)+";return {An,Sn,DT};");
  const local=makeDifficulty(()=>{},[],()=>true,battleSpeedOptions,enemySpeedLimit);
  const online=makeDifficulty(()=>{},[],()=>false,battleSpeedOptions,enemySpeedLimit);
  const all={count:3.5,damage:1.75,hp:2.5,speed:1.75,events:2.5,pace:5};
  assert.equal(local.Sn(all,true).pace,5);
  assert.equal(local.Sn({...all,speed:5},true).speed,5);
  assert.equal(local.Sn({...all,speed:9},true).speed,5);
  assert.equal(local.Sn({...all,speed:5},false).speed,1.5);
  assert.equal(local.Sn(all,false).pace,1);
  assert.equal(online.Sn({...all,speed:5},true).speed,1.75);
  assert.equal(online.Sn(all,true).pace,1);
  assert.ok(Math.abs(local.DT(all)-2.5)<1e-12);
  assert.equal(local.DT({...all,speed:5}),local.DT(all));
  assert.equal(local.DT({...local.An,speed:5}),1.3);
  assert.equal(local.DT({...local.An,speed:1.75}),1.3);
  assert.equal(local.DT(local.An),1);
  assert.match(source,/this\.spawnAcc\+=e\*n\.perSecond\*pace\*l\*r\*extraSpawn/);
  assert.match(source,/this\.difficulty\.speed\*\(p\.slowUntil/);
  const advanceStart=source.indexOf("advance(seconds, pace = 1) {");
  const advanceEnd=source.indexOf("\n}",advanceStart)+2;
  assert.ok(advanceStart>=0&&advanceEnd>advanceStart);
  const advance=new Function("Co","return ({"+source.slice(advanceStart,advanceEnd)+"}).advance")({STEP:1/60});
  for(const pace of [1,2,3,4,5]) {
    let ticks=0;
    advance.call({stepAcc:0,tick:()=>ticks++},1/15,pace);
    assert.equal(ticks,4*pace);
  }
  assert.ok(source.includes("W.advance(u.deltaMS/1e3,qc)"));
  assert.ok(source.includes("battleSpeedOptions(true):hh"));
});

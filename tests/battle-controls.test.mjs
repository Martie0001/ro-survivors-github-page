import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { nextBattleSpeed, nextEnemySpeed, battleSpeedOptions, enemySpeedLimit, extraEnemySpawnFactor, battleStepBudget, resolveBattleAutoChoice, canSimplifyBattleDrop, battleControlKeys } from "../ro-survivors-frontend-2026-12-02/standalone-battle-controls.js";

test("party speed and skip controls stay absent before coop initialization while auto choices remain available",()=>{
  assert.deepEqual(battleControlKeys({standaloneParty:{}}),["autoPick","autoChest"]);
  assert.deepEqual(battleControlKeys({}),["speed","enemySpeed","compact","autoPick","autoChest"]);
});

test("auto chest keeps replacement-only and special choices manual", () => {
  const game = {state:"levelup",autoChest:true,runItems:{slots:new Map([["artifact",{item:"old"}]])},
    hand:{chest:[{slot:"artifact",item:"replacement"}]}};
  const unexpected = () => assert.fail("Must not consume the offer");
  assert.equal(resolveBattleAutoChoice(game,"autoChest",{pickChest:unexpected,closePicker:unexpected}),false);
  game.hand={deity:["bash"]};game.autoPick=true;game.pendingLevelUps=1;
  assert.equal(resolveBattleAutoChoice(game,"autoPick",{pickLevel:unexpected,closePicker:unexpected}),false);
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
  const start=source.indexOf("const _2=.5,SN=1e5,");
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
  assert.match(source,/this\.spawnAcc\+=e\*n\.perSecond\*l\*r\*extraSpawn/);
  assert.match(source,/this\.difficulty\.speed\*\(p\.slowUntil/);
  assert.match(source,/Co\.STEP\*battleStepBudget\(this\.difficulty\.pace/);
});

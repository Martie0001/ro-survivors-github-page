import test from "node:test";
import assert from "node:assert/strict";
import {defaults,snapshotSettings,pruneAuto,pruneSnapshots,progressSignature,durableSignature,makeSnapshot,hasActiveRun,hasSavedProgress,snapshotEvents,eventLabel} from "../ro-survivors-frontend-2026-12-02/save-snapshots.js";
const key="ro-survivors.characters.v1",run="ro-survivors.run.v1.c1",account="ro-survivors.account.v1";
const save=(character={id:"c1",record:{runs:0},endless:{best:0,earned:0}},extra={})=>({format:"ro-survivors-save",version:1,data:{[key]:[character],...extra}});
test("per-game defaults, legacy settings migration and independent switches",()=>{
  assert.deepEqual(snapshotSettings(),defaults);
  assert.deepEqual(snapshotSettings({limit:99,interval:3}),{...defaults,limit:20,interval:3});
  assert.deepEqual(snapshotSettings({limit:-1,interval:8,resume:false,floor:false}),{...defaults,limit:3,resume:false,floor:false});
});
test("five history slots and one rolling resume are independent",()=>{
  const rows=Array.from({length:7},(_,i)=>({kind:"auto",createdAt:i,id:String(i)}));
  rows.push({kind:"resume",createdAt:100,id:"r1"},{kind:"resume",createdAt:101,id:"r2"},{kind:"manual",createdAt:-1,id:"m"},{kind:"before-restore",createdAt:-2,id:"b"});
  assert.deepEqual(pruneAuto(rows,5),["1","0"]);
  assert.deepEqual(pruneSnapshots(rows,5),["1","0","r1"]);
});
test("ordinary checkpoint updates do not fill historical slots",()=>{
  const a=save(undefined,{[run]:{time:10}}),b=save(undefined,{[run]:{time:20}});
  assert.equal(hasActiveRun(a),true);
  assert.notEqual(progressSignature(a),progressSignature(b));
  assert.equal(durableSignature(a),durableSignature(b));
  assert.equal(eventLabel(snapshotEvents(a,b,"battle","battle"),defaults),"");
  assert.equal(eventLabel(snapshotEvents(a,b,"battle","select"),defaults),"中途退出");
});
test("settlement detection and independent event switches",()=>{
  const a=save(undefined,{[run]:{time:500}});
  const b=save({id:"c1",record:{runs:1},endless:{best:0,earned:0}},{[account]:{kafra:20}});
  const events=snapshotEvents(a,b,"battle","battle");
  assert.equal(events.settlement,true);
  assert.equal(events.progress,false);
  assert.equal(eventLabel(events,defaults),"關卡結算");
  assert.equal(eventLabel(events,{...defaults,settlement:false}),"");
  assert.equal(hasActiveRun(b),false);
});
test("tower checkpoint updates are not history; credited floors are",()=>{
  const char=(creditedThrough,ticks,earned=0)=>({id:"c1",record:{runs:0},endless:{best:creditedThrough,earned},standaloneTower:{v:1,serial:1,bestScore:0,floors:{next:1},session:{mode:"score",run:"tower1",status:"active",creditedThrough,checkpoint:{ticks}}}});
  const a=save(char(1,10,5)),b=save(char(1,20,5)),c=save(char(2,30,10));
  assert.equal(hasActiveRun(a),true);
  assert.equal(durableSignature(a),durableSignature(b));
  assert.equal(eventLabel(snapshotEvents(a,b,"battle","battle"),defaults),"");
  assert.equal(eventLabel(snapshotEvents(b,c,"battle","battle"),defaults),"無盡塔樓層");
});
test("account-only saves are never classified as empty",()=>{
  assert.equal(hasSavedProgress({data:{[key]:[]}}),false);
  assert.equal(hasSavedProgress({data:{[key]:[],[account]:{kafra:10}}}),true);
});
test("nested progress changes independent of key order and export timestamp",()=>{
  const a={data:{profile:{coins:10,gear:[1,2]},runs:[]},exportedAt:"1"};
  const b={data:{runs:[],profile:{gear:[1,2],coins:10}},exportedAt:"2"};
  assert.equal(progressSignature(a),progressSignature(b));
  b.data.profile.coins=11;
  assert.notEqual(progressSignature(a),progressSignature(b));
});
test("snapshot preserves original format and limits label",()=>{
  const data=save(),row=makeSnapshot(data,"manual","x".repeat(100),123,"test");
  assert.equal(row.label.length,80);assert.equal(row.save,data);assert.equal(row.createdAt,123);
  assert.equal(makeSnapshot(data,"resume","",123,"test").kind,"resume");
  assert.throws(()=>makeSnapshot(data,"other","",123,"test"));
});

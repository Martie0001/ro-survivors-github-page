import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {XMAS_BALL_CARD_RATES} from "../ro-survivors-frontend-2026-12-02/standalone-xmas-cards.js";
import {XMAS_BALL_IDS} from "../ro-survivors-frontend-2026-12-02/standalone-xmas.js";
import {readSave,describeStandaloneSave} from "../ro-survivors-frontend-2026-12-02/save-transfer.js";
const base="../ro-survivors-frontend-2026-12-02/build/";
const main=readFileSync(new URL(base+"main-B5fPZH1M.js",import.meta.url),"utf8");
const soul=readFileSync(new URL(base+"soul_linker-JI7_ZzFw.js",import.meta.url),"utf8");
function extract(source,start,end){
  const from=source.indexOf(start),to=source.indexOf(end,from+start.length);
  assert.ok(from>=0&&to>from);return source.slice(from,to);
}
// Execute the actual shipped functions with isolated storage, fixture item
// IDs and deterministic RNG. These are not live server odds or game runs.
function fixture({rolls=[.5,0],standalone=true,balls=9}={}){
  const key="ro-survivors.account.v1",cosmeticKey="ro-survivors.cosmetics.v1";
  const original={inventory:[],cards:{},materials:{1:balls,4:12,7:2},unlocks:[],kafra:25};
  const data=new Map([[key,JSON.stringify(original)],[cosmeticKey,JSON.stringify({owned:[5364],worn:{}})]]);
  let fail=false,lit=true,writes=0;
  const ds={getItem:k=>data.get(k)??null,setItem(k,v){if(fail&&k===key)throw Error("quota");data.set(k,v);writes++}};
  const context=vm.createContext({XMAS_BALL_CARD_RATES,festivalBall:a=>context.Xl.includes(a)||XMAS_BALL_IDS.includes(a),ds,h1:ds,Ir:key,f1:cosmeticKey,xa:k=>k,p1:k=>k,Lw:k=>JSON.parse(ds.getItem(k)),PL:()=>{},Yo:a=>{try{ds.setItem(key,JSON.stringify(a))}catch{}},Fc:[1,2,3],vi:[4,5,6],ku:7,Xl:[0,1,2],$b:{incense:[3,3,3]},dx:()=>[5312,5364],oR:[[10],[11],[12]],en:{5312:{slot:"head_top"},5364:{slot:"head_top"}},Jv:()=>context.TO(),d:s=>s,S:s=>s,dT:()=>lit,uT:v=>{lit=v},Math:Object.assign(Object.create(Math),{random:()=>rolls.shift()??0.5}),document:{documentElement:{dataset:{gameMode:standalone?"standalone":"online"}}},location:{hostname:"localhost"},console:{warn:()=>{}}});
  vm.runInContext([extract(main,"function Pt(","function Yo("),extract(main,"function localFestivalInfo(","const localFestivalControls="),extract(main,"function saveStandaloneStash(","function refineStandaloneGear("),extract(soul,"function Sl(","function om("),extract(soul,"function TO(","function zO(")].join("\n"),context);
  return {context,account:()=>JSON.parse(ds.getItem(key)),fail:v=>{fail=v},writes:()=>writes,owned:()=>[...context.TO()],setLit:v=>{lit=v}};
}
test("festival ball, cosmetic, duplicate fragment and card share one account write",()=>{
  const f=fixture({rolls:[.5,0,.5,0,0,0]});
  const r=f.context.openLocalFestivalBalls(0,3);
  assert.equal(r.got.length,3);assert.equal(f.writes(),1);
  assert.equal(f.account().materials[1],6);assert.equal(f.account().materials[4],13);
  assert.equal(f.account().cards[10],1);assert.deepEqual(f.account().standaloneFestivalCosmetics,[5312]);
  assert.deepEqual(f.owned(),[5364,5312]);
  f.context.saveStandaloneStash({...f.context.Pt(),kafra:30});
  assert.deepEqual(f.owned(),[5364,5312]);assert.equal(f.account().kafra,30);
});
test("festival quick-open uses each existing roll and one account write",()=>{
  const f=fixture({balls:105,rolls:[.5,0,0,0,...Array.from({length:98},()=>[.5,0]).flat()]});
  const r=f.context.openLocalFestivalBalls(0,100);
  assert.equal(r.got.length,100);
  assert.equal(f.writes(),1);
  assert.equal(f.account().materials[1],5);
  assert.equal(f.account().materials[4],110);
  assert.equal(f.account().cards[10],1);
  assert.deepEqual(f.account().standaloneFestivalCosmetics,[5312]);
  const before=f.account();
  for(const count of [6,101,0,-1,1.5])assert.throws(()=>f.context.openLocalFestivalBalls(0,count));
  assert.deepEqual(f.account(),before);
  assert.equal(f.writes(),1);
  const g=fixture({balls:100});g.fail(true);
  assert.throws(()=>g.context.openLocalFestivalBalls(0,100));
  assert.equal(g.account().materials[1],100);
  assert.equal(g.writes(),0);
});
test("failed ball and craft writes retain all original rewards and materials",()=>{
  const f=fixture();const original=f.account();
  f.fail(true);assert.throws(()=>f.context.openLocalFestivalBalls(0,1));
  assert.throws(()=>f.context.craftLocalFestivalIncense(0,2));
  assert.deepEqual(f.account(),original);assert.deepEqual(f.owned(),[5364]);assert.equal(f.writes(),0);
  f.fail(false);f.context.craftLocalFestivalIncense(0,2);
  assert.equal(f.account().materials[4],6);assert.equal(f.account().materials[7],4);
});
test("incense only applies after successful consumption",()=>{
  const f=fixture();f.fail(true);assert.equal(f.context.useLocalFestivalIncense(),false);assert.equal(f.account().materials[7],2);
  f.fail(false);assert.equal(f.context.useLocalFestivalIncense(),true);assert.equal(f.account().materials[7],1);
  f.setLit(false);assert.equal(f.context.useLocalFestivalIncense(),false);assert.equal(f.account().materials[7],1);
});
test("new cosmetic storage stays standalone and backup counts union without duplicates",()=>{
  const f=fixture({standalone:false});f.context.openLocalFestivalBalls(0,1);assert.deepEqual(f.owned(),[5364]);
  const data={"ro-survivors.characters.v1":[],"ro-survivors.account.v1":{standaloneFestivalCosmetics:[5312,5364]},"ro-survivors.cosmetics.v1":{owned:[5364],worn:{}}};
  const save={format:"ro-survivors-save",version:1,exportedAt:new Date().toISOString(),data};
  const rules={maxCharacters:10,isJob:()=>true,isStage:()=>true};
  assert.equal(describeStandaloneSave(readSave(JSON.stringify(save),rules).data).cosmetics,2);
  for(const invalid of [[5312,5312],[-1],["5312"],[1.5]]){data["ro-survivors.account.v1"].standaloneFestivalCosmetics=invalid;assert.throws(()=>readSave(JSON.stringify(save),rules),/Invalid inventory/)}
});

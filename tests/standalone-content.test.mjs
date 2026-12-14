import test from "node:test";
import assert from "node:assert/strict";
import {readSave, describeStandaloneSave, replaceStandaloneProgress} from "../ro-survivors-frontend-2026-12-02/save-transfer.js";
import {
  createStandaloneCollectionStore, showStandaloneCollection,
  STANDALONE_GEAR_IDS, STANDALONE_CARD_IDS, createStandaloneArenaMailbox,
  createStandalonePresetStore, validStandalonePresets,
  getStandaloneStageRecord, recordStandaloneStageRun, listStandaloneStageRecords, persistStandaloneSettlement,
  STANDALONE_STAGE_ENCOUNTERS, standaloneWavePool, spawnStandaloneStageEncounter,
  snapshotStandaloneEncounter, restoreStandaloneEncounter,
} from "../ro-survivors-frontend-2026-12-02/standalone-content.js";

test("local encounter windows use native wave pools and recurring elite spawns only in standalone play", () => {
  for(const [stageId, windows] of Object.entries(STANDALONE_STAGE_ENCOUNTERS)){
    const announcements=[], spawns=[];
    const game={stageId,script:{throne:stageId==="goblin_throne"},mixPool:["late_enemy"],closeAt:-1,lullUntil:0,
      events:{onAnnounce:name=>announcements.push(name)},spawnEnemy(...args){spawns.push(args);return {}; }};
    for(const cue of windows){
      const wave={pool:[cue.leader]};
      game.waveTime=game.time=cue.from-1;
      assert.equal(spawnStandaloneStageEncounter(game,wave,2,true),false);
      assert.equal(standaloneWavePool(game,wave,true),wave.pool);
      assert.equal(standaloneWavePool(game,wave,false),game.mixPool);
      game.waveTime=game.time=cue.from;
      assert.equal(spawnStandaloneStageEncounter(game,wave,2,false),false);
      assert.equal(spawnStandaloneStageEncounter(game,{pool:[]},2,true),false);
      for(const flag of ["bossArena","spawnHold","isStory","coop"]){
        game[flag]=true;
        assert.equal(spawnStandaloneStageEncounter(game,wave,2,true),false);
        game[flag]=false;
      }
      const spawn=game.spawnEnemy;
      game.spawnEnemy=()=>null;
      assert.equal(spawnStandaloneStageEncounter(game,wave,2,true),false);
      game.spawnEnemy=spawn;
      assert.equal(spawnStandaloneStageEncounter(game,wave,2,true),true);
      assert.equal(spawnStandaloneStageEncounter(game,wave,2,true),false);
      game.waveTime=game.time=cue.from+12;
      assert.equal(spawnStandaloneStageEncounter(game,wave,2,true),true);
      game.waveTime=game.time=cue.to;
      assert.equal(spawnStandaloneStageEncounter(game,wave,2,true),false);
      assert.deepEqual(spawns.at(-1),[cue.leader,2,true,undefined,true]);
    }
    assert.equal(announcements.length,windows.length);
    assert.equal(spawns.length,windows.length*2);
  }
});

test("reinforcement checkpoints preserve the window cooldown and reject invalid or unrelated saves", () => {
  const cue = STANDALONE_STAGE_ENCOUNTERS.prontera[0];
  let announcements = 0, spawns = 0;
  const make = () => ({
    stageId:"prontera", script:{}, closeAt:-1, lullUntil:0, waveTime:cue.from+9, time:cue.from+9,
    events:{onAnnounce:()=>{announcements++;}},
    spawnEnemy:()=>{spawns++;return {};},
  });
  const wave={pool:[cue.leader]};
  const original=make();
  assert.equal(spawnStandaloneStageEncounter(original,wave,1,true),true);
  const saved=snapshotStandaloneEncounter(original,true);
  assert.deepEqual(saved,{standaloneEncounter:{from:cue.from,lastAt:cue.from+9}});
  const resumed=make();
  assert.equal(restoreStandaloneEncounter(resumed,saved,true),true);
  assert.equal(spawnStandaloneStageEncounter(resumed,wave,1,true),false);
  assert.equal(announcements,1);
  resumed.waveTime=resumed.time=cue.from+20;
  assert.equal(spawnStandaloneStageEncounter(resumed,wave,1,true),false);
  resumed.waveTime=resumed.time=cue.from+21;
  assert.equal(spawnStandaloneStageEncounter(resumed,wave,1,true),true);
  assert.equal(spawns,2);
  assert.equal(announcements,1);
  assert.deepEqual(snapshotStandaloneEncounter({...original,isStory:true},true),{});
  assert.deepEqual(snapshotStandaloneEncounter(original,false),{});
  assert.equal(restoreStandaloneEncounter(make(),saved,false),false);
  assert.equal(restoreStandaloneEncounter({...make(),isStory:true},saved,true),false);
  assert.equal(restoreStandaloneEncounter(make(),{},true),false);
  assert.equal(restoreStandaloneEncounter(make(),{standaloneEncounter:{from:cue.from,lastAt:cue.from+30}},true),false);
  assert.equal(restoreStandaloneEncounter({...make(),waveTime:cue.to},saved,true),false);
  const pending=make();
  pending.localEncounterKey=cue.from;
  pending.localEncounterLastAt=-Infinity;
  assert.deepEqual(snapshotStandaloneEncounter(pending,true),{standaloneEncounter:{from:cue.from,lastAt:null}});
  const pendingResume=make();
  assert.equal(restoreStandaloneEncounter(pendingResume,snapshotStandaloneEncounter(pending,true),true),true);
  assert.equal(pendingResume.localEncounterLastAt,-Infinity);
});

test("Pyramid ordinary spawns respect their configured wave pool only in standalone", () => {
  const wave={pool:["mummy"]};
  const game={stageId:"pyramid",script:{},mixPool:["mummy","matyr","mimic"]};
  assert.equal(standaloneWavePool(game,wave,true),wave.pool);
  assert.equal(standaloneWavePool(game,wave,false),game.mixPool);
  assert.equal(standaloneWavePool({...game,coop:{}},wave,true),game.mixPool);
  assert.equal(standaloneWavePool({...game,isStory:true},wave,true),game.mixPool);
});

test("settlement writes restore the exact earlier values if any write or checkpoint removal fails", () => {
  const entries=[
    {key:"account",value:"new account"},{key:"characters",value:"new characters"},
    {key:"achievements",value:"new achievements"},{key:"pets",value:"new pets"},
    {key:"run",value:null},
  ];
  const old=new Map([["account","old account"],["characters","old characters"],["run","old run"]]);
  for(const failure of entries.map(row=>row.key)){
    const data=new Map(old);
    let blocked=true;
    const store={
      getItem:key=>data.get(key)??null,
      setItem(key,value){if(blocked&&key===failure)throw Error("quota");data.set(key,value)},
      removeItem(key){if(blocked&&key===failure)throw Error("quota");data.delete(key)},
    };
    assert.throws(()=>persistStandaloneSettlement(store,entries),error=>error.rollbackFailed===false);
    assert.deepEqual(data,old);
    blocked=false;
    persistStandaloneSettlement(store,entries);
    for(const row of entries)assert.equal(store.getItem(row.key),row.value);
  }
});
test("settlement refuses to report a recoverable failure when rollback itself fails", () => {
  const data=new Map([["account","old account"],["characters","old characters"]]);
  const storage={getItem:key=>data.get(key)??null,setItem(key,value){
    if(key==="characters"||value==="old account")throw Error("quota");
    data.set(key,value);
  },removeItem:key=>data.delete(key)};
  assert.throws(()=>persistStandaloneSettlement(storage,[{key:"account",value:"new account"},{key:"characters",value:"new chars"}]),error=>error.rollbackFailed===true);
});
test("save import updates every progression key and leaves unrelated storage untouched", () => {
  const previous = new Map([["account", '{"old":true}'], ["characters", '[1]'], ["run", '{"active":true}']]);
  const state = new Map([...previous, ["settings", "keep"]]);
  const storage = {
    getItem: key => state.get(key) ?? null,
    setItem: (key, value) => state.set(key, value),
    removeItem: key => state.delete(key),
  };
  replaceStandaloneProgress(storage, previous, { account: { new: true }, characters: [2], next: { v: 1 } });
  assert.deepEqual(state, new Map([
    ["settings", "keep"], ["account", '{"new":true}'], ["characters", "[2]"], ["next", '{"v":1}'],
  ]));
});

test("save import rolls back quota failures and rejected no-op writes without losing old progress", () => {
  const previous = new Map([["account", '{"old":true}'], ["characters", '[1]'], ["run", '{"active":true}']]);
  const data = { account: { new: true }, characters: [2], next: { v: 1 } };
  for (const [operation, key] of [["remove", "run"], ["set", "characters"],
      ["silent-remove", "account"], ["silent-set", "next"]]) {
    const state = new Map(previous);
    const storage = {
      getItem: k => state.get(k) ?? null,
      setItem(k, v) {
        if (operation === "set" && k === key && v === "[2]") throw Error("quota");
        if (operation === "silent-set" && k === key) return;
        state.set(k, v);
      },
      removeItem(k) {
        if (operation === "remove" && k === key) throw Error("quota");
        if (operation === "silent-remove" && k === key) return;
        state.delete(k);
      },
    };
    assert.throws(() => replaceStandaloneProgress(storage, previous, data),
      error => error.rollbackFailed === false, operation);
    assert.deepEqual(state, previous, operation);
  }
});

test("save import explicitly flags storage that cannot be rolled back", () => {
  const previous = new Map([["account", '{"old":true}'], ["characters", "[1]"]]);
  const state = new Map(previous);
  const storage = {
    getItem: key => state.get(key) ?? null,
    setItem(key, value) {
      if (key === "characters" && value === "[2]") throw Error("quota");
      if (key === "account" && value === '{"old":true}') throw Error("rollback quota");
      state.set(key, value);
    },
    removeItem: key => state.delete(key),
  };
  assert.throws(() => replaceStandaloneProgress(storage, previous, {account:{new:true},characters:[2]}),
    error => error.rollbackFailed === true);
  assert.notDeepEqual(state, previous);
});

test("local stage records start at the first settlement and separate stages and characters", () => {
  const character={id:"hero",record:{runs:100,totalKills:900}};
  const result={stage:"prontera",time:91.7,level:5,kills:12,win:false};
  assert.equal(getStandaloneStageRecord(character,"prontera"),null);
  assert.equal(recordStandaloneStageRun(character,result).bestTime,91);
  recordStandaloneStageRun(character,{...result,time:60,level:7,kills:20,win:true});
  recordStandaloneStageRun(character,{...result,stage:"sunken_story"});
  assert.deepEqual(getStandaloneStageRecord(JSON.parse(JSON.stringify(character)),"prontera"),
    {runs:2,wins:1,bestTime:91,bestKills:20,bestLevel:7,totalTime:151,totalKills:32});
  assert.equal(getStandaloneStageRecord(character,"sunken_story").runs,1);
  assert.equal(getStandaloneStageRecord({id:"other",record:{}},"prontera"),null);
  assert.equal(character.record.runs,100);
});
test("local stage records ignore skipped, developer and malformed settlements", () => {
  const result={stage:"prontera",time:9,level:2,kills:3,win:true};
  const character={id:"hero",record:{}};
  for(const change of [{skipped:true},{stage:"__proto__"},{stage:"constructor"},{time:NaN},{time:-1},{kills:-1},{level:0},{win:1}])
    assert.equal(recordStandaloneStageRun(character,{...result,...change}),null);
  assert.equal(recordStandaloneStageRun({...character,dev:true},result),null);
  assert.equal(recordStandaloneStageRun({...character,id:"dev"},result),null);
  assert.deepEqual(character.record,{});
  character.record.standaloneStages={prontera:{runs:2,wins:3}};
  assert.equal(getStandaloneStageRecord(character,"prontera"),null);
  assert.equal(recordStandaloneStageRun(character,result).runs,1);
});
test("local character comparison uses only recorded stages, excludes developer and sorts by best kills", () => {
  const a={id:"a",name:"Alpha",record:{}}, b={id:"b",name:"Beta",record:{}};
  const legacy={id:"c",name:"Legacy",record:{runs:50}};
  const result={stage:"prontera",time:80,level:5,kills:20,win:false};
  recordStandaloneStageRun(a,result);
  recordStandaloneStageRun(b,{...result,kills:30,win:true});
  recordStandaloneStageRun(a,{...result,stage:"sunken_story",kills:99});
  const dev={...b,id:"dev"}, malformed={id:"bad",name:"Bad",record:{standaloneStages:{prontera:{runs:1}}}};
  const before=JSON.stringify([a,b,legacy]);
  assert.deepEqual(listStandaloneStageRecords([a,b,legacy,dev,malformed],"prontera").map(r=>[r.id,r.bestKills,r.wins]),[["b",30,1],["a",20,0]]);
  assert.deepEqual(listStandaloneStageRecords([a,b,legacy],"sunken_story").map(r=>r.id),["a"]);
  assert.deepEqual(listStandaloneStageRecords([legacy],"prontera"),[]);
  assert.equal(JSON.stringify([a,b,legacy]),before);
});
test("save transfer preserves stage records, accepts legacy saves and rejects malformed records", () => {
  const key="ro-survivors.characters.v1";
  const rules={maxCharacters:5,isJob:job=>job==="swordsman",isStage:()=>true};
  const hero={id:"hero",name:"Hero",job:"swordsman",slot:0,look:{gender:"m",hair:1,hairColor:0,cloth:0},record:{}};
  const legacy={...hero,id:"legacy",slot:1,record:{}};
  recordStandaloneStageRun(hero,{stage:"prontera",time:91.7,level:5,kills:12,win:false});
  recordStandaloneStageRun(hero,{stage:"sunken_story",time:60,level:7,kills:20,win:true});
  const save={format:"ro-survivors-save",version:1,exportedAt:"2026-12-08T00:00:00Z",data:{[key]:[hero,legacy]}};
  const parsed=readSave(JSON.stringify(save),rules);
  assert.deepEqual(parsed.data[key],save.data[key]);
  assert.equal(describeStandaloneSave(parsed.data).recordedStages,2);
  assert.equal(describeStandaloneSave({[key]:[legacy]}).recordedStages,0);
  const row=hero.record.standaloneStages.prontera;
  for(const invalid of [null,[],{constructor:row},{"bad id":row},{prontera:{...row,wins:2}},{prontera:{...row,totalKills:0}},{prontera:{...row,bestTime:-1}},{prontera:{...row,runs:0}}]){
    const corrupt=structuredClone(save);
    corrupt.data[key][0].record.standaloneStages=invalid;
    assert.throws(()=>readSave(JSON.stringify(corrupt),rules),/Invalid characters|Invalid save key/);
  }
});

test("Ms008 local prize requires the whole arena and remains once per account", () => {
  let account = { cards: { 4001: 2 }, inventory: [], kafra: 50, unlocks: ["ninja"] };
  const adapters = { getStash: () => account, saveStash: next => { account = structuredClone(next); }, now: () => 123456 };
  const mailbox = createStandaloneArenaMailbox(adapters);
  const full = { stageId: "mvp_arena", elapsed: 60, kills: { eclipse: 1, toad: 1 },
    bosses: [{ id: "eclipse", t: 60 }, { id: "toad", t: 60 }], character: { id: "hero" }, won: true };
  for (const change of [{ stageId: "prontera" }, { elapsed: 59 }, { won: false },
    { kills: { eclipse: 1 } }, { kills: { eclipse: 1, toad: -1 } }, { character: { id: "dev" } }]) {
    assert.equal(mailbox.award({ ...full, ...change }), null);
  }
  assert.deepEqual(mailbox.list(), { mail: [], unread: 0, pending: 0 });
  assert.equal(mailbox.award(full), "sent");
  assert.equal(mailbox.award(full), "had");
  assert.equal(mailbox.list().pending, 1);
  assert.deepEqual(mailbox.list().mail[0].attach, { cards: { 94147: 1 }, bound: true });
  assert.throws(() => mailbox.delete(1));
  const restarted = createStandaloneArenaMailbox(adapters);
  restarted.read();
  assert.equal(restarted.list().unread, 0);
  restarted.claim(1);
  assert.deepEqual(account.cards, { 4001: 2, 94147: 1 });
  assert.deepEqual(account.unlocks, ["ninja"]);
  assert.equal(account.kafra, 50);
  assert.throws(() => restarted.claim(1));
  assert.equal(restarted.list().pending, 0);
  assert.deepEqual(restarted.delete(1), { mail: [], unread: 0, pending: 0 });
  delete account.cards[94147];
  assert.equal(restarted.award(full), "had");
  assert.equal(restarted.list().pending, 0);
});

test("an imported prize card or socketed bound prize cannot be duplicated", () => {
  for (const existing of [{ cards: { 94147: 1 }, inventory: [] }, { cards: {}, inventory: [{ cards: [94148] }] }]) {
    let account = structuredClone(existing);
    const box = createStandaloneArenaMailbox({ getStash: () => account, saveStash: next => { account = next; } });
    assert.equal(box.award({ stageId: "mvp_arena", elapsed: 60, kills: { eclipse: 1 },
      bosses: [{ id: "eclipse", t: 60 }], character: { id: "hero" }, won: true }), "had");
    assert.equal(box.list().pending, 0);
    assert.deepEqual(account.cards, existing.cards);
    assert.equal(account.standaloneArenaMail.claimed, true);
  }
});

test("standalone presets persist independently for each character, preserving account state", () => {
  let account = {kafra: 100, cards: {4001: 1}, standaloneArenaMail: {at:1, read:false, claimed:false, deleted:false}};
  const characters = new Set(["hero", "other"]);
  const adapters = {getStash:()=>account, saveStash:next=>{account=structuredClone(next);}, getCharacter:id=>characters.has(id), now:()=>123};
  const store = createStandalonePresetStore(adapters);
  const data = {v:1, j:"knight", s:[1,2,3,4,5,6], t:{"knight.0":1}, e:{weapon:["uid",1101]}, c:{uid:[4001,null]}, d:0, p:"poring"};
  assert.deepEqual(store.list("hero"), []);
  for (const slot of [0,1,2]) store.save("hero",slot,data);
  store.save("other",0,{...data,p:"lunatic"});
  assert.equal(store.rename("hero",1,"  戰鬥配置  "),"戰鬥配置");
  store.save("hero",1,{...data,d:2});
  const reopened = createStandalonePresetStore(adapters);
  assert.equal(reopened.list("hero")[1].name,"戰鬥配置");
  assert.equal(reopened.list("hero")[1].data.d,2);
  assert.equal(reopened.list("other")[0].data.p,"lunatic");
  assert.equal(validStandalonePresets(account.standalonePresets),true);
  assert.equal(validStandalonePresets({hero:[{slot:3,at:0,data}]}),false);
  assert.throws(()=>store.save("hero",3,data));
  assert.throws(()=>store.save("missing",0,data));
  assert.throws(()=>store.save("hero",0,{...data,s:[]}));
  assert.throws(()=>store.rename("hero",0,"x".repeat(21)));
  assert.equal(reopened.rename("hero",1," "),null);
  reopened.save("hero",0,null);
  assert.deepEqual(reopened.list("hero").map(row=>row.slot),[1,2]);
  characters.delete("hero"); reopened.forget("hero");
  assert.equal(Object.hasOwn(account.standalonePresets,"hero"),false);
  assert.equal(account.kafra,100);
  assert.deepEqual(account.cards,{4001:1});
  assert.equal(account.standaloneArenaMail.claimed,false);
});

const bonus = { apply(stats, multiplier) { stats.armor += multiplier; }, text() { return "+1 armor"; } };

function fixture(overrides = {}, initial = {}) {
  let account = {
    kafra: 10_000, inventory: [{ uid: "existing", itemId: 2301, cards: [], jewels: ["g.str.4"] }],
    cards: { 4003: 2, 4001: 1 }, materials: { 1010: 3 }, jewels: { "g.str.4": 1 }, dust: 50,
    ...initial,
  };
  const hero = { id: "hero", job: "swordsman", look: { gender: "m", cloth: 0 }, equipped: { armor: "existing" } };
  let current = hero, standalone = true, commits = 0, serial = 0;
  const pets = { poring: { intimacy: 999 } }, dyes = new Set(["Blood Savage"]);
  const gearDefinitions = Object.fromEntries(STANDALONE_GEAR_IDS.map((id) => [id,
    { id, slot: "armor", bonuses: [bonus] }]));
  gearDefinitions[1913] = { id: 1913, slot: "weapon", wtype: "악기", gender: "m", bonuses: [bonus] };
  gearDefinitions[1801] = { id: 1801, slot: "weapon", jobs: ["taekwon","star_gladiator"], wtype: "knuckle", starter: true, bonuses: [] };
  const cardDefinitions = Object.fromEntries(STANDALONE_CARD_IDS.map((id) => [id, { id, bonuses: [bonus] }]));
  const adapters = {
    isStandalone: () => standalone,
    getCharacter: (id) => id === "hero" ? current : null,
    getStash: () => account,
    saveStash: (next) => { account = next; commits++; },
    gearDefinitions, cardDefinitions,
    canEquip: (character, definition) => definition.id !== 1801 || ["taekwon", "star_gladiator", "soul_linker"].includes(character.job),
    cardSlots: (_id, quality) => { assert.equal(quality, 0); return 2; },
    makeItem: (id, slots) => ({ uid: `new-${++serial}`, itemId: id, cards: Array(slots).fill(null) }),
    gearSellPrice: () => 20,
    cardSellPrice: () => 150,
    ...overrides,
  };
  return {
    store: createStandaloneCollectionStore(adapters), adapters, hero, pets, dyes,
    read: () => account, replace: (next) => { account = next; }, commits: () => commits,
    setCharacter: (next) => { current = next; }, setStandalone: (next) => { standalone = next; },
  };
}
const fails = (fn, code) => assert.throws(fn, (error) => error.code === code);

test("only the reviewed gear and five cards are offered, without pet or dye claim APIs", () => {
  assert.equal(STANDALONE_GEAR_IDS.length, 76);
  assert.equal(new Set(STANDALONE_GEAR_IDS).size, 76);
  for (const id of [1118,1209,1213,1352,1409,1461,1506,2227,2506,2623,2625,5167,13435]) assert.ok(STANDALONE_GEAR_IDS.includes(id));
  for (const id of [2626,2715,1166,2986]) assert.ok(!STANDALONE_GEAR_IDS.includes(id));
  assert.deepEqual(STANDALONE_CARD_IDS, [4003, 4007, 4085, 4143, 4144]);
  const f = fixture();
  fails(() => f.store.buyGear("hero", 1801), "invalid");
  for (const id of [1413, 1530, 2357, 2410, 2629, 2630, 7619, 7620, 1101, "5038", NaN]) {
    fails(() => f.store.buyGear("hero", id), "invalid");
  }
  for (const id of [4147, 4001, "4003", -1]) fails(() => f.store.buyCard("hero", id), "invalid");
  assert.equal(typeof f.store.claimPet, "undefined");
  assert.equal(typeof f.store.claimDye, "undefined");
  assert.equal("pet" in f.store.catalog("hero"), false);
  assert.equal("dyes" in f.store.catalog("hero"), false);
  assert.deepEqual(Object.keys(f.store).sort(), ["buyCard", "buyGear", "buyMissing", "catalog"]);
  assert.equal(f.commits(), 0);
});

test("native starter Waghnak is not a paid shop item, including for kick classes", () => {
  const f = fixture();
  const before = structuredClone(f.read());
  for (const job of ["swordsman","taekwon","star_gladiator"]) {
    f.setCharacter({ ...f.hero, job });
    assert.ok(!f.store.catalog("hero").gear.some(row => row.id === 1801));
    fails(() => f.store.buyGear("hero", 1801), "invalid");
  }
  assert.equal(f.commits(), 0);
  assert.deepEqual(f.read(), before);
  assert.ok(f.store.catalog("hero").gear.some(row => row.id === 1805));
  assert.equal(f.store.buyGear("hero", 1805).item.itemId, 1805);
});

test("gear purchase makes one immutable fresh commit at 5x sale price, with no equip change", () => {
  const f = fixture();
  const original = f.read(), before = structuredClone(original), look = structuredClone(f.hero);
  const result = f.store.buyGear("hero", 5038);
  assert.equal(result.price, 100);
  assert.equal(f.read().kafra, 9900);
  assert.deepEqual(result.item, {
    itemId: 5038, quality: 0, tier: 1, affixes: [], cards: [null, null], uid: "new-1", isNew: true,
  });
  assert.deepEqual(f.read().inventory, [...before.inventory, result.item]);
  for (const key of ["cards", "materials", "jewels", "dust"]) assert.deepEqual(f.read()[key], before[key]);
  assert.deepEqual(original, before);
  assert.deepEqual(f.hero, look);
  assert.equal(f.commits(), 1);
});

test("card purchase charges 2x its sale price and preserves gear, sockets and unrelated keys", () => {
  const f = fixture(), original = f.read(), before = structuredClone(original);
  assert.equal(f.store.buyCard("hero", 4003).price, 300);
  assert.equal(f.read().kafra, 9700);
  assert.deepEqual(f.read().cards, { 4003: 3, 4001: 1 });
  assert.deepEqual(f.read().inventory, before.inventory);
  assert.deepEqual(f.read().jewels, before.jewels);
  assert.deepEqual(f.read().materials, before.materials);
  assert.deepEqual(original, before);
  assert.equal(f.commits(), 1);
});

test("batch card purchases charge the full amount and commit once without changing fitted cards", () => {
  const f = fixture(), original = structuredClone(f.read());
  assert.deepEqual(f.store.buyCard("hero",4003,5),{kind:"card",id:4003,price:1500,quantity:5});
  assert.equal(f.read().kafra,8500);
  assert.equal(f.read().cards[4003],7);
  assert.deepEqual(f.read().inventory,original.inventory);
  assert.deepEqual(f.read().jewels,original.jewels);
  assert.equal(f.commits(),1);
});

test("invalid, insufficient and overflowing card batches never partly commit", () => {
  const f = fixture(), before = structuredClone(f.read());
  for(const count of [0,-1,1.5,101,NaN,"5"]) fails(()=>f.store.buyCard("hero",4003,count),"invalid");
  fails(()=>f.store.buyCard("hero",4003,100),"funds");
  assert.deepEqual(f.read(),before);
  assert.equal(f.commits(),0);
  f.replace({...f.read(),cards:{4003:Number.MAX_SAFE_INTEGER-1}});
  fails(()=>f.store.buyCard("hero",4003,2),"overflow");
  assert.equal(f.commits(),0);
});

test("missing collection purchases commit once and never duplicate owned or fitted items", () => {
  const f=fixture({}, {inventory:[{uid:"existing",itemId:2301,cards:[4143]}]});
  assert.deepEqual(f.store.buyMissing("hero","gear",[5038,1118],200),{kind:"gear",quantity:2,price:200});
  assert.deepEqual(f.read().inventory.slice(1).map(item=>item.itemId),[5038,1118]);
  fails(()=>f.store.buyMissing("hero","gear",[5038],100),"changed");
  fails(()=>f.store.buyMissing("hero","card",[4003],300),"changed");
  fails(()=>f.store.buyMissing("hero","card",[4143],300),"changed");
  assert.deepEqual(f.store.buyMissing("hero","card",[4007,4085],600),{kind:"card",quantity:2,price:600});
  assert.equal(f.read().kafra,9200);
  assert.equal(f.read().cards[4007],1);
  assert.equal(f.read().cards[4085],1);
  assert.equal(f.commits(),2);
});

test("missing collection batch rejects stale totals, duplicates, insufficient funds and duplicate UIDs without partial writes", () => {
  const f=fixture(), before=structuredClone(f.read());
  fails(()=>f.store.buyMissing("hero","gear",[5038,1118],100),"changed");
  fails(()=>f.store.buyMissing("hero","gear",[5038,5038],200),"invalid");
  fails(()=>f.store.buyMissing("hero","gear",[5038,1101],200),"invalid");
  assert.deepEqual(f.read(),before);
  f.replace({...before,kafra:100});
  fails(()=>f.store.buyMissing("hero","gear",[5038,1118],200),"funds");
  assert.equal(f.commits(),0);
  const collision=fixture({makeItem:()=>({uid:"same"})});
  const original=structuredClone(collision.read());
  fails(()=>collision.store.buyMissing("hero","gear",[5038,1118],200),"invalid");
  assert.deepEqual(collision.read(),original);
  assert.equal(collision.commits(),0);
});

test("missing-item confirmation detects individual price changes even when the total stays the same", () => {
  const sells = new Map([[5038,20],[1118,20]]);
  const f = fixture({gearSellPrice:item=>sells.get(item.itemId)??20});
  const initial = structuredClone(f.read());
  sells.set(5038,18);
  sells.set(1118,22);
  fails(()=>f.store.buyMissing("hero","gear",[5038,1118],200,[100,100]),"changed");
  fails(()=>f.store.buyMissing("hero","gear",[5038,1118],200,[90]),"invalid");
  assert.deepEqual(f.read(),initial);
  assert.equal(f.commits(),0);
  assert.deepEqual(f.store.buyMissing("hero","gear",[5038,1118],200,[90,110]),
    {kind:"gear",quantity:2,price:200});
  assert.equal(f.commits(),1);
});

test("both paid categories have a 60 point floor", () => {
  const f = fixture({ gearSellPrice: () => 0, cardSellPrice: () => 1 });
  assert.equal(f.store.buyGear("hero", 5038).price, 60);
  assert.equal(f.store.buyCard("hero", 4003).price, 60);
  assert.equal(f.read().kafra, 9880);
});

test("browsing grants nothing, and purchases reread the wallet rather than trusting a displayed offer", () => {
  const f = fixture();
  assert.equal(f.store.catalog("hero").gear.length, 76);
  assert.equal(f.commits(), 0);
  f.replace({ ...f.read(), kafra: 99, cards: { 4003: 20 } });
  fails(() => f.store.buyGear("hero", 5038), "funds");
  assert.equal(f.commits(), 0);
  f.replace({ ...f.read(), kafra: 400 });
  f.store.buyCard("hero", 4003);
  assert.equal(f.read().cards[4003], 21);
  assert.equal(f.read().kafra, 100);
});

test("mode, character and equip restrictions are checked again when buying", () => {
  const f = fixture();
  f.store.catalog("hero");
  f.setStandalone(false);
  for (const action of [() => f.store.buyGear("hero", 5038), () => f.store.buyCard("hero", 4003)]) {
    fails(action, "standalone");
  }
  f.setStandalone(true);
  fails(() => f.store.buyGear("missing", 5038), "character");
  f.setCharacter({ ...f.hero, id: "other" });
  fails(() => f.store.buyCard("hero", 4003), "character");
  f.setCharacter({ ...f.hero, look: { gender: "f" } });
  assert(!f.store.catalog("hero").gear.some((offer) => offer.id === 1913));
  fails(() => f.store.buyGear("hero", 1913), "unavailable");
  const noEquip = fixture({ canEquip: () => false });
  assert.deepEqual(noEquip.store.catalog("hero").gear, []);
  fails(() => noEquip.store.buyGear("hero", 5038), "unavailable");
  assert.equal(f.commits(), 0);
});

test("incomplete registry entries cannot be purchased or offered", () => {
  const f = fixture();
  delete f.adapters.gearDefinitions[5038];
  f.adapters.gearDefinitions[1913] = { slot: "weapon", bonuses: [bonus] };
  f.adapters.cardDefinitions[4144] = { bonuses: [{ text: () => "missing apply" }] };
  fails(() => f.store.buyGear("hero", 5038), "unavailable");
  fails(() => f.store.buyGear("hero", 1913), "unavailable");
  fails(() => f.store.buyCard("hero", 4144), "unavailable");
  const catalog = f.store.catalog("hero");
  assert(!catalog.gear.some((offer) => [5038, 1913].includes(offer.id)));
  assert(!catalog.cards.some((offer) => offer.id === 4144));
});

test("unsafe balances, prices, quantities and malformed item factories never save", () => {
  for (const kafra of [NaN, Infinity, -1, 1.2, Number.MAX_SAFE_INTEGER + 1]) {
    const f = fixture({}, { kafra });
    fails(() => f.store.buyGear("hero", 5038), "invalid");
    assert.equal(f.commits(), 0);
  }
  for (const sell of [-1, NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER]) {
    const f = fixture({ gearSellPrice: () => sell, cardSellPrice: () => sell });
    fails(() => f.store.buyGear("hero", 5038), "overflow");
    fails(() => f.store.buyCard("hero", 4003), "overflow");
    assert.equal(f.commits(), 0);
  }
  for (const count of [-1, 1.5, Number.MAX_SAFE_INTEGER]) {
    const f = fixture({}, { cards: { 4003: count } });
    fails(() => f.store.buyCard("hero", 4003), "overflow");
    assert.equal(f.commits(), 0);
  }
  for (const generated of [null, { uid: "" }, { uid: "existing" }]) {
    const f = fixture({ makeItem: () => generated });
    fails(() => f.store.buyGear("hero", 5038), "invalid");
    assert.equal(f.commits(), 0);
  }
  const badSlots = fixture({ cardSlots: () => 100 });
  fails(() => badSlots.store.buyGear("hero", 5038), "invalid");
});

test("item factory cannot sneak high quality, affixes, ownership or fitted cards into a purchase", () => {
  const f = fixture({ makeItem: () => ({ uid: "forged", quality: 5, tier: 3, cards: [4144],
    owner: "other", jewels: ["g.str.4"], affixes: [{ stat: "str", value: 999 }] }) });
  const { item } = f.store.buyGear("hero", 5038);
  assert.deepEqual(item, { uid: "forged", itemId: 5038, quality: 0, tier: 1,
    affixes: [], cards: [null, null], isNew: true });
});

test("reentrant callbacks cannot start a second transaction", () => {
  let store, writes = 0;
  const f = fixture({ saveStash: () => {
    writes++;
    fails(() => store.buyCard("hero", 4003), "busy");
    fails(() => store.buyGear("hero", 5038), "busy");
  } });
  store = f.store;
  store.buyGear("hero", 5038);
  assert.equal(writes, 1);
});

test("a failed save leaves its input unchanged and releases the reentrancy lock", () => {
  let failSave = true;
  const f = fixture({ saveStash: () => { if (failSave) throw new Error("disk full"); } });
  const before = structuredClone(f.read());
  assert.throws(() => f.store.buyCard("hero", 4003), /disk full/);
  assert.deepEqual(f.read(), before);
  failSave = false;
  assert.doesNotThrow(() => f.store.buyCard("hero", 4003));
});

test("shop browsing and purchases preserve previously owned dyes, pets and the character look", () => {
  const f = fixture({}, { dyes: ["Bronze Sentry", "Black Guard", "Shadow"] });
  const before = structuredClone(f.read()), hero = structuredClone(f.hero);
  f.pets.dark_snake_lord = { intimacy: 910, at: 1, name: "Existing snake pet" };
  const petsBefore = structuredClone(f.pets);
  const dyesBefore = [...f.dyes];
  f.store.catalog("hero");
  assert.equal(f.commits(), 0);
  f.store.buyGear("hero", 5038);
  f.store.buyCard("hero", 4003);
  assert.deepEqual([...f.dyes], dyesBefore);
  assert.deepEqual(f.read().dyes, before.dyes);
  assert.deepEqual(f.pets, petsBefore);
  assert.deepEqual(f.hero, hero);
  assert.equal(f.read().kafra, before.kafra - 400);
  assert.equal(f.commits(), 2);
});

test("synchronous adapter contract rejects async item factories", () => {
  const f = fixture({ makeItem: async () => ({ uid: "async" }) });
  fails(() => f.store.buyGear("hero", 5038), "invalid");
  assert.equal(f.commits(), 0);
});

function dialogFixture(f, presentation = {}) {
  let latest, categories = [], purchases = [], rows = [], input, sorter, count, empty, batch, removed = 0, renders = 0;
  const wrapper = { scrollTop: 0, remove() { removed++; } };
  const root = {
    querySelectorAll: (selector) => selector === "[data-sc-category]" ? categories
      : selector === "[data-sc-buy]" ? purchases : selector === "[data-sc-entry]" ? rows : [],
    querySelector: (selector) => ({".standalone-collection": wrapper, "[data-sc-search]": input,
      "[data-sc-sort]": sorter, "[data-sc-count]": count, "[data-sc-empty]": empty, "[data-sc-batch]": batch})[selector],
  };
  let backs = 0;
  const view = showStandaloneCollection({
    characterId: "hero", onBack: () => { backs++; }, ...f.adapters,
    translate: (...args) => { assert.equal(args.length, 5); return args[2]; },
    itemName: (id) => id === 5038 ? '<img src=x onerror="bad()">' : `Item ${id}`,
    cardName: (id) => `Card <${id}>`, itemIcon: () => 'x" onerror="bad()',
    cardIcon: () => "card.png", getDialogRoot: () => root,
    showDialog: (title, html, options) => {
      latest = { title, html, options };
      categories = [...html.matchAll(/data-sc-category="([^"]+)"/g)]
        .map((match) => ({ dataset: { scCategory: match[1] } }));
      purchases = [...html.matchAll(/data-sc-buy="([^"]+)"/g)]
        .map((match) => ({ dataset: { scBuy: match[1] } }));
      renders++;
      rows = [...html.matchAll(/data-sc-entry="([^"]+)"( hidden)?>/g)]
        .map(match => ({dataset:{scEntry:match[1]},hidden:!!match[2]}));
      input = html.includes("data-sc-search") ? { value: "", selectionStart: 0, focus() {}, setSelectionRange() {},
        addEventListener(name, handler) { this["on" + name] = handler; } } : null;
      sorter = { value: "default", focus() {} };
      batch = html.includes("data-sc-batch") ? {} : null;
      count = { textContent: String(rows.filter(row=>!row.hidden).length) };
      empty = { hidden: rows.some(row=>!row.hidden) };
    },
    ...presentation,
  });
  return { view, latest: () => latest, category: (id) => categories.find((entry) => entry.dataset.scCategory === id),
    purchase: (id) => purchases.find((entry) => entry.dataset.scBuy === String(id)), input: () => input,
    backs: () => backs, removed: () => removed, renders: () => renders,
    rows: () => rows, sorter: () => sorter, count: () => count, empty: () => empty, batch: () => batch };
}

test("batch purchase preview follows search, supports cancel and commits only on confirm", () => {
  const f=fixture(), dialog=dialogFixture(f);
  dialog.input().value="5038";
  dialog.input().oninput();
  dialog.batch().onclick();
  assert.match(dialog.latest().html,/每種購買 1 件/);
  assert.match(dialog.latest().html,/總價: 100/);
  assert.equal(f.commits(),0);
  dialog.latest().options[1].run();
  assert.equal(f.commits(),0);
  dialog.batch().onclick();
  dialog.latest().options[0].run();
  assert.equal(f.commits(),1);
  assert.equal(f.read().inventory.at(-1).itemId,5038);
  dialog.batch().onclick();
  assert.match(dialog.latest().html,/沒有符合條件/);
  assert.equal(f.commits(),1);
});

test("batch purchase previews an affordable subset in current order and never charges skipped items", () => {
  const f=fixture({}, {kafra:150});
  const dialog=dialogFixture(f);
  dialog.batch().onclick();
  assert.match(dialog.latest().html,/預算內部分購買/);
  assert.match(dialog.latest().html,/因點數不足，略過 75 件物品/);
  assert.match(dialog.latest().html,/總價: 100/);
  assert.equal((dialog.latest().html.match(/<li>/g)??[]).length,1);
  assert.equal(f.commits(),0);
  dialog.latest().options[1].run();
  assert.equal(f.commits(),0);
  dialog.batch().onclick();
  dialog.latest().options[0].run();
  assert.equal(f.commits(),1);
  assert.equal(f.read().kafra,50);
  assert.equal(f.read().inventory.length,2);
  assert.equal(f.read().inventory.at(-1).itemId,5038);
});

test("collection contents own their scrolling wrapper and image/text row layouts, and Back cleans up", () => {
  const f = fixture(), dialog = dialogFixture(f);
  assert(dialog.latest().html.startsWith('<div class="standalone-collection">'));
  assert(dialog.latest().html.includes('class="ore-row sc-item-row"'));
  const textOnly = dialogFixture(f, { itemIcon: () => "" });
  assert(textOnly.latest().html.includes('class="ore-row sc-item-row sc-item-row--text"'));
  assert(!textOnly.latest().html.includes("<img"));
  dialog.latest().options[0].run();
  assert.equal(dialog.removed(), 1);
  assert.equal(dialog.backs(), 1);
});

test("existing-dialog UI escapes names, attributes and searches; its purchase and back controls work", () => {
  const f = fixture(), dialog = dialogFixture(f);
  assert.equal(dialog.latest().title, "收藏商店");
  assert.equal(dialog.category("pet"), undefined);
  assert.equal(dialog.category("dye"), undefined);
  assert(!dialog.latest().html.includes("免費領取"));
  assert(!dialog.latest().html.includes("dark_snake_lord"));
  assert(dialog.latest().html.includes("&lt;img src=x onerror=&quot;bad()&quot;&gt;"));
  assert(dialog.latest().html.includes('src="x&quot; onerror=&quot;bad()"'));
  assert(!dialog.latest().html.includes('<img src=x onerror="bad()">'));
  dialog.input().value = "5038";
  dialog.input().selectionStart = 4;
  dialog.input().oninput();
  assert(dialog.purchase(5038));
  assert.equal(dialog.purchase(5038).onclick instanceof Function, true);
  dialog.purchase(5038).onclick();
  assert.equal(f.read().inventory.length, 2);
  assert(dialog.latest().html.includes("已加入收藏。"));
  dialog.category("card").onclick();
  assert(dialog.latest().html.includes("Card &lt;4003&gt;"));
  dialog.purchase(4003).onclick();
  assert.equal(f.read().cards[4003], 3);
  const staleButton = dialog.purchase(4003);
  dialog.latest().options[0].run();
  assert.equal(dialog.backs(), 1);
  const count = f.commits();
  dialog.view.close();
  staleButton.onclick();
  assert.equal(f.commits(), count);
});

test("search retains the input and supports composition, empty results and sorting", () => {
  const f = fixture({gearSellPrice: item => item.itemId});
  const dialog = dialogFixture(f, {itemName: id=>id===5038?"中文頭飾":`Item ${id}`});
  const input = dialog.input(), renders = dialog.renders();
  input.oncompositionstart();
  input.value = "中文";
  input.oninput({isComposing:true});
  assert.equal(dialog.renders(),renders);
  assert.equal(dialog.rows().filter(row=>!row.hidden).length,76);
  input.oncompositionend();
  assert.equal(dialog.input(),input);
  assert.equal(dialog.renders(),renders);
  assert.equal(dialog.count().textContent,"1");
  assert.equal(dialog.rows().filter(row=>!row.hidden)[0].dataset.scEntry,"中文頭飾 5038");
  input.value = "no matching item";
  input.oninput();
  assert.equal(dialog.empty().hidden,false);
  assert.equal(dialog.count().textContent,"0");
  input.value = "";
  input.oninput();
  dialog.sorter().value = "price-asc";
  dialog.sorter().onchange();
  const ids = [...dialog.latest().html.matchAll(/data-sc-buy="(\d+)"/g)].map(match=>Number(match[1]));
  assert.deepEqual(ids,[...ids].sort((a,b)=>a-b));
  dialog.sorter().value = "price-desc";
  dialog.sorter().onchange();
  const desc = [...dialog.latest().html.matchAll(/data-sc-buy="(\d+)"/g)].map(match=>Number(match[1]));
  assert.deepEqual(desc,[...ids].reverse());
  assert.equal(f.commits(),0);
});

test("collection previews use the real offer prototype and escape the supplied descriptions", () => {
  const f = fixture();
  const dialog = dialogFixture(f, {
    gearDetails(item,id) {
      assert.equal(id,"hero");
      assert.equal(item.tier,1);
      assert.equal(item.quality,0);
      assert.deepEqual(item.cards,[null,null]);
      return {score:12,bonuses:["<b>Power</b>"]};
    },
    cardDetails(id,characterId) {
      assert.equal(characterId,"hero");
      assert.ok(STANDALONE_CARD_IDS.includes(id));
      return {score:5,bonuses:["Card effect"]};
    },
  });
  assert.match(dialog.latest().html,/data-sc-score>GS 12/);
  assert.match(dialog.latest().html,/data-sc-bonuses>&lt;b&gt;Power&lt;\/b&gt;/);
  dialog.category("card").onclick();
  assert.match(dialog.latest().html,/data-sc-score>GS 5/);
  assert.match(dialog.latest().html,/data-sc-bonuses>Card effect/);
  assert.equal(f.commits(),0);
});

test("catalog distinguishes gear owned, loose cards and socketed cards without changing inventory", () => {
  const f = fixture({}, {
    inventory: [{uid:"a",itemId:5038,cards:[4003,null]}, {uid:"b",itemId:5038,cards:[4003,4007]}],
    cards: {4003:2},
  });
  const catalog=f.store.catalog("hero");
  assert.equal(catalog.gear.find(x=>x.id===5038).owned,2);
  assert.equal(catalog.gear.find(x=>x.id===5038).slot,"armor");
  assert.equal(catalog.gear.find(x=>x.id===1913).slot,"weapon");
  assert.equal(catalog.cards.find(x=>x.id===4003).owned,2);
  assert.equal(catalog.cards.find(x=>x.id===4003).socketed,2);
  assert.equal(catalog.cards.find(x=>x.id===4007).owned,0);
  assert.equal(catalog.cards.find(x=>x.id===4007).socketed,1);
  assert.equal(f.commits(),0);
});

test("the dialog reports a stale unaffordable offer without modifying the account", () => {
  const f = fixture(), dialog = dialogFixture(f);
  f.replace({ ...f.read(), kafra: 0 });
  dialog.purchase(5038).onclick();
  assert(dialog.latest().html.includes("卡普拉點數不足。"));
  assert.equal(f.commits(), 0);
});

test("wiki section lists collection-only gear, skipping stage drops, with equippable jobs", async () => {
  const { createStandaloneWikiSection } = await import("../ro-survivors-frontend-2026-12-02/standalone-content.js");
  const gearDefinitions = {
    13301: { id: 13301, slot: "weapon", wtype: "수리검", jobs: ["ninja"] },
    1124: { id: 1124, slot: "head_top" },
    2299: { id: 2299, slot: "armor" },
  };
  const section = createStandaloneWikiSection({
    translate: (_es, en) => en,
    gearDefinitions,
    itemName: (id) => `Item <${id}>`,
    itemIcon: (id) => `icon-${id}.png`,
    canEquip: (character, definition) => !definition.jobs || definition.jobs.includes(character.job),
    droppedIds: () => new Set([2299]),
    jobs: () => [{ key: "ninja", name: "Ninja" }, { key: "thief", name: "Thief" }],
    weaponTypeName: (wtype) => (wtype === "수리검" ? "Huuma" : null),
    slotName: (slot) => slot,
    image: (src) => `<img src="${src}">`,
    banner: (title) => `<banner>${title}</banner>`,
    paragraph: (text) => `<p>${text}</p>`,
    box: (title, body) => `<box>${title}${body}</box>`,
  });
  const html = section.render();
  assert.match(html, /Huuma/);
  assert.match(html, /Item &lt;13301&gt;/);
  assert.match(html, /<small>Ninja<\/small>/);
  assert.match(html, /All jobs/);
  assert.doesNotMatch(html, /Item &lt;2299&gt;/);
});

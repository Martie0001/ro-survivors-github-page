import assert from 'node:assert/strict';

// One-time adaptation of the first divergent release. Future changes to
// upstream settlement functions must go through the normal upstream-first
// merger, not silently receive an old hard-coded implementation.
export function reconcileSettlement(merged, local, upstream, parse) {
  function get(source,name) {
    const matches=parse(source).body.filter(n=>n.type==='FunctionDeclaration'&&n.id?.name===name);
    assert.equal(matches.length,1,'unique function '+name);
    return source.slice(matches[0].start,matches[0].end);
  }
  function replace(source,old,next) {
    assert.equal(source.split(old).length,2,'exact settlement boundary');
    return source.replace(old,()=>next);
  }
  const localPc=get(local,'Pc'), originalPc=get(upstream,'Pc');
  const localRw=get(local,'Rw'), originalRw=get(upstream,'Rw');
  const oldIo=get(local,'io');
  assert.ok(localPc.includes('showStandaloneSettlementError(error,()=>Pc(a,e))'));
  assert.ok(localRw.includes('settlement=null')&&localRw.includes('structuredClone(original)'));
  assert.ok(oldIo.includes('persistStandaloneSettlement(ds,'));
  assert.ok(!originalRw.includes('settlement=null')&&originalPc.includes('partyReturn=r.southGateReturn'));
  // Use upstream's return routing and direct award message, with the fork's
  // transaction boundary for previously unhandled storage failures.
  const split='bT(W.stageId,W.time)';
  assert.equal(localPc.split(split).length,2);
  assert.equal(originalPc.split(split).length,2);
  let pc=localPc.split(split)[0]+split+originalPc.split(split)[1];
  pc=replace(pc,'(isStandaloneGame()?Promise.resolve(grantStandaloneArenaPrize(Ht)):eB(Object.fromEntries(W.killsBy)))',
    'Promise.resolve(local?s?.arenaAward:isStandaloneGame()?grantStandaloneArenaPrize(Ht):eB(Object.fromEntries(W.killsBy)))');
  merged=replace(merged,get(merged,'Pc'),pc);
  // Stage records and atomic settlement have no upstream equivalent yet.
  merged=replace(merged,get(merged,'Rw'),localRw);
  // The new upstream award is included in the same transaction, rather than
  // issuing a separate write after the character settlement has committed.
  const oldAward='createStandaloneArenaMailbox({getStash:()=>stash,saveStash:next=>Object.assign(stash,next)}).award(settlement.arena)';
  const io=replace(oldIo,oldAward,'grantStandaloneArenaPrize(a,stash)');
  merged=replace(merged,get(merged,'io'),io);
  const originalGrant=get(upstream,'grantStandaloneArenaPrize');
  let grant=replace(originalGrant,'function grantStandaloneArenaPrize(character){','function grantStandaloneArenaPrize(character,pendingStash=null){');
  grant=replace(grant,'const stash=Pt();if(stash.unlocks.includes(STANDALONE_ARENA_PRIZE_UNLOCK))return"had";',
    'const stash=pendingStash??Pt();if(stash.unlocks.includes(STANDALONE_ARENA_PRIZE_UNLOCK))return"had";\n    const legacy=stash.standaloneArenaMail;');
  grant=replace(grant,'stash.cards={...stash.cards,[STANDALONE_ARENA_PRIZE_CARD]:(stash.cards[STANDALONE_ARENA_PRIZE_CARD]??0)+1};Yo(stash);',
    'if(!legacy?.claimed)stash.cards={...stash.cards,[STANDALONE_ARENA_PRIZE_CARD]:(stash.cards[STANDALONE_ARENA_PRIZE_CARD]??0)+1};\n    if(legacy)stash.standaloneArenaMail={...legacy,read:true,claimed:true};\n    if(!pendingStash)Yo(stash);');
  grant=replace(grant,'character.cards=stash.cards;return"sent";','character.cards=stash.cards;return legacy?.claimed?"had":"sent";');
  grant=replace(grant,'}catch{return null}', '}catch(error){if(pendingStash)throw error;return null}');
  merged=replace(merged,get(merged,'grantStandaloneArenaPrize'),grant);
  parse(merged);
  return merged;
}

// The old fork's browser check expected a mailbox reward. The upstream
// release intentionally grants it directly. Verify that actual transactional
// account writes award the original card once and persist across reloads.
export function reconcileSettlementTests(source, upstream) {
  const replace=(old,next)=>{
    assert.equal(source.split(old).length,2,'known browser harness boundary: '+old.slice(0,65));
    source=source.replace(old,()=>next);
  };
  // Start from the fork's expanded harness, not the malformed text merge.
  // Graft the actual upstream additions so independent fork scenarios survive.
  const imports=upstream.match(/^import \{ verify\w+ \} from "\.\/[^"]+";$/gm);
  for(const line of imports) {
    if(!source.includes(line)) replace('const repo = fileURLToPath',line+'\nconst repo = fileURLToPath');
  }
  replace('window.__roTest={','window.__roTest={camera:ut,movementScale:pm,skillDeityMinimum:Hu.level,');
  replace('stage:id=>pt[id],classDef:_e,','stage:id=>pt[id],classDef:_e,eb,gearDrops:qi,translate:d,getSpecialHitUntil:enemy=>B2.get(enemy)??0,');
  const gearLine='    .replace(gearRoll,"(window.__roGearDropRoll??ge())<ry(gear.id,gear.rate,f)*i");';
  replace(gearLine,gearLine+'\n  const pullRoll="const i=ge()*Math.PI*2,r=ge()*s*.18;";\n  assert.equal(main.split(pullRoll).length-1,1);\n  instrumented=instrumented.replace(pullRoll,"const i=(window.__roPullRoll??ge())*Math.PI*2,r=(window.__roPullRoll??ge())*s*.18;");');
  const migration='  report.migration = await page.evaluate(() => {';
  const packing=upstream.slice(upstream.indexOf('  if (process.env.RO_PACKING_BASELINE)'),upstream.indexOf(migration));
  assert.ok(packing.includes('verifyPyramidPacking(page, url, process.env.RO_PACKING_BASELINE)'));
  replace(migration,packing+migration);
  replace('  report.talentGates = await verifyTalentGates(page, context, url);',
    '  report.talentGates = await verifyTalentGates(page, context, url);\n  report.falcon = await verifyFalcon(page);\n  report.mount = await verifyMount(page);');
  replace("for(const id of ['gef_dragon_fly','goblin_steamrider']){","for(const id of ['gef_dragon_fly','goblin_steamrider','osiris']){");
  const begin='  report.arenaPrize = await page.evaluate(async () => {';
  const end='  assert.equal(report.arenaPrize.persisted, true);';
  const start=source.indexOf(begin), finish=source.indexOf(end,start);
  assert.ok(start>=0 && finish>start,'known mailbox browser test');
  const pyramidStart=upstream.indexOf('  report.pyramidPlayerContinuity=await');
  const pyramidEnd=upstream.indexOf('  report.persisted=',pyramidStart);
  assert.ok(pyramidStart>=0 && pyramidEnd>pyramidStart);
  const pyramid=upstream.slice(pyramidStart,pyramidEnd);
  return source.slice(0,start)+pyramid+`  report.arenaPrize = await page.evaluate(() => {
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
  assert.equal(report.arenaPrize.persisted, true);`+source.slice(finish+end.length);
}

export function addArenaCompatibilityTests(source) {
  const old = 'grant: (character = { id: "hero" }) => context.grantStandaloneArenaPrize(character),';
  assert.equal(source.split(old).length,2);
  source = source.replace(old,old+'\n    stageGrant: (stash, character = { id: "hero" }) => context.grantStandaloneArenaPrize(character, stash),');
  return source+`
test("direct reward can be staged in the settlement without a second storage write", () => {
  const g = game(), stash = {cards:{},unlocks:[]}, character = {id:"hero"};
  assert.equal(g.stageGrant(stash,character),"sent");
  assert.equal(g.stageGrant(stash,character),"had");
  assert.equal(stash.cards[94147],1);
  assert.deepEqual(g.account(),{});
  assert.equal(character.cards[94147],1);
});

test("legacy claimed and pending mailbox rewards migrate without duplication", () => {
  for (const claimed of [false,true]) {
    const mail = {at:1,read:claimed,claimed,deleted:false};
    const g = game(memoryStorage({[accountKey]:JSON.stringify({cards:claimed?{94147:1}:{},unlocks:[],standaloneArenaMail:mail})}));
    assert.equal(g.grant(),claimed?"had":"sent");
    assert.equal(g.account().cards[94147],1);
    assert.equal(g.account().standaloneArenaMail.claimed,true);
    assert.equal(g.grant(),"had");
    assert.equal(g.account().cards[94147],1);
  }
});
`;
}

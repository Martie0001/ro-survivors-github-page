import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url), acorn=require(resolve(process.env.RO_ACORN_PATH)), scope=require(resolve(process.env.RO_ESLINT_SCOPE_PATH));
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:100*1024*1024});
const [local,up]=process.argv.slice(2);
assert.match(local,/^[0-9a-f]{40}$/);
assert.equal(up,'165ce506bfbcbff425aab84bbefe3a6eae5c287a');
const root='ro-survivors-frontend-2026-12-02/';
const bundle=root+'build/main-B5fPZH1M.js';
const parse=s=>acorn.parse(s,{ecmaVersion:'latest',sourceType:'module',ranges:true});
const previous=p=>git('show',local+':'+p);
function getFn(s,name){const n=parse(s).body.filter(x=>x.type==='FunctionDeclaration'&&x.id?.name===name);assert.equal(n.length,1,name);return s.slice(n[0].start,n[0].end)}
function once(s,from,to){assert.equal(s.split(from).length,2,'unique '+from.slice(0,80));return s.replace(from,()=>to)}
const original=previous(bundle);
let main=readFileSync(bundle,'utf8');
const unresolved=s=>new Set(scope.analyze(parse(s),{ecmaVersion:2022,sourceType:'module',optimistic:true,ignoreEval:true}).globalScope.through.map(x=>x.identifier.name));
const oldGlobals=unresolved(original), upstreamGlobals=unresolved(git('show',up+':'+bundle));
const missing=()=>[...unresolved(main)].filter(x=>!oldGlobals.has(x)&&!upstreamGlobals.has(x)).sort();
// Restore only dependencies of retained code. Upstream import lists remain the
// basis; absent, still-required local imports are added individually.
const oldTree=parse(original);
const imports=new Map();
for(const d of oldTree.body.filter(x=>x.type==='ImportDeclaration')){
  for(const s of d.specifiers) imports.set(s.local.name,{specifier:s,decl:d});
}
const restored=[];
for(const n of missing()){
  const info=imports.get(n);
  if(!info)continue;
  const {specifier,decl}=info;
  assert.equal(specifier.type,'ImportSpecifier');
  main='import { '+original.slice(specifier.start,specifier.end)+' } from '+JSON.stringify(decl.source.value)+';\n'+main;
  restored.push(n);
}
// Keep the actual upstream achievement semantics. The new original counter
// calculation is split into a pure helper so the local transaction can call it.
const wa=getFn(main,'wa');
const helper=once(wa,'function wa(){const a=js().filter(s=>s.id!=="dev"),e=aC(),t=','function buildAchievementState(characters,e){const a=characters.filter(s=>s.id!=="dev"),t=');
const pure=once(once(helper,'return e||ad(t),t}','return t}'),'kills:(e==null?void 0:e.kills)??{},','kills:{...e?.kills},');
main=once(main,wa,pure+'\nfunction wa(){const e=aC(),t=buildAchievementState(js(),e);return e||ad(t),t}');
const si=getFn(main,'SI');
const apply=once(once(si,'function SI(a,e,previous){var s;if(a.id==="dev")return;const t=wa();','function applyAchievementRun(a,e,t,previous){var s;'),'ad(t),oC(t),syncStandaloneShadowDye()}','void 0;return t}');
main=once(main,si,apply+'\n'+si);
for(const name of ['standaloneAchievementBefore','showStandaloneSettlementError']){
  if(missing().includes(name))main+='\n'+getFn(original,name)+'\n';
}
main=once(main,'W.jobLabel=Ju(a),yt=new J6(W,a.name,M)','W.jobLabel=Ju(a),applyBattleDefaults(W,{enabled:standalone&&!c&&!n&&!a.dev&&a.id!=="dev",resume:!!e,replay:!!i}),yt=new J6(W,a.name,M)');
main=once(main,'import { readBattleDefaults } from "../standalone-battle-controls.js";','import { readBattleDefaults, applyBattleDefaults } from "../standalone-battle-controls.js";');
assert.deepEqual(missing(),[], 'new dangling dependencies after reconciliation');
writeFileSync(bundle,main);
console.log('Restored imports:',restored.join(', '),'no new unresolved runtime bindings');
// Battle preferences were independent of the upstream controls changes.
const controls=root+'standalone-battle-controls.js';
let ctrl=readFileSync(controls,'utf8');
const prior=previous(controls);
const start=prior.indexOf('const DEFAULTS_KEY ='),end=prior.indexOf('const icon =',start);
assert.ok(start>=0&&end>start);
if(!ctrl.includes('export function readBattleDefaults'))ctrl=once(ctrl,'const icon =',prior.slice(start,end)+'const icon =');
writeFileSync(controls,ctrl);
// Old fork-only timeline/encounter checks are not part of the upstream release's
// pyramid schedule. Keep the original legacy cases in history. The current
// default browser harness must not bind removed declarations on startup.
const browser='tests/standalone-browser.mjs';
let bs=readFileSync(browser,'utf8');
bs=once(bs,'import { PYRAMID_ENCOUNTERS, PYRAMID_WAVES }','import { PYRAMID_WAVES }');
bs=once(bs,'stageTimeline:standaloneStageTimeline,','');
bs=once(bs,'const cues=entry.id==="pyramid"?PYRAMID_ENCOUNTERS:STANDALONE_STAGE_ENCOUNTERS[entry.id];','const cues=STANDALONE_STAGE_ENCOUNTERS[entry.id];');
bs=once(bs,'  } else if (process.argv.includes("--stage-timeline-only")) {','  } else if (process.argv.includes("--stage-timeline-only")) {\n    throw Error("Legacy stage timeline scenario requires adapting to the upstream stage-selection UI; not validated by this release.");');
parse(bs);writeFileSync(browser,bs);
console.log('Browser boot references reconciled; legacy timeline scenario explicitly marked not validated.');

const achievement='tests/standalone-achievements.test.mjs';
let tests=readFileSync(achievement,'utf8');
tests=once(tests,'    state: () => achievements, notifications, hero: () => hero };',`    state: () => achievements, notifications, hero: () => hero,
    prepareTransaction: () => {
      const prior = context.buildAchievementState([hero], achievements);
      const updated = structuredClone(hero);
      updated.mvpsDefeated = ["osiris"];
      updated.stagesCleared = ["pyramid"];
      const next = context.buildAchievementState([updated], prior);
      const priorKills = structuredClone(prior.kills);
      context.applyAchievementRun(updated, summary, next, prior);
      return { priorKills, next: structuredClone(next) };
    } };`);
tests += `
test("the atomic settlement snapshot is not mutated by new MVP discovery", () => {
  const f = fixture();
  const {priorKills,next} = f.prepareTransaction();
  assert.deepEqual(priorKills,{});
  assert.deepEqual(next.kills,{ghostring:1,deviling:1,osiris:1});
  assert.ok(next.stages.includes("pyramid"));
  assert.equal(next.wins,1);
});
`;
parse(tests);
writeFileSync(achievement,tests);
git('add','--',bundle,controls,browser,achievement);

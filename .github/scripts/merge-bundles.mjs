import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import {reconcileSettlement,reconcileSettlementTests,addArenaCompatibilityTests} from './reconcile-settlement.mjs';

const require = createRequire(import.meta.url);
const acorn = require(resolve(process.env.RO_ACORN_PATH));
const scope = require(resolve(process.env.RO_ESLINT_SCOPE_PATH));
const parse = source => acorn.parse(source, {ecmaVersion:'latest',sourceType:'module',allowHashBang:true,ranges:true});
const git = (...args) => execFileSync('git',args,{encoding:'utf8',maxBuffer:100*1024*1024});

function records(source) {
  const tree = parse(source);
  let cursor = 0;
  const chunks = [];
  for (const statement of tree.body) {
    // Packed declarations often share one physical line.
    const cuts = statement.type === 'VariableDeclaration'
      ? [...statement.declarations.slice(0,-1).map(d=>d.end),statement.end]
      : [statement.end];
    for (const end of cuts) {
      if (end > cursor) chunks.push(source.slice(cursor,end));
      cursor = end;
    }
  }
  if (cursor < source.length) chunks.push(source.slice(cursor));
  assert.equal(chunks.join(''),source);
  return chunks;
}

// For a shared function with transactional local changes, merge individual
// JavaScript tokens without choosing either side on overlapping edits.
// Preserve whitespace/comments by storing the exact source between token ends.
function mergeSettlementTokens(base,ours,upstream,required) {
  const temp = mkdtempSync(join(tmpdir(),'ro-settlement-merge-'));
  try {
    const paths = ['ours','base','upstream'].map(name=>join(temp,name));
    for (const [i,source] of [ours,base,upstream].entries()) {
      const chunks = [];
      let cursor = 0;
      for (const token of acorn.tokenizer(source,{ecmaVersion:'latest',sourceType:'module'})) {
        chunks.push(source.slice(cursor,token.end));
        cursor = token.end;
      }
      if (cursor < source.length) chunks.push(source.slice(cursor));
      assert.equal(chunks.join(''),source);
      writeFileSync(paths[i],chunks.map(s=>JSON.stringify(s)).join('\n')+'\n');
    }
    const result = spawnSync('git',['merge-file','--diff-algorithm=histogram','-p',...paths],{
      encoding:'utf8',maxBuffer:100*1024*1024
    });
    assert.equal(result.status,0,'Overlapping settlement changes require manual reconciliation');
    const merged = result.stdout.trimEnd().split('\n').filter(Boolean).map(line=>JSON.parse(line)).join('');
    parse(merged);
    assert.ok(required.every(marker=>merged.includes(marker)),
      'Transactional settlement boundary was lost');
    return merged;
  } finally {
    rmSync(temp,{recursive:true,force:true});
  }
}

// The first Glast Heim advancement release inserted character mutations in
// the exact block replaced by our transactional settlement. Move the known
// mutation into the cloned character, then merge every other upstream edit.
const glastRescueBlock = `
    if (a && W.glastStory?.rescued) {
      Ht.glastRescued = true;
      const next = glastAdvancement(Ht);
      if (next && W.glastStory.advanceTo === next.id) {
        Ht.advancedJob = next.id;
        W.jobLabel = Ju(Ht);
      }
    }`;
function replaceSettlementBoundary(source, before, after) {
  assert.equal(source.split(before).length,2,'Changed Glast settlement boundary: '+before.slice(0,80));
  return source.replace(before,()=>after);
}
function mergeGlastSettlement(base, local, upstream, required, rw) {
  const normalized = replaceSettlementBoundary(upstream,glastRescueBlock,'');
  let pc = mergeSettlementTokens(base,local,normalized,required);
  pc = replaceSettlementBoundary(pc,'const promotion=a&&W.promotion&&!p?W.promotion:null,storyLoot=a&&y?.story?W.storyLoot:[];',
    'const glast=a&&W.glastStory?.rescued?{advanceTo:W.glastStory.advanceTo}:null;\nconst promotion=a&&W.promotion&&!p?W.promotion:null,storyLoot=a&&y?.story?W.storyLoot:[];');
  // Preserve the original non-local path; local completion must not mutate
  // the live character or the displayed job until the atomic write succeeds.
  pc = replaceSettlementBoundary(pc,'if(!local){Js=!0;td(Ht.id);Wf();if(promotion)',
    'if(!local){Js=!0;td(Ht.id);Wf();'+glastRescueBlock+'if(promotion)');
  pc = replaceSettlementBoundary(pc,'local?{promotion,storyLoot,arena:',
    'local?{promotion,storyLoot,glast,arena:');
  pc = replaceSettlementBoundary(pc,'if(local){Js=!0;Wf();W.runLoot.push(...storyLoot)}',
    'if(local){Js=!0;Wf();if(glast&&Ht.advancedJob&&glast.advanceTo===Ht.advancedJob)W.jobLabel=Ju(Ht);W.runLoot.push(...storyLoot)}');
  rw = replaceSettlementBoundary(rw,'Jm.set(a,Jm.get(original));',
    'Jm.set(a,Jm.get(original));\n  if(settlement.glast){\n    a.glastRescued=true;\n    const next=glastAdvancement(a);\n    if(next&&settlement.glast.advanceTo===next.id)a.advancedJob=next.id;\n  }');
  parse(pc);
  parse(rw);
  return {pc,rw};
}

function mergeLogical(base,ours,upstream) {
  if (ours === base) return upstream;
  if (upstream === base || ours === upstream) return ours;
  const temp = mkdtempSync(join(tmpdir(),'ro-logical-merge-'));
  try {
    const paths = ['ours','base','upstream'].map(name=>join(temp,name));
    for (const [i,source] of [ours,base,upstream].entries()) {
      writeFileSync(paths[i],records(source).map(s=>JSON.stringify(s)).join('\n')+'\n');
    }
    const result = spawnSync('git',['merge-file','--theirs','--diff-algorithm=histogram','-p',...paths],{
      encoding:'utf8',maxBuffer:100*1024*1024
    });
    if (result.status !== 0) throw new Error('Logical merge failed: '+result.stderr);
    const merged = result.stdout.trimEnd().split('\n').filter(Boolean).map(line=>JSON.parse(line)).join('');
    parse(merged);
    return merged;
  } finally {
    rmSync(temp,{recursive:true,force:true});
  }
}

const [ours,upstream] = process.argv.slice(2);
assert.match(ours,/^[0-9a-f]{40}$/);
assert.match(upstream,/^[0-9a-f]{40}$/);
const ancestor = git('merge-base',ours,upstream).trim();
const build = 'ro-survivors-frontend-2026-12-02/build/';
// Only this identified divergent release needs the manual semantic adaptation.
const initialSettlementConflict = upstream === '165ce506bfbcbff425aab84bbefe3a6eae5c287a'
  && ancestor === 'acf57dd9f2d58f5e96b43e053ba562494833c6a8';

const modified = revision => git('diff','--no-renames','--name-only','-z','--diff-filter=M',ancestor,revision,'--',build)
  .split('\0').filter(path=>path.startsWith(build)&&path.endsWith('.js'));
const upstreamPaths = new Set(modified(upstream));
for (const path of modified(ours).filter(path=>upstreamPaths.has(path))) {
  const versions = [ancestor,ours,upstream].map(rev=>git('show',rev+':'+path));
  let merged = mergeLogical(...versions);
  if(initialSettlementConflict && path === build+'main-B5fPZH1M.js') {
    merged = reconcileSettlement(merged, versions[1], versions[2], parse);
    console.log('Integrated original direct prize and party return with atomic local settlement.');
  }
  if (path === build+'main-B5fPZH1M.js' && !initialSettlementConflict) {
    const declaration = (source,name) => {
      const matches = parse(source).body.filter(node=>
        node.type === 'FunctionDeclaration' && node.id?.name === name);
      assert.equal(matches.length,1,'Missing or ambiguous '+name+' in main bundle');
      return source.slice(matches[0].start,matches[0].end);
    };
    for (const [name,required] of [
      ['Rw',['settlement=null','structuredClone(original)','Object.assign(original,a)','result:e,achievementBefore']],
      ['io',['settlement=false','persistStandaloneSettlement(ds,','settlement.consumeRun===false']],
      ['Pc',['showStandaloneSettlementError(error,()=>Pc(a,e))','s=Rw(Ht,result,local?','if(local){Js=!0;Wf();']],
      ['standaloneSecondJobCharacter',['finishing=false','!finishing&&Ah(a.id)']]
    ]) {
      const localSettlement = declaration(versions[1],name);
      const mergedSettlement = declaration(merged,name);
      if (!required.every(marker=>localSettlement.includes(marker))) continue;
      const baseSettlement = declaration(versions[0],name);
      const upstreamSettlement = declaration(versions[2],name);
      let reconciled;
      if (name === 'Pc' && !baseSettlement.includes('W.glastStory?.rescued') &&
          !localSettlement.includes('W.glastStory?.rescued') &&
          upstreamSettlement.includes('W.glastStory?.rescued')) {
        const currentRw = declaration(merged,'Rw');
        const adapted = mergeGlastSettlement(baseSettlement,localSettlement,upstreamSettlement,required,currentRw);
        merged = replaceSettlementBoundary(merged,currentRw,adapted.rw);
        reconciled = adapted.pc;
        console.log('Moved Glast advancement into the atomic local settlement.');
      } else {
        reconciled = upstreamSettlement === baseSettlement ? localSettlement :
          mergeSettlementTokens(baseSettlement,localSettlement,upstreamSettlement,required);
      }
      merged = merged.replace(mergedSettlement,()=>reconciled);
      parse(merged);
      console.log('Preserved transactional local '+name+' and compatible upstream edits.');
    }
  }
  writeFileSync(path,merged);
  git('add','--',path);
  console.log('Declaration-level upstream-first merge: '+path);
}

// The upstream battle engine still caps catch-up to five steps and uses the
// original spawn cadence. Retain the fork's opt-in solo 4x/5x step budget and
// enemy-speed spawn factor without changing upstream's unrelated game logic.
const mainBundlePath = build+'main-B5fPZH1M.js';
if (existsSync(mainBundlePath)) {
  const original = git('show',ours+':'+mainBundlePath);
  let main = readFileSync(mainBundlePath,'utf8');
  const newAdvance = main.includes('advance(seconds, pace = 1)') &&
    main.includes('this.stepAcc += Math.min(seconds, frameLimit) * pace;') &&
    main.includes('W.advance(u.deltaMS/1e3,qc)');
  const wantsExtendedPace = original.includes('battleSpeedOptions(');
  if (wantsExtendedPace && newAdvance) {
    // Upstream now applies pace once after clamping real frame time. Keep it,
    // including the fixed world-boss pace; only extend ordinary local solo runs.
    if (main.includes('W1(),qc=hh.includes(a)?a:1')) {
      main = replaceSettlementBoundary(main,'W1(),qc=hh.includes(a)?a:1',
        'W1(),qc=(isStandaloneGame()&&!!W&&!W.coop&&!W.standaloneParty&&!Ot&&!Ko&&!W.endless&&!W.isStory&&!W.script?.worldRun&&!W.pvp&&!W.glastStory?battleSpeedOptions(true):hh).includes(a)?a:1');
    }
    assert.ok(main.includes('battleSpeedOptions(true):hh'),'Extended local speed routing was lost');
    // The original difficulty normalizer may be independently overwritten.
    if (main.includes('t.pace=hh.includes(Number(t.pace))')) {
      main = replaceSettlementBoundary(main,'t.pace=hh.includes(Number(t.pace))',
        't.pace=battleSpeedOptions(e&&isStandaloneGame()).includes(Number(t.pace))');
    }
  } else if (original.includes('Co.STEP*battleStepBudget(') &&
      !main.includes('Co.STEP*battleStepBudget(')) {
    const before = 'this.stepAcc+e,Co.STEP*5';
    assert.equal(main.split(before).length,2,'Upstream changed the battle step budget');
    main = main.replace(before,
      'this.stepAcc+e,Co.STEP*battleStepBudget(this.difficulty.pace,isStandaloneGame()&&!this.coop&&!this.standaloneParty&&!this.endless&&!this.isStory)');
  }
  if (original.includes('const extraSpawn=extraEnemySpawnFactor(') &&
      !main.includes('const extraSpawn=extraEnemySpawnFactor(')) {
    const fromStart=original.indexOf('const extraSpawn=extraEnemySpawnFactor(');
    const fromEnd=original.indexOf('}spawnAnchors(){',fromStart);
    // Keep the upstream opening wave and account for its actual spawn count.
    // Refuse an unknown cadence shape instead of replacing new game logic.
    const hasEscortPace = main.includes('this.spawnAcc+=e*n.perSecond*pace*l*r;');
    const upstreamRate = 'e*n.perSecond'+(hasEscortPace?'*pace':'')+'*l*r';
    const count = main.includes('if(!(i+opened>=n.maxAlive*l*r))for(this.spawnAcc+='+upstreamRate+';') ? 'i+opened' : 'i';
    const cadence = 'if(!('+count+'>=n.maxAlive*l*r))for(this.spawnAcc+='+upstreamRate+';this.spawnAcc>=1;){this.spawnAcc-=1;const h=this.mixPool??n.pool;this.spawnEnemy(h[Math.floor(ge()*h.length)],o)}';
    assert.ok(fromStart>=0&&fromEnd>fromStart&&main.split(cadence).length===2,
      'Upstream changed the battle spawn implementation');
    let overlay = original.slice(fromStart,fromEnd)
      .replace('i>=n.maxAlive*l*r',count+'>=n.maxAlive*l*r')
      .replace('Math.ceil(n.maxAlive*l*r)-i','Math.ceil(n.maxAlive*l*r)-('+count+')');
    if (hasEscortPace && !overlay.includes('n.perSecond*pace*')) {
      overlay = replaceSettlementBoundary(overlay,'n.perSecond*l*r*extraSpawn','n.perSecond*pace*l*r*extraSpawn');
      overlay = replaceSettlementBoundary(overlay,'&&!this.endless&&!this.isStory);',
        '&&!this.endless&&!this.isStory&&!this.script?.worldRun&&!this.pvp&&!this.glastStory);');
    }
    main=main.replace(cadence,()=>overlay);
  }
  if (newAdvance && main.includes('setSpeed:speed=>{if(W===game&&!Ot&&!Ko)oW(speed)},') &&
      !main.includes('setEnemySpeed:speed=>')) {
    main = replaceSettlementBoundary(main,'setSpeed:speed=>{if(W===game&&!Ot&&!Ko)oW(speed)},',
      'setSpeed:speed=>{if(W===game&&!Ot&&!Ko)oW(speed)},\n    getEnemySpeed:()=>game.difficulty?.speed??1,\n    setEnemySpeed:speed=>{if(W===game&&!Ot&&!Ko&&!game.coop&&!game.standaloneParty&&!game.endless&&!game.isStory&&!game.script?.worldRun&&!game.pvp&&!game.glastStory)game.difficulty.speed=Math.min(5,Math.max(1,speed));},');
  }
  assert.ok(newAdvance || main.includes('Co.STEP*battleStepBudget('),'Solo speed step budget was lost');
  assert.ok(main.includes('const extraSpawn=extraEnemySpawnFactor('),'Solo enemy spawn factor was lost');
  if (main !== readFileSync(mainBundlePath,'utf8')) {
    parse(main);
    writeFileSync(mainBundlePath,main);
    git('add','--',mainBundlePath);
    console.log('Retained solo speed step budget and enemy spawn factor.');
  }
}

// Keep the original upstream helper name for its arena save round-trip test
// while preserving the fork's transactional implementation and exported API.
// This compatibility change is needed only for the known renamed helper.
const transferPath = 'ro-survivors-frontend-2026-12-02/save-transfer.js';
const arenaPath = 'tests/standalone-arena-prize.test.mjs';
if (existsSync(transferPath) && existsSync(arenaPath)) {
  let source = readFileSync(transferPath,'utf8');
  const arena = readFileSync(arenaPath,'utf8');
  const old = 'export function replaceStandaloneProgress(storage, previous, data) {';
  const install = 'export function installSaveTransfer(';
  const call = 'replaceStandaloneProgress(localStorage, previous, save.data)';
  if (arena.includes('extract(transfer, "function replaceProgress(",') &&
      !source.includes('function replaceProgress(') &&
      source.split(old).length === 2 && source.split(install).length === 2 &&
      source.split(call).length === 2) {
    source = source.replace(old,'function replaceProgress(storage, previous, data) {')
      .replace(install,'export { replaceProgress as replaceStandaloneProgress };\n\n'+install)
      .replace(call,'replaceProgress(localStorage, previous, save.data)');
    parse(source);
    writeFileSync(transferPath,source);
    git('add','--',transferPath);
    console.log('Preserved transactional save helper with upstream-compatible name.');
  }
}

// A new upstream control may share the same UI declaration as a fork-only
// speed control. Keep upstream's layout/Deity behavior and retain the fork's
// independent local speed and default-preference controls.
const battleControlsPath = 'ro-survivors-frontend-2026-12-02/standalone-battle-controls.js';
if (existsSync(battleControlsPath)) {
  const original = git('show',ours+':'+battleControlsPath);
  let current = readFileSync(battleControlsPath,'utf8');
  if (original.includes('export function readBattleDefaults(') &&
      !current.includes('export function readBattleDefaults(')) {
    const start = original.indexOf('const DEFAULTS_KEY =');
    const end = original.indexOf('const icon =',start);
    assert.ok(start>=0 && end>start, 'Cannot retain fork battle preferences');
    assert.equal(current.split('const icon =').length,2);
    current = current.replace('const icon =',original.slice(start,end)+'const icon =');
  }
  if (original.includes('export function nextEnemySpeed(')) {
    const replaceOnce = (before,after) => {
      assert.equal(current.split(before).length,2, 'Battle control integration changed: '+before);
      current = current.replace(before,after);
    };
    if (!current.includes('["speed", "enemySpeed",')) {
      replaceOnce(': ["speed", "compact",',': ["speed", "enemySpeed", "compact",');
    }
    const appendControl = (marker,definition) => {
      const start=current.indexOf(marker);
      assert.ok(start>=0,'Missing battle control UI section: '+marker);
      const end=current.indexOf('\n  };',start);
      assert.ok(end>start,'Malformed battle control UI section: '+marker);
      if (!current.slice(start,end).includes('enemySpeed:')) {
        current=current.slice(0,end)+'\n    enemySpeed: '+definition+','+current.slice(end);
      }
    };
    appendControl('const labels = {',
      '() => text("Velocidad de enemigos", "Enemy speed", "敵人速度", "Velocidade dos inimigos", "敵の速度")');
    appendControl('const shortLabels = {',
      '() => text(`${getEnemySpeed()}×`, `Mob ${getEnemySpeed()}×`, `敵速 ${getEnemySpeed()}×`, `${getEnemySpeed()}×`, `敵速 ${getEnemySpeed()}×`)');
    appendControl('const hints = {',
      'text("1× → 1.5× → 1.75× → 2× → 3× → 4× → 5×", "Cycle enemy movement speed; spawn frequency rises above 1.75×.", "循環切換敵速；超過 1.75× 時增加生成頻率。", "Alternar velocidade dos inimigos.", "敵の速度を切り替えます。")');
    current=current.replaceAll('1× → 2× → 3× → 1×','1× → 2× → 3× → 4× → 5× → 1×');
    if (current.includes('(key === "speed" ? root : autoList)')) {
      replaceOnce('(key === "speed" ? root : autoList)',
        '(key === "speed" || key === "enemySpeed" ? root : autoList)');
    }
    if (current.includes('game.autoDeity, getSpeed(), game.player.dead, labels.speed()]')) {
      replaceOnce('game.autoDeity, getSpeed(), game.player.dead, labels.speed()]',
        'game.autoDeity, getSpeed(), getEnemySpeed(), game.player.dead, labels.speed(), labels.enemySpeed()]');
    }
    if (current.includes('key === "speed" ? fullLabel : shortLabels[key]() + suffix')) {
      replaceOnce('key === "speed" ? fullLabel : shortLabels[key]() + suffix',
        'key === "speed" ? fullLabel : key === "enemySpeed" ? shortLabels[key]() : shortLabels[key]() + suffix');
    }
    assert.ok(current.includes('["speed", "enemySpeed",'),'Enemy-speed button was lost');
    assert.ok(current.includes('getEnemySpeed(), game.player.dead'),'Enemy-speed updates were lost');
    assert.ok(current.includes('key === "enemySpeed" ? shortLabels[key]()'),'Enemy-speed accessibility was lost');
    assert.ok(current.includes('1× → 2× → 3× → 4× → 5× → 1×'),'Extended battle speeds were lost');
  }
  if (current !== readFileSync(battleControlsPath,'utf8')) {
    parse(current);
    writeFileSync(battleControlsPath,current);
    git('add','--',battleControlsPath);
    console.log('Retained independent local speed and preferences within upstream battle UI.');
  }
}

// Reconcile the independent speed regression with the upstream Deity test.
// The merged packed bundle uses a newer declaration header for difficulty.
const battleTestsPath = 'tests/battle-controls.test.mjs';
if (existsSync(battleTestsPath)) {
  const original = git('show',ours+':'+battleTestsPath);
  let source = readFileSync(battleTestsPath,'utf8');
  if (original.includes('battleSpeedOptions(false)')) {
    source = source.replaceAll('["speed","compact","autoPick","autoChest","autoDeity"]',
      '["speed","enemySpeed","compact","autoPick","autoChest","autoDeity"]');
    source = source.replace('source.indexOf("const _2=.5,SN=1e5,")',
      'source.lastIndexOf("const ",source.indexOf("MN=2.5,Fi=["))');
    if (readFileSync(mainBundlePath,'utf8').includes('advance(seconds, pace = 1)')) {
      source = source.replace(String.raw`assert.match(source,/this\.spawnAcc\+=e\*n\.perSecond\*l\*r\*extraSpawn/);`,
        String.raw`assert.match(source,/this\.spawnAcc\+=e\*n\.perSecond\*pace\*l\*r\*extraSpawn/);`);
      source = source.replace(String.raw`assert.match(source,/Co\.STEP\*battleStepBudget\(this\.difficulty\.pace/);`,()=>[
        'const advanceStart=source.indexOf("advance(seconds, pace = 1) {");',
        '  const advanceEnd=source.indexOf("\\n}",advanceStart)+2;',
        '  assert.ok(advanceStart>=0&&advanceEnd>advanceStart);',
        '  const advance=new Function("Co","return ({"+source.slice(advanceStart,advanceEnd)+"}).advance")({STEP:1/60});',
        '  for(const pace of [1,2,3,4,5]) {',
        '    let ticks=0;',
        '    advance.call({stepAcc:0,tick:()=>ticks++},1/15,pace);',
        '    assert.equal(ticks,4*pace);',
        '  }',
        '  assert.ok(source.includes("W.advance(u.deltaMS/1e3,qc)"));',
        '  assert.ok(source.includes("battleSpeedOptions(true):hh"));',
      ].join('\n'));
    }
    assert.ok(source.includes('["speed","enemySpeed","compact"'),'Lost local speed regression expectations');
    assert.ok(source.includes('source.lastIndexOf("const ",source.indexOf("MN=2.5,Fi=["))'),
      'Difficulty test needs an updated declaration boundary');
  }
  if (source !== readFileSync(battleTestsPath,'utf8')) {
    parse(source);
    writeFileSync(battleTestsPath,source);
    git('add','--',battleTestsPath);
  }
}

// The upstream Glast loot test evaluates the real difficulty declarations in
// a VM. Supply the retained local helpers, rather than bypassing that code.
const glastLootTest = 'tests/standalone-glast-heim-loot.test.mjs';
if (existsSync(glastLootTest) && readFileSync(mainBundlePath,'utf8').includes('enemySpeedLimit(a.soloMax,isStandaloneGame())')) {
  let testSource = readFileSync(glastLootTest,'utf8');
  if (!testSource.includes('import { battleSpeedOptions, enemySpeedLimit }')) {
    testSource = replaceSettlementBoundary(testSource,'import vm from "node:vm";',
      'import vm from "node:vm";\nimport { battleSpeedOptions, enemySpeedLimit } from "../ro-survivors-frontend-2026-12-02/standalone-battle-controls.js";');
    testSource = replaceSettlementBoundary(testSource,'const scope = vm.createContext({',
      'const scope = vm.createContext({\n  battleSpeedOptions, enemySpeedLimit, isStandaloneGame: () => true,');
    parse(testSource);
    writeFileSync(glastLootTest,testSource);
    git('add','--',glastLootTest);
  }
}

if(initialSettlementConflict) {
  const browser = 'tests/standalone-browser.mjs';
  const browserSource = reconcileSettlementTests(git('show',ours+':'+browser),git('show',upstream+':'+browser));
  parse(browserSource);
  writeFileSync(browser,browserSource);
  git('add','--',browser);
  const arenaSource = addArenaCompatibilityTests(git('show',upstream+':'+arenaPath));
  parse(arenaSource);
  writeFileSync(arenaPath,arenaSource);
  git('add','--',arenaPath);
  // Upstream extracts Rw into an isolated VM. Supply the real retained
  // stage-record dependency, rather than bypassing its behavior in tests.
  const achievement = 'tests/standalone-achievements.test.mjs';
  let achievementSource = git('show',upstream+':'+achievement);
  const importLine = 'import vm from "node:vm";';
  const contextLine = '    isStandaloneGame: () => true, _e:';
  assert.equal(achievementSource.split(importLine).length,2);
  assert.equal(achievementSource.split(contextLine).length,2);
  achievementSource = achievementSource.replace(importLine,importLine+'\nimport { recordStandaloneStageRun } from "../ro-survivors-frontend-2026-12-02/standalone-content.js";')
    .replace(contextLine,'    recordStandaloneStageRun,\n'+contextLine);
  parse(achievementSource);
  writeFileSync(achievement,achievementSource);
  git('add','--',achievement);
  execFileSync(process.execPath,['.github/scripts/reconcile-runtime-deps.mjs',ours,upstream],{stdio:'inherit'});
  console.log('Reconciled browser harness, original achievement fixtures, and legacy prize regression coverage.');
}

// The new save-code/history UI and the local detailed save preview edited
// the same loop. Keep the local complete preview body and upstream's new
// restore confirmation, history, and code controls around it.
if (existsSync(transferPath)) {
  let source = readFileSync(transferPath,'utf8');
  const local = git('show',ours+':'+transferPath);
  const startMarker = '    const sorted = [...characters].sort((left, right) => left.slot - right.slot);';
  const endMarker = '    const note = document.createElement("p");';
  const range = text => {
    const from = text.indexOf(startMarker);
    const to = text.indexOf(endMarker,from);
    assert.ok(from>=0 && to>from,'Missing save preview boundaries');
    return text.slice(from,to);
  };
  if (local.includes('const inventory = stats.inventory;') &&
      source.includes('function preview(save, exporting, restoring = false)') &&
      source.includes('const stats = describeStandaloneSave(save.data);') &&
      source.includes('const inventory = account?.inventory ?? sorted.flatMap')) {
    source = replaceSettlementBoundary(source,range(source),range(local));
    parse(source);
    writeFileSync(transferPath,source);
    git('add','--',transferPath);
  }
}

// This scheduling fixture executes the actual packed spawn method in a VM.
const pyramidTest = 'tests/standalone-pyramid.test.mjs';
if (existsSync(pyramidTest) && readFileSync(mainBundlePath,'utf8').includes('const extraSpawn=extraEnemySpawnFactor(')) {
  let source = readFileSync(pyramidTest,'utf8');
  if (!source.includes('extraEnemySpawnFactor, isStandaloneGame:')) {
    if (!source.includes('import { extraEnemySpawnFactor }')) {
      source = replaceSettlementBoundary(source,'import vm from "node:vm";',
        'import vm from "node:vm";\nimport { extraEnemySpawnFactor } from "../ro-survivors-frontend-2026-12-02/standalone-battle-controls.js";');
    }
    source = replaceSettlementBoundary(source,'  const context = {',
      '  const context = {\n    extraEnemySpawnFactor, isStandaloneGame: () => true,');
    parse(source);
    writeFileSync(pyramidTest,source);
    git('add','--',pyramidTest);
  }
}

// Git's line merge may retain the same test import at two different
// positions. Remove only identical named imports; conflicting bindings
// must still fail parsing. Check every shipped test before publication.
for (const path of git('ls-files','-z','--','tests/').split('\0').filter(p=>p.endsWith('.mjs')&&existsSync(p))) {
  const source = readFileSync(path,'utf8');
  const seen = new Set();
  const merged = source.replace(/^import \{[^\r\n]+\} from ["'][^"'\r\n]+["'];[ \t]*\r?\n/gm,line=>{
    const key = line.trim();
    if(seen.has(key))return '';
    seen.add(key);
    return line;
  });
  parse(merged);
  if(merged!==source) {
    writeFileSync(path,merged);
    git('add','--',path);
    console.log('Removed identical duplicate test imports: '+path);
  }
}

// A declaration merge can retain a call while dropping its import. Restore
// only named imports that actually existed in one of the two parents, then
// reject any still-unresolved runtime bindings instead of publishing them.
const unresolved = source => new Set(scope.analyze(parse(source),{
  ecmaVersion:2022,sourceType:'module',optimistic:true,ignoreEval:true
}).globalScope.through.map(r=>r.identifier.name));
const modifiedTests = revision => git('diff','--no-renames','--name-only','-z','--diff-filter=M',
  ancestor,revision,'--','tests/').split('\0').filter(path=>path.endsWith('.test.mjs'));
const upstreamTests = new Set(modifiedTests(upstream));
const sharedTests = modifiedTests(ours).filter(path=>upstreamTests.has(path));
for (const path of new Set([...modified(ours).filter(path=>upstreamPaths.has(path)),...sharedTests,...(existsSync(transferPath)?[transferPath]:[])])) {
  const parents = [git('show',ours+':'+path),git('show',upstream+':'+path)];
  const known = new Set(parents.flatMap(source=>[...unresolved(source)]));
  let merged = readFileSync(path,'utf8');
  const missing = () => [...unresolved(merged)].filter(name=>!known.has(name)).sort();
  if (missing().length) {
    const imports = new Map();
    for (const source of parents) {
      for (const statement of parse(source).body) {
        if (statement.type !== 'ImportDeclaration') continue;
        for (const specifier of statement.specifiers) {
          if (specifier.type !== 'ImportSpecifier' || imports.has(specifier.local.name)) continue;
          imports.set(specifier.local.name,
            'import { '+source.slice(specifier.start,specifier.end)+' } from '+JSON.stringify(statement.source.value)+';');
        }
      }
    }
    const restored = [];
    for (const name of missing()) {
      if (!imports.has(name)) continue;
      merged = imports.get(name)+'\n'+merged;
      restored.push(name);
    }
    if (restored.length) {
      parse(merged);
      writeFileSync(path,merged);
      git('add','--',path);
      console.log('Restored existing module imports: '+path+' ('+restored.join(', ')+')');
    }
  }
  assert.deepEqual(missing(),[], 'Unresolved merged runtime dependencies: '+path);
}

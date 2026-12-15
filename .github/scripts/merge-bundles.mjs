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
  // The fork's pet storage writer returns false on a rejected save. Upstream
  // may unconditionally report evolution success after calling it; preserve
  // the actual write result without changing evolution eligibility or rules.
  const evolution = source => {
    const matches = parse(source).body.filter(node=>node.type === 'FunctionDeclaration' && node.id?.name === 'G_');
    assert.equal(matches.length,1,'Missing or ambiguous pet evolution function');
    return source.slice(matches[0].start,matches[0].end);
  };
  if (evolution(original).includes('ww(t))')) {
    const current = evolution(main);
    if (!current.includes('ww(t))')) {
      const reconciled = replaceSettlementBoundary(current,'ww(t),!0','ww(t)');
      main = replaceSettlementBoundary(main,current,reconciled);
      console.log('Preserved pet evolution save result.');
    }
  }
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

// v1.7 registers the former paid Waghnak ID as native starter equipment.
// Retain that upstream acquisition rule, the saved item identity, and the
// remaining fork shop inventory. Adapt the old paid-item tests to the
// native starter plus a real purchasable knuckle, without relaxing guards.
const contentPath='ro-survivors-frontend-2026-12-02/standalone-content.js';
if (existsSync(contentPath) &&
    readFileSync('ro-survivors-frontend-2026-12-02/build/soul_linker-JI7_ZzFw.js','utf8').includes('Vr(1801,"weapon",{jobs:kickJobs,wtype:')) {
  let source=readFileSync(contentPath,'utf8');
  if (source.includes('  1801,\n]);') || source.includes('  1801,\r\n]);')) {
    source=source.replace(/\r\n/g,'\n');
    source=replaceSettlementBoundary(source,
      '  // Waghnak uses its native Taekwon definition with no weapon type, just as\n  // the native story reward 1806 does. A missing sprite is not a new wtype.\n  1801,\n','');
    source=replaceSettlementBoundary(source,
      '    const nativeWaghnak = id === 1801 && definition?.slot === "weapon"\n      && definition.jobs?.length === 1 && definition.jobs[0] === "taekwon";\n','');
    source=replaceSettlementBoundary(source,'    if (id === 1801 && !nativeWaghnak) fail("unavailable");\n','');
    source=replaceSettlementBoundary(source,' && !nativeWaghnak','');
    source=source.replace(/^      if \(category === "gear" && entry\.id === 1801\) details\.push\([^\n]+\n/m,'');
    parse(source);writeFileSync(contentPath,source);git('add','--',contentPath);
  }
  const contentTest='tests/standalone-content.test.mjs';
  let unit=readFileSync(contentTest,'utf8').replace(/\r\n/g,'\n');
  if(unit.includes('only the native Taekwon Waghnak definition may omit its weapon type')){
    unit=replaceSettlementBoundary(unit,'STANDALONE_GEAR_IDS.length, 77','STANDALONE_GEAR_IDS.length, 76');
    unit=replaceSettlementBoundary(unit,'new Set(STANDALONE_GEAR_IDS).size, 77','new Set(STANDALONE_GEAR_IDS).size, 76');
    unit=replaceSettlementBoundary(unit,'gearDefinitions[1801] = { id: 1801, slot: "weapon", jobs: ["taekwon"], bonuses: [bonus] };','gearDefinitions[1801] = { id: 1801, slot: "weapon", jobs: ["taekwon","star_gladiator"], wtype: "knuckle", starter: true, bonuses: [] };');
    const from=unit.indexOf('test("only the native Taekwon Waghnak definition');
    const to=unit.indexOf('test("gear purchase makes one immutable',from);
    assert.ok(from>=0&&to>from);
    unit=unit.slice(0,from)+[
      'test("native starter Waghnak is not a paid shop item, including for kick classes", () => {',
      '  const f = fixture();',
      '  const before = structuredClone(f.read());',
      '  for (const job of ["swordsman","taekwon","star_gladiator"]) {',
      '    f.setCharacter({ ...f.hero, job });',
      '    assert.ok(!f.store.catalog("hero").gear.some(row => row.id === 1801));',
      '    fails(() => f.store.buyGear("hero", 1801), "invalid");',
      '  }',
      '  assert.equal(f.commits(), 0);',
      '  assert.deepEqual(f.read(), before);',
      '  assert.ok(f.store.catalog("hero").gear.some(row => row.id === 1805));',
      '  assert.equal(f.store.buyGear("hero", 1805).item.itemId, 1805);',
      '});',
      '',
      ''
    ].join('\n')+unit.slice(to);
    unit=replaceSettlementBoundary(unit,'fails(() => f.store.buyGear("hero", 1801), "unavailable");','fails(() => f.store.buyGear("hero", 1801), "invalid");');
    parse(unit);writeFileSync(contentTest,unit);git('add','--',contentTest);
  }
  const browserTest='tests/standalone-browser.mjs';
  let browser=readFileSync(browserTest,'utf8').replace(/\r\n/g,'\n');
  if(browser.includes('Native Waghnak unavailable or altered')){
    browser=replaceSettlementBoundary(browser,' OI,II,BI,Aw,vg,yg,st,io,Yo,Pt,js,za,Wt,Ae,Zt,It,we,Gr,na,f_,PB,qB,QU,A3,',
      ' OI,II,BI,Aw,vg,yg,st,io,Yo,Pt,js,za,Wt,Ae,Zt,It,we,Gr,na,f_,PB,qB,QU,A3,giveStarter:rC,');
    const from=browser.indexOf('    const initial=await page.evaluate(()=>{',browser.indexOf('--waghnak-jewel-save-only'));
    const to=browser.indexOf('      const gear=[2104,2614]',from);
    assert.ok(from>=0&&to>from);
    browser=browser.slice(0,from)+[
      '    const initial=await page.evaluate(()=>{',
      '      const t=window.__roTest,c=t.make("taekwon","waghnak-test");',
      '      t.giveStarter(c);t.io(c);',
      '      const native=t.st(c.id),starter=native.inventory.find(row=>row.uid===native.equipped.weapon);',
      '      if(starter?.itemId!==1801||!t.Ae[1801].starter||!t.Ae[1801].wtype)throw Error("Native starter missing");',
      '      const legacy={...t.Lh(1801,2),quality:0,tier:1,affixes:[]};',
      '      t.saveStandaloneStash({...t.Pt(),inventory:[...t.Pt().inventory,legacy],kafra:100000,dust:1000});',
      '      const store=t.createStandaloneCollectionStore(t.collectionAdapters);',
      '      if(store.catalog(c.id).gear.some(row=>row.id===1801))throw Error("Starter sold in collection");',
      '      const offer=store.catalog(c.id).gear.find(row=>row.id===1805);',
      '      if(!offer)throw Error("Purchasable knuckle unavailable");',
      '      const base=t.equippedStats(t.st(c.id));t.showArmorer(c.id);',
      '      return {id:c.id,starter:starter.uid,legacy:legacy.uid,price:offer.price,before:t.Pt().kafra,damage:base.damageMult,crit:base.critChance};',
      '    });',
      '    await page.locator("[data-standalone-collection]").click();',
      '    await page.locator("[data-sc-search]").fill("1801");',
      '    assert.equal(await page.locator(\'[data-sc-buy="1801"]\').count(),0);',
      '    await page.locator("[data-sc-search]").fill("1805");',
      '    const purchase=page.locator(\'[data-sc-buy="1805"]\');',
      '    assert.equal(await purchase.count(),1);await purchase.click();',
      '    const equipped=await page.evaluate(async initial=>{',
      '      const t=window.__roTest,c=t.st(initial.id),stash=t.Pt(),item=stash.inventory.find(row=>row.itemId===1805);',
      '      if(!item||stash.kafra!==initial.before-initial.price)throw Error("Knuckle purchase");',
      '      t.X5(c,item.uid);t.io(c);',
      '      const current=t.st(c.id),stats=t.equippedStats(current),look=t.Qs(current);',
      '      if(current.equipped.weapon!==item.uid||t.yg(current).weapon?.itemId!==1805)throw Error("Knuckle equip");',
      '      if(Math.abs(stats.damageMult-initial.damage-.08)>1e-9||Math.abs(stats.critChance-initial.crit-.03)>1e-9)throw Error("Native knuckle bonuses");',
      '      await t.Ta(t.Cn(current),current.look,look);',
      '      const other=t.make("swordsman","waghnak-other");',
      '      if(t.createStandaloneCollectionStore(t.collectionAdapters).catalog(other.id).gear.some(row=>[1801,1805].includes(row.id)))throw Error("Knuckle leaked to another class");',
      ''
    ].join('\n')+browser.slice(to);
    browser=replaceSettlementBoundary(browser,'      if(c.equipped.weapon!==equipped.uid||Math.abs(mods.dmg-equipped.mods.dmg)>1e-9||Math.abs(mods.cd-equipped.mods.cd)>1e-9)throw Error("Jewel or weapon did not survive reload");',
      '      if(c.equipped.weapon!==equipped.uid||Math.abs(mods.dmg-equipped.mods.dmg)>1e-9||Math.abs(mods.cd-equipped.mods.cd)>1e-9)throw Error("Jewel or weapon did not survive reload");\n      if(![initial.starter,initial.legacy].every(uid=>t.Pt().inventory.some(row=>row.uid===uid&&row.itemId===1801)))throw Error("Starter or legacy Waghnak lost during save");');
    browser=replaceSettlementBoundary(browser,'world.loadout.weapon?.itemId!==1801','world.loadout.weapon?.itemId!==1805');
    browser=replaceSettlementBoundary(browser,'Passed: Waghnak purchase, native stats, unarmed appearance, class restriction, new jewels reload and combat.',
      'Passed: native starter, legacy Waghnak retention, knuckle purchase, class restriction, jewels reload and combat.');
    // The next pass removes identical duplicate imports before parsing.
    writeFileSync(browserTest,browser);git('add','--',browserTest);
  }
}

// PWA is an upstream-owned subsystem. New versions using verified startup packs
// must not receive the older raw-asset precache patch or its obsolete tests.
const precachePath='scripts/precache.py';
const incomingPrecache=git('show',upstream+':'+precachePath).replace(/\r\n/g,'\n');
if(incomingPrecache.includes('def startup_manifest(root):')){
  const swPath='ro-survivors-frontend-2026-12-02/sw.js';
  const deploymentTest='tests/deployment-check.test.mjs';
  const python=incomingPrecache
    .replaceAll('.read_text()', '.read_text(encoding="utf-8")')
    .replace('sys.stdout.write(render(args.root))','sys.stdout.buffer.write(render(args.root).encode("utf-8"))');
  writeFileSync(precachePath,python);
  // Keep upstream integrity checks and pack lifecycle. Preserve the fork's
  // recovery entry and client-query contract, not the previous cache layout.
  let sw=git('show',upstream+':'+swPath).replace(/\r\n/g,'\n');
  const currentLocal=git('show',ours+':'+swPath).replace(/\r\n/g,'\n');
  if(currentLocal.includes('otherGameClients')&&!sw.includes('otherGameClients')){
    sw=replaceSettlementBoundary(sw,"  else if (d && d.t === 'release?') e.ports[0]?.postMessage({ t: 'release', release: RELEASE });",
      "  else if (d && d.t === 'release?') {\n    const reply = { t: 'release', release: RELEASE, shell: SHELL };\n    if (!d.checkClients) e.ports[0]?.postMessage(reply);\n    else e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {\n      const otherGameClients = clients.filter(client => {\n        const url = new URL(client.url);\n        return url.origin === SCOPE.origin && (url.pathname === SCOPE.pathname || url.pathname === SCOPE.pathname + 'index.html');\n      }).length;\n      e.ports[0]?.postMessage({ ...reply, otherGameClients });\n    }));\n  }");
  }
  if(currentLocal.includes("url.pathname === SCOPE.pathname + 'update.html'")&&!sw.includes("url.pathname === SCOPE.pathname + 'update.html'")){
    sw=replaceSettlementBoundary(sw,"  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;",
      "  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;\n  if (url.pathname === SCOPE.pathname + 'update.html' || url.pathname === SCOPE.pathname + 'sw.js') {\n    e.respondWith(fetch(req, {cache: 'no-store'}));\n    return;\n  }");
  }
  // Only networkFirst (manifest) can use a query-independent cached response.
  if(sw.includes('async function networkFirst(req, cacheName)')){
    const from=sw.indexOf('async function networkFirst(req, cacheName)');
    const to=sw.indexOf('\nasync function ',from+1);
    const part=sw.slice(from,to<0?undefined:to);
    sw=sw.slice(0,from)+part.replaceAll('cached(cache, req, { ignoreVary: true })','cached(cache, req, { ignoreVary: true, ignoreSearch: true })')+(to<0?'':sw.slice(to));
  }
  parse(sw);writeFileSync(swPath,sw);
  const unit=git('show',upstream+':'+deploymentTest);
  parse(unit);writeFileSync(deploymentTest,unit);
  // The old fork stored missing ambient-map IDs in the manifest. The verified
  // pack index now owns this metadata. Drop it only if every ID is represented
  // upstream and the remaining manifest is unchanged. Never falsify pack hashes.
  const manifestPath='ro-survivors-frontend-2026-12-02/assets/manifest.json';
  const packIndexPath='ro-survivors-frontend-2026-12-02/assets/startup-packs.json';
  const canonicalManifest=git('show',upstream+':'+manifestPath);
  const incomingManifest=JSON.parse(canonicalManifest);
  const candidateManifest=JSON.parse(readFileSync(manifestPath,'utf8'));
  if(Object.hasOwn(candidateManifest,'unavailableMapAmbient')&&!Object.hasOwn(incomingManifest,'unavailableMapAmbient')){
    const packIndex=JSON.parse(readFileSync(packIndexPath,'utf8'));
    const covered=new Set(packIndex.silentMaps??[]);
    const oldAmbient=candidateManifest.unavailableMapAmbient;
    assert.ok(Array.isArray(oldAmbient)&&oldAmbient.every(id=>covered.has(id)),'Upstream startup packs must cover all fork silent maps');
    delete candidateManifest.unavailableMapAmbient;
    assert.deepEqual(candidateManifest,incomingManifest,'Fork manifest has other changes: regenerate startup packs');
    writeFileSync(manifestPath,canonicalManifest);git('add','--',manifestPath);
    console.log('Migrated redundant ambient metadata to upstream startup pack index.');
  }
  git('add','--',precachePath,swPath,deploymentTest);
  console.log('Adopted upstream verified startup packs; retained fork recovery protocol.');
} else {
if(existsSync(precachePath)){
  const source=readFileSync(precachePath,'utf8');
  const fixed=source.replace('json.loads(path.read_text())','json.loads(path.read_text(encoding="utf-8"))')
    .replace('(root / "sw.js").read_text()','(root / "sw.js").read_text(encoding="utf-8")');
  if(fixed!==source){writeFileSync(precachePath,fixed);git('add','--',precachePath);}
}
// Keep the manifest-driven bootstrap resources available even when the
// first page loaded before the service worker took control. Cache the
// essential set, not all stage maps or music.
if(existsSync(precachePath)){
  let source=readFileSync(precachePath,'utf8').replace(/\r\n/g,'\n');
  if(!source.includes('def startup_paths(root):')){
    const helper=[
      'def startup_paths(root):',
      '    """Resources loaded by the game startup manifest, before entering a map."""',
      '    root = Path(root)',
      '    assets = root / "assets"',
      '    manifest_path = assets / "manifest.json"',
      '    if not manifest_path.is_file():',
      '        return []',
      '    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))',
      '    names = {"assets/manifest.json"}',
      '    if not isinstance(manifest, dict):',
      '        return sorted(names)',
      '    def add(name, parent=assets):',
      '        path = parent / name',
      '        if Path(name).is_absolute() or ".." in Path(name).parts or not path.is_file():',
      '            raise TemplateError(f"Missing or invalid startup asset: {name}")',
      '        names.add(path.relative_to(root).as_posix())',
      '        return path',
      '    for key in ("icons", "str", "fxTextures"):',
      '        for name in manifest.get(key, {}).values():',
      '            add(name)',
      '    for item in manifest.get("items", {}).values():',
      '        add(item["icon"])',
      '    parade = {"poring", "goblin", "goblin_2", "goblin_3", "goblin_4", "goblin_5",',
      '              "goblin_archer", "steam_goblin", "kobold", "kobold_2", "kobold_3",',
      '              "kobold_archer", "petite", "petite_sky", "argos", "argiope",',
      '              "goblin_king", "goblin_leader", "kobold_leader"}',
      '    for ident, name in manifest.get("sprites", {}).items():',
      '        path = add(name)',
      '        if ident.startswith(("ui_", "npc_", "chest_")) or ident in parade:',
      '            add(json.loads(path.read_text(encoding="utf-8"))["image"], path.parent)',
      '    return sorted(names)',
      '',
      ''
    ].join('\n');
    source=replaceSettlementBoundary(source,'def asset_identity(folder):',helper+'def asset_identity(folder):');
    source=replaceSettlementBoundary(source,'    entries, shell = shell_manifest(root)\n    payload =',
      '    entries, shell = shell_manifest(root)\n    entries.extend([name, (root / name).stat().st_size] for name in startup_paths(root))\n    payload =');
    source=source.replace('sys.stdout.write(render(args.root))','sys.stdout.buffer.write(render(args.root).encode("utf-8"))');
    writeFileSync(precachePath,source);git('add','--',precachePath);
  }
  const swPath='ro-survivors-frontend-2026-12-02/sw.js';
  let sw=readFileSync(swPath,'utf8').replace(/\r\n/g,'\n');
  if(!sw.includes('const startupAssets = await caches.open(ASSETS);')){
    sw=replaceSettlementBoundary(sw,'  const cache = await caches.open(SHELL);\n  await Promise.all(PRECACHE.map(async ([u]) => {',
      '  const cache = await caches.open(SHELL);\n  const startupAssets = await caches.open(ASSETS);\n  let next = 0;\n  async function download() {\n    while (next < PRECACHE.length) {\n      const [u, size] = PRECACHE[next++];\n      const target = u.startsWith("assets/") ? startupAssets : cache;\n      if (u.startsWith("assets/") && await target.match(u)) { loaded += size; void report(false); continue; }');
    sw=replaceSettlementBoundary(sw,'    await cache.put(u, res);\n  }));\n  await report(true);',
      '      await target.put(u, res);\n    }\n  }\n  await Promise.all(Array.from({ length: 12 }, () => download()));\n  await report(true);');
    // The startup manifest is fetched with a build query parameter.
    sw=replaceSettlementBoundary(sw,'    const hit = await cached(cache, req, { ignoreVary: true });\n    if (hit) return hit;\n    throw err;',
      '    const hit = await cached(cache, req, { ignoreVary: true, ignoreSearch: true });\n    if (hit) return hit;\n    throw err;');
    parse(sw);writeFileSync(swPath,sw);git('add','--',swPath);
  }
  let main=readFileSync(mainBundlePath,'utf8');
  if(main.includes('async function Rb(a=!1){if(!("serviceWorker"in navigator)||!navigator.serviceWorker.controller)return!1;')){
    main=replaceSettlementBoundary(main,'async function Rb(a=!1){if(!("serviceWorker"in navigator)||!navigator.serviceWorker.controller)return!1;',
      'async function Rb(a=!1){if(navigator.onLine===false||!("serviceWorker"in navigator)||!navigator.serviceWorker.controller)return!1;');
    parse(main);writeFileSync(mainBundlePath,main);git('add','--',mainBundlePath);
  }
  const deploymentTest='tests/deployment-check.test.mjs';
  let unit=readFileSync(deploymentTest,'utf8').replace(/\r\n/g,'\n');
  if(!unit.includes('startup assets are included without precaching entire maps')){
    unit=replaceSettlementBoundary(unit,'["package.json",17],["standalone-new.js",9],["style.css",16],',
      '["package.json",17],["standalone-new.js",9],["style.css",16],["assets/manifest.json",2],');
    unit+=[
      '',
      'test("startup assets are included without precaching entire maps",()=>fixture(({root})=>{',
      '  mkdirSync(join(root,"assets","sprites"));mkdirSync(join(root,"assets","icons"));mkdirSync(join(root,"assets","maps"));',
      '  writeFileSync(join(root,"assets","icons","item.png"),"icon");',
      '  writeFileSync(join(root,"assets","sprites","ui_demo.json"),JSON.stringify({image:"ui_demo.png"}));',
      '  writeFileSync(join(root,"assets","sprites","ui_demo.png"),"image");',
      '  writeFileSync(join(root,"assets","maps","optional.bin"),"map");',
      '  writeFileSync(join(root,"assets","manifest.json"),JSON.stringify({icons:{item:"icons/item.png"},sprites:{ui_demo:"sprites/ui_demo.json"},maps:{later:"maps/optional.bin"}}));',
      '  const files=render(root).precache.map(([name])=>name);',
      '  for(const name of ["assets/manifest.json","assets/icons/item.png","assets/sprites/ui_demo.json","assets/sprites/ui_demo.png"]) assert.ok(files.includes(name),name);',
      '  assert.ok(!files.includes("assets/maps/optional.bin"));',
      '}));',
      ''
    ].join('\n');
    parse(unit);writeFileSync(deploymentTest,unit);git('add','--',deploymentTest);
  }
}
}

// The local browser harness adds a large scenario dispatch before the normal
// tests. An upstream insertion at that same boundary must not replace it.
const browserHarness = 'tests/standalone-browser.mjs';
if (existsSync(browserHarness)) {
  const local = git('show', ours + ':' + browserHarness);
  const current = readFileSync(browserHarness, 'utf8');
  if (local.includes('--story-flow-only') && !current.includes('--story-flow-only')) {
    const base = git('show', ancestor + ':' + browserHarness);
    const incoming = git('show', upstream + ':' + browserHarness);
    const between = (start, end) => {
      assert.equal(incoming.split(start).length, 2, 'Missing or ambiguous upstream browser start');
      const from = incoming.indexOf(start);
      const to = incoming.indexOf(end, from + start.length);
      assert.ok(to > from, 'Missing upstream browser end');
      return incoming.slice(from, to);
    };
    const packing = '  if (process.env.RO_PACKING_BASELINE) {';
    const migration = '  report.migration = await page.evaluate(() => {';
    const gear = between('  report.gearDrops = await verifyGearDrops(page);', packing);
    const speed = between('  report.attackSpeedGS = await page.evaluate(() => {', migration);
    const pairs = [
      ['import { verifyCardScores, verifyMonsterCards } from "./monster-cards-browser.mjs";',
       'import { verifyCardScores, verifyMonsterCards } from "./monster-cards-browser.mjs";\nimport { verifyGearDrops } from "./gear-drops-browser.mjs";'],
      ['gearDrops:qi,translate:d', 'gearDrops:qi,gearRate:ry,dropEnemyGear:Is.prototype.dropEnemyGear,translate:d'],
      [' cardScore:Wl,gearScore:hl,jewelScore:nI,equippedStats:K5,',
       ' cardScore:Wl,gearScore:hl,jewelScore:nI,equippedStats:K5,\n bonusScore:gg,affixBonuses:Vv,removeCard:Xu,'],
      ['  const gearRoll="ge()<ry(gear.id,gear.rate,f)*i";\n  assert.equal(main.split(gearRoll).length-1,1);',
       '  const bossRoll = "ge() < bossChance", mobRoll = "ge() < ry(id, rate, false)", gearPick = "bP(ge(), weights)";\n  for (const roll of [bossRoll, mobRoll, gearPick]) assert.equal(main.split(roll).length-1,1);'],
      ['    .replace(gearRoll,"(window.__roGearDropRoll??ge())<ry(gear.id,gear.rate,f)*i")',
       '    .replace(bossRoll, "(window.__roGearDropRoll ?? ge()) < bossChance")\n    .replace(mobRoll, "(window.__roGearDropRoll ?? ge()) < ry(id, rate, false)")\n    .replace(gearPick, "bP(window.__roGearPick ?? ge(), weights)")'],
      [packing, gear + packing],
      [migration, speed + migration]
    ];
    // Check that these edits account for ALL incoming changes, not just a
    // subset. Unknown overlapping changes still require reconciliation.
    let expected = base;
    let merged = local;
    for (const [oldText, newText] of pairs) {
      expected = replaceSettlementBoundary(expected, oldText, newText);
      merged = replaceSettlementBoundary(merged, oldText, newText);
    }
    assert.equal(expected, incoming, 'Unreconciled upstream browser harness changes');
    parse(merged);
    writeFileSync(browserHarness, merged);
    git('add', '--', browserHarness);
    console.log('Preserved local browser scenarios and upstream gear/attack-speed tests.');
  }
}

// A failed service worker install must fail the browser test within a
// bounded time rather than hang indefinitely on navigator.serviceWorker.ready.
const offlineBrowserPath='tests/standalone-browser.mjs';
if(existsSync(offlineBrowserPath)){
  let source=readFileSync(offlineBrowserPath,'utf8').replace(/\r\n/g,'\n');
  const old='  report.cache=await offline.evaluate(async()=>{\n    await navigator.serviceWorker.ready;';
  if(source.includes(old)&&!source.includes('await offline.waitForFunction(()=>!!navigator.serviceWorker.controller,undefined,{timeout:120000});')){
    source=replaceSettlementBoundary(source,old,
      '  await offline.waitForFunction(()=>!!navigator.serviceWorker.controller,undefined,{timeout:120000});\n  report.cache=await offline.evaluate(async()=>{\n    await navigator.serviceWorker.ready;');
    source=replaceSettlementBoundary(source,'  // Registration can become ready before clients.claim() controls this first tab.\n  await offline.waitForFunction(()=>!!navigator.serviceWorker.controller);\n','');
    writeFileSync(offlineBrowserPath,source);git('add','--',offlineBrowserPath);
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

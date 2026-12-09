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
  writeFileSync(path,merged);
  git('add','--',path);
  console.log('Declaration-level upstream-first merge: '+path);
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

// A line or declaration merge can silently remove a needed import or helper.
// Detect these concrete runtime regressions before launching expensive tests.
const unresolved = source => new Set(scope.analyze(parse(source),{
  ecmaVersion:2022,sourceType:'module',optimistic:true,ignoreEval:true
}).globalScope.through.map(r=>r.identifier.name));
for (const path of modified(ours).filter(path=>upstreamPaths.has(path))) {
  const known = new Set([...unresolved(git('show',ours+':'+path)),...unresolved(git('show',upstream+':'+path))]);
  const dangling = [...unresolved(readFileSync(path,'utf8'))].filter(name=>!known.has(name)).sort();
  assert.deepEqual(dangling,[], 'Unresolved merged runtime dependencies: '+path);
}

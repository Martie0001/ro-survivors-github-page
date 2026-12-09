import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const acorn = require(resolve(process.env.RO_ACORN_PATH));
const parse = source => acorn.parse(source, {ecmaVersion:'latest',sourceType:'module',allowHashBang:true});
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
const modified = revision => git('diff','--no-renames','--name-only','-z','--diff-filter=M',ancestor,revision,'--',build)
  .split('\0').filter(path=>path.startsWith(build)&&path.endsWith('.js'));
const upstreamPaths = new Set(modified(upstream));
for (const path of modified(ours).filter(path=>upstreamPaths.has(path))) {
  const versions = [ancestor,ours,upstream].map(rev=>git('show',rev+':'+path));
  const merged = mergeLogical(...versions);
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

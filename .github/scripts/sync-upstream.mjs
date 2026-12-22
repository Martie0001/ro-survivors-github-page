// Resolve the conflicts left by a normal `git merge <upstream>`.
// The fork keeps only a few deliberate changes (battle/enemy speed and the
// game-library integration). Upstream edits merge normally; JavaScript files
// that conflict on physical lines are retried token by token, and index.html is
// merged without its generated preload hints.
// Anything still overlapping stops the sync instead of dropping fork changes.
import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const acorn = require(resolve(process.env.RO_ACORN_PATH));
const parse = source => acorn.parse(source, {ecmaVersion:'latest',sourceType:'module',allowHashBang:true});
const git = (...args) => execFileSync('git',args,{encoding:'utf8',maxBuffer:100*1024*1024});

// Split exactly into tokens, each carrying the whitespace before it, so
// edits in different parts of one long minified line merge independently.
function records(source) {
  const chunks = [];
  let cursor = 0;
  for (const token of acorn.tokenizer(source,{ecmaVersion:'latest',sourceType:'module',allowHashBang:true})) {
    chunks.push(source.slice(cursor,token.end));
    cursor = token.end;
  }
  chunks.push(source.slice(cursor));
  assert.equal(chunks.join(''),source);
  return chunks;
}

function mergeFiles(versions) {
  const temp = mkdtempSync(join(tmpdir(),'ro-sync-'));
  try {
    const paths = ['ours','base','theirs'].map(name=>join(temp,name));
    const [base,ours,theirs] = versions;
    [ours,base,theirs].forEach((source,i)=>writeFileSync(paths[i],source));
    const result = spawnSync('git',['merge-file','--diff-algorithm=histogram','-p',...paths],
      {encoding:'utf8',maxBuffer:100*1024*1024});
    return result.status === 0 ? result.stdout : null;
  } finally {
    rmSync(temp,{recursive:true,force:true});
  }
}

// One token per line lets git merge edits inside one minified line.
function mergeTokens(versions) {
  const merged = mergeFiles(versions.map(source=>records(source).map(s=>JSON.stringify(s)).join('\n')+'\n'));
  if (merged === null) return null;
  const source = merged.trimEnd().split('\n').filter(Boolean).map(line=>JSON.parse(line)).join('');
  parse(source);
  return source;
}

// index.html carries generated preload hints that collide on almost every
// release. Merge without them; refresh-startup-preloads.mjs rebuilds them.
const page = 'ro-survivors-frontend-2026-12-02/index.html';
const rebuildsHints = existsSync('ro-survivors-frontend-2026-12-02/assets/startup-packs.json')
  && existsSync('scripts/build-startup-packs.mjs');
const withoutHints = source => source.replace(/^ *<link data-startup-(?:pack|module) .*\r?\n/gm,'');

const [ours,upstream] = process.argv.slice(2);
assert.match(ours,/^[0-9a-f]{40}$/);
assert.match(upstream,/^[0-9a-f]{40}$/);
const base = git('merge-base',ours,upstream).trim();
const conflicts = [...new Set(git('ls-files','--unmerged','-z').split('\0').filter(Boolean)
  .map(record=>record.slice(record.indexOf('\t')+1)))];
const blocked = [];
for (const path of conflicts) {
  const show = rev => { try { return git('show',rev+':'+path); } catch { return null; } };
  const versions = [base,ours,upstream].map(show);
  let merged = null;
  if (versions.every(v=>v!==null)) {
    if (path.endsWith('.js')) merged = mergeTokens(versions);
    else if (path === page && rebuildsHints) merged = mergeFiles(versions.map(withoutHints));
  }
  if (merged === null) { blocked.push(path); continue; }
  writeFileSync(path,merged);
  git('add','--',path);
  console.log('Merged automatically: '+path);
}
if (blocked.length) {
  console.error('Upstream and fork both changed the same code; resolve manually:\n  '+blocked.join('\n  '));
  process.exit(1);
}

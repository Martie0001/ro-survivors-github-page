import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const git = (...args) => execFileSync('git', args, {encoding:'utf8', maxBuffer:32*1024*1024});
const upstream = process.argv[2];
assert.match(upstream,/^[0-9a-f]{40}$/);
// Snapshot the index before issuing any writes. Multiple stages can name the
// same path; each path must be resolved only once.
const conflicts = new Set(git('ls-files','--unmerged','-z').split('\0').filter(Boolean).map(record=>{
  const tab = record.indexOf('\t');
  assert.ok(tab >= 0, 'Invalid index entry');
  return record.slice(tab+1);
}));
for (const path of conflicts) {
  assert.ok(!path.startsWith('.github/'), 'Unexpected protected workflow conflict');
  console.log('Upstream conflict resolution: '+path);
  const exists = git('--literal-pathspecs','ls-tree','--full-tree','-z',upstream,'--',path).length > 0;
  if (exists) git('--literal-pathspecs','restore','--source='+upstream,'--staged','--worktree','--',path);
  else git('--literal-pathspecs','rm','-f','--ignore-unmatch','--',path);
}
assert.equal(git('ls-files','--unmerged','-z'),'','Unresolved merge index');

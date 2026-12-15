import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
const upstream=process.argv[2];
assert.match(upstream,/^[a-f0-9]{40}$/);
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:100*1024*1024});
const policy=JSON.parse(readFileSync('.github/fork-ownership.json','utf8'));
const root='ro-survivors-frontend-2026-12-02/';
const rule=policy.upstreamOwnedWhenPresent;
if(existsSync(root+rule.feature)){
  for(const file of rule.files){
    const source=git('show',upstream+':'+file);
    writeFileSync(file,source);
    git('add','--',file);
  }
  // The official regression tests both promoted and advanced recipes,
  // character eligibility, atomic rejection and applied combat modifiers.
  // The superseded local test assumes globally available recipes.
  const browser='tests/standalone-browser.mjs';
  let source=readFileSync(browser,'utf8');
  source=source.replace('saveLocalJewelSocket,jewelRecipeTable,nativeJewelRecipes:()=>Gr,Vu,pg,Eh,tx,','saveLocalJewelSocket,Eh,tx,').replace('saveLocalJewelSocket,Vu,Eh,tx,','saveLocalJewelSocket,Eh,tx,');
  const start=source.indexOf('  } else if (process.argv.includes("--jewel-recipes-only")) {');
  if(start>=0){
    const end=source.indexOf('  } else if (process.argv.includes("--waghnak-jewel-save-only")) {',start+1);
    if(source.slice(start,end).includes('t.jewelRecipeTable()')){
      assert.ok(end>start&&source.includes('import { verifySkillJewels }'),'Native jewel regression missing');
      source=source.slice(0,start)+'  } else if (process.argv.includes("--jewel-recipes-only")) {\n    report.skillJewels=await verifySkillJewels(page);\n    await context.close();\n'+source.slice(end);
    }
  }
  assert.ok(!source.includes('jewelRecipeTable'),'Obsolete jewel test dependency');
  writeFileSync(browser,source);git('add','--',browser);
  console.log('Native jeweler ownership restored; native character-gated regression retained.');
}
const controls=root+'standalone-battle-controls.js';
if(existsSync(root+'fork-speed-policy.js')){
  let source=readFileSync(controls,'utf8').replace(/\r\n/g,'\n');
  const old='const ORIGINAL_SPEEDS = [1, 2, 3];\nconst SPEEDS = [1, 2, 3, 4, 5];\nconst ENEMY_SPEEDS = [1, 1.5, 1.75, 2, 3, 4, 5];';
  const next='import { soloSpeedPolicy } from "./fork-speed-policy.js";\nconst ORIGINAL_SPEEDS = soloSpeedPolicy.originalGameSpeeds;\nconst SPEEDS = soloSpeedPolicy.gameSpeeds;\nconst ENEMY_SPEEDS = soloSpeedPolicy.enemySpeeds;';
  if(!source.includes('from "./fork-speed-policy.js"')){
    assert.ok(source.includes(old),'Speed policy boundary changed');
    source=source.replace(old,next);
  }
  source=source.replace('extended ? 5 : original','extended ? soloSpeedPolicy.maxEnemySpeed : original')
    .replace('Math.min(5, speed) / 1.75','Math.min(soloSpeedPolicy.maxEnemySpeed, speed) / soloSpeedPolicy.spawnThreshold')
    .replace('Math.ceil(3 * pace) : 5','Math.ceil(3 * pace) : soloSpeedPolicy.originalStepBudget');
  assert.ok(source.includes('soloSpeedPolicy.maxEnemySpeed')&&source.includes('soloSpeedPolicy.spawnThreshold'),'Local speed policy disconnected');
  writeFileSync(controls,source);git('add','--',controls);
}

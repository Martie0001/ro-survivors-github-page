import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../ro-survivors-frontend-2026-12-02/build/soul_linker-JI7_ZzFw.js", import.meta.url), "utf8");
function extract(start, end) {
  assert.equal(source.split(start).length - 1, 1, start);
  const i = source.indexOf(start), j = source.indexOf(end, i + start.length);
  assert.ok(j > i, end);
  return source.slice(i, j);
}
const constants = extract("const TAEKWON_KICK_IDS", "const __vite__mapDeps");
const methods = extract("power(e){", "poisonX(e)") + extract("mod(e){const a=e.skillMod(this.id)", "finalCooldown(e)");
const ctx = vm.createContext({gU: [], _u: () => 0, Ap: {}, MU: () => 0});
vm.runInContext(constants + "\nclass Weapon {" + methods + "}\nthis.Weapon = Weapon;", ctx);
test("upstream four kicks choose stronger power and multiply damage by 2.5", () => {
  const stats = {powerMelee: 2, powerMagic: 4, skillMelee: 1, skillMagic: 1, areaSkillDmg: .25};
  const game = {stats, skillMod: () => ({dmg: 0}), sharedUpgrades: () => ({up: {}}), buffValue: () => 0};
  for (const id of ["tornado_kick","heel_drop","roundhouse","counter_kick","bash"]) {
    const w = Object.assign(new ctx.Weapon(), {id, has: tag => ["physical","melee","area"].includes(tag), usesTargetCharge: () => false, rush: 0, rushStep: 0, dmgScale: 1, mirrorMult: 1, towerExtra: () => ({})});
    const kick = id !== "bash";
    assert.equal(w.power(game), kick ? 5 : 2.5);
    assert.equal(w.mod(game).dmg + 1, kick ? 12.5 : 2.5);
    stats.powerMelee = 6;
    assert.equal(w.power(game), 7.5);
    stats.powerMelee = 2;
  }
});

test("second-job damage floor preserves healing, buff, control, orbit and higher existing scale", () => {
  const context = vm.createContext({rt: {}, AT: {}, PT: {}, ET: {}, Kf: {}, CT: {}, Uf: 3, uf: id => context.PT[id], cf: () => [], j1: () => null, Wf: row => {context.rt[row.id] = row;}, hy: 8});
  vm.runInContext(constants + extract("function Ye(t,e,a,o,s,n=hy)", "const Tp=") + extract("function Ae(t,e,a,o,s,n,r=8)", "function YT("), context);
  // Test the invariant separately from upstream's versioned balance tables.
  // A newer upstream may intentionally change these multipliers; the formula,
  // exclusions and higher base scale must still work without undoing its tuning.
  const second = vm.runInContext("typeof SECOND_JOB_DAMAGE_TUNING === 'undefined' ? {} : SECOND_JOB_DAMAGE_TUNING", context);
  const first = vm.runInContext("typeof FIRST_JOB_DAMAGE_TUNING === 'undefined' ? {} : FIRST_JOB_DAMAGE_TUNING", context);
  const factor = id => (second[id] ?? 1) * (first[id] ?? 1);
  for (const [id, type, base, expectedFloor] of [["bowling_bash","area",1,1.3],["sanctuary","area",1,1],["deluge","area",1,1],["buff_example","buff",1,1],["control_example","control",1,1],["orbit_example","orbit",1,1],["strong_example","area",1.8,1.8],["untuned_second_job_example","area",1,1.3]]) {
    context.Ae(id,id,id,{cd: 4,type,tags: []},()=>"",()=>({dmgScale:base,cooldown:()=>4}));
    assert.equal(context.rt[id].create().dmgScale,expectedFloor*factor(id),id);
  }
  for(const [id,expected] of Object.entries(second)) {
    if(context.rt[id])continue;
    context.Ae(id,id,id,{cd:4,type:"area",tags:[]},()=>"",()=>({dmgScale:1,cooldown:()=>4}));
    assert.equal(context.rt[id].create().dmgScale,1.3*expected*(first[id]??1),id);
  }
  context.AT.bash = 4;
  context.PT.bash = "area";
  context.Ye("bash","bash","bash",()=>"",()=>({dmgScale:1,cooldown:()=>4}));
  assert.equal(context.rt.bash.create().dmgScale,factor("bash"));
});

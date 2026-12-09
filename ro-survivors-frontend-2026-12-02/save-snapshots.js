// Native RO save-transfer payloads; never change live game storage.
export const defaults = Object.freeze({limit:5, interval:5, settlement:true, floor:true, exit:true, town:true, progress:true, resume:true});
export function snapshotSettings(value={}) {
  const result={limit:Math.min(20,Math.max(3,Number.isInteger(value.limit)?value.limit:5)),
    interval:[1,3,5,10,15,30].includes(value.interval)?value.interval:5};
  for(const key of ["settlement","floor","exit","town","progress","resume"]) result[key]=typeof value[key]==="boolean"?value[key]:defaults[key];
  return result;
}
const charactersKey="ro-survivors.characters.v1",runPrefix="ro-survivors.run.v1.";
const characters=save=>save?.data?.[charactersKey]??[];
const runs=save=>Object.entries(save?.data??{}).filter(([key])=>key.startsWith(runPrefix));
export function hasSavedProgress(save) {
  return characters(save).length>0||Object.keys(save?.data??{}).some(key=>key!==charactersKey);
}
const newest=(a,b)=>b.createdAt-a.createdAt||b.id.localeCompare(a.id);
export function pruneAuto(rows,limit) {
  return rows.filter(r=>r.kind==="auto").sort(newest).slice(limit).map(r=>r.id);
}
export function pruneSnapshots(rows,limit) {
  return [...pruneAuto(rows,limit),...rows.filter(r=>r.kind==="resume").sort(newest).slice(1).map(r=>r.id)];
}
function canonical(value) {
  if(Array.isArray(value)) return value.map(canonical);
  if(value!==null&&typeof value==="object") return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
  return value;
}
export function progressSignature(save) {return JSON.stringify(canonical(save.data));}
// Exclude volatile run/checkpoint data from historical snapshot decisions.
export function durableSignature(save) {
  const data=Object.fromEntries(Object.entries(save?.data??{}).filter(([key])=>!key.startsWith(runPrefix)));
  if(Array.isArray(data[charactersKey])) data[charactersKey]=data[charactersKey].map(c=>{
    if(!c.standaloneTower)return c;
    const {session,serial,...tower}=c.standaloneTower;
    return {...c,standaloneTower:tower};
  });
  return JSON.stringify(canonical(data));
}
export function hasActiveRun(save) {
  return runs(save).length>0||characters(save).some(c=>{
    const s=c.standaloneTower?.session;
    return s?.mode==="score"&&["active","suspended"].includes(s.status)&&!s.resumed&&!!s.checkpoint;
  });
}
export function snapshotEvents(previous,current,previousScene,currentScene,sceneStart=previous) {
  const oldChars=new Map(characters(previous).map(c=>[c.id,c]));
  let settlement=false,floor=false;
  for(const c of characters(current)){
    const old=oldChars.get(c.id);if(!old)continue;
    const s=c.standaloneTower?.session,o=old.standaloneTower?.session;
    settlement ||= (c.record?.runs??0)>(old.record?.runs??0)||(s?.run===o?.run&&s?.status==="finished"&&o?.status!=="finished");
    floor ||= (s?.run&&(s.creditedThrough??0)>(s.run===o?.run?(o.creditedThrough??0):((s.wave??1)-1)))||(c.endless?.best??0)>(old.endless?.best??0)||(c.standaloneTower?.floors?.next??0)>(old.standaloneTower?.floors?.next??0);
  }
  const changed=durableSignature(previous)!==durableSignature(current);
  const exited=previousScene==="battle"&&["town","select"].includes(currentScene);
  const sceneChanged=currentScene==="town"&&previousScene!=="town"&&progressSignature(sceneStart)!==progressSignature(current);
  return {settlement:!!settlement,floor:!!floor,exit:exited&&hasActiveRun(current),town:currentScene==="town"&&previousScene!=="town"&&sceneChanged,progress:changed&&!settlement&&!floor};
}
export function eventLabel(events,settings) {
  for(const [key,label] of [["settlement","關卡結算"],["floor","無盡塔樓層"],["exit","中途退出"],["town","返回城鎮"],["progress","角色／帳號進度"]]){
    if(events[key]&&settings[key])return label;
  }
  return "";
}
export function makeSnapshot(save,kind,label="",now=Date.now(),id=crypto.randomUUID()) {
  if(!["auto","resume","manual","before-restore"].includes(kind)||!Number.isFinite(now)) throw Error("Invalid snapshot");
  return {id,kind,label:String(label).slice(0,80),createdAt:now,save};
}
const dbName="ro-survivors.snapshots.v1";
export function openSnapshots(indexedDB=globalThis.indexedDB) {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(dbName,1);
    req.onupgradeneeded=()=>req.result.createObjectStore("snapshots",{keyPath:"id"});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(Error("Snapshot database blocked"));
  });
}
export async function listSnapshots() {
  const db=await openSnapshots();
  try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction("snapshots","readonly"),req=tx.objectStore("snapshots").getAll();
    req.onsuccess=()=>resolve(req.result.sort(newest));
    req.onerror=()=>reject(req.error);
  });}finally{db.close();}
}
export async function storeSnapshot(row,limit) {
  const db=await openSnapshots();
  try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction("snapshots","readwrite"),store=tx.objectStore("snapshots"),req=store.getAll();
    let saved=null;
    req.onsuccess=()=>{
      const rows=req.result;
      const latest=rows.filter(r=>r.kind===row.kind).sort(newest)[0];
      const rolling=row.kind==="resume"||row.kind==="auto";
      if(!rolling||!latest||progressSignature(latest.save)!==progressSignature(row.save)){
        if(row.kind!=="resume"||!latest||newest(row,latest)<0){store.add(row);rows.push(row);saved=row;}
      }
      for(const id of pruneSnapshots(rows,limit))store.delete(id);
    };
    tx.oncomplete=()=>resolve(saved);
    tx.onabort=tx.onerror=()=>reject(tx.error??Error("Snapshot transaction failed"));
  });}finally{db.close();}
}
export async function createSnapshot({read,kind="auto",label="",settings=defaults}) {
  const save=read();
  if(["auto","resume"].includes(kind)&&!hasSavedProgress(save))return null;
  return storeSnapshot(makeSnapshot(save,kind,label),snapshotSettings(settings).limit);
}

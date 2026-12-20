import {createSnapshot,listSnapshots,snapshotSettings,defaults,hasSavedProgress,hasActiveRun,snapshotEvents,eventLabel,progressSignature} from "./save-snapshots.js";
const key="ro-survivors.snapshot-settings.v1";
const triggers=[["settlement","關卡通關或死亡結算"],["floor","無盡塔樓層通關"],["exit","中途退出戰鬥"],["town","返回城鎮且進度有變更"],["progress","角色或帳號資料變更（合併備份）"],["resume","定期備份既有續玩檢查點"]];
export function installSnapshotUI({actions,read,validate,restore,isSelecting}){
  const trusted=new Set([location.hostname==="127.0.0.1"?"http://127.0.0.1:5175":"https://mm.martie0906.workers.dev"]);
  let settings=defaults;
  try{settings=snapshotSettings(JSON.parse(localStorage.getItem(key)||"{}"));}catch{}
  let busy=false,timer,disposed=false,parentOrigin=null,previous=null,previousScene="",sceneStart=null,pendingProgressAt=0,nextResumeAt=0;
  const visible=id=>{const n=document.getElementById(id);return !!n&&!n.classList.contains("hidden");};
  const scene=()=>isSelecting()?"select":visible("lobby-ui")?"town":visible("hud")?"battle":"other";
  const button=document.createElement("button");
  button.type="button";button.className="ro-btn small";button.id="snapshot-manager";
  button.textContent="時間快照";actions.append(button);
  const dialog=document.createElement("dialog");dialog.id="snapshot-dialog";
  Object.assign(dialog.style,{background:"#18242b",color:"#fff",maxWidth:"min(90vw,600px)",width:"520px",maxHeight:"80vh",overflow:"auto",border:"1px solid #a99570",padding:"20px",zIndex:"9999"});
  document.body.append(dialog);
  function el(tag,text){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;}
  function control(text,run){const node=el("button",text);node.type="button";node.className="ro-btn small";node.onclick=run;return node;}
  function updateSettings(value){const next=snapshotSettings(value);localStorage.setItem(key,JSON.stringify(next));settings=next;nextResumeAt=0;if(!next.progress)pendingProgressAt=0;return next;}
  const emit=row=>{if(row&&parentOrigin)window.parent.postMessage({channel:"enroth-save-v1",event:"snapshot",snapshot:row},parentOrigin);};
  const saveCopy=async(kind,label,save)=>{const row=await createSnapshot({read:()=>validate(save),kind,label,settings});emit(row);return row;};
  async function capture(kind,label=""){
    if(busy)return null;
    busy=true;
    try{return await saveCopy(kind,label,read());}finally{busy=false;}
  }
  // Observe completed native storage writes; never force the running game to save.
  // Closely spaced progress edits are combined, while run checkpoints use a separate slot.
  async function observe(){
    if(disposed||busy)return;
    busy=true;
    try{
      const current=read(),observedScene=scene(),currentScene=observedScene==="other"?previousScene:observedScene,now=Date.now();
      if(!previous){previous=current;sceneStart=current;previousScene=currentScene;return;}
      const changed=progressSignature(previous)!==progressSignature(current);
      const events=snapshotEvents(previous,current,previousScene,currentScene,sceneStart??previous);
      const immediate=eventLabel({...events,progress:false},settings);
      if(events.progress&&settings.progress)pendingProgressAt=now+10000;
      const label=immediate||(pendingProgressAt&&now>=pendingProgressAt?"角色／帳號進度":"");
      if(label){
        await saveCopy("auto",label,current);
        pendingProgressAt=0;
      }
      const active=hasActiveRun(current),wasActive=hasActiveRun(previous);
      if(settings.resume&&((active&&now>=nextResumeAt)||immediate||label||(wasActive&&!active))){
        await saveCopy("resume",active?"最新續玩檢查點":"最新已保存進度",current);
        nextResumeAt=now+settings.interval*60000;
      }
      if(changed)previous=current;
      if(currentScene!==previousScene){sceneStart=current;if(currentScene==="select"&&parentOrigin)window.parent.postMessage({channel:"enroth-save-v1",event:"selection"},parentOrigin);}
      previousScene=currentScene;
    }finally{busy=false;}
  }
  async function apply(save,{emptyOnly=false,expectedDigest=null}={}){
    if(!isSelecting())throw Error("請返回角色選擇畫面");
    if(busy)throw Error("存檔處理中");
    const validated=validate(save);
    busy=true;
    try{
      const before=read(),signature=progressSignature(before);
      if(emptyOnly&&hasSavedProgress(before))throw Error("本機已有進度，請手動選擇還原");
      if(expectedDigest){const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(signature));const actual=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");if(actual!==expectedDigest)throw Error("本機進度已變更，請重新比較");}
      const backup=await createSnapshot({read:()=>validate(before),kind:"before-restore",label:"還原前備份",settings});
      emit(backup);
      if(!isSelecting()||progressSignature(read())!==signature)throw Error("本機進度或畫面已變更，請重新比較");
      restore(validated);
      previous=read();sceneStart=previous;previousScene=scene();pendingProgressAt=0;nextResumeAt=0;
    }finally{busy=false;}
  }
  async function render(message=""){
    const rows=await listSnapshots();
    dialog.replaceChildren(el("h2","RO 倖存者 · 時間快照設定"));
    const info=el("p",message||"歷史快照按遊戲事件建立；最新續玩備份獨立保留 1 份，手動與還原前備份不受循環影響。");
    dialog.append(info);
    const form=el("div");
    for(const [field,values,label] of [["limit",[3,5,10,15,20],"歷史快照保留份數"],["interval",[1,3,5,10,15,30],"續玩備份間隔（分鐘）"]]){
      const l=el("label",label+" "),s=el("select");
      for(const n of values){const o=el("option",String(n));o.value=String(n);o.selected=n===settings[field];s.append(o);}
      s.onchange=()=>{try{updateSettings({...settings,[field]:Number(s.value)});info.textContent="設定已保存";}catch(e){info.textContent=e.message;}};
      l.append(s);form.append(l," ");
    }
    dialog.append(form);
    for(const [field,label] of triggers){
      const l=el("label"),check=el("input");check.type="checkbox";check.checked=settings[field];
      l.style.display="block";l.append(check," "+label);dialog.append(l);
      check.onchange=()=>{try{updateSettings({...settings,[field]:check.checked});info.textContent="設定已保存";}catch(e){check.checked=settings[field];info.textContent=e.message;}};
    }
    const name=el("input");name.placeholder="手動存檔名稱（選填）";name.maxLength=80;
    const run=async(fn)=>{try{await fn();await render("操作成功");}catch(e){info.textContent="操作失敗："+e.message;}};
    dialog.append(name,control("建立手動快照",()=>void run(async()=>{if(!await capture("manual",name.value))throw Error("存檔處理中");})));
    const kinds={auto:"歷史",resume:"最新續玩／進度",manual:"手動","before-restore":"還原前"};
    for(const row of rows){
      const entry=el("p",new Date(row.createdAt).toLocaleString()+" · "+kinds[row.kind]+" "+row.label+" ");
      entry.append(control("還原",()=>{entry.append(el("span"," 確認還原？會先備份目前進度。 "),control("確認",()=>void run(()=>apply(row.save))));}));dialog.append(entry);
    }
    dialog.append(control("關閉",()=>dialog.close()));
  }
  button.onclick=async()=>{try{await render();dialog.showModal();}catch(e){alert("無法載入快照："+e.message);}};
  const onMessage=async event=>{
    if(event.source!==window.parent||!trusted.has(event.origin))return;
    const m=event.data;
    if(m?.channel!=="enroth-save-v1"||typeof m.id!=="string")return;
    parentOrigin=event.origin;
    let value;
    try{
      if(m.action==="list"||m.action==="state"){const rows=await listSnapshots(),current=read();value={rows,settings,hasProgress:hasSavedProgress(current),isSelecting:isSelecting(),...(m.action==="state"?{save:current}: {})};}
      else if(m.action==="capture"){if(!isSelecting()&&m.kind!=="auto")throw Error("請先返回角色選擇畫面");value=await capture(m.kind==="manual"?"manual":"auto",m.label);}
      else if(m.action==="restore"){await apply(m.save,{emptyOnly:m.emptyOnly===true,expectedDigest:m.expectedDigest});value=true;}
      else if(m.action==="settings")value=updateSettings(m.settings);
      else throw Error("Unknown snapshot action");
      event.source.postMessage({channel:m.channel,id:m.id,ok:true,value},event.origin);
    }catch(e){event.source.postMessage({channel:m.channel,id:m.id,ok:false,error:e.message},event.origin);}
  };
  window.addEventListener("message",onMessage);
  const tick=()=>void observe().catch(e=>console.warn("RO snapshot",e));
  const onNativeSave=()=>queueMicrotask(tick);
  const stop=()=>{disposed=true;clearInterval(timer);window.removeEventListener("message",onMessage);window.removeEventListener("ro-native-save",onNativeSave);document.removeEventListener("visibilitychange",tick);};
  window.addEventListener("pagehide",e=>{if(!e.persisted)stop();});
  window.addEventListener("ro-native-save",onNativeSave);
  document.addEventListener("visibilitychange",tick);
  tick();timer=setInterval(tick,2000);
}

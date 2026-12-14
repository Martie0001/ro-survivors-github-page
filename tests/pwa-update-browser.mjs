// Isolated HTTP fixture: reproduce an old cache-first worker under a cross-origin iframe.
// No live account data or production game assets are used.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=new URL('../ro-survivors-frontend-2026-12-02/',import.meta.url);
const template=readFileSync(new URL('sw.js',root),'utf8');
const update=readFileSync(new URL('update.html',root),'utf8');
const oldShell='ro-shell-111111111111',newShell='ro-shell-222222222222';
const oldAssets='ro-assets-111111111111',newAssets='ro-assets-222222222222';
const sha=s=>createHash('sha256').update(s).digest('hex');
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64');
const index=v=>`<!doctype html><p id="version">${v}</p><script>navigator.serviceWorker.register('sw.js',{updateViaCache:'none'});</script>`;
const oldWorker=`const SHELL='${oldShell}', ASSETS='${oldAssets}', RELEASE='1.7.0';
const scope=new URL(self.registration.scope);
self.addEventListener('install',e=>e.waitUntil((async()=>{
  await (await caches.open(SHELL)).addAll(['index.html','release.json']);
  await (await caches.open(ASSETS)).addAll(['assets/same.txt','assets/changed.txt']);
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{if(e.data?.t==='release?')e.ports[0].postMessage({t:'release',release:RELEASE});});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(u.origin!==scope.origin || !u.pathname.startsWith(scope.pathname))return;
  e.respondWith((async()=>{const asset=u.pathname.includes('/assets/');
    const cache=await caches.open(asset?ASSETS:SHELL);
    return (await cache.match(u.pathname===scope.pathname?new URL('index.html',scope):e.request,{ignoreSearch:true}))||fetch(e.request);
  })());
});`;
let version='1.7.0', assetsRequests=[];
const newWorker=template.replace('ro-shell-__SHELL__',newShell).replace('ro-assets-__ASSETS__',newAssets)
  .replace("'__RELEASE__'",'"1.8.1"')
  .replace('__PRECACHE__',b64([['index.html',Buffer.byteLength(index('1.8.1'))],['release.json',19],['assets/same.txt',4],['assets/changed.txt',3]]))
  .replace('__ASSET_HASHES__',b64({'assets/same.txt':sha('same'),'assets/changed.txt':sha('new')}));
const game=createServer((req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  res.setHeader('Cache-Control','no-store');
  if(path==='/game/'||path==='/game/index.html'){res.setHeader('Content-Type','text/html');return res.end(index(version));}
  if(path==='/game/update.html'){res.setHeader('Content-Type','text/html');return res.end(update);}
  if(path==='/game/sw.js'){res.setHeader('Content-Type','text/javascript');return res.end(version==='1.7.0'?oldWorker:newWorker);}
  if(path==='/game/release.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({version}));}
  if(path.startsWith('/game/assets/')){assetsRequests.push(path);return res.end(path.endsWith('same.txt')?'same':version==='1.7.0'?'old':'new');}
  res.statusCode=404;res.end();
});
const listen=server=>new Promise(resolve=>server.listen(0,resolve));
let parent,browser,context;
try{
  await listen(game);
  const base='http://localhost:'+game.address().port+'/game/';
  parent=createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(`<!doctype html><iframe id="ro" src="${base}" sandbox="allow-scripts allow-same-origin allow-downloads"></iframe>`);});
  await listen(parent);
  browser=await chromium.launch({headless:true,channel:process.env.RO_TEST_BROWSER||'chrome'});
  context=await browser.newContext();
  const page=await context.newPage();
  const parentUrl='http://127.0.0.1:'+parent.address().port;
  await page.goto(parentUrl);
  let frame=page.frames().find(f=>f.url().startsWith(base));
  await frame.locator('#version').waitFor();
  await frame.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:20000});
  await frame.evaluate(()=>localStorage.setItem('ro-save-fixture','existing-progress'));
  assert.equal(await frame.locator('#version').innerText(),'1.7.0');
  // Keep another game frame open: the updater must not activate over it.
  const other=await context.newPage();await other.goto(parentUrl);
  const otherFrame=other.frames().find(f=>f.url().startsWith(base));
  await otherFrame.locator('#version').waitFor();
  await otherFrame.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:20000});
  version='1.8.1';assetsRequests=[];
  await page.locator('#ro').evaluate((el,url)=>el.src=url,base+'update.html');
  const embedded=page.frameLocator('#ro');
  await embedded.locator('#status').filter({hasText:'請先儲存並關閉其他 RO 遊戲分頁'}).waitFor({timeout:30000});
  assert.equal(await otherFrame.locator('#version').innerText(),'1.7.0');
  assert.deepEqual(assetsRequests,[],'upgrade must not preload all assets');
  await other.close();
  await embedded.locator('#version').filter({hasText:'1.8.1'}).waitFor({timeout:30000});
  frame=page.frames().find(f=>f.url()===base);
  assert.equal(await frame.evaluate(()=>localStorage.getItem('ro-save-fixture')),'existing-progress');
  assert.equal(await frame.evaluate(async()=>await(await fetch('assets/same.txt')).text()),'same');
  assert.equal(await frame.evaluate(async()=>await(await fetch('assets/changed.txt')).text()),'new');
  assert.deepEqual(assetsRequests,['/game/assets/changed.txt'],'only changed asset fetched');
  assert.ok(await frame.evaluate(async()=>!!await (await caches.open('ro-assets-222222222222')).match('assets/same.txt')));
  // Reopening the entry on the current release should go straight back.
  await page.locator('#ro').evaluate((el,url)=>el.src=url,base+'update.html');
  await embedded.locator('#version').filter({hasText:'1.8.1'}).waitFor({timeout:30000});
  console.log('PASS: cross-origin iframe 1.7.0 → 1.8.1, other game protected, save preserved, only changed asset fetched, current release re-entry.');
}finally{
  await context?.close();await browser?.close();
  await Promise.all([game,parent].filter(Boolean).map(s=>new Promise(resolve=>s.close(resolve))));
}

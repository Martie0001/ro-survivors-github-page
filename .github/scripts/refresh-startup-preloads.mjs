// The fork adds static imports for local save snapshots and controls. Keep
// the upstream pack bytes untouched and derive preload hints from the merged
// import graph, using the same implementation as upstream's pack builder.
import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../ro-survivors-frontend-2026-12-02/',import.meta.url));
const indexPath=new URL('../../ro-survivors-frontend-2026-12-02/assets/startup-packs.json',import.meta.url);
const builder=new URL('../../scripts/build-startup-packs.mjs',import.meta.url);
if(existsSync(indexPath)&&existsSync(builder)){
  const {startupModules}=await import(builder.href);
  const page=new URL('index.html',new URL('../../ro-survivors-frontend-2026-12-02/',import.meta.url));
  const index=JSON.parse(readFileSync(indexPath,'utf8'));
  assert.ok(Array.isArray(index.startup?.packs)&&index.startup.packs.length,'Missing verified startup pack list');
  const original=readFileSync(page,'utf8');
  const html=original.replace(/^    <link data-startup-(pack|module) .*\r?\n/gm,'');
  assert.equal(html.split('  </head>').length,2,'Expected one HTML head');
  const modules=await startupModules(root,html);
  const hints=modules.map(name=>`    <link data-startup-module rel="modulepreload" crossorigin href="./${name}" />\n`).join('')
    +index.startup.packs.map(pack=>`    <link data-startup-pack rel="preload" as="fetch" fetchpriority="low" crossorigin href="./assets/${pack.file}" />\n`).join('');
  const next=html.replace('  </head>',hints+'  </head>');
  if(next!==original)writeFileSync(page,next);
  console.log(`Startup preloads: ${modules.length} static modules, ${index.startup.packs.length} verified packs.`);
}

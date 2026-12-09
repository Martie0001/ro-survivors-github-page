import {cpSync,mkdirSync,statSync} from "node:fs";
import {join,relative,resolve,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {GAME_DIRECTORY} from "./game-content.mjs";

const EXCLUDED_DIRECTORY="backup-info";

// Copy the game into the Pages staging folder. The game folder name lives in
// GAME_DIRECTORY, shared with the content fingerprint, not in pages.yml.
export function stagePages(destination,{root=process.cwd()}={}){
  if(!destination)throw new Error("Missing Pages staging folder");
  const source=join(root,GAME_DIRECTORY);
  if(!statSync(source).isDirectory())throw new Error(`Missing game folder ${GAME_DIRECTORY}`);
  mkdirSync(destination,{recursive:true});
  cpSync(source,destination,{
    recursive:true,
    verbatimSymlinks:true,
    // Only the top-level backup folder is skipped, matching the fingerprint.
    filter:path=>{
      const inside=relative(source,path);
      return inside!==EXCLUDED_DIRECTORY && !inside.startsWith(`${EXCLUDED_DIRECTORY}${sep}`);
    },
  });
  return destination;
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const destination=stagePages(process.argv[2]??join(process.env.RUNNER_TEMP??".","pages"));
    console.log(`Staged ${GAME_DIRECTORY} in ${destination}.`);
  }catch(error){console.error(error.message);process.exitCode=1;}
}

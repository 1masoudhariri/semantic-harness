// Local, revision-bound semantic continuity. No transcript or authorization transfer.
import {createHash,randomBytes} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdirSync,readFileSync,writeFileSync,renameSync,unlinkSync} from "node:fs";
import {join} from "node:path";
export const hash=value=>createHash("sha256").update(value).digest("hex");
export const git=(root,args)=>execFileSync("git",args,{cwd:root,encoding:"utf8",timeout:5000,maxBuffer:8*1024*1024,stdio:["ignore","pipe","pipe"]}).trim();
const validId=id=>typeof id==="string"&&/^[a-f0-9]{64}$/.test(id);
function readJson(path){try{return JSON.parse(readFileSync(path,"utf8"));}catch(e){if(e.code==="ENOENT")return null;throw e;}}
function atomic(path,value){
 const temp=path+"."+randomBytes(8).toString("hex")+".tmp";
 try{writeFileSync(temp,JSON.stringify(value),{mode:0o600,flag:"wx"});renameSync(temp,path);}
 finally{try{unlinkSync(temp);}catch(e){if(e.code!=="ENOENT")throw e;}}
}
export function sessionStore(root,sessionId,revision){
 if(typeof sessionId!=="string"||!sessionId||sessionId.length>256)throw Error("Invalid native session ID");
 const key=hash(sessionId),dir=join(git(root,["rev-parse","--path-format=absolute","--git-common-dir"]),"semantic-harness");
 mkdirSync(dir,{recursive:true,mode:0o700});
 const pointer=join(dir,"session-"+key+".json"),record=id=>join(dir,"record-"+id+".json");
 function current(){
  const p=readJson(pointer);
  if(p){if(!validId(p.id))throw Error("Invalid session pointer");const previous=readJson(record(p.id));if(!previous||previous.id!==p.id)throw Error("Invalid session record");if(previous.revision===revision)return previous;
   return {id:hash(key+revision+randomBytes(16).toString("hex")),revision,staleRevision:previous.revision,scope:null,turn:null,proposals:[]};
  }
  return {id:hash(key+revision+randomBytes(16).toString("hex")),revision,scope:null,turn:null,proposals:[]};
 }
 function update(fn){
  const lock=pointer+".lock";
  writeFileSync(lock,"",{flag:"wx",mode:0o600});
  try{
   const state=current();fn(state);
   atomic(record(state.id),state);atomic(pointer,{id:state.id});
   return state;
  }finally{unlinkSync(lock);}
 }
 function handoff(from){
  if(!validId(from))throw Error("Invalid handoff ID");
  const prior=readJson(record(from));
  if(!prior||prior.id!==from)throw Error("Unknown handoff ID");
  if(prior.revision!==revision)throw Error("Stale handoff: re-evaluate at current revision");
  return update(state=>{
   if(state.id===from)throw Error("Cannot resume own current record");
   state.inheritedScope=prior.scope;state.scope=null;state.handoff=from;state.receipt=null;
  });
 }
 return {read:current,update,handoff};
}

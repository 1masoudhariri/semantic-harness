import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

export const root = fileURLToPath(new URL("../../",import.meta.url));
export const fixtureDir=resolve(root,"examples/security-dashboard");
export const cacheFile=resolve(root,"semantic-cache/osv.json");
export const readJson=async path=>JSON.parse(await readFile(path,"utf8"));
export const componentKey=c=>JSON.stringify([c.ecosystem,c.name,c.version]);
const allowedPackages=new Set(["npm:lodash","npm:axios"]); // synthetic demo's explicit public allowlist
export function publicQueries(inventory){
 const q=new Map();
 for(const d of inventory.deployments)for(const c of d.components){
  if(c.public===true&&allowedPackages.has(c.ecosystem+":"+c.name)&&typeof c.version==="string"&&/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(c.version))
   q.set(componentKey(c),{ecosystem:c.ecosystem,name:c.name,version:c.version});
 }
 return [...q.values()];
}
export async function queryOSV(component,fetchImpl=fetch){
 const q=publicQueries({deployments:[{components:[{...component,public:true}]}]});
 if(q.length!==1)throw Error("Public package allowlist or exact version check failed");
 let page_token, records=[],seen=new Set();
 for(let page=0;page<5;page++){
  const body={package:{ecosystem:component.ecosystem,name:component.name},version:component.version,...(page_token?{page_token}:{})};
  const res=await fetchImpl("https://api.osv.dev/v1/query",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error("Public OSV request failed: HTTP "+res.status);
  let size=0,chunks=[];
  if(!res.body)throw Error("Empty OSV response");
  for await(const chunk of res.body){size+=chunk.byteLength;if(size>8*1024*1024)throw Error("OSV response exceeded size limit");chunks.push(Buffer.from(chunk));}
  const parsed=JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if(!parsed||typeof parsed!=="object"||Array.isArray(parsed)||("error" in parsed)||("vulns" in parsed&&!Array.isArray(parsed.vulns)))throw Error("Invalid OSV response");
  // OSV omits "vulns" on a successful empty reply.
  for(const v of parsed.vulns||[]){
   if(!v||typeof v.id!=="string"||!v.id||v.id.length>180||/\s/.test(v.id))throw Error("Invalid advisory identifier");
   if(v.withdrawn)continue;
   records.push({id:v.id,aliases:Array.isArray(v.aliases)?v.aliases.filter(a=>typeof a==="string"&&a.length<180).slice(0,30):[],summary:typeof v.summary==="string"?v.summary.slice(0,350):"",modified:typeof v.modified==="string"?v.modified:null,source:"OSV"});
  }
  page_token=parsed.next_page_token;
  if(!page_token)return {...q[0],complete:true,observedAt:new Date().toISOString(),vulnerabilities:records};
  if(typeof page_token!=="string"||seen.has(page_token))throw Error("Invalid OSV pagination");
  seen.add(page_token);
 }
 return {...q[0],complete:false,observedAt:new Date().toISOString(),vulnerabilities:records,error:"Pagination cap reached; partial result"};
}
export async function synchronize(inventory,{fetchImpl=fetch,now=()=>new Date().toISOString()}={}){
 const attemptedAt=now();
 const results=await Promise.all(publicQueries(inventory).map(async component=>{
  try{return await queryOSV(component,fetchImpl);}
  catch{return {...component,complete:false,observedAt:null,vulnerabilities:[],error:"Public OSV retrieval failed; status unknown"};}
 }));
 return {mode:"live",source:"OSV public API",attemptedAt,fetchedAt:results.some(x=>x.complete)?now():null,results};
}
export async function syncToCache(){
 const snapshot=await synchronize(await readJson(resolve(fixtureDir,"inventory.json")));
 await mkdir(dirname(cacheFile),{recursive:true});
 const temporary=cacheFile+"."+randomUUID()+".tmp";
 await writeFile(temporary,JSON.stringify(snapshot,null,2));
 await rename(temporary,cacheFile);
 return snapshot;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)&&process.argv.includes("--sync")){
 const s=await syncToCache();
 console.log(JSON.stringify({source:s.source,attemptedAt:s.attemptedAt,fetchedAt:s.fetchedAt,complete:s.results.filter(x=>x.complete).length,queries:s.results.length},null,2));
 if(s.results.some(x=>!x.complete))process.exitCode=1;
}

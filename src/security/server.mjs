import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {root,fixtureDir,readJson,cacheFile,syncToCache} from "./intelligence.mjs";
import {analyze,reviewRemediation} from "./assessment.mjs";
const live=process.argv.includes("--live");
const inventory=await readJson(resolve(fixtureDir,"inventory.json"));
const fixture=await readJson(resolve(fixtureDir,"fixture-intelligence.json"));
const evidence=await readJson(resolve(fixtureDir,"remediation-evidence.json"));
let snapshot=live?{mode:"live",source:"OSV public API",attemptedAt:null,fetchedAt:null,results:[]}:fixture;
let synchronizing=false;
async function refresh(){
 if(synchronizing)return;
 synchronizing=true;
 try{snapshot=await syncToCache();}
 catch{snapshot={mode:"live",source:"OSV public API",attemptedAt:new Date().toISOString(),fetchedAt:null,results:[]};}
 finally{synchronizing=false;}
}
if(live){void refresh();setInterval(()=>void refresh(),60_000).unref();}
const publicDir=resolve(root,"examples/security-dashboard");
const files={"/":["index.html","text/html; charset=utf-8"],"/app.js":["app.js","text/javascript; charset=utf-8"],"/style.css":["style.css","text/css; charset=utf-8"]};
const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"};
const port=Number(process.env.PORT||5188);
const server=createServer(async(req,res)=>{
 try{
  if(req.method!=="GET"){res.writeHead(405,headers).end();return;}
  if(req.url==="/api/state"){
   const result=analyze(inventory,snapshot);
   const out={...result,synchronizing,fixtureReview:evidence.cases.map(c=>reviewRemediation(c,{now:Date.parse(evidence.referenceTime)}))};
   res.writeHead(200,{...headers,"Content-Type":"application/json"}).end(JSON.stringify(out));
  }else if(Object.hasOwn(files,req.url)){
   const [path,type]=files[req.url];res.writeHead(200,{...headers,"Content-Type":type}).end(await readFile(resolve(publicDir,path)));
  }else res.writeHead(404,headers).end("Not found");
 }catch{res.writeHead(500,headers).end("Dashboard unavailable");}
});
server.listen(port,"127.0.0.1",()=>console.log("Synthetic Application Exposure Dashboard: http://127.0.0.1:"+port+" | "+(live?"OSV live polling":"frozen fixture")));

import {createInterface} from "node:readline";
import {toolDefinitions,callTool} from "../core/tools.mjs";
import {nativeAction} from "./runtime.mjs";
import {loadSnapshot} from "./snapshot.mjs";
import {git} from "./state.mjs";
const root=git(process.cwd(),["rev-parse","--show-toplevel"]);
const str={type:"string"};
const obj=(properties,required=[])=>({type:"object",properties:{session_id:str,...properties},required:["session_id",...required],additionalProperties:false});
const native=[
 {name:"session_context",description:"Retrieve current bounded native session context.",inputSchema:obj({})},
 {name:"confirm_scope",description:"Record an explicitly confirmed scope, not approval.",inputSchema:obj({conceptIds:{type:"array",items:str,minItems:1,maxItems:8}},["conceptIds"])},
 {name:"resume_handoff",description:"Retrieve same-revision prior scope as an unconfirmed candidate only.",inputSchema:obj({handoff_id:str},["handoff_id"])},
 {name:"inspect_exposure",description:"Read synthetic inventory and either frozen fixture or local OSV snapshot. No production scanning or writes.",inputSchema:obj({source:{type:"string",enum:["fixture","live"]}})},
 {name:"review_remediation",description:"Evaluate a frozen synthetic case against exact occurrence and evidence invariants; review-only.",inputSchema:obj({case_id:str},["case_id"])},
 {name:"stage_knowledge_proposal",description:"Stage an evidence-linked draft; never modify the approved registry.",inputSchema:obj({path:str,excerpt:str,proposal:{type:"object",properties:{action:str,domainId:str,conceptIds:{type:"array",items:str},label:str,definition:str,boundary:str,scenario:str,alternatives:str},required:["action","domainId","label","definition","boundary","scenario","alternatives"]}},["path","excerpt","proposal"])}
];
let initialized=false,ready=false;
const out=msg=>process.stdout.write(JSON.stringify(msg)+"\n");
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
 let req;try{if(line.length>131072)throw Error();req=JSON.parse(line);}catch{out({jsonrpc:"2.0",id:null,error:{code:-32700,message:"Invalid request"}});continue;}
 if(req?.method==="notifications/initialized"){ready=initialized;continue;}
 if(req?.id===undefined)continue;
 const send=result=>out({jsonrpc:"2.0",id:req.id,result}),fail=(code,message)=>out({jsonrpc:"2.0",id:req.id,error:{code,message}});
 try{
  if(req.method==="initialize"){initialized=true;ready=false;send({protocolVersion:["2025-03-26","2025-06-18","2025-11-25"].includes(req.params?.protocolVersion)?req.params.protocolVersion:"2025-11-25",capabilities:{tools:{}},serverInfo:{name:"semantic-harness",version:"0.1.0-alpha.1"}});}
  else if(req.method==="ping")send({});
  else if(!ready)fail(-32002,"Initialize first");
  else if(req.method==="tools/list")send({tools:[...native,...toolDefinitions]});
  else if(req.method==="tools/call"){
   const {name,arguments:args={}}=req.params||{};
   try{
    const result=native.some(t=>t.name===name)?await nativeAction(root,args,name):toolDefinitions.some(t=>t.name===name)?callTool(loadSnapshot(root,process.env.SEMANTIC_HARNESS_PREVIEW_SHA||"HEAD"),name,args):(()=>{throw Error("Unknown tool");})();
    send({content:[{type:"text",text:JSON.stringify(result)}]});
   }catch(e){send({isError:true,content:[{type:"text",text:String(e.message).slice(0,800)}]});}
  }else fail(-32601,"Unknown method");
 }catch{fail(-32603,"Internal error");}
}

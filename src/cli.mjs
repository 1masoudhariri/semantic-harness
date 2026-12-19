import {readJson,fixtureDir} from "./security/intelligence.mjs";
import {retrieveContext} from "./core/knowledge.mjs";
import {reviewRemediation} from "./security/assessment.mjs";
import {resolve} from "node:path";
const [command,...args]=process.argv.slice(2);
if(command==="context"){
 const snapshot=await readJson(resolve("domain/registry.json"));
 console.log(JSON.stringify(retrieveContext({...snapshot,revision:"uncommitted-local-inspection"}, {text:args.join(" ")}),null,2));
}else if(command==="review"){
 const data=await readJson(resolve(fixtureDir,"remediation-evidence.json"));
 const item=data.cases.find(x=>x.id===args[0]);if(!item)throw Error("Unknown case: "+data.cases.map(c=>c.id).join(", "));
 console.log(JSON.stringify(reviewRemediation(item,{now:Date.parse(data.referenceTime)}),null,2));
}else{
 console.error("Use: npm run semantic:context -- <question> | npm run semantic:review -- <case-id>");
 process.exitCode=1;
}

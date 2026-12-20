const $=id=>document.getElementById(id);
let state;
const add=(parent,tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);if(cls)e.className=cls;parent.appendChild(e);return e;};
const labels={applications:"Applications",deployments:"Deployments",distinctMatchedAdvisories:"Distinct matched advisories",versionMatchedOccurrences:"Version-match occurrences",unknownOrIncompleteComponents:"Unknown / incomplete components",verifiedRemediations:"Verified real remediations"};
function statusCell(tr,value){add(tr,"td",value,"status "+(/unknown|stale|blocked|incomplete|affected|not-covered/.test(value)?"bad":/review-only|no-match/.test(value)?"good":""));}
function render(){
 $("mode").textContent=state.mode==="fixture"?"FROZEN TEST FIXTURE":"PUBLIC OSV INTELLIGENCE";
 $("source").textContent=state.source;
 $("sync").textContent=state.synchronizing?"Retrieving public data…":state.mode==="fixture"?"Historical synthetic snapshot • "+state.fetchedAt:"Last attempt: "+(state.attemptedAt||"Pending")+" · Successful retrieval in last attempt: "+(state.fetchedAt||"None");
 $("note").textContent=state.note;
 $("metrics").replaceChildren();
 for(const [k,v] of Object.entries(state.counts)){const card=add($("metrics"),"div",undefined,"metric");add(card,"span",labels[k]||k);add(card,"strong",v);}
 const q=$("filter").value.toLowerCase().trim();
 $("assets").replaceChildren();
 for(const r of state.rows){
  const name=state.applications.find(a=>a.id===r.applicationId)?.name||r.applicationId;
  const values=[name+" / "+r.deploymentId,r.environment,r.component.name,r.component.layer,r.component.version||"Unknown",r.status,r.matchCount??"—"];
  if(q&&!values.join(" ").toLowerCase().includes(q))continue;
  const tr=add($("assets"),"tr");for(const [i,v] of values.entries())i===5?statusCell(tr,v):add(tr,"td",v);
 }
 $("findings").replaceChildren();for(const o of state.occurrences){const tr=add($("findings"),"tr");[o.deploymentId,o.component.name+"@"+o.component.version,o.advisory.id,o.advisory.summary].forEach(v=>add(tr,"td",v));statusCell(tr,o.assessment);}
 if(!state.occurrences.length){const tr=add($("findings"),"tr");const td=add(tr,"td","No observed match records. Check coverage and source freshness above.");td.colSpan=5;}
 $("reviews").replaceChildren();for(const r of state.fixtureReview){const tr=add($("reviews"),"tr");add(tr,"td",r.caseId);statusCell(tr,r.status);add(tr,"td",r.reason);}
}
async function load(){try{const response=await fetch("/api/state",{cache:"no-store"});if(!response.ok)throw Error();state=await response.json();render();}catch{$("sync").textContent="Dashboard data unavailable; do not infer a clean inventory.";}}
$("refresh").addEventListener("click",load);$("filter").addEventListener("input",()=>{if(state)render();});load();setInterval(load,10000);

import {componentKey} from "./intelligence.mjs";

// Alias grouping only when records share a direct identifier or explicit alias.
// No semantic inference from advisory text; different aliases may still require review.
function groupAdvisories(values){
 const groups=[];
 for(const v of values){
  const ids=new Set([v.id,...(v.aliases||[])]);
  const hits=groups.filter(g=>[...ids].some(id=>g.ids.has(id)));
  const merged={ids,records:[v]};
  for(const g of hits){for(const id of g.ids)ids.add(id);merged.records.push(...g.records);groups.splice(groups.indexOf(g),1);}
  groups.push(merged);
 }
 return groups.map(g=>{const aliases=[...g.ids].sort(),cves=aliases.filter(x=>/^CVE-\d{4}-\d+$/i.test(x));return {id:cves.length===1?cves[0]:aliases[0],aliases,aliasConflict:cves.length>1,summary:g.records[0].summary||"",severity:g.records[0].severity||null};});
}
export function analyze(inventory,snapshot,{now=Date.now(),maxAgeMs=5*60*1000}={}){
 const fixture=snapshot.mode==="fixture";
 const byKey=new Map(snapshot.results.map(r=>[componentKey(r),r]));
 const isFresh=r=>{const age=r?.observedAt?now-Date.parse(r.observedAt):snapshot.fetchedAt?now-Date.parse(snapshot.fetchedAt):Infinity;return fixture||Number.isFinite(age)&&age>=0&&age<=maxAgeMs;};
 const advisoryIdentity=new Map();
 for(const group of groupAdvisories(snapshot.results.filter(r=>r.complete&&isFresh(r)).flatMap(r=>r.vulnerabilities||[])))
  for(const id of group.aliases)advisoryIdentity.set(id,group);
 const rows=[],occurrences=[];
 for(const d of inventory.deployments){
  for(const c of d.components){
   const key=componentKey(c),r=byKey.get(key);
   const age=r?.observedAt?now-Date.parse(r.observedAt):snapshot.fetchedAt?now-Date.parse(snapshot.fetchedAt):Infinity;
   const fresh=fixture||Number.isFinite(age)&&age>=0&&age<=maxAgeMs;
   const covered=c.public===true&&typeof c.version==="string"&&c.version.length>0;
   const complete=covered&&r?.complete===true&&fresh;
   const localAdvisories=r?groupAdvisories(r.vulnerabilities||[]):[];
   const advisories=[...new Map(localAdvisories.map(a=>{
    const identity=a.aliases.map(id=>advisoryIdentity.get(id)).find(Boolean);
    const v=identity?{...a,id:identity.id,aliases:identity.aliases,aliasConflict:identity.aliasConflict}:a;return [v.id,v];
   })).values()];
   const status=!covered?"not-covered":!r?"unknown":!fresh?"stale":!r.complete?"incomplete":advisories.length?"affected-version-match":"no-match-in-source";
   const row={deploymentId:d.id,applicationId:d.applicationId,environment:d.environment,component:c,status,complete,matchCount:complete?advisories.length:null,source:snapshot.source,observedAt:r?.observedAt||snapshot.fetchedAt||null};
   rows.push(row);
   if(covered&&fresh)for(const a of advisories){
    occurrences.push({id:JSON.stringify([d.id,c.ecosystem,c.name,c.version,a.id]),deploymentId:d.id,applicationId:d.applicationId,environment:d.environment,component:c,advisory:a,assessment:!complete||a.aliasConflict?"needs-review":"version-match",verifiedRemediation:false});
   }
  }
 }
 const uniqueOccurrences=[...new Map(occurrences.map(x=>[x.id,x])).values()];
 const matched=uniqueOccurrences.filter(o=>o.assessment==="version-match");
 return {mode:snapshot.mode,source:snapshot.source,attemptedAt:snapshot.attemptedAt||null,fetchedAt:snapshot.fetchedAt||null,
  counts:{applications:inventory.applications.length,deployments:inventory.deployments.length,versionMatchedOccurrences:matched.length,distinctMatchedAdvisories:new Set(matched.map(o=>o.advisory.id)).size,unknownOrIncompleteComponents:rows.filter(r=>!r.complete).length,verifiedRemediations:0},
  deployments:inventory.deployments.map(({components,...d})=>d),applications:inventory.applications,rows,occurrences:uniqueOccurrences,
  note:"Version matches are not exploitability, incidents, or verified remediation. No-match is scoped to source and observed version; unknown or stale is not clean."};
}
const validDate=x=>typeof x==="string"&&Number.isFinite(Date.parse(x));
const matchTarget=(a,b)=>a&&b&&["deploymentId","environment","ecosystem","name"].every(k=>typeof a[k]==="string"&&a[k]!==""&&a[k]===b[k]);
export function reviewRemediation(testCase,{now=Date.now(),maxAgeMs=30*60*1000}={}){
 if(!testCase||typeof testCase!=="object")throw Error("Unknown remediation case");
 const {occurrence:o,deploymentEvidence:d,verification:v,disposition}=testCase;
 const fail=(status,reason)=>({status,reason,caseId:testCase.id,authorization:false,verifiedProductionRemediation:false});
 if(disposition==="risk-accepted"||disposition==="mitigated")return fail("blocked","Risk acceptance or mitigation is not verified remediation.");
 if(!o||!d||!v)return fail("incomplete","Exact occurrence, deployment and subsequent verification evidence are required; a closed ticket is insufficient.");
 if(!matchTarget(o,d)||!matchTarget(o,v)||o.advisoryId!==v.advisoryId||o.version!==d.previousVersion||d.version!==v.version)return fail("blocked","Evidence does not bind the same deployment, environment, component, prior version and advisory.");
 if(!o.version||!d.version||o.version===d.version)return fail("incomplete","An observed version transition is required in this pilot.");
 if(!validDate(d.observedAt)||!validDate(v.observedAt)||Date.parse(v.observedAt)<=Date.parse(d.observedAt)||Date.parse(v.observedAt)>now||now-Date.parse(v.observedAt)>maxAgeMs)return fail("incomplete","Verification must be subsequent and fresh.");
 if(typeof d.reference!=="string"||!d.reference||typeof v.reference!=="string"||!v.reference||v.complete!==true||typeof v.matched!=="boolean")return fail("incomplete","Complete scoped verification and evidence references required.");
 if(v.matched)return fail("blocked","The same advisory still matches the observed component.");
 return {status:"review-only",caseId:testCase.id,reason:"Fixture evidence meets the modeled invariant; not an authorization, a real patch, or proof of production remediation.",authorization:false,verifiedProductionRemediation:false,evidence:[d.reference,v.reference]};
}

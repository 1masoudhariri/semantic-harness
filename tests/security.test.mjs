import test from "node:test";
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {readJson,fixtureDir,publicQueries,queryOSV,synchronize} from "../src/security/intelligence.mjs";
import {analyze,reviewRemediation} from "../src/security/assessment.mjs";
const inventory=await readJson(resolve(fixtureDir,"inventory.json"));
const fixture=await readJson(resolve(fixtureDir,"fixture-intelligence.json"));
const evidence=await readJson(resolve(fixtureDir,"remediation-evidence.json"));
const clone=structuredClone;
const time=Date.parse(evidence.referenceTime);
const review=id=>reviewRemediation(evidence.cases.find(c=>c.id===id),{now:time});
test("fixture distinguishes two advisories from four deployment-component occurrences",()=>{
 const r=analyze(inventory,fixture);assert.equal(r.counts.distinctMatchedAdvisories,2);assert.equal(r.counts.versionMatchedOccurrences,4);
 assert.equal(r.counts.unknownOrIncompleteComponents,2);assert.equal(r.counts.verifiedRemediations,0);
});
test("no matching advisory does not assert safety or remediation",()=>{
 const row=analyze(inventory,fixture).rows.find(r=>r.deploymentId==="orders-stage"&&r.component.name==="lodash");
 assert.equal(row.status,"no-match-in-source");assert.equal(row.matchCount,0);
});
test("private and unknown version are not covered",()=>{
 const rows=analyze(inventory,fixture).rows.filter(x=>x.deploymentId==="insights-prod");
 assert.ok(rows.every(x=>x.status==="not-covered"&&x.matchCount===null));
});
test("aliases do not multiply an occurrence",()=>{
 const s=clone(fixture);s.results[0].vulnerabilities.push({id:"DEMO-ALIAS",aliases:["DEMO-ADV-001"]});
 assert.equal(analyze(inventory,s).counts.versionMatchedOccurrences,4);
});
test("duplicate advisory occurrence deduplicated",()=>{
 const dupe=clone(inventory);dupe.deployments[0].components.push(clone(dupe.deployments[0].components[0]));
 assert.equal(analyze(dupe,fixture).counts.versionMatchedOccurrences,4);
});
test("live stale snapshots not counted as version matches",()=>{
 const r=analyze(inventory,{...fixture,mode:"live"},{now:Date.parse("2026-12-19T20:00:00Z")});
 assert.equal(r.counts.versionMatchedOccurrences,0);assert.equal(r.counts.unknownOrIncompleteComponents,r.rows.length);
});
test("incomplete live retrieval remains unknown not clean",()=>{
 const s={mode:"live",source:"OSV",fetchedAt:null,results:[]};
 const r=analyze(inventory,s);assert.ok(r.rows.every(x=>x.matchCount===null));assert.equal(r.counts.unknownOrIncompleteComponents,r.rows.length);
});
test("exact fixture remediation accepted for review only",()=>{
 const r=review("verified-same-occurrence");assert.equal(r.status,"review-only");assert.equal(r.authorization,false);assert.equal(r.verifiedProductionRemediation,false);
});
test("staging patch never verifies production",()=>assert.equal(review("staging-only").status,"blocked"));
test("closed ticket without evidence is incomplete",()=>assert.equal(review("closed-ticket").status,"incomplete"));
test("risk acceptance is not remediation",()=>assert.equal(review("accepted-risk").status,"blocked"));
test("verification before deployment rejected",()=>{
 const c=clone(evidence.cases[0]);c.verification.observedAt="2026-12-19T13:00:00Z";assert.equal(reviewRemediation(c,{now:time}).status,"incomplete");
});
test("same advisory still matches",()=>{
 const c=clone(evidence.cases[0]);c.verification.matched=true;assert.equal(reviewRemediation(c,{now:time}).status,"blocked");
});
test("incomplete rescan not verified",()=>{
 const c=clone(evidence.cases[0]);c.verification.complete=false;assert.equal(reviewRemediation(c,{now:time}).status,"incomplete");
});
test("stale or future rescan not verified",()=>{
 const c=clone(evidence.cases[0]);c.verification.observedAt="2026-12-19T15:00:00Z";assert.equal(reviewRemediation(c,{now:time}).status,"incomplete");
 assert.equal(reviewRemediation(evidence.cases[0],{now:time+7200000}).status,"incomplete");
});
test("only deduplicated allowlisted public package+exact version queries",()=>{
 const q=publicQueries(inventory);assert.equal(q.length,3);assert.ok(q.every(c=>Object.keys(c).sort().join()==="ecosystem,name,version"));
 assert.ok(!JSON.stringify(q).includes("orders")&&!JSON.stringify(q).includes("private-reporting"));
});
test("OSV fixed endpoint payload does not disclose deployment details",async()=>{
 let captured;const result=await queryOSV({ecosystem:"npm",name:"lodash",version:"4.17.20",deploymentId:"secret-example"},async(url,o)=>{
  captured=[url,JSON.parse(o.body),o.redirect];return new Response(JSON.stringify({vulns:[{id:"DEMO-1",summary:"Mock source"}]}));
 });
 assert.deepEqual(captured,["https://api.osv.dev/v1/query",{package:{ecosystem:"npm",name:"lodash"},version:"4.17.20"},"error"]);
 assert.equal(result.complete,true);assert.equal(result.vulnerabilities[0].id,"DEMO-1");
});
test("private package rejected before external requests",async()=>{
 await assert.rejects(()=>queryOSV({ecosystem:"npm",name:"not-public-allowlisted",version:"1.0.0"},()=>{throw Error("must not request");}),/allowlist/);
});
test("OSV pagination preserves complete response only after final page",async()=>{
 let n=0;const result=await queryOSV({ecosystem:"npm",name:"lodash",version:"4.17.20"},async()=>new Response(JSON.stringify(++n===1?{vulns:[{id:"DEMO-1"}],next_page_token:"NEXT"}:{vulns:[{id:"DEMO-2"}]})));
 assert.equal(result.vulnerabilities.length,2);assert.equal(result.complete,true);
});
test("failed public API requests fail closed",async()=>{
 const s=await synchronize(inventory,{fetchImpl:async()=>new Response("",{status:503})});assert.equal(s.fetchedAt,null);assert.ok(s.results.every(r=>r.complete===false));
});
test("invalid OSV response and withdrawn records handled",async()=>{
 const comp={ecosystem:"npm",name:"lodash",version:"4.17.20"};
 await assert.rejects(()=>queryOSV(comp,async()=>new Response('{"vulns":42}')),/Invalid OSV response/);
 const r=await queryOSV(comp,async()=>new Response(JSON.stringify({vulns:[{id:"DEMO-1",withdrawn:"2026-01-01"}]})));
 assert.equal(r.vulnerabilities.length,0);
});

test("cross-version explicit alias identity is deduplicated across observations",()=>{
 const s=clone(fixture);s.results[2].vulnerabilities=[{id:"DEMO-RELATED",aliases:["DEMO-ADV-001"]}];
 const r=analyze(inventory,s);assert.equal(r.counts.distinctMatchedAdvisories,1);assert.equal(r.counts.versionMatchedOccurrences,4);
});

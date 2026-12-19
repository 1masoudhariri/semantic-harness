import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,cpSync,rmSync,writeFileSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {execFileSync,spawnSync} from "node:child_process";
import {loadSnapshot} from "../src/middleware/snapshot.mjs";
import {handleHook,nativeAction} from "../src/middleware/runtime.mjs";
import {retrieveContext,validateDomainAction} from "../src/core/knowledge.mjs";
let repo;
const git=(...args)=>execFileSync("git",["-C",repo,...args],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
const event=(session,type,prompt="",other={})=>({session_id:session,hook_event_name:type,turn_id:"t1",prompt,cwd:repo,...other});
before(()=>{
 repo=mkdtempSync(join(tmpdir(),"semantic-harness-fixture-"));
 for(const dir of ["domain","examples","src",".codex"])cpSync(resolve(dir),join(repo,dir),{recursive:true});
 git("init","-q");git("add",".");git("-c","user.name=Fixture","-c","user.email=fixture@example.invalid","commit","-qm","Synthetic fixture");
});
after(()=>rmSync(repo,{recursive:true,force:true}));
test("pinned glossary and policy anchors loaded from reviewed commit",()=>{
 const s=loadSnapshot(repo);assert.equal(s.concepts.length,16);assert.equal(s.rules.length,9);assert.equal(s.revision,git("rev-parse","HEAD"));
});
test("exact canonical phrase retrieved with domain boundary",()=>{
 const p=retrieveContext(loadSnapshot(repo),{text:"Tell me about verified remediation."});assert.equal(p.matches[0].kind,"canonical");assert.equal(p.concepts[0].id,"verified-remediation");assert.ok(p.rules.some(r=>r.id==="INV-003"));
});
test("patch is ambiguous across availability, deployment and verification",()=>{
 const p=retrieveContext(loadSnapshot(repo),{text:"Is it patched?"});const hit=p.reviewCandidates.find(m=>m.text==="patched");assert.ok(hit);assert.equal(new Set(hit.hits.map(h=>h.id)).size,3);
});
test("ordinary technical vocabulary does not generate draft proposals",()=>{
 const p=retrieveContext(loadSnapshot(repo),{text:"Update the button CSS and pagination layout."});assert.equal(p.concepts.length,0);assert.equal(p.gaps.length,0);
});
test("native hook prompt injects scoped terms and decision guidance",()=>{
 const h=handleHook(repo,event("session-a","UserPromptSubmit","Is it patched?"));const p=JSON.parse(h.hookSpecificOutput.additionalContext);
 assert.equal(p.middleware,"semantic-harness");assert.ok(p.candidates.some(x=>x.label==="patched"));assert.equal(p.nativeSessionId,"session-a");
});
test("confirmed scope persists across follow-up prompt",async()=>{
 await nativeAction(repo,{session_id:"session-a",conceptIds:["patch-deployed"]},"confirm_scope");
 const p=JSON.parse(handleHook(repo,event("session-a","UserPromptSubmit","What about production?")).hookSpecificOutput.additionalContext);
 assert.deepEqual(p.scope,["patch-deployed"]);
});
test("same-revision handoff requires reconfirmation and transfers no receipt",async()=>{
 const prior=await nativeAction(repo,{session_id:"session-a"},"session_context");
 handleHook(repo,event("session-b","UserPromptSubmit","Continue review"));
 const h=await nativeAction(repo,{session_id:"session-b",handoff_id:prior.sessionRecord},"resume_handoff");
 assert.deepEqual(h.priorScopeCandidate,["patch-deployed"]);assert.equal(h.scope,null);
});
test("fixture exposure inspection available through native tool",async()=>{
 const r=await nativeAction(repo,{session_id:"session-a",source:"fixture"},"inspect_exposure");assert.equal(r.counts.versionMatchedOccurrences,4);
});
test("native review uses pinned fixture rather than model-supplied booleans",async()=>{
 const r=await nativeAction(repo,{session_id:"session-a",case_id:"staging-only"},"review_remediation");assert.equal(r.status,"blocked");assert.equal(r.authorization,false);assert.equal(r.revision,git("rev-parse","HEAD"));
});
test("native proposal staging is source-bound and does not modify glossary",async()=>{
 const path=join(repo,"domain/registry.json"),before=readFileSync(path,"utf8");
 const proposal={action:"add",domainId:"application-security",conceptIds:[],label:"Remediation Supersession",definition:"A new assessment after an earlier remediation review.",boundary:"The previous result is historical.",scenario:"A later advisory revision invalidates the finding assessment.",alternatives:"Keep only the latest receipt."};
 const result=await nativeAction(repo,{session_id:"session-a",path:"domain/POLICY.md",excerpt:"A handoff must be reconciled if its knowledge revision changes",proposal},"stage_knowledge_proposal");
 assert.equal(result.status,"draft");assert.ok(result.evidence.sha256);assert.equal(readFileSync(path,"utf8"),before);
 await assert.rejects(()=>nativeAction(repo,{session_id:"session-a",path:"domain/POLICY.md",excerpt:"fabricated evidence",proposal},"stage_knowledge_proposal"),/unique exact excerpt/);
});
test("generic evidence declarations cannot authorize actions",()=>{
 const s=loadSnapshot(repo),r=validateDomainAction(s,{action:"report-remediated",revision:s.revision,evidence:[]});assert.equal(r.status,"incomplete");
});
test("guard denies recognizable protected-file patch; unrelated patch allowed",()=>{
 const a=handleHook(repo,event("session-a","PreToolUse","",{tool_name:"apply_patch",tool_input:{patch:"*** Update File: domain/registry.json"}}));assert.equal(a.hookSpecificOutput.permissionDecision,"deny");
 const b=handleHook(repo,event("session-a","PreToolUse","",{tool_name:"apply_patch",tool_input:{patch:"*** Update File: src/ui.js"}}));assert.deepEqual(b,{});
});
test("Stop asks to correct denied-action claims once",()=>{
 assert.equal(handleHook(repo,event("session-a","Stop","",{stop_hook_active:false})).decision,"block");
 assert.deepEqual(handleHook(repo,event("session-a","Stop","",{stop_hook_active:true})),{});
});
test("native hook process consumes actual JSON event",()=>{
 const r=spawnSync(process.execPath,[join(repo,"src/middleware/hook.mjs")],{cwd:repo,input:JSON.stringify(event("process","UserPromptSubmit","available patch")),encoding:"utf8"});
 assert.equal(r.status,0);assert.equal(JSON.parse(r.stdout).hookSpecificOutput.hookEventName,"UserPromptSubmit");
});
test("native MCP stdio advertises and executes retrieval",()=>{
 const messages=[{jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:"2025-11-25"}},{jsonrpc:"2.0",method:"notifications/initialized"},{jsonrpc:"2.0",id:2,method:"tools/list"},{jsonrpc:"2.0",id:3,method:"tools/call",params:{name:"retrieve_context",arguments:{text:"verified remediation"}}}];
 const r=spawnSync(process.execPath,[join(repo,"src/middleware/native-mcp.mjs")],{cwd:repo,input:messages.map(x=>JSON.stringify(x)).join("\n")+"\n",encoding:"utf8",timeout:10000});
 assert.equal(r.status,0);const replies=r.stdout.trim().split("\n").map(JSON.parse);
 assert.ok(replies[1].result.tools.some(t=>t.name==="review_remediation"));
 const data=JSON.parse(replies[2].result.content[0].text);assert.equal(data.concepts[0].id,"verified-remediation");
});
test("new revision invalidates previous scope and rejects old handoff",async()=>{
 const prior=await nativeAction(repo,{session_id:"session-a"},"session_context");
 git("-c","user.name=Fixture","-c","user.email=fixture@example.invalid","commit","--allow-empty","-qm","Next fixture revision");
 const p=JSON.parse(handleHook(repo,event("session-a","UserPromptSubmit","Continue")).hookSpecificOutput.additionalContext);
 assert.equal(p.scope,null);assert.equal(p.staleRevision,prior.revision);
 handleHook(repo,event("session-c","UserPromptSubmit","Continue"));
 await assert.rejects(()=>nativeAction(repo,{session_id:"session-c",handoff_id:prior.sessionRecord},"resume_handoff"),/Stale handoff/);
});

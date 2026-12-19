import {git,hash} from "./state.mjs";
export function loadSnapshot(root,ref="HEAD"){
 if(ref!=="HEAD"&&!/^[a-f0-9]{40,64}$/.test(ref))throw Error("Use HEAD or an exact commit ID");
 const revision=git(root,["rev-parse","--verify",ref+"^{commit}"]);
 const read=path=>git(root,["show",revision+":"+path]);
 const registry=read("domain/registry.json"),policy=read("domain/POLICY.md");
 const parsed=JSON.parse(registry);
 if(!Array.isArray(parsed.concepts)||!Array.isArray(parsed.rules)||!Array.isArray(parsed.domains))throw Error("Invalid committed domain registry");
 const ids=new Set(parsed.concepts.map(c=>c.id));
 if(ids.size!==parsed.concepts.length||parsed.concepts.some(c=>!c.id||!c.name||!c.definition||!c.boundary||(c.related||[]).some(id=>!ids.has(id))))throw Error("Invalid concept registry");
 if(parsed.rules.some(r=>!r.id||!r.excerpt||!policy.includes(r.excerpt)||!Array.isArray(r.requirements)||!Array.isArray(r.actions)||(r.conceptIds||[]).some(id=>!ids.has(id))))throw Error("Policy anchors do not match committed source");
 return {...parsed,revision,glossaryRevision:hash(registry),policyRevision:hash(policy),sourceState:"committed-local-ref",sourcePaths:["domain/registry.json","domain/POLICY.md"],evidenceRefs:["domain/registry.json","domain/POLICY.md"]};
}

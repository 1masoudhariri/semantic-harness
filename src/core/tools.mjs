import { recognize, retrieveContext, detectConflicts, discoverKnowledgeGaps, proposeRefinement, validateDomainAction } from "./knowledge.mjs";
const object=(properties,required=[])=>({type:"object",additionalProperties:false,properties,required});
const str={type:"string"},array={type:"array",items:str},bool={type:"boolean"};
export const toolDefinitions=[
  {name:"recognize_concepts",description:"Recognize domain-first canonical labels and review candidates; lexical matches only.",inputSchema:object({text:str,includeSupporting:bool},["text"])},
  {name:"retrieve_context",description:"Retrieve current scoped canonical concepts, relationships, policy excerpts and revision. Read referenced policies and source evidence before action.",inputSchema:object({text:str,conceptIds:array,includeSupporting:bool})},
  {name:"detect_conflicts",description:"Return domain boundary and discouraged-label candidates for contextual review, not semantic verdicts.",inputSchema:object({text:str},["text"])},
  {name:"discover_knowledge_gaps",description:"Find policy-backed candidate concepts not represented by a canonical label. Model judgment required for novel gaps.",inputSchema:object({text:str},["text"])},
  {name:"propose_refinement",description:"Build an evidence-linked draft for existing human governance. Does not write or approve.",inputSchema:object({action:{type:"string",enum:["add","alias","refine","merge","split","retire","claim-domain"]},domainId:str,conceptIds:array,label:str,definition:str,boundary:str,scenario:str,alternatives:str,evidenceRefs:array},["action","domainId","label","definition","boundary","scenario","alternatives","evidenceRefs"])},
  {name:"validate_domain_action",description:"Review supplied evidence against configured policy requirements; never authorizes or proves actual outcomes.",inputSchema:object({action:str,revision:str,evidence:{type:"array",items:object({key:str,value:bool,reference:str},["key","value"])}},["action","revision","evidence"])}
];
export function callTool(snapshot,name,args={}) {
  switch(name) {
    case "recognize_concepts": return {revision:snapshot.revision,matches:recognize(snapshot,args.text,{includeSupporting:args.includeSupporting??false})};
    case "retrieve_context": return retrieveContext(snapshot,args);
    case "detect_conflicts": return detectConflicts(snapshot,args.text);
    case "discover_knowledge_gaps": return discoverKnowledgeGaps(snapshot,args.text);
    case "propose_refinement": return proposeRefinement(snapshot,args);
    case "validate_domain_action": return validateDomainAction(snapshot,args);
    default: throw new Error("Unknown tool");
  }
}

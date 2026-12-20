import {handleHook,guardedTool} from "./runtime.mjs";
import {git} from "./state.mjs";
let event;
try{
 let input="";
 for await(const chunk of process.stdin){input+=chunk;if(input.length>1024*1024)throw Error("Input too large");}
 event=JSON.parse(input);
 const root=git(event.cwd||process.cwd(),["rev-parse","--show-toplevel"]);
 console.log(JSON.stringify(handleHook(root,event)));
}catch{
 const type=event?.hook_event_name;
 const message="Semantic Harness unavailable. Review repository source and hook registration; do not claim domain validation.";
 if(type==="PreToolUse"&&guardedTool(event))console.log(JSON.stringify({hookSpecificOutput:{hookEventName:type,permissionDecision:"deny",permissionDecisionReason:message}}));
 else if(["SessionStart","UserPromptSubmit","SubagentStart"].includes(type))console.log(JSON.stringify({hookSpecificOutput:{hookEventName:type,additionalContext:message}}));
 else console.log("{}");
 console.error(message);
}

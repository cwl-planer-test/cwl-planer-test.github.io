// Standalone public page; no login/session.
import {mountObsidianPublic} from "./grind-obsidian-view.mjs";
const base="https://pstthfgrkoklqstyftnx.supabase.co/rest/v1/rpc/";
const endpoint=base+"cwl_grind_public_read";
const publishableKey="sb_publishable_n8kITw3GOi6cCeOA_jQPDg_0bZa0Eok";
mountObsidianPublic({root:document.getElementById("grind-root"),read:async(id,signal)=>{
 const response=await fetch(endpoint,{method:"POST",headers:{apikey:publishableKey,"Content-Type":"application/json"},body:JSON.stringify({p_public:id}),cache:"no-store",signal,credentials:"omit",referrerPolicy:"no-referrer"});
 if(!response.ok)throw Error("read_unavailable");return response.json();
},submitReport:async({event,request,player,area,description})=>{
 const response=await fetch(base+"cwl_grind_report_submit",{method:"POST",headers:{apikey:publishableKey,"Content-Type":"application/json"},body:JSON.stringify({p_public:event,p_request:request,p_player:player||null,p_area:area,p_description:description}),cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error("report_unavailable");return response.json();
}});

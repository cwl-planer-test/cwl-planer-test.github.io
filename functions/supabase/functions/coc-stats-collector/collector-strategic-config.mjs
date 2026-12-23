// App-wide, with explicit per-clan opt-in and a server kill switch.
// Unknown configuration values fail closed; no private grant list.
export function automaticEnabled(value){return value===undefined||value==="true"}

// Explicit service configuration only. No default, no browser/HTTP-body
// activation. Unknown values (including "true") leave repair disabled.
export function urgentRepairPolicy(value){
 return ["30","60","120"].includes(value)?{maxLeadMs:Number(value)*60000}:null;
}

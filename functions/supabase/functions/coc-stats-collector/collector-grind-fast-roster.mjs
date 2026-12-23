// Bounded extra roster-only reads for active Grind scopes. No war or profile writes.
import {rosterEvidence} from "./collector-roster.mjs";
const tag=x=>typeof x==="string"&&/^#[0289PYLQGRJCUV]{3,15}$/.test(x);
const uuid=x=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
export async function collectFastGrindRoster({scopes,linkedGroups,read,record,deadline,now=Date.now}){
 const report={requests:0,writes:0,observed:0,skipped:0,failures:0,rateLimited:false};
 if(!Array.isArray(scopes)||scopes.length>100||!Array.isArray(linkedGroups)||!Number.isFinite(deadline))throw Error("invalid_roster_scope");
 const linked=new Map(linkedGroups.map(([t,ids])=>[t,new Set(ids)])),groups=new Map();
 for(const s of scopes){
  if(!uuid(s?.clan_id)||!tag(s.source_clash_tag)||!linked.get(s.source_clash_tag)?.has(s.clan_id))throw Error("invalid_roster_scope");
  if(!groups.has(s.source_clash_tag))groups.set(s.source_clash_tag,new Set());
  groups.get(s.source_clash_tag).add(s.clan_id);
 }
 for(const [clan,ids] of groups){
  if(report.requests>=4||report.writes>=8||deadline-now()<16000)break;
  const started=new Date(now()).toISOString();let reply,details;report.requests++;
  try{reply=await read("/clans/"+encodeURIComponent(clan)+"/members?limit=50");if(reply?.status===429){report.rateLimited=true;break}if(reply?.status!==200)throw Error("unavailable");details=rosterEvidence(reply.body)}catch{report.failures++;continue}
  for(const id of ids){
   if(report.writes>=8||deadline-now()<10000)break;
   report.writes++;
   try{const count=await record({p_clan:id,p_clash_tag:clan,p_members:details,p_read_started:started,p_fast:true});if(count===details.length)report.observed++;else if(count===0)report.skipped++;else report.failures++}catch{report.failures++}
  }
 }
 return report;
}

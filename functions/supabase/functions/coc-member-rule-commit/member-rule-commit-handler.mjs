// Trusted, feature-gated Edge adapter. The browser never receives an issued
// ticket or a service credential. All reads and redemption use the caller JWT.
import {checkMemberRuleCommit} from "../../../cloud-member-rule-server-guard.mjs";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TAG=/^#[0289PYLQGRJCUV]{3,15}$/;
const CORS={"Access-Control-Allow-Origin":"https://cwl-planer-test.github.io",
 "Access-Control-Allow-Headers":"authorization,x-client-info,apikey,content-type",
 "Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store",Vary:"Origin"};
const reply=(body,status=200)=>Response.json(body,{status,headers:CORS});
const no=reason=>({ok:false,written:false,reason});
const unknown=()=>({ok:false,reason:"commit_outcome_unknown",mustReadLatest:true});
const limit=4*1024*1024;
// Unreleased builds must opt in explicitly; published builds can be enabled
// without writing a project-wide secret. Any configured value other than the
// exact string "true" is a kill switch, including an empty string.
export function memberRuleReleaseEnabled(configured,releaseEnabled=false){
 return configured===undefined?releaseEnabled===true:configured==="true";
}
async function boundedBody(req){
 const n=Number(req.headers.get("content-length")||0);
 if(!Number.isFinite(n)||n>limit||!req.body)throw Error("invalid_body");
 const reader=req.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});let size=0,text="";
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;
   size+=value.byteLength;if(size>limit){await reader.cancel();throw Error("body_limit")}
   text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
 }finally{reader.releaseLock()}
}
const single=rows=>Array.isArray(rows)&&rows.length===1?rows[0]:null;
const validTag=t=>typeof t==="string"&&TAG.test(t);
function side(s,slots){
 if(!validTag(s?.tag)||!Array.isArray(s.members)||s.members.length!==slots||
  s.members.some(m=>!validTag(m?.tag))||new Set(s.members.map(m=>m.tag)).size!==slots)
  throw Error("unverified_roster");
 return {tag:s.tag,members:s.members.map(m=>({tag:m.tag}))};
}
// No cached mutable war data, no archived/final-round recovery, no arbitrary
// browser war tags. Only the server-authorized clan's currently released group.
export async function freshMemberRuleObservation({scope,getGame,clock=()=>Date.now()}){
 const observedAt=clock(),group=await getGame("/clans/"+encodeURIComponent(scope.clanTag)+"/currentwar/leaguegroup");
 const season=String(group?.season||"");
 if(![scope.season].some(s=>season===s||new RegExp("^"+s+"-(0[1-9]|[12][0-9]|3[01])$").test(season))||
  !["preparation","inWar"].includes(group?.state)||!Array.isArray(group.clans)||![6,8].includes(group.clans.length))
  throw Error("inactive_group");
 const clans=new Set(group.clans.map(c=>c?.tag)),days=clans.size-1,pairings=clans.size/2;
 if(clans.size!==group.clans.length||![...clans].every(validTag)||!clans.has(scope.clanTag)||
  !Array.isArray(group.rounds)||group.rounds.length!==days)throw Error("unverified_group");
 const all=new Set(),roundTags=[];
 for(const round of group.rounds){
  const tags=round?.warTags;
  if(!Array.isArray(tags)||!tags.length||tags.some(t=>t!=="#0"&&!validTag(t)))throw Error("unverified_round");
  // Official unassigned rounds can be represented by one #0 sentinel
  // or a full set of #0 placeholders. Never treat a partial draw as absent.
  if(tags.length!==pairings&&!(tags.length===1&&tags[0]==="#0"))throw Error("unverified_round");
  const released=tags.filter(validTag);
  // A partially released draw is ambiguous; reject, not infer an absent clan.
  if(released.length!==0&&released.length!==pairings)throw Error("partial_round");
  for(const t of released){if(all.has(t))throw Error("duplicate_war");all.add(t)}
  roundTags.push(released);
 }
 const rows=[...all],wars=new Map();
 for(let i=0;i<rows.length;i+=6){
  const batch=rows.slice(i,i+6);
  const values=await Promise.all(batch.map(t=>getGame("/clanwarleagues/wars/"+encodeURIComponent(t))));
  for(let j=0;j<batch.length;j++)wars.set(batch[j],values[j]);
 }
 const rounds=roundTags.map((tags,i)=>{
  if(!tags.length)return {day:i+1,available:false};
  const seen=new Set();let own=null;
  for(const t of tags){
   const w=wars.get(t),a=w?.clan?.tag,b=w?.opponent?.tag;
   if(!w||!["preparation","inWar","warEnded"].includes(w.state)||![15,30].includes(w.teamSize)||
    (w.attacksPerMember!==undefined&&w.attacksPerMember!==1)||!clans.has(a)||!clans.has(b)||a===b||seen.has(a)||seen.has(b))
    throw Error("unverified_war");
   seen.add(a);seen.add(b);
   if(a===scope.clanTag||b===scope.clanTag){
    if(own)throw Error("duplicate_own_war");
    own={day:i+1,available:true,warTag:t,state:w.state,teamSize:w.teamSize,
     startTime:w.startTime,endTime:w.endTime,
     clan:side(a===scope.clanTag?w.clan:w.opponent,w.teamSize),
     opponent:side(a===scope.clanTag?w.opponent:w.clan,w.teamSize)};
   }
  }
  if(seen.size!==clans.size||!own)throw Error("missing_own_war");
  return own;
 });
 // Use the START of this independent network observation as freshness bound.
 if(clock()-observedAt>=15000)throw Error("expired_observation");
 return {observedAt,payload:{ok:true,active:true,season:scope.season,clanTag:scope.clanTag,warCount:days,rounds}};
}
export function createMemberRuleCommitHandler({settings,core,fetchImpl=fetch,clock=()=>Date.now()}={}){
 return {fetch:async req=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:CORS});
  if(req.method!=="POST")return reply(no("method_not_allowed"),405);
  let cfg;try{cfg=settings()}catch{return reply(no("unavailable"),503)}
  if(cfg?.enabled!==true||!cfg.url||!cfg.anonKey||!cfg.serviceKey||!cfg.gameKey||!core?.planCwl)
   return reply(no("unavailable"),503);
  const auth=req.headers.get("authorization")||"";
  if(!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(auth)||auth.length>8192)
   return reply(no("unauthorized"),401);
  const base=cfg.url.replace(/\/+$/,"");
  const userHeaders={apikey:cfg.anonKey,Authorization:auth,"Content-Type":"application/json"};
  const svcHeaders={apikey:cfg.serviceKey,Authorization:"Bearer "+cfg.serviceKey,"Content-Type":"application/json"};
  const call=async(path,headers,body,timeout=5000)=>{
   const response=await fetchImpl(base+path,{method:body===undefined?"GET":"POST",headers,
    ...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:"error",signal:AbortSignal.timeout(timeout)});
   if(!response.ok)throw Error("http_"+response.status);
   return response.json();
  };
  let actor;
  try{const u=await call("/auth/v1/user",userHeaders);actor=u?.id;if(!UUID.test(actor||""))throw Error("invalid_actor")}
  catch{return reply(no("unauthorized"),401)}
  let request;try{request=await boundedBody(req)}catch{return reply(no("invalid_body"),400)}
  const clanId=request?.scope?.clanId;
  if(!UUID.test(clanId||"")||!UUID.test(request?.scope?.cycleId||"")||request?.scope?.actor!==actor)
   return reply(no("invalid_scope"),403);
  const result=await checkMemberRuleCommit({request,authenticatedActor:actor,core,clock,
   readAuthorized:async({clanId,actor})=>{
    const q="/rest/v1/",filter="&clan_id=eq."+clanId;
    const [m,c,r,p]=await Promise.all([
     call(q+"cwl_clan_memberships?select=role"+filter+"&user_id=eq."+actor,userHeaders),
     call(q+"cwl_clans?select=clash_tag,owner_user_id&id=eq."+clanId,userHeaders),
     call(q+"cwl_plan_review_state?select=cycle_id,season,locked"+filter,userHeaders),
     call(q+"cwl_cloud_profiles?select=revision,profile_json"+filter,userHeaders)
    ]).then(rows=>rows.map(single));
    if(!m||!c||!r||!p||!["owner","editor"].includes(m.role)||
     (m.role==="owner")!==(c.owner_user_id===actor))return null;
    return {scope:{clanId,clanTag:c.clash_tag,actor,role:m.role,cycleId:r.cycle_id,season:r.season,locked:r.locked},
     revision:p.revision,profile:p.profile_json};
   },
   observeClash:async({scope})=>{
    const signal=AbortSignal.timeout(12000);
    return freshMemberRuleObservation({scope,clock,getGame:async path=>{
     const response=await fetchImpl("https://cocproxy.royaleapi.dev/v1"+path,{headers:{Authorization:"Bearer "+cfg.gameKey,Accept:"application/json"},redirect:"error",signal});
     if(!response.ok)throw Error("clash_unavailable");return response.json();
    }});
   },
   atomicCommit:async v=>{
    let ticket;
    try{ticket=await call("/rest/v1/rpc/cwl_issue_member_rule_ticket",svcHeaders,{
     p_actor:actor,p_clan:v.scope.clanId,p_tag:v.scope.clanTag,p_role:v.scope.role,p_cycle:v.scope.cycleId,
     p_season:v.scope.season,p_locked:v.scope.locked,p_revision:v.expectedRevision,p_expected:v.expectedProfile,
     p_candidate:v.profile,p_write:v.requiresWrite,p_until:new Date(v.validUntil).toISOString()
    });if(!UUID.test(ticket||""))return no("issue_rejected")}
    catch{return no("issue_rejected")}
    // Ticket issuance is not a profile write. Once redemption is attempted,
    // a timeout or unknown response cannot establish that no write happened.
    try{return await call("/rest/v1/rpc/cwl_redeem_member_rule_ticket",userHeaders,{p_ticket:ticket})}
    catch{return unknown()}
   }
  });
  return reply(result);
 }};
}

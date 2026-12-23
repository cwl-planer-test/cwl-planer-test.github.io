// Server-side validation boundary prototype. NOT a deployed RPC or Edge Function.
// All adapters must be server-owned. In particular atomicCommit must compare
// the database authorization, review scope, profile/revision and deadline
// in the same transaction that writes. No fallback to a plain update.
import {mergeMemberRules} from "./cloud-member-rule-merge.mjs";
import {scopeEqual,usableScope,validateMergedMemberPlan} from "./cloud-member-rule-retry.mjs";
const clone=v=>JSON.parse(JSON.stringify(v));
const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==="object"&&!Array.isArray(x)?
 Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const same=(a,b)=>canonical(a)===canonical(b);
const reject=reason=>({ok:false,written:false,reason});
const unknown=()=>({ok:false,reason:"commit_outcome_unknown",mustReadLatest:true});
export async function checkMemberRuleCommit({request,authenticatedActor,readAuthorized,observeClash,
 atomicCommit,core,clock=()=>Date.now()}={}){
 let began=false;
 try{
  // authenticatedActor must come from verified server auth, not request JSON.
  const req=clone(request);
  if(typeof authenticatedActor!=="string"||!authenticatedActor||!usableScope(req?.scope)||
   req.scope.actor!==authenticatedActor||!Number.isSafeInteger(req.expectedRevision)||
   req.expectedRevision<0||typeof req.requiresWrite!=="boolean"||
   typeof readAuthorized!=="function"||typeof observeClash!=="function"||typeof atomicCommit!=="function")
   return reject("invalid_request");
  const latest=clone(await readAuthorized({actor:authenticatedActor,clanId:req.scope.clanId}));
  if(!scopeEqual(latest?.scope,req.scope)||latest.revision!==req.expectedRevision||
   !same(latest.profile,req.expectedProfile))return reject("stale_scope_or_profile");
  // Reconstruct from the actual current server profile, not a browser's
  // assertion about what changed. No non-rule field or updatedAt may sneak in.
  const delta=mergeMemberRules({base:latest.profile,local:req.profile,remote:latest.profile});
  if(!delta.ok||delta.requiresWrite!==req.requiresWrite||!same(delta.merged,req.profile))
   return reject("disallowed_profile_change");
  // Ignore request.observedAt and any client-provided Clash or solver verdict.
  const observation=await observeClash({actor:authenticatedActor,scope:clone(latest.scope)});
  const checked=validateMergedMemberPlan({profile:delta.merged,scope:latest.scope,observation,core,now:clock()});
  if(!checked.ok)return reject(checked.reason);
  const now=clock(),validUntil=Math.min(observation.observedAt+15000,checked.validUntil);
  if(!Number.isFinite(now)||!Number.isFinite(validUntil)||now<observation.observedAt||now>=validUntil)
   return reject("expired_validation");
  // This is a contract, not an implementation of transactional authorization.
  // DB-side clock_timestamp() must enforce validUntil at the final write.
  began=true;
  const result=await atomicCommit({actor:authenticatedActor,scope:clone(latest.scope),
   expectedRevision:latest.revision,expectedProfile:clone(latest.profile),
   profile:delta.merged,requiresWrite:delta.requiresWrite,validUntil});
  if(result?.ok===false&&result.written===false)return reject("atomic_rejection");
  if(result?.ok!==true||result.written!==delta.requiresWrite||
   result.revision!==latest.revision+(delta.requiresWrite?1:0))return unknown();
  return {ok:true,written:result.written,revision:result.revision};
 }catch{return began?unknown():reject("validation_failed")}
}

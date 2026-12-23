// Server-only adapter for the existing REST transport and verified API reader.
import {gamesChampionSnapshot} from "./collector-grind-activity-sources.mjs";
import {runCampaignBattleCapture} from "./collector-grind-battle-runner.mjs";
export async function collectScheduledGrindBattles({enabled,rest,settings,linkedGroups,deadline,read,now=Date.now,fastLane=false}){
 if(enabled!=="true")return {enabled:false};
 // Preserve time for lease finalization; no unbounded retries or caller input.
 if(deadline-now()<50000)return {enabled:true,status:"budget"};
 const rpc=(name,rows)=>rest(settings,"rpc/"+name,{method:"POST",rows,returnData:true});
 return runCampaignBattleCapture({enabled,linkedGroups,deadline,now,read,profileCounter:gamesChampionSnapshot,...(fastLane?{parallelism:4,maxRequests:48,maxWrites:48}:{}),
  claim:()=>rpc("cwl_grind_battle_claim",{}),
  loadScopes:token=>rpc("cwl_grind_battle_scopes",{p_token:token}),
  record:(rows,token)=>rpc(Object.hasOwn(rows,"p_poll_meta")?"cwl_grind_activity_record_with_coverage":Object.hasOwn(rows,"p_games_value")?"cwl_grind_activity_record":"cwl_grind_battle_record",{...rows,p_token:token}),
  finish:(token,cursor)=>rpc("cwl_grind_battle_finish",{p_token:token,p_cursor:cursor})
 });
}

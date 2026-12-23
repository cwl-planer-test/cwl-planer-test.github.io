// Activity-event foundation (#351). Pure evidence evaluation; no API writes,
// no draw and no assertion that a provider response is complete.
const tagPattern=/^#[0289PYLQGRJCUV]{3,15}$/;
// Observed live 09.12. in probe 48372646001 (case-folded ranked/homevillage).
// Keep existing explicit legacy spellings; never infer mode from trophies or stars.
const modes=new Map([["home_village","HOME_VILLAGE"],["homevillage","HOME_VILLAGE"],["ranked","RANKED"],["legend","LEGEND"]]);
const canonicalMode=x=>typeof x==="string"?modes.get(x.toLowerCase()):undefined;
const finite=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
const validTag=x=>typeof x==="string"&&tagPattern.test(x);
export function parseBattleTime(s){
 if(typeof s!=="string")return null;
 const compact=/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(\.\d{3})?Z$/.exec(s);
 const iso=compact?compact[1]+"-"+compact[2]+"-"+compact[3]+"T"+compact[4]+":"+compact[5]+":"+compact[6]+(compact[7]||".000")+"Z":s;
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(iso))return null;
 const t=Date.parse(iso);
 if(!Number.isFinite(t)||new Date(t).toISOString()!==iso.replace(/(\d{2})Z$/,"$1.000Z")&&new Date(t).toISOString()!==iso)return null;
 return new Date(t).toISOString();
}
export function normalizeBattleLog(playerTag,items){
 if(!validTag(playerTag)||!Array.isArray(items))throw Error("invalid_battle_log");
 const records=new Map(),conflicts=new Set();
 let rejected=0,defenses=0;
 for(const x of items){
  if(x?.attack===false){defenses++;continue}
  const timestamp=parseBattleTime(x?.battleTimestamp),mode=canonicalMode(x?.battleType),stars=x?.stars,destruction=x?.destructionPercentage;
  if(x?.attack!==true||!mode||!timestamp||!Number.isInteger(stars)||stars<0||stars>3||
     !finite(destruction)||destruction>100){rejected++;continue}
  const opponentTag=validTag(x.opponentPlayerTag)?x.opponentPlayerTag:null;
  // Some farming entries have no opponent tag. A collision with conflicting
  // content is ambiguous; exclude both observations rather than inflate counts.
  // The same account cannot perform two same-mode attacks at the same instant
  // with provable distinct identities when no provider event ID is available.
  // Optional opponent metadata must not turn a retry into a second attack.
  const key=[playerTag,mode,timestamp].join("|");
  const row={key,playerTag,mode,timestamp,opponentTag,stars,destruction};
  if(conflicts.has(key))continue;
  const previous=records.get(key);
  if(previous&&(previous.stars!==row.stars||previous.destruction!==row.destruction||
     (previous.opponentTag&&row.opponentTag&&previous.opponentTag!==row.opponentTag))){
   records.delete(key);conflicts.add(key);continue;
  }
  records.set(key,previous?.opponentTag&&!row.opponentTag?previous:row);
 }
 return {records:[...records.values()].sort((a,b)=>a.timestamp.localeCompare(b.timestamp)||a.key.localeCompare(b.key)),
  rejected,defenses,ambiguous:conflicts.size,coverage:"unknown"};
}

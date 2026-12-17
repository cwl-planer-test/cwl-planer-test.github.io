// Pure, testable war statistics; never alters CWL planning/profile state.
export const cleanTag=v=>{
  const s=String(v||"").trim().toUpperCase();
  return s.startsWith("#")?s:(s?"#"+s:"");
};
const validTag=t=>/^#[0289PYLQGRJCUV]{3,15}$/.test(t);
const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
export function validateHistoryFile(input,expectedTag){
  if(!input || input.kind!=="cwl-stats-history" || input.format!==1 ||
      cleanTag(input.clanTag)!==cleanTag(expectedTag) ||
      !Array.isArray(input.wars)||!Array.isArray(input.attacks) ||
      input.wars.length<1||input.wars.length>150||
      input.attacks.length>10000)throw Error("Ungültige Statistik-Datei oder falscher Clan-Tag.");
  const ids=new Set(),attackIds=new Set();
  const wars=input.wars.map(w=>{
    if(typeof w.war_key!=="string"||!/^cp:[0-9]{1,20}$/.test(w.war_key)||
       ids.has(w.war_key)||!["normal","cwl"].includes(w.war_type)||
       !Number.isFinite(Date.parse(w.started_at))||!int(w.team_size,1,50))
      throw Error("Fehlerhafte oder doppelte Kriegsdaten.");
    ids.add(w.war_key);
    return {war_key:w.war_key,war_type:w.war_type,started_at:w.started_at,
      team_size:w.team_size,opponent_tag:String(w.opponent_tag||"").slice(0,30),
      opponent_name:String(w.opponent_name||"").slice(0,80),
      source:"import",roster_tags:null,finalized:false,
      // PostgREST bulk upsert sends absent booleans as NULL. This column is
      // NOT NULL in Supabase and cannot rely on the SQL DEFAULT here.
      missed_log_complete:false};
  });
  const attacks=input.attacks.map(a=>{
    const key=[a.war_key,cleanTag(a.attacker_tag),a.attack_order].join("/");
    if(!ids.has(a.war_key)||!validTag(cleanTag(a.attacker_tag))||
       !int(a.attack_order,0,200)||attackIds.has(key)||
       !int(a.stars,0,3)||!int(a.destruction,0,100)||
       (a.attacker_th!==null&&!int(a.attacker_th,3,30))||
       (a.defender_th!==null&&!int(a.defender_th,3,30)))
       throw Error("Ungültige oder doppelte Angriffszeile.");
    attackIds.add(key);
    return {war_key:a.war_key,attacker_tag:cleanTag(a.attacker_tag),
      attack_order:a.attack_order,attacker_name:String(a.attacker_name||"").slice(0,80),
      attacker_th:a.attacker_th,defender_tag:String(a.defender_tag||"").slice(0,30),
      defender_name:String(a.defender_name||"").slice(0,80),
      defender_th:a.defender_th,stars:a.stars,destruction:a.destruction};
  });
  const missedInput=input.missed===undefined?[]:input.missed;
  if(!Array.isArray(missedInput)||missedInput.length>3000)
    throw Error("Ungültige Missed-Attacks-Liste.");
  const warByKey=new Map(wars.map(w=>[w.war_key,w]));
  const missedIds=new Set();
  const missed=missedInput.map(e=>{
    const tag=cleanTag(e.player_tag),key=e.war_key+"/"+tag;
    const war=warByKey.get(e.war_key);
    if(!war||!validTag(tag)||
       !int(e.missed_count,1,war.war_type==="cwl"?1:2)||missedIds.has(key))
      throw Error("Ungültiger oder doppelter Missed-Attacks-Eintrag.");
    missedIds.add(key);
    return {war_key:e.war_key,player_tag:tag,
      player_name:String(e.player_name||"").slice(0,80),
      missed_count:e.missed_count};
  });
  for(let i=0;i<wars.length;i++){
    const flagged=input.wars[i].missed_log_complete;
    if(flagged===undefined||flagged===false)continue;
    if(flagged!==true||wars[i].war_type!=="normal")
      throw Error("Missed-Log-Abdeckung ist nur für reguläre Kriege erlaubt.");
    wars[i].missed_log_complete=true;
  }
  for(const m of missed){
    const war=warByKey.get(m.war_key);
    // Exact individual CWL misses are valid evidence even when the export
    // does not cover all seven days or all participants.
    if(war.war_type==="normal"&&!war.missed_log_complete)
      throw Error("Missed-Eintrag ohne bestätigten Kriegszeitraum.");
  }
  return {wars,attacks,missed};
}
// Calendar month is a DISPLAY property, not the identity of a CWL run.
// June 2026 had TWO real seven-day CWLs; seasonal starts may cross month ends.
export function cwlSeasonOf(war) {
  if(war?.war_type!=="cwl")return null;
  const date=new Date(war.started_at);
  return Number.isFinite(date.getTime())?date.toISOString().slice(0,7):null;
}
const CWL_RUN_GAP_MS=4*86400000;
/**
 * Group documented CWL days into distinct runs. An explicit league-run ID,
 * if present in a future import, takes precedence. Current v9 stat wars do
 * not store one: fall back to chronological runs (up to 7 days, <=4-day
 * inter-war gaps). A gap larger than four days is intentionally treated as
 * distinct, but missing source days can still make the assignment uncertain.
 * These are presentation groups, never persistent keys or proof of 7 days.
 */
export function groupCwlRuns(wars) {
  const league=(wars||[]).filter(w=>w?.war_type==="cwl"&&
      Number.isFinite(Date.parse(w.started_at)))
    .slice().sort((a,b)=>Date.parse(a.started_at)-Date.parse(b.started_at)||
      String(a.war_key).localeCompare(String(b.war_key)));
  const asc=[];
  for(const w of league){
    const t=Date.parse(w.started_at);
    const explicit=String(w.league_run_id||w.cwl_group_id||"").trim()||null;
    const prev=asc.at(-1);
    const gap=prev?t-prev.lastMs:Infinity;
    const join=prev&&prev.warKeys.length<7&&gap>=0&&
      (explicit&&prev.explicitId===explicit ||
       !explicit&&!prev.explicitId&&gap<=CWL_RUN_GAP_MS);
    if(join){
      prev.warKeys.push(w.war_key);
      prev.lastMs=t;prev.lastAt=w.started_at;
      continue;
    }
    asc.push({
      id:explicit?"league:"+explicit:"observed:"+w.started_at.slice(0,10)+":"+String(w.war_key),
      explicitId:explicit,season:cwlSeasonOf(w),
      from:w.started_at.slice(0,10),to:w.started_at.slice(0,10),
      firstAt:w.started_at,lastAt:w.started_at,firstMs:t,lastMs:t,
      warKeys:[w.war_key]
    });
  }
  return asc.map(run=>({
    ...run,days:run.warKeys.length,to:run.lastAt.slice(0,10),
    inferred:!run.explicitId
  })).reverse();
}
// Keep statistics as rolling windows while retaining older raw records
// for safe recovery. Only finalized CW/CWL wars count as performance data.
export function selectStatWars(wars,{type="all",last=50,cwlSeasons=3,days="all",asOf=Date.now()}={}){
  const end=typeof asOf==="number"?asOf:Date.parse(asOf);
  const span=days==="all"?Infinity:Number(days)*86400000;
  if(!Number.isFinite(end)||!(span>0))throw Error("Ungültiger Statistikzeitraum.");
  const sorted=[...wars].filter(w=>
    (w.source!=="api"||w.finalized===true)&&
    Number.isFinite(Date.parse(w.started_at))&&
    (days==="all"||(Date.parse(w.started_at)<=end&&
      end-Date.parse(w.started_at)<=span)))
    .sort((a,b)=>Date.parse(b.started_at)-Date.parse(a.started_at)||
      String(a.war_key).localeCompare(String(b.war_key)));
  const normal=sorted.filter(w=>w.war_type==="normal");
  const league=sorted.filter(w=>w.war_type==="cwl");
  const cap=last==="all"?normal.length:Math.max(1,Math.min(50,Number(last)||50));
  if(type==="normal")return normal.slice(0,cap);
  const runs=groupCwlRuns(league);
  const limit=cwlSeasons==="all"?runs.length:
    Number.isInteger(cwlSeasons)&&cwlSeasons>=1?Math.min(cwlSeasons,runs.length):3;
  const included=new Set(runs.slice(0,limit).flatMap(run=>run.warKeys));
  const selectedLeague=league.filter(w=>included.has(w.war_key));
  if(type==="cwl")return selectedLeague;
  // Combined: independent normal-war and league-season limits.
  return [...normal.slice(0,cap),...selectedLeague].sort((a,b)=>
    Date.parse(b.started_at)-Date.parse(a.started_at)||
    String(a.war_key).localeCompare(String(b.war_key)));
}
// A missed log is independent of the hit-rate TH filter. Exact historical
// CWL missed entries are usable, but they do not prove complete coverage.
/**
 * Actual CW/CWL attack outcomes by opposing Town Hall level.
 * Read-only, descriptive counts; unlike the Form comparison it does not rank players.
 * Unknown THs are a separate category rather than silently removed from denominators.
 */
export function computeThMatchupComparison(wars, attacks, {type="all",last=50,cwlSeasons="all"}={}) {
  const selected = selectStatWars(wars,{type,last,cwlSeasons});
  const byWar = new Map(selected.map(w=>[w.war_key,w]));
  const groups = ["normal","cwl"].flatMap(kind=>["lower","same","higher","unknown"].map(matchup=>({
    type:kind,matchup,attacks:0,triples:0,stars:0,
    starDistribution:[0,0,0,0],hitRate:null,averageStars:null
  })));
  const byGroup = new Map(groups.map(g=>[g.type+":"+g.matchup,g]));
  for(const attack of attacks||[]){
    const war=byWar.get(attack.war_key);
    if(!war||!Number.isInteger(attack.stars)||attack.stars<0||attack.stars>3)continue;
    const a=Number(attack.attacker_th),d=Number(attack.defender_th);
    const goodTH=Number.isInteger(attack.attacker_th)&&Number.isInteger(attack.defender_th)&&
      a>=3&&a<=30&&d>=3&&d<=30;
    const matchup=!goodTH?"unknown":d<a?"lower":d>a?"higher":"same";
    const group=byGroup.get(war.war_type+":"+matchup);
    if(!group)continue;
    group.attacks++;
    group.stars+=attack.stars;
    group.starDistribution[attack.stars]++;
    if(attack.stars===3)group.triples++;
  }
  for(const group of groups){
    group.hitRate=group.attacks?Math.round(group.triples/group.attacks*100):null;
    group.averageStars=group.attacks?Math.round(group.stars/group.attacks*100)/100:null;
  }
  return groups;
}

/**
 * A scope describes what was actually considered, independently of its view.
 * "all" never becomes a misleading "last 50" limit. Past, non-final wars
 * never count as observed outcomes.
 */
export function describeWarSelection(wars,{type="all",last="all",cwlSeasons="all",days="all",asOf=Date.now()}={}){
  const finalized=(wars||[]).filter(w=>(w.source!=="api"||w.finalized===true)&&
    ["normal","cwl"].includes(w.war_type));
  const selected=selectStatWars(finalized,{type,last,cwlSeasons,days,asOf});
  const allNormal=finalized.filter(w=>w.war_type==="normal").length;
  const allCwl=groupCwlRuns(finalized).length;
  const selectedNormal=selected.filter(w=>w.war_type==="normal").length;
  const selectedCwl=groupCwlRuns(selected).length;
  const chronological=selected.slice().sort((a,b)=>Date.parse(a.started_at)-Date.parse(b.started_at));
  const first=chronological[0]?.started_at||null;
  const recent=chronological.at(-1)?.started_at||null;
  return {selected,allNormal,allCwl,selectedNormal,selectedCwl,first,recent,
    allWars:finalized.length,selectedWars:selected.length,
    limitNormal:last,limitCwl:cwlSeasons,limitDays:days};
}

/** A different independent query for every functional tab.
 * No implicitly inherited global player-statistics filter.
 */
export function selectWarDateScope(wars,{type="all",days="all",asOf=Date.now()}={}){
  const now=typeof asOf==="number"?asOf:Date.parse(asOf);
  const span=days==="all"?Infinity:Number(days)*86400000;
  if(!Number.isFinite(now)||!(span>0))throw Error("Ungültiger Analysezeitraum");
  return (wars||[]).filter(w=>
    (w.source!=="api"||w.finalized===true)&&
    (type==="all"||w.war_type===type)&&
    ["normal","cwl"].includes(w.war_type)&&
    Number.isFinite(Date.parse(w.started_at))&&
    now-Date.parse(w.started_at)>=0&&now-Date.parse(w.started_at)<=span);
}

/**
 * Current form uses fixed CALENDAR windows, never the user's raw-statistic
 * selection. Each window includes normal CW and CWL for the same player tag,
 * but ONLY attacks at exactly the same Town Hall level. No fake zeros for
 * players without documented attacks; n and date are displayed alongside %.
 */
export function computePlayerFormWindows(wars,attacks,{
  asOf=Date.now(),windows=[30,90,180],memberTags=[],memberProfiles=[],missedEvents=[],
  warType="all",eligibleWarKeys=null,currentThOnly=false,personalSlotProof=false
}={}){
  const now=typeof asOf==="number"?asOf:Date.parse(asOf);
  if(!Number.isFinite(now)||!Array.isArray(windows)||!windows.length||
     windows.some(x=>!Number.isInteger(x)||x<1||x>730))
    throw Error("Ungültige Fenster für Formanalyse.");
  if(!["all","normal","cwl"].includes(warType)||
     eligibleWarKeys!==null&&!(eligibleWarKeys instanceof Set))
    throw Error("Ungültiger Kriegsfilter für Spielerform.");
  const byWar=new Map((wars||[]).filter(w=>
    (w.source!=="api"||w.finalized===true)&&
    ["normal","cwl"].includes(w.war_type)&&
    (warType==="all"||w.war_type===warType)&&
    (eligibleWarKeys===null||eligibleWarKeys.has(w.war_key)))
    .map(w=>[w.war_key,w]));
  const profiles=new Map();
  const currentTh=new Map((memberProfiles||[]).filter(m=>int(m?.townHall,3,30)).map(m=>[cleanTag(m.playerTag),m.townHall]));
  const ensure=(tag,name="")=>{
    const key=cleanTag(tag);
    if(!validTag(key))return null;
    if(!profiles.has(key)){
      profiles.set(key,{tag:key,name:String(name||key),
        windows:Object.fromEntries(windows.map(days=>[days,{
          days,attacks:0,triples:0,stars:0,hitRate:null,averageStars:null,
          destructionTotal:0,destructionSamples:0,averageDestruction:null,
          destructionComplete:false,
          normal:0,cwl:0,excludedDifferentRH:0,excludedUnknownRH:0,excludedPreviousRH:0,newest:null,
          performed:0,missedKnown:0,reliability:null,reliabilityComplete:false,
          reliabilityProvisional:false,formProvisional:false,
          formIndex:null,performanceIndex:null,_rhCounts:new Map(),_unverified:new Set(),_clans:new Set(),_wars:new Set()
        }]))});
    }
    const p=profiles.get(key);
    if(name&&(!p.name||p.name===key))p.name=String(name);
    return p;
  };
  for(const a of attacks||[]){
    const w=byWar.get(a.war_key);
    if(!w||!int(a.stars,0,3))continue;
    const time=Date.parse(w.started_at),age=(now-time)/86400000;
    if(!Number.isFinite(age)||age<0)continue;
    const p=ensure(a.attacker_tag,a.attacker_name);
    if(!p)continue;
    const thA=int(a.attacker_th,3,30),thD=int(a.defender_th,3,30);
    for(const days of windows){
      if(age>days)continue;
      const b=p.windows[days];
      b.performed++;
      if(!thA||!thD){b.excludedUnknownRH++;continue}
      if(a.attacker_th!==a.defender_th){b.excludedDifferentRH++;continue}
      if(currentThOnly&&currentTh.has(p.tag)&&a.attacker_th!==currentTh.get(p.tag)){b.excludedPreviousRH++;continue}
      b.attacks++;b.triples+=(a.stars===3?1:0);b.stars+=a.stars;
       b._rhCounts.set(a.attacker_th,(b._rhCounts.get(a.attacker_th)||0)+1);
      b._wars.add(w.war_key);if(w.formClanName)b._clans.add(w.formClanName);
      // ClashPerk Attack Log and Clash API both provide destruction.
      // Old/incomplete rows may not: never treat unknown % as a 0% hit.
      if(Number.isInteger(a.destruction)&&a.destruction>=0&&a.destruction<=100){
        b.destructionTotal+=a.destruction;b.destructionSamples++;
      }
      if(w.war_type==="normal")b.normal++;else b.cwl++;
      if(!b.newest||time>Date.parse(b.newest))b.newest=w.started_at;
    }
  }
  // Missed slots are independent of 3-star performance. They measure whether
  // a scheduled attack was used and NEVER become a fabricated 0-star attack.
  // A partial log provides a lower bound, not proof of full reliability.
  const missedByWar=new Map();
  for(const m of missedEvents||[]){
    const w=byWar.get(m.war_key);
    if(!w||!validTag(cleanTag(m.player_tag))||!int(m.missed_count,1,2))continue;
    if(!missedByWar.has(w.war_key))missedByWar.set(w.war_key,new Map());
    const tags=missedByWar.get(w.war_key);
    const k=cleanTag(m.player_tag);
    tags.set(k,Math.max(tags.get(k)||0,m.missed_count));
  }
  const usedByWar=new Map();
  for(const a of attacks||[]){
    if(!byWar.has(a.war_key)||!validTag(cleanTag(a.attacker_tag))||!int(a.stars,0,3))continue;
    if(!usedByWar.has(a.war_key))usedByWar.set(a.war_key,new Map());
    const tags=usedByWar.get(a.war_key),key=cleanTag(a.attacker_tag);
    tags.set(key,(tags.get(key)||0)+1);
  }
  for(const w of byWar.values()){
    const age=(now-Date.parse(w.started_at))/86400000;
    if(!Number.isFinite(age)||age<0)continue;
    const roster=Array.isArray(w.roster_tags)?w.roster_tags.map(cleanTag):[];
    const evidence=missedByWar.get(w.war_key)||new Map();
    const used=usedByWar.get(w.war_key)||new Map();
    if(w.missed_log_complete!==true){
      for(const tag of new Set([...roster,...used.keys(),...evidence.keys()])){
        // A complete personal slot balance is sufficient even if another player
        // or the historical roster is missing. Require exact documented slots.
        if(personalSlotProof&&(used.get(tag)||0)+(evidence.get(tag)||0)===(w.war_type==="normal"?2:1))continue;
        if(roster.includes(tag)&&!evidence.has(tag)&&(used.get(tag)||0)===(w.war_type==="normal"?2:1))continue;
        const p=ensure(tag);
        if(p)for(const days of windows)if(age<=days)p.windows[days]._unverified.add(w.war_key);
      }
    }
    for(const [tag,n] of evidence){
      const p=ensure(tag);
      if(!p)continue;
      for(const days of windows){
        if(age>days)continue;
        const b=p.windows[days];
        b.missedKnown+=n;

      }
    }
  }
  // Current profile membership is an independent source of player identity.
  // An absent attack log is unknown form, never a recorded failure or 0%.
  const current=new Set((memberTags||[]).map(cleanTag).filter(validTag));
  for(const tag of current)ensure(tag);
  // The active clan profile is authoritative for CURRENT display names; old
  // attack rows can still identify former players by their historic name.
  for(const member of memberProfiles||[]){
    const tag=cleanTag(member?.playerTag);
    if(!current.has(tag))continue;
    const name=String(member?.name||"").trim().slice(0,80);
    if(name)profiles.get(tag).name=name;
  }
  const rows=[...profiles.values()].map(p=>{
    for(const b of Object.values(p.windows)){
      b.hitRate=b.attacks?Math.round(100*b.triples/b.attacks):null;
      b.averageStars=b.attacks?Math.round(100*b.stars/b.attacks)/100:null;
      b.averageDestruction=b.destructionSamples?
        Math.round(100*b.destructionTotal/b.destructionSamples)/100:null;
      b.destructionComplete=b.attacks>0&&b.destructionSamples===b.attacks;
      b.quality=b.attacks>=15?"umfangreicher":b.attacks>=6?"erste Tendenz":
        b.attacks?"wenige Angriffe":"keine Daten";
      const obligations=b.performed+b.missedKnown;
      b.reliabilityComplete=obligations>0&&b._unverified.size===0;
      // Known missed obligations make a useful provisional estimate, even if
      // the log does not fully document all possible attacks. Never assume
      // undocumented slots were performed or missed.
      b.reliabilityProvisional=!b.reliabilityComplete&&
        obligations>0&&b.missedKnown>0;
      b.reliability=(b.reliabilityComplete||b.reliabilityProvisional)?
        Math.round(100*b.performed/obligations):null;
      // Wilson's conservative 80%-style lower bound: four out of four must
      // outrank zero out of twelve, but tiny samples are visibly uncertain.
      // This is a heuristic score, NOT a predicted 3-star probability.
      if(b.attacks){
        const rate=b.triples/b.attacks,z=1.28,z2=z*z;
        const denom=1+z2/b.attacks;
        const center=rate+z2/(2*b.attacks);
        const distance=z*Math.sqrt(rate*(1-rate)/b.attacks+
          z2/(4*b.attacks*b.attacks));
        b.performanceIndex=Math.round(100*Math.max(0,(center-distance)/denom));
      }
      // Incomplete coverage produces an explicitly provisional composite
      // from observed data, not a verified final score.
      b.formIndex=b.performanceIndex!==null&&b.reliability!==null?
        Math.round(.65*b.performanceIndex+.35*b.reliability):null;
      b.formProvisional=b.formIndex!==null&&!b.reliabilityComplete;
      b.rhBasis=[...b._rhCounts].sort(([a],[b])=>a-b).map(([townHall,attacks])=>({townHall,attacks}));
      b.warCount=b._wars.size;b.sourceClans=[...b._clans].sort();delete b._wars;delete b._clans;delete b._unverified;delete b._rhCounts;
    }
    return {...p,former:current.size>0&&!current.has(p.tag)};
  }).sort((a,b)=>a.name.localeCompare(b.name,"de"));
  return {windows:windows.slice(),asOf:new Date(now).toISOString(),players:rows};
}

/**
 * Compact form evidence for current clan members, independent of user-selected
 * statistics filters. We use the last documented completed CWL run, plus the
 * last five completed normal CWs. A member ABSENT from that CWL may use CW
 * evidence, explicitly labelled as such. Missing data is never 0/100.
 *
 * The return values are read-only, scoped to the caller's already RLS-filtered
 * clan wars; they must NOT be merged with another clan by player tag alone.
 */
export function computeMemberFormSummary(wars,attacks,{
  asOf=Date.now(),memberTags=[],memberProfiles=[],missedEvents=[],recentCwCount=5
}={}){
  if(!Number.isInteger(recentCwCount)||recentCwCount<1||recentCwCount>20)
    throw Error("Ungültige Anzahl aktueller CWs.");
  const eligible=(wars||[]).filter(w=>
    (w.source!=="api"||w.finalized===true)&&
    ["normal","cwl"].includes(w.war_type)&&
    Number.isFinite(Date.parse(w.started_at))&&
    Date.parse(w.started_at)<=new Date(asOf).getTime());
  const recentCw=eligible.filter(w=>w.war_type==="normal")
    .sort((a,b)=>Date.parse(b.started_at)-Date.parse(a.started_at)||
      String(a.war_key).localeCompare(String(b.war_key)))
    .slice(0,recentCwCount);
  const latestCwl=groupCwlRuns(eligible)[0]||null;
  const cwlKeys=new Set(latestCwl?.warKeys||[]);
  const cwKeys=new Set(recentCw.map(w=>w.war_key));
  const bothKeys=new Set([...cwlKeys,...cwKeys]);
  const shared={asOf,windows:[730],memberTags,memberProfiles,missedEvents};
  const calc=keys=>computePlayerFormWindows(eligible,attacks,{
    ...shared,eligibleWarKeys:keys
  }).players;
  const cwl=new Map(calc(cwlKeys).map(p=>[p.tag,p.windows[730]]));
  const cw=new Map(calc(cwKeys).map(p=>[p.tag,p.windows[730]]));
  const both=new Map(calc(bothKeys).map(p=>[p.tag,p.windows[730]]));
  const current=new Set((memberTags||[]).map(cleanTag).filter(validTag));
  const members=[...new Set([
    ...current,...(memberProfiles||[]).map(p=>cleanTag(p?.playerTag))
  ])].filter(tag=>validTag(tag)&&(!current.size||current.has(tag)));
  const empty=()=>({attacks:0,triples:0,hitRate:null,averageStars:null,
    averageDestruction:null,destructionSamples:0,destructionComplete:false,
    performed:0,missedKnown:0,reliability:null,formIndex:null,
    performanceIndex:null,quality:"keine Daten"});
  return {
    latestCwl:latestCwl?{
      season:latestCwl.season,from:latestCwl.from,to:latestCwl.to,
      days:latestCwl.days,inferred:latestCwl.inferred
    }:null,
    cwCount:recentCw.length,
    players:members.map(tag=>{
      const league=cwl.get(tag)||empty(),normal=cw.get(tag)||empty();
      const combined=both.get(tag)||empty();
      const leagueEvidence=league.performed+league.missedKnown>0;
      const normalEvidence=normal.performed+normal.missedKnown>0;
      const preferred=leagueEvidence?league:normalEvidence?normal:null;
      const source=leagueEvidence?"cwl":normalEvidence?"cw-fallback":"none";
      return {tag,cwl:league,cw:normal,combined,preferred,source,
        selectedCwCount:recentCw.length,
        selectedCwlDays:latestCwl?.days||0};
    })
  };
}

/**
 * Member planning scopes. Uses the identical statistical formula and miss
 * accounting as Statistics; only the selected evidence window differs.
 * Older/current-other-TH results are explicitly separate fallback tiers.
 */
export function computeMemberFormV2(wars,attacks,{
 asOf=Date.now(),memberTags=[],memberProfiles=[],missedEvents=[],recentDays=30,cwlSnapshot=null,cwlScope=null
}={}){
 const now=new Date(asOf).getTime();
 if(!Number.isFinite(now)||!Number.isInteger(recentDays)||recentDays<1||recentDays>90)throw Error("Ungültiges Formfenster.");
 const ended=(wars||[]).filter(w=>w.finalized===true&&["normal","cwl"].includes(w.war_type)&&
  Number.isFinite(Date.parse(w.started_at))&&Date.parse(w.started_at)<=now);
 const recent=ended.filter(w=>now-Date.parse(w.started_at)<=recentDays*86400000);
 // Select the latest completed season, not a rolling age limit or an
 // arbitrary cap across authorized clans. A known live snapshot controls
 // completion; a seven-day history is the conservative current-month fallback.
 const month=w=>cwlSeasonOf(w);
 const currentMonth=new Date(now).toISOString().slice(0,7);
 const snapshotSeason=/^20\d\d-(0[1-9]|1[0-2])$/.test(cwlSnapshot?.season||"")?cwlSnapshot.season:null;
 const snapshotCount=cwlSnapshot?.warCount===5?5:7;
 const snapshotComplete=!!snapshotSeason&&cwlSnapshot.rounds?.length===snapshotCount&&cwlSnapshot.rounds.every((r,i)=>r.available===true&&r.day===i+1&&r.state==="warEnded");
 const groups=[...new Set([...ended.filter(w=>w.war_type==="cwl").map(month),...(snapshotComplete?[snapshotSeason]:[])])].filter(Boolean).sort().reverse();
 const season=cwlScope?cwlScope.completedSeason:groups.find(s=>{
  if(s>currentMonth)return false;
  if(s===snapshotSeason)return snapshotComplete;
  if(wars.some(w=>w.war_type==="cwl"&&month(w)===s&&w.finalized!==true))return false;
  if(s!==currentMonth)return true;
  // Without a complete live snapshot, five finished days alone do not
  // prove that a seven-day CWL is over. Require seven distinct dates
  // from a single clan (not summed across linked clans).
  const byClan=new Map();
  for(const w of ended.filter(w=>w.war_type==="cwl"&&month(w)===s)){
   const k=w.formClanTag||w.clan_id||"local";if(!byClan.has(k))byClan.set(k,new Set());byClan.get(k).add(w.started_at.slice(0,10));
  }
  return [...byClan.values()].some(days=>days.size>=7);
 })||null;
 const cw=recent.filter(w=>w.war_type==="normal");
 const completedKeys=new Set(cwlScope?.completedWarKeys||[]),activeKeys=new Set(cwlScope?.activeWarKeys||[]);
 const cwl=ended.filter(w=>w.war_type==="cwl"&&(cwlScope?completedKeys.has(w.war_key):season&&month(w)===season));
 // The combined view uses the same clan-wide reference season, not a
 // player-specific previous league. Already finalized current-season
 // days may supplement it until the new league replaces the reference.
 const active=cwlScope?cwlScope.activeSeason:snapshotSeason===currentMonth&&!snapshotComplete?currentMonth:season!==currentMonth?currentMonth:null;
 const activeCwl=active&&active!==season?ended.filter(w=>w.war_type==="cwl"&&(cwlScope?activeKeys.has(w.war_key):month(w)===active)):[];
 const scopes={cw,cwl,combined:[...cw,...cwl,...activeCwl]};
 const older=ended.filter(w=>now-Date.parse(w.started_at)<=180*86400000);
 const shared={asOf,memberTags,memberProfiles,missedEvents,windows:[730]};
 const calc=(rows,currentThOnly)=>new Map(computePlayerFormWindows(rows,attacks,{...shared,currentThOnly}).players.map(p=>[p.tag,p.windows[730]]));
 const tags=[...new Set([...memberTags,...memberProfiles.map(m=>m.playerTag)].map(cleanTag).filter(validTag))];
 const models={};
 for(const [key,rows] of Object.entries(scopes)){
  const strict=calc(rows,true),all=calc(rows,false);
  const old=calc(older.filter(w=>w.war_type==="normal"),false);
  models[key]=new Map(tags.map(tag=>{
   const a=strict.get(tag),b=all.get(tag),h=old.get(tag);
   const usable=x=>x?.attacks>0;
   // Compare the attacker/defender RH AT THE ATTACK. Upgrading does not
   // invalidate an equal-RH hit within the chosen period. Strict RH is
   // used only for the explanatory previous-RH label; no older CWL fallback.
   const league=key==="cwl";
   const chosen=usable(b)?b:!league&&usable(h)?h:b||a||null;
   const tier=usable(b)?(usable(a)?(b.attacks>=6?0:1):2):!league&&usable(h)?3:4;
   return [tag,{...chosen,tier,scope:key,season:key==="cw"?null:season,activeSeason:key==="combined"&&active!==season?active:null,recentDays,
     currentReliability:a?.reliability??null,currentMissedKnown:a?.missedKnown??0,currentReliabilityProvisional:!!a?.reliabilityProvisional,
     historical:tier===3,previousRh:tier!==3&&!!a?.excludedPreviousRH,selectedWars:rows.length}];
  }));
 }
 return {latestCwl:season,recentDays,players:tags.map(tag=>({tag,cw:models.cw.get(tag),
  cwl:models.cwl.get(tag),combined:models.combined.get(tag)}))};
}
export function compareMemberFormV2(a,b,{metric="form"}={}){
 const rank=x=>metric==="stars"?x?.averageStars??-1:x?.formIndex??x?.performanceIndex??-1;
 return (a?.tier??4)-(b?.tier??4)||rank(b)-rank(a)||
  Number(!!a?.formProvisional)-Number(!!b?.formProvisional)||
  (b?.averageStars??-1)-(a?.averageStars??-1)||
  (a?.destructionComplete&&b?.destructionComplete?(b.averageDestruction-a.averageDestruction):0)||
  (b?.attacks??0)-(a?.attacks??0);
}

/**
 * Form remains driven by same-TH 3★ evidence and verified reliability.
 * Destruction is only a tie-breaker AFTER the existing primary result and
 * average stars; it is never an extra form-score weight.
 * Compare destruction only when both players have documented % values for
 * EVERY eligible same-TH attack; partial logs are not fictitious zeroes.
 */
export function sortPlayerFormRows(players,windowDays,mode="evidence"){
  if(!["evidence","hitRate","attacks","reliability","name"].includes(mode))
    throw Error("Ungültige Sortierung für Spielerform.");
  const nameSort=(a,b)=>a.name.localeCompare(b.name,"de");
  return (players||[]).slice().sort((a,b)=>{
    const left=a.windows[windowDays],right=b.windows[windowDays];
    if(!left||!right)throw Error("Formzeitraum ist nicht verfügbar.");
    const rateDelta=(right.hitRate??-1)-(left.hitRate??-1);
    const volumeDelta=right.attacks-left.attacks;
    const starsDelta=(right.averageStars??-1)-(left.averageStars??-1);
    const destructionDelta=left.destructionComplete&&right.destructionComplete?
      (right.averageDestruction-left.averageDestruction):0;
    if(mode==="name")return nameSort(a,b);
    if(mode==="attacks")return volumeDelta||rateDelta||starsDelta||destructionDelta||nameSort(a,b);
    if(mode==="hitRate")return rateDelta||starsDelta||destructionDelta||volumeDelta||nameSort(a,b);
    if(mode==="reliability")
      return (right.reliability??-1)-(left.reliability??-1)||
        Number(!!left.reliabilityProvisional)-Number(!!right.reliabilityProvisional)||
        (right.performed+right.missedKnown)-(left.performed+left.missedKnown)||
        nameSort(a,b);
    // Conservative score and verified-vs-provisional evidence remain primary.
    // When those tie, compare Ø stars, then full-coverage Ø destruction.
    // Missing percentages never become zero or outrank documented evidence.
    const rank=b=>b.formIndex??b.performanceIndex??-1;
    return (rank(right)-rank(left))||
      Number(!!left.formProvisional)-Number(!!right.formProvisional)||
      starsDelta||destructionDelta||volumeDelta||nameSort(a,b);
  });
}
/**
 * One comparable date bucket per observed week or month, grouped by CW/CWL.
 * Missing periods are not zero-win periods; consumers must show n for each dot.
 */
/**
 * Human-readable Austrian dates for timeline labels; period keys remain UTC
 * ISO dates so grouping, ordering and graph distances never change.
 * Weekly buckets start on Monday, but the displayed KW uses ISO week-year.
 */
export function formatTrendPeriod(key,granularity,{short=false}={}){
 if(!["day","week","month"].includes(granularity))
   throw Error("Ungültige Zeitachse.");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(key||"")))
   throw Error("Ungültiges Verlaufsdatum.");
 const date=new Date(key+"T00:00:00Z");
 if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==key)
   throw Error("Ungültiges Verlaufsdatum.");
 const year=date.getUTCFullYear(),month=date.getUTCMonth();
 const day=String(date.getUTCDate()).padStart(2,"0");
 const monthNumber=String(month+1).padStart(2,"0");
 if(granularity==="day")
   return day+"."+monthNumber+"."+(short?String(year).slice(-2):year);
 if(granularity==="month"){
   const names=short?
    ["Jän","Feb","Mär","Apr","Mai","Jun","Jul","Aug","Sep","Okt","Nov","Dez"]:
    ["Jänner","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"];
   return names[month]+" "+(short?String(year).slice(-2):year);
 }
 const monday=new Date(date);
 monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
 const thursday=new Date(monday);
 thursday.setUTCDate(monday.getUTCDate()+3);
 const isoYear=thursday.getUTCFullYear();
 const firstMonday=new Date(Date.UTC(isoYear,0,4));
 firstMonday.setUTCDate(firstMonday.getUTCDate()-(firstMonday.getUTCDay()+6)%7);
 const week=String(1+Math.round((monday.getTime()-firstMonday.getTime())/604800000))
  .padStart(2,"0");
 return "KW "+week+"/"+(short?String(isoYear).slice(-2):isoYear)+
   (short?"":" (ab "+String(monday.getUTCDate()).padStart(2,"0")+"."+
     String(monday.getUTCMonth()+1).padStart(2,"0")+"."+monday.getUTCFullYear()+")");
}

export function computeStatsTimeline(wars,attacks,{
  type="all",last="all",cwlSeasons="all",granularity="week"
}={}){
  const selected=selectStatWars(wars,{type,last,cwlSeasons});
  const index=new Map(selected.map(w=>[w.war_key,w]));
  const buckets=new Map();
  for(const a of attacks||[]){
    const war=index.get(a.war_key);
    if(!war||!int(a.stars,0,3))continue;
    const date=new Date(war.started_at);
    if(!Number.isFinite(date.getTime()))continue;
    const year=date.getUTCFullYear(),month=date.getUTCMonth(),day=date.getUTCDate();
    const monday=new Date(Date.UTC(year,month,day));
    monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
    const period=granularity==="day"?new Date(Date.UTC(year,month,day)):
      granularity==="week"?monday:new Date(Date.UTC(year,month,1));
    const key=period.toISOString().slice(0,10);
    if(!buckets.has(key))buckets.set(key,{
      key,normal:{attacks:0,triples:0,stars:0},
      cwl:{attacks:0,triples:0,stars:0}
    });
    const g=buckets.get(key)[war.war_type];if(!g)continue;
    g.attacks++;g.stars+=a.stars;if(a.stars===3)g.triples++;
  }
  const rows=[...buckets.values()].sort((a,b)=>a.key.localeCompare(b.key))
    .map(row=>{
      const format=g=>({
        attacks:g.attacks,triples:g.triples,
        hitRate:g.attacks?Math.round(g.triples/g.attacks*100):null,
        averageStars:g.attacks?Math.round(g.stars/g.attacks*100)/100:null
      });
      return {key:row.key,normal:format(row.normal),cwl:format(row.cwl)};
    });
  return {granularity:["week","month","day"].includes(granularity)?granularity:"week",selectedWars:selected.length,
    recordedAttacks:rows.reduce((n,r)=>n+r.normal.attacks+r.cwl.attacks,0),rows};
}

/**
 * Plot layout uses ACTUAL UTC periods rather than equally spaced recorded rows.
 * Each missing date/week/month consumes axis space, but creates no fabricated
 * point and cannot be bridged by a series. This is visualization only.
 */
export function computeTrendPlotGeometry(rows,{granularity="week",width=760,left=48,right=18}={}){
  if(!["day","week","month"].includes(granularity))
    throw Error("Ungültige Zeitachse.");
  const source=rows||[];
  const unit=key=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(key||"")))
      throw Error("Ungültiges Verlaufsdatum.");
    const ms=Date.parse(key+"T00:00:00Z");
    if(!Number.isFinite(ms))throw Error("Ungültiges Verlaufsdatum.");
    if(granularity==="month"){
      const date=new Date(ms);
      return date.getUTCFullYear()*12+date.getUTCMonth();
    }
    return Math.floor((ms-Date.UTC(1970,0,5))/
      (granularity==="week"?604800000:86400000));
  };
  const periods=source.map(row=>unit(row.key));
  for(let i=1;i<periods.length;i++)
    if(periods[i]<=periods[i-1])
      throw Error("Verlaufsdaten sind nicht chronologisch.");
  const plotWidth=width-left-right;
  const span=periods.length>1?periods.at(-1)-periods[0]:0;
  const positions=periods.map(p=>span?left+(p-periods[0])/span*plotWidth:
    left+plotWidth/2);
  const gaps=[];
  for(let i=1;i<source.length;i++){
    const skipped=periods[i]-periods[i-1]-1;
    if(skipped>0)gaps.push({
      after:i-1,before:i,skipped,midX:(positions[i-1]+positions[i])/2
    });
  }
  const segments={normal:[],cwl:[]};
  for(const kind of ["normal","cwl"]){
    let current=[];
    const end=()=>{
      if(current.length>1)segments[kind].push(current);
      current=[];
    };
    source.forEach((row,i)=>{
      if(!row?.[kind]?.attacks){end();return}
      if(current.length&&periods[i]-periods[current.at(-1)]!==1)end();
      current.push(i);
    });
    end();
  }
  return {positions,gaps,segments,
    missingPeriods:gaps.reduce((n,g)=>n+g.skipped,0)};
}

/**
 * Side-by-side factual player comparison with the exact same war selection.
 * "sameTH" excludes missing RH values; no weighting, skill grade or solver use.
 */
export function computePlayerDuel(wars,attacks,firstTag,secondTag,{
  type="all",last=50,cwlSeasons="all",sameTH=true
}={}){
  const chosen=selectStatWars(wars,{type,last,cwlSeasons});
  const byWar=new Map(chosen.map(w=>[w.war_key,w]));
  const tags=[cleanTag(firstTag),cleanTag(secondTag)];
  const empty=tag=>({tag,attacks:0,triples:0,hitRate:null,averageStars:null,
    stars:0,wars:0,lastWar:null,starDistribution:[0,0,0,0],
    normal:{attacks:0,triples:0,hitRate:null,starDistribution:[0,0,0,0]},
    cwl:{attacks:0,triples:0,hitRate:null,starDistribution:[0,0,0,0]}});
  const results=tags.map(empty),visited=results.map(()=>new Set());
  const names=new Map(tags.map((tag,i)=>[tag,i]));
  for(const a of attacks||[]){
    const war=byWar.get(a.war_key),i=names.get(cleanTag(a.attacker_tag));
    if(!war||i===undefined||!int(a.stars,0,3))continue;
    if(sameTH&&(!int(a.attacker_th,3,30)||!int(a.defender_th,3,30)||
      a.attacker_th!==a.defender_th))continue;
    const p=results[i],kind=p[war.war_type];
    if(!kind)continue;
    p.attacks++;p.stars+=a.stars;
    p.triples+=(a.stars===3?1:0);
    p.starDistribution[a.stars]++;
    kind.attacks++;kind.triples+=(a.stars===3?1:0);
    kind.starDistribution[a.stars]++;
    visited[i].add(war.war_key);
    if(!p.lastWar||Date.parse(war.started_at)>Date.parse(p.lastWar))
      p.lastWar=war.started_at;
  }
  for(let i=0;i<results.length;i++){
    const p=results[i];p.wars=visited[i].size;
    p.hitRate=p.attacks?Math.round(p.triples/p.attacks*100):null;
    p.averageStars=p.attacks?Math.round(p.stars/p.attacks*100)/100:null;
    for(const kind of [p.normal,p.cwl])
      kind.hitRate=kind.attacks?Math.round(kind.triples/kind.attacks*100):null;
  }
  return {sameTH:!!sameTH,selectedWars:chosen.length,players:results};
}

export function computeWarStats(wars,attacks,{type="all",last=50,cwlSeasons=3,days="all",asOf=Date.now(),
  attackFilter=null,sameHigher=false,showFormer=true,
  memberTags=[],minAttacks=0,missedEvents=[]}={}){
  const selected=selectStatWars(wars,{type,last,cwlSeasons,days,asOf});
  const lookup=new Map(selected.map(w=>[w.war_key,w]));
  const lastTenWars=selected.slice(0,10);
  const lastTenKeys=new Set(lastTenWars.map(w=>w.war_key));
  const chosen=attacks.filter(a=>lookup.has(a.war_key));
  const filtered=chosen.filter(a=>attackFilter?attackFilter(a):!sameHigher||
    Number.isInteger(a.attacker_th)&&Number.isInteger(a.defender_th)&&a.defender_th>=a.attacker_th);
  const knownMissed=missedEvents.filter(m=>lookup.has(m.war_key));
  const byWar=(items)=>{
    const groups=new Map();
    for(const item of items){
      if(!groups.has(item.war_key))groups.set(item.war_key,[]);
      groups.get(item.war_key).push(item);
    }
    return groups;
  };
  const attacksByWar=byWar(chosen),filteredByWar=byWar(filtered),missesByWar=byWar(knownMissed);
  const currentTags=new Set(memberTags.map(cleanTag).filter(Boolean));
  const players=new Map();
  function player(tag,name="",th=null){
    const key=cleanTag(tag);
    if(!players.has(key))players.set(key,{tag:key,name,th,attacks:0,threes:0,starsTotal:0,missedKnown:0,missedKnownByType:{normal:0,cwl:0},participated:new Set(),
      lastTen:{attacks:0,threes:0,stars:0,missedKnown:0}});
    const p=players.get(key);
    if(!p.name&&name)p.name=name;
    if(p.th===null&&Number.isInteger(th))p.th=th;
    return p;
  }
  for(const w of selected)for(const a of filteredByWar.get(w.war_key)||[]){
    const p=player(a.attacker_tag,a.attacker_name,a.attacker_th);
    p.attacks++;p.starsTotal+=a.stars;if(a.stars===3)p.threes++;p.participated.add(w.war_key);
    if(lastTenKeys.has(w.war_key)){
      p.lastTen.attacks++;p.lastTen.stars+=a.stars;
      if(a.stars===3)p.lastTen.threes++;
    }
  }
  // Players who missed every attack still belong in the ranking, with no
  // fabricated hit-rate percentage.
  for(const m of knownMissed){
    const p=player(m.player_tag,m.player_name);
    p.participated.add(m.war_key);
  }
  const qualityByWar=new Map();
  // Coverage describes the selected wars, not just players who made an
  // attack. An unlogged CWL war could contain an unseen missed attack.
  const missedCoverage={
    normal:{wars:0,coveredWars:0,missedKnown:0,complete:false},
    cwl:{wars:0,coveredWars:0,missedKnown:0,complete:false}
  };
  let totalMissedKnown=0;
  function creditMiss(w,p,count){
    if(!Number.isInteger(count)||count<=0)return;
    p.missedKnown+=count;
    p.missedKnownByType[w.war_type]+=count;
    missedCoverage[w.war_type].missedKnown+=count;
    totalMissedKnown+=count;
    if(lastTenKeys.has(w.war_key))p.lastTen.missedKnown+=count;
  }
  for(const w of selected){
    const coverage=missedCoverage[w.war_type];
    coverage.wars++;
    const cap=w.war_type==="cwl"?1:2;
    const roster=new Set((Array.isArray(w.roster_tags)?w.roster_tags:[]).map(cleanTag).filter(validTag));
    const slots=new Map();
    const contradictory=new Set();
    for(const a of attacksByWar.get(w.war_key)||[]){
      const tag=cleanTag(a.attacker_tag);
      slots.set(tag,(slots.get(tag)||0)+1);
    }
    for(const m of missesByWar.get(w.war_key)||[]){
      const p=player(m.player_tag,m.player_name);
      const occupied=(slots.get(p.tag)||0)+m.missed_count;
      if(occupied>cap){
        contradictory.add(p.tag);
        continue;
      }
      slots.set(p.tag,occupied);
      creditMiss(w,p,m.missed_count);
    }
    const rosterKnown=roster.size===w.team_size&&[...slots.keys()].every(tag=>roster.has(tag));
    const balanced=slots.size===w.team_size&&[...slots.values()].every(count=>count===cap);
    const complete=!contradictory.size&&(w.source==="api"?
      w.missed_log_complete===true&&(balanced||roster.size===0):
      balanced||w.missed_log_complete===true);
    // A verified lineup does not say whether an absent attack was played.
    // A player's own balanced slots still prove their count independently.
    qualityByWar.set(w.war_key,{complete,slots,cap,contradictory,roster:rosterKnown?roster:null});
    if(complete)coverage.coveredWars++;
  }
  for(const category of Object.values(missedCoverage)){
    category.complete=category.wars>0&&category.coveredWars===category.wars;
  }
  const covered=w=>qualityByWar.get(w.war_key).complete;
  const complete=selected.length>0&&selected.every(covered);
  const lastTenCoveredWars=lastTenWars.filter(covered).length;
  const playerCovered=(w,tag)=>{
    const quality=qualityByWar.get(w.war_key);
    return !quality.contradictory.has(tag)&&(quality.complete||quality.slots.get(tag)===quality.cap||
      (quality.roster!==null&&!quality.roster.has(tag)));
  };
  const rows=[...players.values()].map(p=>{
   const playerComplete=selected.every(w=>playerCovered(w,p.tag));
   const lastTenComplete=lastTenWars.every(w=>playerCovered(w,p.tag));
   return {
    tag:p.tag,name:p.name||p.tag,th:p.th,attacks:p.attacks,
    hitRate:p.attacks?Math.round(p.threes/p.attacks*100):null,threes:p.threes,
    averageStars:p.attacks?Math.round(p.starsTotal/p.attacks*100)/100:null,
    missed:playerComplete?p.missedKnown:null,missedKnown:p.missedKnown,
    missedKnownByType:{...p.missedKnownByType},
    missedComplete:playerComplete,
    missedCompleteByType:Object.fromEntries(["normal","cwl"].map(type=>[
      type,selected.some(w=>w.war_type===type)&&selected.every(w=>w.war_type!==type||playerCovered(w,p.tag))
    ])),
    lastTen:{
      wars:lastTenWars.length,
      coveredWars:lastTenCoveredWars,
      recordedParticipations:[...p.participated].filter(key=>lastTenKeys.has(key)).length,
      attacks:p.lastTen.attacks,
      threes:p.lastTen.threes,
      hitRate:p.lastTen.attacks?Math.round(100*p.lastTen.threes/p.lastTen.attacks):null,
      averageStars:p.lastTen.attacks?Math.round(100*p.lastTen.stars/p.lastTen.attacks)/100:null,
      missedKnown:p.lastTen.missedKnown,
      missed:lastTenComplete?p.lastTen.missedKnown:null,
      missedComplete:lastTenComplete
    },
    former:currentTags.size>0&&!currentTags.has(p.tag)
   };
  }).filter(p=>p.attacks>=minAttacks&&(showFormer||!p.former))
    .sort((a,b)=>(b.hitRate??-1)-(a.hitRate??-1)||b.attacks-a.attacks||
      a.name.localeCompare(b.name,"de"));
  const best=rows.find(r=>r.attacks>=5&&r.hitRate!==null)||null;
  const attackSlots=selected.reduce((sum,w)=>sum+w.team_size*(w.war_type==="cwl"?1:2),0);
  const totalHits=filtered.filter(a=>a.stars===3).length;
  const allCwl=wars.filter(w=>w.war_type==="cwl"&&(w.source!=="api"||w.finalized===true));
  const allRuns=groupCwlRuns(allCwl);
  const selectedKeys=new Set(selected.map(w=>w.war_key));
  const cwlSeasonBreakdown=allRuns.filter(run=>
    run.warKeys.some(key=>selectedKeys.has(key)))
    .map(run=>({
      season:run.season,id:run.id,from:run.from,to:run.to,
      days:run.warKeys.filter(key=>selectedKeys.has(key)).length,
      inferred:run.inferred
    })).reverse();
  return {
    wars:selected.length,totalWars:wars.length,totalCwlDays:allCwl.length,
    totalCwlSeasons:allRuns.length,cwlSeasonBreakdown,
    attacks:filtered.length,
    allAttacksUsed:chosen.length,possibleAttacks:attackSlots,
    hitRate:filtered.length?Math.round(totalHits/filtered.length*100):null,
    averageStars:filtered.length?Math.round(filtered.reduce((n,a)=>n+a.stars,0)/filtered.length*100)/100:null,
    misses:complete?totalMissedKnown:null,missesKnown:totalMissedKnown,
    missingCoverage:!complete,missedCoverage,best,rows,complete
  };
}

/**
 * Compact member cards deliberately use at most seven individual attacks
 * (normal CW and CWL together), independent of the statistics period filter.
 * History stores war start time and attack order, not individual attack times.
 */
export function computeRecentAttackStats(wars,attacks,maxAttacks=7){
 const limit=Math.min(7,Math.max(1,Math.trunc(Number(maxAttacks))||7));
 const byWar=new Map((wars||[]).filter(w=>w.source!=="api"||w.finalized===true)
   .map(w=>[w.war_key,Date.parse(w.started_at)]));
 const recent=(attacks||[]).filter(a=>byWar.has(a.war_key)&&
   Number.isInteger(a.stars)&&a.stars>=0&&a.stars<=3)
   .sort((a,b)=>(byWar.get(b.war_key)||0)-(byWar.get(a.war_key)||0)||
     b.attack_order-a.attack_order||String(a.war_key).localeCompare(String(b.war_key)));
 const groups=new Map();
 for(const a of recent){
  const tag=cleanTag(a.attacker_tag);
  if(!validTag(tag))continue;
  if(!groups.has(tag))groups.set(tag,[]);
  const group=groups.get(tag);
  if(group.length<limit)group.push(a);
 }
 const warInfo=new Map((wars||[]).map(w=>[w.war_key,w]));
 return new Map([...groups].map(([tag,items])=>{
  const triples=items.filter(a=>a.stars===3).length;
  const starsTotal=items.reduce((sum,a)=>sum+a.stars,0);
  const normal=items.filter(a=>warInfo.get(a.war_key)?.war_type==="normal").length;
  const cwl=items.filter(a=>warInfo.get(a.war_key)?.war_type==="cwl").length;
  const imported=items.filter(a=>warInfo.get(a.war_key)?.source==="import").length;
  const cwlBySeason={};
  for(const a of items){const w=warInfo.get(a.war_key);if(w?.war_type==='cwl'){const s=String(w.started_at||'').slice(0,7);cwlBySeason[s]=(cwlBySeason[s]||0)+1;}}
  return [tag,{
   attacks:items.length,threes:triples,starsTotal,normalAttacks:normal,cwlAttacks:cwl,cwlBySeason,
   importedAttacks:imported,apiAttacks:items.length-imported,
   newestWar:warInfo.get(items[0]?.war_key)?.started_at||null,
   oldestWar:warInfo.get(items.at(-1)?.war_key)?.started_at||null,
   averageStars:Math.round(starsTotal/items.length*100)/100,
   hitRate:Math.round(triples/items.length*100)
  }];
 }));
}

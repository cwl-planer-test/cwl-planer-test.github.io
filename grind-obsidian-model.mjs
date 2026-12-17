// Obsidian Gold V4.1 presentation adapter. Never calculate actual tickets
// or qualification; the published owner snapshot is the sole authority.
const metrics=Object.freeze({
 donations:["donations","Spenden","Spenden","gift"],
 cwStars:["wars","CW-Sterne","CW-Sterne","sword"],cwAttacks:["wars","CW-Angriffe","CW-AG","sword"],cwTriples:["wars","CW-Dreier","CW-Dreier","sword"],
 raidCompletedWeekends:["raids","Raid-Wochenenden","Raid","shield"],
 rankedAttacks:["ranked","Ranked-Angriffe","Ranked-AG","rank"],rankedStars:["ranked","Ranked-Sterne","Ranked-ST","rank"],rankedTriples:["ranked","Ranked-Dreier","Ranked-3","rank"],
 legendAttacks:["ranked","Legenden-Angriffe","Legende-AG","rank"],legendStars:["ranked","Legenden-Sterne","Legende-ST","rank"],
 homeAttacks:["home","Multiplayer-Siege","MP-Siege","target"],homeStars:["home","Multiplayer-Sterne","MP-Sterne","target"],homeTriples:["home","Multiplayer-Dreier","MP-Dreier","target"],
 clanGamesPoints:["games","Clanspiele","Clanspiele","game"],
 discord:[null,"Discord vertreten","Discord","users"],voted:[null,"Abgestimmt / reagiert","Abgestimmt","check"]
});
const categoryNames={donations:"Spenden",wars:"Clankriege",raids:"Raid",ranked:"Ranked / Legende",home:"Multiplayer",games:"Clanspiele"};
const count=(n,fallback=0)=>Number.isSafeInteger(n)&&n>=0?n:fallback;
const fmt=v=>v==null?"–":typeof v==="boolean"?v?"Ja":"Nein":v.toLocaleString("de-AT");
const statusText={qualified:"Qualifiziert",unknown:"Noch offen",unmet:"Nicht erfüllt",excluded:"Nicht teilnahmeberechtigt"};
function goal(c,goalMode=false,bonusRule=null){
 const [category,label,short,ic]=metrics[c.metric]||[null,c.metric,c.metric,"info"];
 const value=c.value??null,baseTarget=c.minimum;
 // A display milestone, not a local qualification or ticket calculation.
 const bonusStage=c.status==="met"&&typeof value==="number"&&typeof baseTarget==="number"&&Number.isSafeInteger(bonusRule?.minimum)&&bonusRule.minimum>baseTarget;
 const target=bonusStage?bonusRule.minimum:baseTarget;
 const milestoneReached=bonusStage?value>=target:c.status==="met";
 return {metric:c.metric,category:goalMode&&category?c.metric:category,label,short,ic,value,target,baseTarget,bonusStage,milestoneReached,met:c.status==="met",status:c.status,
  coverage:c.coverage??"unknown",
  valueText:fmt(value),targetText:target===true?"Erforderlich":fmt(target),
  ratio:target===true?c.status==="met"?1:0:typeof value==="number"&&target>0?Math.max(0,Math.min(1,value/target)):c.status==="met"?1:0
 };
}
// One presentation path for cards, bars, ring and summaries. Always rebuild
// from the published checks. Never carry a live increment across refreshes.
function visibleGoal(check,live,goalMode,bonusRule){
 const raid=check.metric==="raidCompletedWeekends";
 const cw=["cwStars","cwTriples","cwAttacks"].includes(check.metric);
 const validRaid=raid&&[5,6].includes(live?.limit)&&Number.isSafeInteger(live.attacks)&&live.attacks>=0&&live.attacks<=live.limit;
 const delta=validRaid?Number(live.inside===true&&live.attacks===live.limit):cw?count(live):0;
 const confirmed=check.value??null;
 const sum=count(confirmed)+delta;
 const provisional=delta>0&&Number.isSafeInteger(sum)&&Number.isSafeInteger(check.minimum);
 const visible=provisional?{...check,value:sum,status:sum>=check.minimum?"met":check.status}:(validRaid&&live.inside===true&&confirmed===null?{...check,value:0}:check);
 const label=validRaid?liveLabel(live):provisional?(confirmed===null?"Live · vorläufig":"Live · "+fmt(confirmed)+" bestätigt"):"";
 return {...goal(visible,goalMode,bonusRule),confirmed,confirmedStatus:check.status,provisional,live:label};
}
function liveLabel(value){
 return "Raid · "+value.attacks+" / "+value.limit+" Angriffe"+(value.inside===true?" · vorläufig":" · außerhalb der Wertung (Raid liegt nur teilweise im Event)");
}
// A presentation state only. The server still owns eligibility and all draws.
export function grindEventPhase(snapshot,now=Date.now()){
 if(snapshot.closedAt||snapshot.official&&(snapshot.prizeStatus==='unawarded'||snapshot.prizeHandedAt))return 'closed';
 if(snapshot.official)return 'drawn';
 const start=Date.parse(snapshot.startAt),end=Date.parse(snapshot.endAt);
 if(Number.isFinite(start)&&Number.isFinite(end))return now<start?'planned':now>=end?'review':'active';
 if(/^\d{4}-\d{2}-\d{2}$/.test(snapshot.start||'')&&/^\d{4}-\d{2}-\d{2}$/.test(snapshot.end||'')){
  const day=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now)).map(x=>[x.type,x.value]));
  const today=day.year+'-'+day.month+'-'+day.day;
  return today<snapshot.start?'planned':today>snapshot.end?'review':'active';
 }
 return 'unknown';
}
const nameKey=s=>String(s??'').trim().normalize('NFC').toLocaleLowerCase('de-AT');
export function matchesGrindPlayer(p,query){
 const q=nameKey(query);if(!q)return true;
 return nameKey(p.name).includes(q)||(!!p.playerTag&&nameKey(p.playerTag).replace(/^#/,'').includes(q.replace(/^#/,''))&&q!=='#');
}
export function grindObsidianModel(snapshot,now=Date.now()){
 const phase=grindEventPhase(snapshot,now),finalSnapshot=!!(snapshot.official||snapshot.closedAt);
 const policy=snapshot.qualificationPolicy??null,goalMode=policy?.unit==='goal',unitName=goalMode?'Ziele':'Kategorien';
 const rules=(snapshot.rules||[]).map(r=>goal({...r,value:null,status:"unknown"},goalMode));
 const categories=[...new Set(rules.map(r=>r.category).filter(Boolean))];
 const required=policy?categories.filter(k=>policy.requiredCategories?.includes(k)):categories;
 const optional=categories.filter(k=>!required.includes(k));
 const minimumOptional=policy?count(policy.minimumOptionalCategories):0;
 const threshold=required.length+minimumOptional;
 const bonus=policy?.bonus??null;
 const extraChoiceBonus=!!bonus?.extraCategories&&optional.length>minimumOptional;
 const maximumTickets=bonus?count(bonus.baseTickets,1)+count(bonus.cap):1;
 const ruleSummary=policy
 ? (required.length?required.length+(goalMode?(required.length===1?" Pflichtziel":" Pflichtziele"):(required.length===1?" Pflichtkategorie":" Pflichtkategorien"))+(minimumOptional?" + "+minimumOptional+" von "+optional.length+(goalMode?" Wahlzielen":" Wahlkategorien"):""):minimumOptional+" von "+categories.length+" "+unitName)
 : "Alle "+categories.length+(goalMode?" Aktivitätsziele":" Aktivitätskategorien");
 const previews=finalSnapshot||phase==='review'||phase==='planned'?null:snapshot.live?.players;
 const nameCounts=new Map();
 for(const p of snapshot.participants){const k=nameKey(p.name);nameCounts.set(k,(nameCounts.get(k)||0)+1)}
 const players=snapshot.participants.map(p=>{
  const byMetric=new Map(p.checks.map(c=>[c.metric,c]));
  const goals=rules.map(r=>({...visibleGoal(byMetric.get(r.metric)||{metric:r.metric,minimum:r.target,value:null,status:"unknown"},previews?.[p.id]?.[r.metric],goalMode,bonus?.performance?.find(b=>b.metric===r.metric)),required:r.category===null||required.includes(r.category)}));
  const groups=categories.map(category=>{const checks=goals.filter(g=>g.category===category);return {category,label:goalMode?checks[0]?.label:categoryNames[category],required:required.includes(category),checks,status:checks.some(g=>g.status==="unmet")?"unmet":checks.every(g=>g.met)?"met":"unknown"}});
  const met=groups.filter(g=>g.status==="met").length;
  const manual=goals.filter(g=>g.category===null),qualified=p.status==="qualified";
  const base=p.tickets>0?count(p.qualification?.baseTickets,p.tickets):0;
  const bonusTickets=p.tickets>0?count(p.qualification?.bonusTickets):0;
  const liveMet=goals.some(g=>g.met&&g.provisional&&g.confirmedStatus!=="met");
  return {liveMet,id:p.id,name:p.name,playerTag:p.playerTag??null,duplicateName:nameCounts.get(nameKey(p.name))>1,away:p.away===true,awayLong:p.awayLong===true,organizer:p.organizer===true,goals,groups,manual,met,goalMode,unitName,categoryCount:categories.length,threshold,requiredCount:required.length,requiredMet:groups.filter(g=>g.required&&g.status==="met").length,optionalMet:groups.filter(g=>!g.required&&g.status==="met").length,minimumOptional,
   qualified,status:p.status,statusText:p.organizer===true?"Veranstalter · nicht gewinnberechtigt":liveMet&&!qualified&&p.status!=="excluded"?"Bestätigung offen":statusText[p.status]??"Unbekannt",tickets:p.tickets,
   base,bonus:bonusTickets,bonusPending:p.qualification?.bonusPending===true,
   sources:p.sources??{},poolExcluded:qualified&&p.tickets===0,
   mandatoryOpen:groups.some(g=>g.required&&g.status!=="met")||manual.some(g=>!g.met),
   remainingOptional:Math.max(0,minimumOptional-groups.filter(g=>!g.required&&g.status==="met").length)};
 });
 return {title:snapshot.title,clanName:snapshot.clanName??null,start:snapshot.start,end:snapshot.end,startAt:snapshot.startAt??null,endAt:snapshot.endAt??null,refreshedAt:snapshot.refreshedAt,
  players,extraChoiceBonus,rules:rules.map(r=>({...r,required:r.category===null||required.includes(r.category)})),categories,required,optional,minimumOptional,threshold,maximumTickets,ruleSummary,goalMode,unitName,
  manual:rules.filter(r=>r.category===null),policy,bonus,onePerPerson:snapshot.onePerPerson===true,
  phase,finalSnapshot,prizeHandedAt:snapshot.prizeHandedAt??null,
  homeWins:rules.some(r=>r.metric==='homeAttacks')&&players.some(p=>Number.isSafeInteger(p.goals.find(g=>g.metric==='homeAttacks')?.confirmed))?players.reduce((n,p)=>n+count(p.goals.find(g=>g.metric==='homeAttacks')?.confirmed),0):null,
  ruleChanges:snapshot.ruleChanges??[],participantCount:players.length,qualifiedCount:players.filter(p=>p.qualified).length,
  raidByEnd:snapshot.raidByEnd===true,totalTickets:snapshot.totalTickets,closedAt:snapshot.closedAt??null,official:snapshot.official??null,replacementDraws:snapshot.replacementDraws??[],prizeStatus:snapshot.prizeStatus??null};
}

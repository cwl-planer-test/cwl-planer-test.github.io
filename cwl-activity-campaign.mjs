import {evaluateActivityEligibility,evaluateActivityRequirement} from "./cwl-activity-raffle-core.mjs?v=1.37.0";
import {evaluateGrindQualification} from "./cwl-grind-qualification.mjs?v=1.74.0";
const DAY=86400000;
function dateMs(value){
 if(typeof value!=="string"||!/^20\d{2}-\d{2}-\d{2}$/.test(value))throw Error("invalid_date");
 const t=Date.parse(value+"T00:00:00Z");
 if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==value)throw Error("invalid_date");
 return t;
}
export function activityPeriod(start,end){
 const days=(dateMs(end)-dateMs(start))/DAY+1;
 if(days<1||days>366)throw Error("invalid_period");
 return {start,end,days,weeks:days/7};
}
// Planning estimates only: never use this calendar as proof of actual
// attendance or source coverage. All event dates are Vienna calendar dates.
// Ranked counts the signup/reset day as part of the full tournament window.
// Legend I has a different format and must not use this weekly denominator.
export function activityCalendar(start,end){
 activityPeriod(start,end);
 const lo=dateMs(start),hi=dateMs(end),day=t=>new Date(t).toISOString().slice(0,10);
 const raid=[],ranked=[],games=[];
 for(let t=lo-7*DAY;t<=hi;t+=DAY){
  const weekday=new Date(t).getUTCDay();
  for(const [list,duration] of [[weekday===5?raid:null,3],[weekday===1?ranked:null,7]]){
   if(!list)continue;
   const finish=t+duration*DAY;
   if(finish<lo)continue;
   list.push({start:day(t),end:day(finish),full:t>=lo&&finish<=hi});
  }
 }
 // Clan Games are monthly, normally 22–28; December 2026 confirmed by Supercell.
 for(let t=lo-7*DAY;t<=hi;t+=DAY){
  const d=new Date(t);if(d.getUTCDate()!==22)continue;
  const finish=t+6*DAY;if(finish<lo)continue;
  games.push({start:day(t),end:day(finish),full:t>=lo&&finish<=hi,confirmed:day(t)==="2026-12-22"});
 }
 const summarize=list=>({full:list.filter(x=>x.full).length,partial:list.filter(x=>!x.full).length,windows:list});
 return {confidence:"estimated",raid:summarize(raid),ranked:summarize(ranked),
  legendI:{full:null,reason:"separate_format"},clanGames:{...summarize(games),confirmed:games.length>0&&games.every(x=>x.confirmed)}};
}
export const ACTIVITY_PRESETS=Object.freeze([
 Object.freeze({id:"balanced",name:"Ausgewogener Grind",description:"Regelmäßige Teilnahme ohne täglichen Pflicht-Grind.",donationsPerWeek:700,warParticipation:0.65,starsPerAttack:2,triplesPerAttack:0.4,rankedPct:65,raidPct:50,homePerDay:4,rankedPerWeek:6,gamesBase:2000,gamesBonus:6000,homeStarsPerWin:2,homeTripleRate:0.4}),
 Object.freeze({id:"active",name:"Aktiver Clan",description:"Für regelmäßige CW-Spieler und aktive Spender.",donationsPerWeek:900,warParticipation:0.8,starsPerAttack:2.4,triplesPerAttack:0.6,rankedPct:80,raidPct:75,homePerDay:10,rankedPerWeek:10,gamesBase:3000,gamesBonus:8000,homeStarsPerWin:2.2,homeTripleRate:0.6}),
 Object.freeze({id:"challenge",name:"Grind-Challenge",description:"Ambitioniert, aber unter dem angenommenen Leistungsmaximum.",donationsPerWeek:1300,warParticipation:0.9,starsPerAttack:2.6,triplesPerAttack:0.7,rankedPct:90,raidPct:100,homePerDay:20,rankedPerWeek:14,gamesBase:4000,gamesBonus:10000,homeStarsPerWin:2.5,homeTripleRate:0.75})
]);
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
// Compare Vienna wall-clock input with the local representation of each
// fixed UTC reset. No offset borrowed from the other side of a DST change.
const resetClock=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Vienna",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
export function raidForecast(start,end,{startTime,endTime,byEnd=true}={}){
 const lo=start+"T"+(startTime??"00:00"),hi=end+"T"+(endTime??"24:00");
 if(hi<=lo)throw Error("invalid_period");
 const reset=d=>d+"T"+resetClock.format(dateMs(d)+7*3600000);
 const windows=activityCalendar(start,end).raid.windows.map(w=>{
  const finish=reset(w.end),begin=reset(w.start);
  const full=finish>lo&&finish<hi&&(byEnd||begin>=lo);
  return {...w,full,finish,late:full&&start>=new Date(dateMs(w.end)-DAY).toISOString().slice(0,10)};
 });
 const counted=windows.filter(w=>w.full);
 return {windows,full:counted.length,partial:windows.length-counted.length,late:counted.some(w=>w.late)};
}
export function presetTargets(id,start,end,{byEnd=true,normalWars=undefined,ranked=false,raids=false,raidWeekends=false,selectedMetrics=null,startTime=null,endTime=null}={}){
 const period=activityPeriod(start,end),p=ACTIVITY_PRESETS.find(x=>x.id===id);
 if(!p)throw Error("invalid_preset");
 // Explicit scenario, not a calendar prediction. Default: two normal wars
 // per week, deduct seven days in each calendar month that overlaps days 1–7.
 // The owner can replace the estimated CW count with their actual schedule.
 let cwlOverlap=0;
 for(let t=dateMs(start);t<=dateMs(end);t+=DAY)if(new Date(t).getUTCDate()<=7)cwlOverlap++;
 const assumedWars=Math.max(0,Math.floor((period.days-cwlOverlap)*2/7));
 const wars=normalWars===undefined?assumedWars:normalWars;
 if(!integer(wars,0,Math.floor(period.days/2)+1))throw Error("invalid_war_count");
 const attacks=wars*2,plannedAttacks=Math.floor(attacks*p.warParticipation);
 const cwStars=Math.floor(plannedAttacks*p.starsPerAttack);
 const donations=Math.max(1,Math.round(p.donationsPerWeek*period.weeks/25)*25);
 const calendar=activityCalendar(start,end);
 // Civil-time planning only; saved UTC bounds and evidence remain authoritative.
 const minute=t=>{if(typeof t!=="string"||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(t))throw Error("invalid_preset_time");const [h,m]=t.split(":").map(Number);return h*60+m;};
 const lo=dateMs(start)+(startTime===null?0:minute(startTime)*60000),hi=dateMs(end)+(endTime===null?DAY:minute(endTime)*60000);
 if(hi<=lo)throw Error("invalid_period");
 calendar.raid=raidForecast(start,end,{startTime,endTime,byEnd});
 const duration=(hi-lo)/DAY, overlap=(a,b)=>Math.max(0,Math.min(hi,b)-Math.max(lo,a))/DAY;
 // December Battle Options confirmed on calendar 9–23 Dec; 25% is a deliberately editable planning assumption, not an API/game multiplier.
 const boostedDays=overlap(Date.parse("2026-12-09T00:00:00Z"),Date.parse("2026-12-24T00:00:00Z"));
 const effectiveHomeDays=duration+0.25*boostedDays;
 const count=n=>Math.max(1,Math.round(n));
 const home=count(p.homePerDay*effectiveHomeDays),rankedAttacks=count(p.rankedPerWeek*duration/7);
 const gamesWindows=calendar.clanGames.full;

 // Recommendations for every currently released numeric goal; alternate
 // CW metrics are options, not three compulsory goals in the same category.
 const suggestions={donations:startTime===null&&endTime===null?donations:Math.max(1,Math.round(p.donationsPerWeek*duration/7/25)*25),
  homeAttacks:home,homeStars:count(home*p.homeStarsPerWin),homeTriples:count(home*p.homeTripleRate),
  rankedAttacks,rankedStars:count(rankedAttacks*p.starsPerAttack),rankedTriples:count(rankedAttacks*p.triplesPerAttack),
  ...(gamesWindows>0?{clanGamesPoints:p.gamesBase*gamesWindows}:{}),...(attacks>0?{
  cwAttacks:Math.max(1,plannedAttacks),
  cwStars:Math.max(1,cwStars),
  cwTriples:Math.max(1,Math.floor(plannedAttacks*p.triplesPerAttack))
 }:{}),...(calendar.raid.full>0?{raidCompletedWeekends:Math.ceil(calendar.raid.full*p.raidPct/100)}:{})};
 const bonusSuggestions=Object.fromEntries(Object.entries(suggestions).map(([k,v])=>[k,Math.max(v+1,Math.ceil(v*1.25))]));
 for(const [k,cap] of Object.entries({cwAttacks:attacks,cwStars:attacks*3,cwTriples:attacks,raidCompletedWeekends:calendar.raid.full,rankedAttacks:Math.ceil(18*duration/7),rankedStars:Math.ceil(18*duration/7)*3,rankedTriples:Math.ceil(18*duration/7)})){
  if(Object.hasOwn(bonusSuggestions,k)){bonusSuggestions[k]=Math.min(cap,bonusSuggestions[k]);if(bonusSuggestions[k]<=suggestions[k])delete bonusSuggestions[k];}
 }
 if(gamesWindows>0)bonusSuggestions.clanGamesPoints=p.gamesBonus*gamesWindows;
 const defaults=["donations","cwStars",...(raidWeekends?["raidCompletedWeekends"]:[])];
 if(selectedMetrics!==null&&(!Array.isArray(selectedMetrics)||selectedMetrics.some(x=>typeof x!=="string")))throw Error("invalid_preset_metrics");
 const rules=[...new Set(selectedMetrics??defaults)].filter(k=>Object.hasOwn(suggestions,k)&&
  (k!=="raidCompletedWeekends"||raidWeekends)).map(metric=>({metric,minimum:suggestions[metric]}));
 if(ranked)rules.push({metric:"rankedParticipationPct",minimum:p.rankedPct});
 if(raids)rules.push({metric:"raidParticipationPct",minimum:p.raidPct});
 return {preset:p.id,period,rules,suggestions,bonusSuggestions,calendar,assumptions:{normalWars:wars,estimated:normalWars===undefined,cwlOverlap,
  maximumAttacks:attacks,maximumStars:attacks*3,plannedAttacks,starsPerAttack:p.starsPerAttack,
  duration,boostedDays,homePerDay:p.homePerDay,rankedPerWeek:p.rankedPerWeek,donationsPerWeek:p.donationsPerWeek,rankedPct:p.rankedPct,raidPct:p.raidPct}};
}
export function activityGoalPace(rule,period,nowDate){
 const {days}=activityPeriod(period.start,period.end);
 const elapsed=Math.max(0,Math.min(days,Math.floor((dateMs(nowDate)-dateMs(period.start))/DAY)+1));
 if(typeof rule.minimum!=="number"||rule.metric.endsWith("Pct")||rule.metric==="clanGamesPoints"||rule.metric==="raidCompletedWeekends")return {elapsed,days,perWeek:null,expected:null};
 return {elapsed,days,perWeek:rule.minimum*7/days,expected:Math.floor(rule.minimum*elapsed/days)};
}
export function campaignPhase(campaign,today){
 activityPeriod(campaign.start,campaign.end);
 const t=dateMs(today);
 if(campaign.official)return "drawn";
 if(t<dateMs(campaign.start))return "scheduled";
 if(t<=dateMs(campaign.end))return "running";
 return "review";
}
export function campaignPreview(campaign,players,today){
 const phase=campaignPhase(campaign,today);
 if(!Array.isArray(players)||new Set(players.map(x=>x.tag)).size!==players.length)throw Error("invalid_players");
 const rows=players.map(p=>{
  const result=campaign.qualificationPolicy==null?evaluateActivityEligibility(campaign.rules,p.evidence,p.marks||{}):evaluateGrindQualification(campaign.rules,p.evidence,p.marks||{},campaign.qualificationPolicy);
  return {...p,...result,results:result.results.map(r=>{
   const rule=campaign.rules.find(x=>x.metric===r.metric);
   return {...r,minimum:rule.minimum,pace:activityGoalPace(rule,campaign,today)};
  })};
 });
 return {phase,rows,...(campaign.qualificationPolicy==null?{}:{totalTickets:rows.reduce((n,r)=>n+r.tickets,0),pendingBonus:rows.filter(r=>r.bonusPending).length}),qualified:rows.filter(r=>r.status==="qualified").length,unknown:rows.filter(r=>r.status==="unknown").length,
  excluded:rows.filter(r=>r.status==="excluded").length,unmet:rows.filter(r=>r.status==="unmet").length,
  // Never draw while the inclusive final calendar day is still running, nor
  // automatically exclude a player whose progress is unconfirmed.
  ready:phase==="review"&&rows.some(r=>r.status==="qualified")&&!rows.some(r=>r.status==="unknown"||r.bonusPending===true)};
}

// Verified column signatures. The two trailing War Stats headers are dynamic clan name and tag.
const headers={
 league:"Name|Tag|Town Hall|Wars Participated|Number of Attacks|Attack Percentage|Total Stars|Avg. Stars|True Stars|Avg. True Stars|Total Dest|Avg Dest|Three Stars|Two Stars|One Stars|Zero Stars|Missed|Total Defenses|Defensive Stars|Avg. Defensive Stars|Total Defensive Destruction|Avg Defensive Destruction|Lower TH Hits (Dips)|Upper TH Hits (Reaches)|Avg. Target Position|Avg. Target Distance".split("|"),
 ranking:"Rank|Clan|Tag|Attacks|Stars|Destruction".split("|"),
 rounds:"Round|Clan|Clan Tag|Attacks|Stars|Destruction|Opponent|Opponent Tag|Opponent Attacks|Opponent Stars|Opponent Destruction".split("|"),
 round:"Clan|Opponent|Attacker|Attacker Tag|Stars|True Stars|Gained|Destruction|Defender|Defender Tag|Attacker Map|Attacker TH|Defender Map|Defender TH|Defensive Stars|Defensive Destruction".split("|"),
 raid:"Name|Tag|Total Loot|Attack Limit|Bonus Attack Limit|Attacks Used|Attacks Missed|Participation|Weekends".split("|"),
 capital:"Weekend|League|Total Loot|Avg. Loot|Total Attacks|Raids Completed|Offensive Reward|Defensive Reward|Trophy Gained|Remark".split("|"),
 last:"Name|Tag|Clan|Total Wars|Last War Date|Duration".split("|"),
 season:"Name|Tag|Discord|Username|ID|Current Clan|Town Hall|Total Donated|Total Received|Total Attacks|Versus Attacks|Trophies Gained|Season-End Trophies|Versus-Trophies Gained|War-Stars Gained|CWL-Stars Gained|Gold Looted|Elixir Looted|Dark Elixir Looted|Clan Games|Capital Gold Looted|Capital Gold Contributed|Activity Score".split("|"),
 war:"Name|Tag|Town Hall|Wars Participated|Number of Attacks|Total Stars|Avg. Stars|True Stars|Avg. True Stars|Total Dest|Avg. Dest|Three Stars|Two Stars|One Stars|Zero Stars|Missed|Total Defenses|Total Def Stars|Avg. Def Stars|Total Def Dest|Avg. Def Dest|Avg. Target Position|Avg. Target Distance|Avg. TH Distance".split("|"),
 member:"NAME|TAG|Discord|Username|ID|CLAN|ROLE|Trophies|League Tier|War Preference|Town-Hall|Rushed %|Lab Upgrades Done|Hero Upgrades Done".split("|"),
 units:"NAME|TAG|Town-Hall|Rushed %".split("|"),
 equipment:"NAME|TAG|Town-Hall".split("|"),
};
const labels={war:"War Stats",league:"CWL Stats",member:"Mitglieder",last:"Letzte Kriege",
 capital:"Clankapital",raid:"Raids",season:"Saison",log:"Angriffe",miss:"Verpasste Angriffe"};
const DAY=86400000;
class UnresolvedScope extends Error {}
function check(ok,message="ClashPerk-Werte widersprechen sich oder fehlen. Bitte Export prüfen."){
 if(!ok)throw Error(message);
}
function player(t){
 check(/^#[0289PYLQGRJCUV]{3,15}$/.test(t),"Ungültiges Clash-Kürzel.");
 return t;
}
function num(n,max=1e12,min=0,decimal=false){
 check(Number.isFinite(n)&&n>=min&&n<=max&&(decimal||Number.isInteger(n)));
 return n;
}
function day(s,now){
 check(/^20\d\d-\d\d-\d\d$/.test(s)&&Date.parse(s)<=now&&new Date(s).toISOString().slice(0,10)===s,
   "Bitte ein gültiges, belegtes Datum im Format JJJJ-MM-TT angeben.");
 return s;
}
function season(name,now){
 const m=/^(\d\d?) ([A-Z][a-z]{2}) [–-] (\d\d?) ([A-Z][a-z]{2}) (20\d\d)$/.exec(name);
 check(m,"Saisonzeitraum fehlt oder ist unklar.");
 const date=(d,month,y)=>day(y+"-"+String(1+"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ").indexOf(month)).padStart(2,"0")+"-"+d.padStart(2,"0"),now);
 const end=date(m[3],m[4],m[5]),start=date(m[1],m[2],m[2]==="Dec"&&m[4]==="Jan"?+m[5]-1:m[5]);
 check(start<end&&Date.parse(end)-Date.parse(start)<=42*DAY);
 return start+"/"+end;
}
function verify(sheet,kind,clan){
 const [head,...rows]=sheet.rows,cols=headers[kind];
 check(cols.every((s,i)=>s===head[i]),"Unbekannte ClashPerk-Spalten.");
 if(["war","league"].includes(kind))check(head.length===cols.length+2&&head.at(-1)===clan);
 else if(!["member","units","equipment"].includes(kind))check(head.length===cols.length);
 check(rows.every(r=>r.slice(head.length).every(x=>x==null)));
 return rows;
}
function values(row,fields){
 const out={};
 for(const [key,i] of Object.entries(fields)){
  if(row[i]!=null&&row[i]!=="")out[key]=num(row[i],1e12,["trophies","versus","change"].includes(key)?-1e6:0);
 }
 return out;
}
function sum(rows,key){return rows.reduce((a,r)=>a+r[key],0)}
export function clashPerkScore(events,team){
 const targets=new Map();
 for(const event of events){
  const best=targets.get(event.defender_tag);
  if(!best||best.stars<event.stars||best.stars===event.stars&&best.reportedDestruction<event.reportedDestruction)
   targets.set(event.defender_tag,event);
 }
 check(targets.size<=team);
 if(!events.length)return null;
 return {attacks:events.length,stars:sum([...targets.values()],"stars"),
  destruction:Math.round(100*sum([...targets.values()],"reportedDestruction")/team)/100};
}
const fingerprint=rows=>JSON.stringify(rows.map(r=>JSON.stringify(r)).sort());
function leagueFacts(book,clan,parsed,put){
 check(book.length===10,"Für CWL fehlen Runden. Bitte vollständigen Export wählen.");
 const [summary,rank,rounds,...detail]=book;
 const matches=[],used=new Set();
 for(const r of verify(rounds,"rounds",clan)){
  const n=num(r[0],7,1);
  check(r[2]===clan&&detail[n-1].name.startsWith("Round "+n+" ")&&!matches[n-1]);
  const rows=verify(detail[n-1],"round",clan);
  const own=fingerprint(rows.filter(x=>x[9]).map(x=>[player(x[3]),player(x[9]),x[4],x[7],x[10],x[11],x[12],x[13]]));
  const candidates=parsed.wars.filter(w=>w.war_type==="cwl"&&w.opponent_tag===player(r[7])&&w.team_size===rows.length)
   .filter(w=>own===fingerprint(parsed.events.filter(e=>e.war_key===w.war_key&&e.home)
    .map(e=>[e.attacker_tag,e.defender_tag,e.stars,e.reportedDestruction,e.position,e.attacker_th,e.target,e.defender_th])));
  if(candidates.length!==1)throw new UnresolvedScope("CWL-Runde nicht eindeutig. Den zugehörigen CWL Attack Log mit auswählen.");
  const w=candidates[0],key=w.war_key;
  check(!used.has(key));used.add(key);
  const events=parsed.events.filter(e=>e.war_key===key);
  for(const [home,i] of [[true,3],[false,8]]){
   const side=events.filter(e=>e.home===home),score=clashPerkScore(side,w.team_size);
   check(score&&score.attacks===r[i]&&score.stars===r[i+1]&&score.destruction===r[i+2]&&
    side.every(e=>e.gained!=null)&&sum(side,"gained")===score.stars,"CWL-Rundenergebnis passt nicht zum Angriffslog.");
  }
  matches[n-1]={key,w,r,rows};
 }
 check(used.size===7);
 const scope=matches[0].key;
 for(const {key,w,r,rows} of matches){
  check(Math.abs(Date.parse(w.started_at)-Date.parse(matches[0].w.started_at))<10*DAY);
  put("round",key,clan,{anchor:scope,round:r[0],attacks:r[3],stars:r[4],destruction:r[5],
   enemyAttacks:r[8],enemyStars:r[9],enemyDestruction:r[10]});
  for(const x of rows)put("defense",key,player(x[3]),values(x,{trueStars:5,defStars:14,defDamage:15}));
 }
 const ranking=verify(rank,"ranking",clan);
 check(ranking.length===8&&new Set(ranking.map(x=>x[0])).size===8&&new Set(ranking.map(x=>x[2])).size===8);
 const ownRank=ranking.find(r=>r[2]===clan);
 const victories=matches.filter(({r})=>r[4]>r[9]||r[4]===r[9]&&r[5]>r[10]).length;
 check(ownRank&&ownRank[3]===sum(matches.map(m=>m.r),3)&&ownRank[4]===sum(matches.map(m=>m.r),4)+10*victories,
  "CWL-Rangliste und Runden passen nicht zusammen.");
 for(const r of ranking)
  put("ranking",scope,player(r[2]),values(r,{rank:0,attacks:3,bonusInclusiveStars:4,damage:5}));
 warStats(verify(summary,"league",clan),scope,true,put);
 return matches.map(m=>m.w.started_at.slice(0,10)).sort().filter((_,i)=>i===0||i===6).join(" – ");
}
function warStats(rows,scope,league,put){
 for(const r of rows){
  const v=values(r,league?{th:2,wars:3,attacks:4,stars:6,trueStars:8,damage:10,three:12,two:13,one:14,zero:15,
   missed:16,defenses:17,defStars:18,defDamage:20,dips:22,reaches:23}:
   {th:2,wars:3,attacks:4,stars:5,trueStars:7,damage:9,three:11,two:12,one:13,zero:14,missed:15,defenses:16,defStars:17,defDamage:19});
  check(v.attacks===v.three+v.two+v.one+v.zero&&v.stars===3*v.three+2*v.two+v.one);
  for(const [name,index] of Object.entries(league?{avgPosition:24,avgDistance:25}:{avgPosition:21,avgDistance:22,avgThDistance:23}))
   if(r[index]!=null&&r[index]!=="")v[name]=num(r[index],50,-50,true);
  put(league?"league":"war",scope,player(r[1]),v);
 }
}
function validateRaidRows(rows){
 const count=num(rows[0][8],52,1);
 check(new Set(rows.map(r=>r[1])).size===rows.length);
 for(const r of rows)check(r[8]===count&&num(r[3])+num(r[4])===num(r[5])+num(r[6])&&
  num(r[7],count)<=count&&num(r[2])>=0&&r[3]<=5*r[7]&&r[4]<=r[7]);
 return count;
}
function members(book,clan,scope,put,keep=null){
 check(book.length===3&&book.every((s,i)=>s.name===["All Members","Units","Equipment"][i]));
 const byTag=new Map();
 for(const [i,kind] of ["member","units","equipment"].entries()){
  const sheet=book[i],head=sheet.rows[0],seen=new Set();
  for(const row of verify(sheet,kind,clan).filter(r=>!keep||keep.has(r[1]))){
   const t=player(row[1]);
   check(!seen.has(t));seen.add(t);
   if(!i)byTag.set(t,{th:num(row[10],30,1),trophies:num(row[7]),role:row[6],preference:row[9],tier:row[8]});
   const v=byTag.get(t);
   check(v&&(!i||v.th===row[2]));
   if(!i)for(const [field,index] of [["labPercent",12],["heroPercent",13]])
    if(row[index]!=null)v[field]=num(row[index],100,0,true);
   const achievements=head.indexOf("Gold Grab");
   if(!i)check(achievements>=14,"Achievement-Spalten nicht eindeutig erkennbar.");
   for(let j=headers[kind].length;j<head.length;j++){
    if(row[j]==null)continue;
    const field=(i===0&&j>=achievements?"achievement:":"level:")+head[j];
    check(/^(level|achievement):[A-Za-z][A-Za-z0-9 .’'()-]{0,59}$/.test(field)&&
      !/discord|username|^level:id$/i.test(field)&&(!Object.hasOwn(v,field)||v[field]===row[j]),"Widersprüchliche Einheiten oder Ausrüstung.");
    v[field]=num(row[j],field.startsWith("level:")?300:1e12);
   }
  }
  check(seen.size===byTag.size);
 }
 for(const [t,v] of byTag)put("member",scope,t,v);
}
// Workbook boundaries matter for multi-sheet CWL and member exports.
export function classifyBooks(books,clan,{automatic=false}={}){
 const history=[],extra=[],skipped=[],blockedFamilies=new Set();
 for(const {workbook:book,index} of books){
  const first=book[0],head=first.rows[0];
  const kind=head[4]==="War ID"?(head[5]==="Attack Order"?"log":"miss"):
   Object.keys(headers).find(k=>headers[k].every((v,i)=>head[i]===v));
  check(labels[kind],"Unbekanntes ClashPerk-Tabellenformat.");
  // Explicitly foreign workbooks can be excluded without weakening the
  // canonical war parser. Mixed or unexplained clan tags still fail closed.
  const sheetTags=new Set(book.map(s=>/#([A-Z0-9]+)\)/.exec(s.name)?.[1]).filter(Boolean).map(t=>"#"+t));
  const rowTags=kind==="log"?new Set(first.rows.slice(1).map(r=>r[16])):new Set();
  const declaredTags=new Set([...sheetTags,...rowTags]);
  if(automatic&&declaredTags.size===1&&!declaredTags.has(clan)&&
     /^#[0289PYLQGRJCUV]{3,15}$/.test([...declaredTags][0])){
   skipped.push({index,label:labels[kind],reason:"Export gehört zu einem anderen Clan"});
   continue;
  }
  try{
  for(const s of book){
   const match=/#([A-Z0-9]+)\)/.exec(s.name);
   if(match)check("#"+match[1]===clan,"Excel-Datei gehört zu einem anderen Clan.");
  }
  if(kind==="log"||kind==="miss"){
   check(kind==="log"?book.length===1:book.slice(1).every(s=>/^[12] Missed Attacks$/.test(s.name)&&
     s.rows[0].every((v,i)=>v===(i<2?["Name","Tag"][i]:"Miss #"+(i-1)))),"Unbekannte Zusatzblätter.");
   history.push(...book);continue;
  }
  if(["capital","raid","war","league"].includes(kind))check(first.name.endsWith("("+clan+")"),"Clan-Kürzel fehlt oder weicht ab.");
  check(book.length===1||kind==="member"||kind==="league");
  const rows=verify(first,kind,clan);
  extra.push({index,kind,book,rows,label:labels[kind]});
  }catch(error){
   if(!automatic||["log","miss"].includes(kind))throw error;
   blockedFamilies.add(evidenceFamily(kind));
   skipped.push({index,label:labels[kind],reason:error.message});
  }
 }
 const safeExtra=extra.filter(item=>{
  if(!blockedFamilies.has(evidenceFamily(item.kind)))return true;
  skipped.push({index:item.index,label:item.label,reason:"Zusammengehörige Exportdatei ist ungültig"});
  return false;
 });
 return {history,extra:safeExtra,skipped};
}
const evidenceFamily=kind=>["capital","raid"].includes(kind)?"capital/raid":kind;
// Clan names that ClashPerk itself pairs with this clan tag inside the selected files (sheet title "Name (#TAG)",
// attack-log "Clan Tag"/"Clan Name" columns). Used only to bind exports that carry the clan NAME but no tag.
const normName=x=>String(x??"").normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase("de");
export function clanNamesFromBooks(books,clan){
 const names=new Set();
 for(const {workbook:book} of books){
  for(const sheet of book){
   const m=/^(.*?)\s*\(#([A-Z0-9]+)\)$/.exec(String(sheet.name||"").trim());
   if(m&&"#"+m[2]===clan&&m[1])names.add(m[1]);
  }
  const head=book[0]?.rows?.[0];
  if(head?.[4]==="War ID"&&head[5]==="Attack Order")
   for(const r of book[0].rows.slice(1))if(r[16]===clan&&r[17])names.add(String(r[17]));
 }
 return [...names];
}
// Plausible export dates for undated snapshots: not in the future, not before the oldest proven date.
export function exportDateBounds({now=Date.now(),wars=[]}={}){
 const dates=wars.map(w=>String(w.started_at||"").slice(0,10)).filter(d=>/^20\d\d-\d\d-\d\d$/.test(d)).sort();
 return {min:dates[0]||"2020-01-01",max:new Date(now).toISOString().slice(0,10),oldestProven:!!dates.length};
}
export function validateExportDate(value,bounds){
 const time=/^20\d\d-\d\d-\d\d$/.test(value||"")?Date.parse(value+"T00:00:00Z"):NaN;
 if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==value)return "Bitte ein gültiges Datum wählen.";
 if(value>bounds.max)return "Das Datum liegt in der Zukunft.";
 if(value<bounds.min)return "Das Datum liegt vor dem ältesten belegten Datum dieses Clans ("+bounds.min+").";
 return null;
}
// Name-only Season exports: clan identity = name pairing + overlap of the player tags with known (current or former)
// clan members. Only rows of KNOWN players are ever taken over; strangers stay unknown, never 0.
function bindByName(rows,identity){
 const names=new Set((identity.names||[]).map(normName).filter(Boolean));
 const known=identity.knownTags||new Set();
 if(!known.size){
  // First import into a clan without any known member (empty roster, no history): the player tags cannot be compared.
  // Only if EVERY row carries this clan's name can the file be bound by name, and only after a conscious confirmation.
  if(rows.length&&names.size&&rows.every(r=>names.has(normName(r[5]))))
   return {rows,stats:{known:0,total:rows.length,nameRows:rows.length,nameOnly:true},
    warn:"Es gibt noch keine bekannten Clan-Mitglieder zum Abgleich. Die Zuordnung beruht nur auf dem Clan-Namen."};
  return {refuse:"Keine bekannten aktuellen oder früheren Clan-Mitglieder zum Abgleich vorhanden. Nichts übernommen."};
 }
 const mine=rows.filter(r=>known.has(r[1]));
 if(!mine.length)return {refuse:"Keine Überschneidung mit aktuellen oder früheren Clan-Mitgliedern. Nichts übernommen."};
 const stats={known:mine.length,total:rows.length,nameRows:rows.filter(r=>names.has(normName(r[5]))).length,
  noNames:rows.filter(r=>String(r[5]??"").trim()==="").length};
 // "Strong" needs BOTH: the clan name on the majority of the rows AND at least half of the players known.
 // A single name hit (e.g. one former member of a sister clan) is no identity.
 const nameMajority=stats.nameRows*2>=stats.total,knownMajority=mine.length*2>=rows.length;
 let warn=null;
 if(!nameMajority)warn=stats.noNames===stats.total?"Der Export nennt keinen Clan-Namen ("+mine.length+" von "+stats.total+" Spielern sind bekannt).":
  stats.nameRows?"Nur "+stats.nameRows+" von "+stats.total+" Einträgen tragen den Namen dieses Clans ("+mine.length+" bekannt).":
  "Der Clan-Name im Export passt nicht zum gewählten Clan ("+mine.length+" von "+stats.total+" Spielern sind bekannt).";
 else if(!knownMajority)warn="Nur "+mine.length+" von "+stats.total+" Spielern sind aktuelle oder frühere Clan-Mitglieder.";
 return {rows:mine,stats,warn};
}
export function collectEvidence(parsed,extra,clan,{now=Date.now(),scopeFor=()=>null,automatic=false,includeHits=true,stored=null,identity=null}={}){
 const byKey=new Map(),notes=[],skipped=[],weekends=new Map();
 // Previously stored, tenant-bound observations may complete a separately delivered CWL
 // or single-weekend Raid file. They only add candidates; every match must still be unique,
 // and the server re-verifies the combined state before commit.
 const batchWars=new Set((parsed.wars||[]).map(w=>w.war_key));
 const resolvable=stored?{...parsed,
  wars:[...(parsed.wars||[]),...stored.wars.filter(w=>!batchWars.has(w.war_key))],
  events:[...(parsed.events||[]),...stored.events.filter(e=>!batchWars.has(e.war_key))]}:parsed;
 const storedWeekends=stored?.weekends||[];
 function put(kind,scope,subject,data){
  const key=[kind,scope,subject].join("|"),old=byKey.get(key);
  const fields=Object.fromEntries(Object.entries(data).filter(([,v])=>v!=null));
  check(Object.keys(fields).length);
  if(old)check(Object.entries(fields).every(([k,v])=>!Object.hasOwn(old.data,k)||old.data[k]===v),"Abweichende Werte für denselben Beleg.");
  byKey.set(key,{kind,scope,subject,data:{...old?.data,...fields}});
 }
 for(const e of includeHits?parsed.events||[]:[]){
  put("hit",e.war_key,String(e.globalOrder),{home:e.home,attacker:e.attacker_tag,defender:e.defender_tag,
   th:e.attacker_th,targetTh:e.defender_th,position:e.position,target:e.target,gained:e.gained,
   stars:e.stars,destruction:e.reportedDestruction,league:e.clanLeague,enemyLeague:e.opponentLeague});
 }
 for(const item of [...extra].sort((a,b)=>Number(b.kind==="capital")-Number(a.kind==="capital"))){
  const {kind,book,label}=item;
  let rows=item.rows,nameBound=null,memberDate=null,scope="";
  if(!rows.length){
   check(book.every(s=>s.rows.length===1),"Unvollständige Exportdatei.");
   notes.push(label+" · leer");continue;
  }
  const omit=(reason,more={})=>{skipped.push({index:item.index,label,reason,...more});notes.push(label+" · nicht übernommen: "+reason);};
  if(automatic){
   // The existing server/restore contract requires a proven dated scope.
   // Never substitute upload date, file name, or current clan membership.
   if(["war","last"].includes(kind)){omit("Zeitraum oder Kriegsart nicht eindeutig belegt");continue;}
   if(kind==="member"){
    // Clan by name + tag overlap (as for Season); the export DATE is never invented: it comes from a proven file
    // timestamp the user confirmed, or from a date the user chose. Only known players are stored.
    const bound=identity?bindByName(rows,identity):null;
    if(!bound||bound.refuse){omit(bound?.refuse||"Exportdatum und Clanbindung nicht eindeutig belegt");continue;}
    const chosen=identity.dates?.get(item.index);
    if(!chosen){
     omit("Das Exportdatum fehlt im Export. Nichts übernommen, damit kein Datum erfunden wird.",
      {needsDate:{suggested:book.exportedAt||null,fileDate:identity.fileDates?.get(item.index)||null,bounds:identity.bounds||null,
       known:bound.stats.known,total:bound.stats.total,nameOnly:!!bound.stats.nameOnly,warn:bound.warn}});
     continue;
    }
    const bad=validateExportDate(chosen,identity.bounds||exportDateBounds({now}));
    if(bad){omit(bad);continue;}
    rows=bound.rows;nameBound=bound.stats;memberDate=chosen;
   }
   if(kind==="raid"&&rows[0][8]!==1){omit("Wochenenden nicht eindeutig datiert");continue;}
   if(kind==="season"&&!book[0].name.endsWith("("+clan+")")){
    const bound=identity?bindByName(rows,identity):null;
    if(!bound){omit("Clan nicht eindeutig im Export belegt");continue;}
    if(bound.refuse){omit(bound.refuse);continue;}
    if(bound.warn&&!identity.accepted?.has(item.index)){
     omit(bound.warn+" Nur nach ausdrücklicher Bestätigung übernommen.",{confirm:bound.stats});continue;
    }
    rows=bound.rows;nameBound=bound.stats;
   }
  }
  // CWL validation may discover a missing match after earlier rounds.
  // Never leave partial evidence for a skipped workbook.
  const before=automatic?new Map(byKey):null;
  try{
  if(kind==="season"){
   scope=season(automatic&&!nameBound?book[0].name.slice(0,-("("+clan+")").length).trim():book[0].name,now);
   for(const r of rows)put(kind,scope,player(r[1]),values(r,{th:6,donated:7,received:8,versusAttacks:10,trophies:11,
    endTrophies:12,versus:13,warStars:14,cwlStars:15,gold:16,elixir:17,dark:18,games:19,loot:20,contributed:21}));
  }else if(kind==="capital"){
   for(const r of rows){
    const date=day(r[0],now);
    check(new Date(date).getUTCDay()===5&&Date.parse(date)+4*DAY<=now,"Raid-Wochenende noch nicht sicher abgeschlossen.");
    const v={...values(r,{loot:2,attacks:4,raids:5,offense:6,defense:7,change:8}),tier:r[1]};
    put(kind,date,clan,v);weekends.set(date,v);
   }
   scope=[...weekends.keys()].sort().filter((_,i,a)=>!i||i===a.length-1).join(" – ");
  }else if(kind==="raid"){
   const count=validateRaidRows(rows);
   const match=[...weekends,...storedWeekends.filter(([date])=>!weekends.has(date))].filter(([,w])=>w.loot===sum(rows,2)&&w.attacks===sum(rows,5));
   if(count===1){
    if(match.length!==1)throw new UnresolvedScope("Für einzelne Raids den abgeschlossenen, eindeutig passenden Clankapital-Export mit auswählen.");
    scope=match[0][0];
   }else scope=day(scopeFor(item,"Exportdatum (JJJJ-MM-TT), Zeitraum unbekannt"),now)+"/"+count;
   for(const r of rows)put(kind,scope,player(r[1]),values(r,{loot:2,limit:3,bonus:4,attacks:5,missed:6,participation:7,weekends:8}));
  }else if(kind==="member"){
   scope=memberDate||day(scopeFor(item,"Belegtes Exportdatum (JJJJ-MM-TT)"),now);
   members(book,clan,scope,put,memberDate?new Set(rows.map(r=>r[1])):null);
  }else if(kind==="league"){
   scope=leagueFacts(book,clan,resolvable,put)+" · 7 abgeglichene Runden";
  }else{
   const input=scopeFor(item,"Belegter Zeitraum und Modus (JJJJ-MM-TT/JJJJ-MM-TT/cw oder /alle)");
   check(/^\d{4}-\d\d-\d\d\/\d{4}-\d\d-\d\d\/(cw|alle)$/.test(input),"Zeitraum oder Kriegsart fehlt.");
   const [start,end]=input.split("/");
   check(day(start,now)<=day(end,now));scope=input;
   if(kind==="war")warStats(rows,scope,false,put);
   else for(const r of rows){
    const v={wars:num(r[3])};
    if(r[4]!=null){
     v.lastDay=new Date(Date.UTC(1899,11,30)+num(r[4],100000,35000,true)*DAY).toISOString().slice(0,10);
     check(v.wars>0&&v.lastDay>=start&&v.lastDay<=end,"Letzter Krieg liegt außerhalb des angegebenen Zeitraums.");
    }
    put(kind,scope,player(r[1]),v);
   }
  }
  if(kind==="raid"&&scope.includes("/"))scope="Stand "+scope.split("/")[0]+" · "+scope.split("/")[1]+" Wochenenden, Zeitraum offen";
  notes.push(label+" · "+rows.length+(rows.length===1?" Zeile · ":" Zeilen · ")+scope+(nameBound?
   nameBound.nameOnly?" · Clan nur per Name zugeordnet (noch keine bekannten Mitglieder zum Abgleich)":
   " · Clan per Name zugeordnet, "+nameBound.known+" von "+nameBound.total+" Spielern bekannt, übrige bleiben unbekannt":""));
  }catch(error){
   if(!automatic||!(error instanceof UnresolvedScope))throw error;
   byKey.clear();for(const [k,v] of before)byKey.set(k,v);
   omit(error.message);
  }
 }
 return {facts:[...byKey.values()],notes,skipped};
}

// Independent supplementary families are evaluated as complete groups.
// Never pick a winner among contradictory copies; capital and raid depend
// on each other and must remain in the same group. Canonical hits are
// validated separately and are never discarded by this helper.
// Undated snapshot keys cover the entire normalized export, not file name,
// upload time or row order. Numbers are represented as exact decimal strings
// with at most six fractional digits, mirrored by the server.
const lex=(a,b)=>a<b?-1:a>b?1:0;
const canonicalNumber=n=>{
 check(Number.isFinite(n)&&Math.abs(n)<=1e12&&Number(n.toFixed(6))===n,"Unbekannte Zahlenpräzision.");
 return n.toFixed(6).replace(/\.?0+$/,"")||"0";
};
async function undatedSnapshot(item,clan){
 const {kind,book,rows}=item;
 check(["war","raid"].includes(kind)&&book[0].name.endsWith("("+clan+")"));
 const facts=[];
 const put=(kind,scope,subject,data)=>{
  check(!facts.some(f=>f.subject===subject),"Doppelter Spieler im Zusatzexport.");
  facts.push({kind,subject,data});
 };
 if(kind==="war")warStats(rows,"",false,put);
 else{
  check(validateRaidRows(rows)>1);
  for(const r of rows)put(kind,"",player(r[1]),values(r,{loot:2,limit:3,bonus:4,attacks:5,missed:6,participation:7,weekends:8}));
 }
 const canonical=JSON.stringify([kind,facts.slice().sort((a,b)=>lex(a.subject,b.subject))
  .map(f=>[f.subject,Object.entries(f.data).sort(([a],[b])=>lex(a,b)).map(([key,n])=>[key,canonicalNumber(n)])])]);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(canonical))),
  b=>b.toString(16).padStart(2,"0")).join("");
 return facts.map(f=>({...f,scope:"u:"+hash}));
}
export async function collectAutomaticEvidence(parsed,extra,clan,{now=Date.now(),skipped=[],stored=null,identity=null}={}){
 const base=collectEvidence(parsed,[],clan,{now,automatic:true});
 if(identity){
  // Tags proven for this clan by the selection itself (tag-bound sheets, own attacks, hit evidence) join the caller's known tags.
  const known=new Set(identity.knownTags||[]);
  for(const a of parsed.attacks||[])known.add(a.attacker_tag);
  for(const m of parsed.missed||[])known.add(m.player_tag);
  for(const e of parsed.events||[])if(e.home)known.add(e.attacker_tag);
  for(const item of extra)if(["war","league"].includes(item.kind)&&item.book[0].name.endsWith("("+clan+")"))
   for(const r of item.rows)known.add(r[1]);
  identity={...identity,knownTags:known,bounds:identity.bounds||exportDateBounds({now,wars:parsed.wars})};
 }
 const result={facts:[...base.facts],notes:[],skipped:[...skipped]};
 for(const item of skipped)result.notes.push(item.label+" · nicht übernommen: "+item.reason);
 const families=new Map();
 for(const item of extra){
  const key=evidenceFamily(item.kind);
  if(!families.has(key))families.set(key,[]);
  families.get(key).push(item);
 }
 for(const items of families.values()){
  try{
   const undated=items.filter(item=>item.rows.length&&(item.kind==="war"||item.kind==="raid"&&item.rows[0][8]!==1));
   const part=collectEvidence(parsed,items.filter(i=>!undated.includes(i)),clan,{now,automatic:true,includeHits:false,stored,identity});
   const snapshots=await Promise.all(undated.map(i=>undatedSnapshot(i,clan)));
   const unique=new Map();
   for(const facts of snapshots)for(const fact of facts)
    unique.set([fact.kind,fact.scope,fact.subject].join("|"),fact);
   result.facts.push(...part.facts,...unique.values());
   result.notes.push(...part.notes,...undated.map(i=>i.label+" · "+i.rows.length+" Zeilen · Zeitraum unbekannt (getrennte Speicherung)"));
   result.skipped.push(...part.skipped);
  }catch(error){
   // A bad or contradictory family cannot contribute any partial facts.
   // Preserve the error, not the underlying workbook contents.
   for(const item of items){
    const reason="Zusammengehörige Belege nicht übernommen: "+error.message;
    result.skipped.push({index:item.index,label:item.label,reason});
    result.notes.push(item.label+" · "+reason);
   }
  }
 }
 return result;
}

// A CWL group is indivisible: rankings and player aggregates use the
// round-one anchor, while defenses use individual war keys.
export function evidenceForWars(facts,allowed,excluded){
 const eligible=key=>allowed.has(key)&&!excluded.has(key);
 const rounds=facts.filter(f=>f.kind==="round");
 const anchors=new Map(rounds.map(f=>[f.scope,f.data.anchor]));
 const blocked=new Set(rounds.filter(f=>!eligible(f.scope)).map(f=>f.data.anchor));
 const selected=facts.filter(f=>{
  if(!f.scope.startsWith("cp:"))return true;
  if(!eligible(f.scope))return false;
  if(f.kind==="hit")return true;
  const anchor=["ranking","league"].includes(f.kind)?f.scope:anchors.get(f.scope);
  return !!anchor&&!blocked.has(anchor);
 });
 return {facts:selected,omittedLeagueGroups:blocked.size};
}

// Non-destructive historical-statistics merge for original ClashPerk XLSX files.
// This never modifies planning, protected API war rows or other clan tenants.
const normalizeTag=x=>String(x||"").trim().toUpperCase();
const sameIdentity=(a,b)=>a.war_type===b.war_type&&
 normalizeTag(a.opponent_tag)===normalizeTag(b.opponent_tag)&&
 Number(a.team_size)===Number(b.team_size)&&
 Number.isFinite(Date.parse(a.started_at))&&
 Math.abs(Date.parse(a.started_at)-Date.parse(b.started_at))<=8*3600000;
const attackSignature=a=>JSON.stringify([normalizeTag(a.attacker_tag),normalizeTag(a.defender_tag),a.stars,a.destruction]);
const playerOrder=a=>normalizeTag(a.attacker_tag)+"/"+a.attack_order;

function evidenceForWar(attacks,missed){
 const result=new Map();
 const entry=key=>{
  if(!result.has(key))result.set(key,{attacks:[],missed:[]});
  return result.get(key);
 };
 for(const a of attacks)entry(a.war_key).attacks.push(a);
 for(const m of missed)entry(m.war_key).missed.push(m);
 return result;
}

function compareStoredHistory(war,incoming,stored){
 const current=stored??{attacks:[],missed:[]};
 const proposed=incoming??{attacks:[],missed:[]};
 const signatures=new Map();
 for(const a of proposed.attacks){
  const key=attackSignature(a);
  signatures.set(key,(signatures.get(key)||0)+1);
 }
 if(proposed.attacks.length){
  for(const a of current.attacks){
   const key=attackSignature(a),count=signatures.get(key)||0;
   if(!count||a.attack_order>=150)return "conflict";
   signatures.set(key,count-1);
  }
 }
 const misses=new Map(current.missed.map(m=>[normalizeTag(m.player_tag),m.missed_count]));
 const addsMiss=proposed.missed.some(m=>!misses.has(normalizeTag(m.player_tag)));
 for(const m of proposed.missed){
  const player=normalizeTag(m.player_tag);
  if(misses.has(player)&&misses.get(player)!==m.missed_count)return "conflict";
  misses.set(player,m.missed_count);
 }
 const used=new Map();
 for(const a of proposed.attacks.length?proposed.attacks:current.attacks){
  const player=normalizeTag(a.attacker_tag);
  used.set(player,(used.get(player)||0)+1);
 }
 for(const [player,count] of misses)used.set(player,(used.get(player)||0)+count);
 const limit=war.war_type==="cwl"?1:2;
 if(used.size>war.team_size||[...used.values()].some(count=>count>limit))return "conflict";
 const byOrder=new Map(current.attacks.map(a=>[playerOrder(a),a]));
 for(const a of proposed.attacks){
  const prior=byOrder.get(playerOrder(a));
  if(prior&&attackSignature(prior)===attackSignature(a)&&
    ["attacker_th","defender_th"].some(key=>prior[key]!=null&&a[key]!=null&&prior[key]!==a[key]))
   return "conflict";
 }
 const changesAttack=proposed.attacks.some(a=>{
  const prior=byOrder.get(playerOrder(a));
  return !prior||attackSignature(prior)!==attackSignature(a)||
   (prior.attacker_th==null&&a.attacker_th!=null)||(prior.defender_th==null&&a.defender_th!=null);
 });
 const balanced=used.size===war.team_size&&[...used.values()].every(count=>count===limit);
 return addsMiss||changesAttack||war.finalized!==true||
   (balanced&&war.missed_log_complete!==true)?"extend":"identical";
}

export function planClashPerkMerge(parsed,existing=[],{
 verifiedApiPairs=new Map(),unverifiedCandidates=[],includePartial=true,knownEvidence=null
}={}){
 if(!parsed||!Array.isArray(parsed.wars)||!parsed.wars.length)
  throw Error("Kein ClashPerk-Angriffsexport zum Importieren gefunden.");
 const old=new Map(existing.map(w=>[w.war_key,w]));
 const insert=[],extend=[],skip=[],conflicts=[],apiMatched=[],partial=[],identical=[];
 const uncertain=new Set(unverifiedCandidates.map(c=>c.importKey));
 const proposed=evidenceForWar(parsed.attacks,parsed.missed);
 const stored=knownEvidence?evidenceForWar(knownEvidence.attacks,knownEvidence.missed):null;
 for(const w of parsed.wars){
  const direct=old.get(w.war_key);
  if(uncertain.has(w.war_key)){
   conflicts.push(w.war_key);continue;
  }
  if(direct){
   if(!sameIdentity(w,direct)){
    conflicts.push(w.war_key);
    continue;
   }
   if(direct.source==="api")skip.push(w.war_key);
   else{
    const change=stored?compareStoredHistory(direct,proposed.get(w.war_key),stored.get(w.war_key)):"extend";
    if(change==="conflict"){conflicts.push(w.war_key);continue}
    if(change==="identical")identical.push(w.war_key);
    else extend.push(w);
   }
   if(verifiedApiPairs.has(w.war_key))apiMatched.push(w.war_key);
   continue;
  }
  const matched=verifiedApiPairs.get(w.war_key);
  if(matched){
   // Preserve source evidence under its own cp: ID; a verified API alias
   // makes it one logical war in every statistics view. Do not discard
   // its complete missed log just because the API has attacks already.
   if(old.get(matched)?.source!=="api"){
    conflicts.push(w.war_key);continue;
   }
   apiMatched.push(w.war_key);
  }else{
   const api=existing.find(e=>e.source==="api"&&
    normalizeTag(e.opponent_tag)===normalizeTag(w.opponent_tag)&&
    Number.isFinite(Date.parse(e.started_at))&&Number.isFinite(Date.parse(w.started_at))&&
    Math.abs(Date.parse(e.started_at)-Date.parse(w.started_at))<=36*3600000);
   if(api){
    // A nearby official war with the same opponent may even have a
    // conflicting type/size: never claim it as a new verified war.
    conflicts.push(w.war_key);continue;
   }
  }
  const historical=existing.find(e=>e.source==="import"&&sameIdentity(e,w));
  // Old JSON history and newer ClashPerk War ID may describe one war.
  // Do not guess how to remap 1st/2nd attacks across mismatched identities.
  if(historical){conflicts.push(w.war_key);continue}
  if(!w.missed_log_complete&&!matched){
   partial.push(w.war_key);
   if(!includePartial)continue;
  }
  insert.push(w);
 }
 const allowed=new Set([...insert,...extend].map(w=>w.war_key));
 return {insert,extend,skip,conflicts,apiMatched,partial,identical,
  logicalNew:insert.length-apiMatched.filter(key=>insert.some(w=>w.war_key===key)).length,
  attacks:parsed.attacks.filter(a=>allowed.has(a.war_key)),
  missed:parsed.missed.filter(m=>allowed.has(m.war_key)),
  total:parsed.wars.length};
}
export async function readAllStatWars(sb,clanId){
 const result=[];
 for(let offset=0;offset<10000;offset+=500){
  const {data,error}=await sb.from("cwl_stat_wars")
   .select("war_key,war_type,started_at,team_size,opponent_tag,opponent_name,source,source_clash_tag,roster_tags,finalized,missed_log_complete")
   .eq("clan_id",clanId).order("started_at",{ascending:false}).order("war_key")
   .range(offset,offset+499);
  if(error)throw error;
  result.push(...(data||[]));
  if(!data||data.length<500)return result;
 }
 throw Error("Sehr große Historie: Import derzeit gesperrt, damit keine alten Kriege übersehen werden.");
}
// Tenant-bound, editor-only read of already stored source observations. Used only to
// find a UNIQUE existing CWL match or Raid weekend for separately delivered files.
// A missing RPC or any malformed answer means "no stored context" (fail closed).
export async function readStoredContext(sb,clanId,existingWars){
 try{
  const {data,error}=await sb.rpc("cwl_clashperk_stored_context",{p_clan:clanId});
  if(error||!data||!Array.isArray(data.hits)||!Array.isArray(data.capital)||
     data.hits.length>6000||data.capital.length>200)return null;
  const tag=/^#[0289PYLQGRJCUV]{3,15}$/;
  const num=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
  const events=[],keys=new Set();
  for(const h of data.hits){
   const d=h.data;
   if(!h||!/^cp:[1-9][0-9]{0,14}$/.test(h.war_key)||!/^[1-9][0-9]{0,2}$/.test(h.order)||!d||typeof d.home!=="boolean"||
      !tag.test(d.attacker)||!tag.test(d.defender)||!num(d.stars,3)||typeof d.destruction!=="number"||d.destruction<0||d.destruction>100)return null;
   keys.add(h.war_key);
   events.push({war_key:h.war_key,globalOrder:Number(h.order),home:d.home,attacker_tag:d.attacker,defender_tag:d.defender,
    stars:d.stars,reportedDestruction:d.destruction,position:d.position,target:d.target,
    attacker_th:d.th,defender_th:d.targetTh,gained:d.gained,clanLeague:d.league,opponentLeague:d.enemyLeague});
  }
  const wars=existingWars.filter(w=>keys.has(w.war_key)&&w.war_type==="cwl"&&w.source==="import");
  const weekends=[];
  for(const c of data.capital){
   if(!/^20\d\d-\d\d-\d\d$/.test(c.scope)||!c.data||!num(c.data.loot,1e12)||!num(c.data.attacks,1e9))return null;
   weekends.push([c.scope,{loot:c.data.loot,attacks:c.data.attacks}]);
  }
  return {wars,events:events.filter(e=>wars.some(w=>w.war_key===e.war_key)),weekends};
 }catch{return null}
}
function batchPayload(plan,clanTag){
 const payload={
  clanTag:String(clanTag).trim().toUpperCase(),
  wars:[...plan.insert,...plan.extend].map(w=>({
   war_key:w.war_key,war_type:w.war_type,started_at:w.started_at,
   team_size:w.team_size,opponent_tag:w.opponent_tag,
   opponent_name:w.opponent_name
  })),
  attacks:plan.attacks,
  missed:plan.missed
 };
 if(plan.facts)payload.facts=plan.facts;
 return payload;
}

// Server refusals the user can act on. Everything else keeps the generic text (no raw SQL in the UI).
const REFUSALS=[
 ["Ambiguous CWL match","Eine CWL-Runde passt zu mehreren gespeicherten Kriegen, die sich nicht unterscheiden lassen. Nichts wurde übernommen. Bitte den zugehörigen CWL Attack Log desselben Zeitraums mit auswählen."],
 ["Ambiguous weekend","Ein Raid-Wochenende passt zu mehreren gespeicherten Clankapital-Wochenenden mit gleicher Summe. Nichts wurde übernommen. Bitte die Raid-Datei zusammen mit dem Clankapital-Export auswählen."],
 ["Unverified CWL ranking","Die CWL-Wertung passt nicht zu den sieben gespeicherten Runden. Nichts wurde übernommen. Bitte den vollständigen CWL-Export mit allen Runden auswählen."],
 ["Unverified war evidence","Belege passen nicht zu den gespeicherten Angriffen des Krieges. Nichts wurde übernommen. Bitte den Krieg und die zugehörigen Dateien prüfen."],
 ["Source clan changed","Die Belege gehören zu einem anderen ClashPerk-Clan als der gewählte. Nichts wurde übernommen."],
 ["Different source clan","Die Belege gehören zu einem anderen ClashPerk-Clan als der gewählte. Nichts wurde übernommen."],
 ["API/ClashPerk overlap requires complete attack evidence","Ein Krieg im Export überschneidet sich mit einem bereits über die Clash-API erfassten Krieg, ist aber nicht vollständig belegt (zum Beispiel weil er beim Export noch lief). Nichts wurde übernommen. Bitte den Export später erneut erstellen oder den betroffenen Krieg weglassen."],
 ["API/ClashPerk identity is ambiguous or attacks differ","Ein Krieg im Export passt nicht eindeutig zu dem bereits über die Clash-API erfassten Krieg (abweichende Angriffe). Nichts wurde übernommen. Bitte den betroffenen Krieg prüfen oder weglassen."],
 ["Stored ClashPerk attack evidence differs","Ein früher gespeicherter Angriff stimmt nicht mit diesem Export überein. Nichts wurde übernommen. Bitte den betroffenen Krieg prüfen."],
 ["Cannot prove complete legacy attack mapping","Ein früher gespeicherter Krieg lässt sich nicht sicher mit diesem Export abgleichen. Nichts wurde übernommen."],
 ["Not authorized","Für diesen Clan fehlt die Berechtigung zum Importieren (Besitzer oder Vize mit passendem Clash-Tag). Nichts wurde übernommen."],
 ["Clan access denied","Für diesen Clan fehlt die Berechtigung zum Importieren. Nichts wurde übernommen."],
 ["requires an authorized owner or editor","Importieren dürfen nur Besitzer und Vize. Nichts wurde übernommen."]
];
export function refusalText(error){
 if(error?.code==="57014")return "Der Server hat wegen Zeitüberschreitung abgebrochen. Es wurden keine Daten übernommen. Bitte erneut versuchen oder weniger Dateien auf einmal wählen. (Diagnose: 57014)";
 const m=String(error?.message||"");
 const hit=REFUSALS.find(([k])=>m.includes(k));
 return hit?hit[1]:null;
}
// A short, value-free diagnostic for refusals without a text of their own (SQLSTATE only, never the SQL message).
export function diagnosticCode(error){
 const c=String(error?.code||"");
 return /^[0-9A-Z]{5}$|^PGRST[0-9]{3}$/.test(c)?" (Diagnose: "+c+")":"";
}

// The server rejects oversized requests; say so before the preview instead of after it.
function assertImportSize(payload){
 if(payload.wars.length>1000||payload.attacks.length>20000||payload.missed.length>4000||
    new TextEncoder().encode(JSON.stringify(payload)).byteLength>9000000)
  throw Error("Zu viele Daten für einen sicheren Import. Bitte kleinere Clan-/Zeiträume einzeln exportieren.");
}

export async function previewClashPerkEvidence(sb,clanId,clanTag,plan){
 const {facts}=plan;
 const payload=batchPayload(plan,clanTag);
 assertImportSize(payload);
 const {data,error}=await sb.rpc("cwl_clashperk_batch",{
  p_clan:clanId,p_payload:payload,p_revision:null
 });
 if(error||!data||!data.revision||!["added","enriched","identical","conflicts"].every(k=>Number.isSafeInteger(data[k])&&data[k]>=0)||
    data.added+data.enriched+data.identical+data.conflicts!==facts.length)
  throw Error(error?.code==="PGRST202"?"Der aktualisierte Import ist noch nicht auf dem Server verfügbar.":
    refusalText(error)||"Die Belege konnten nicht bestätigt werden. Bitte Clan, Zeitraum und Werte prüfen."+diagnosticCode(error));
 return data;
}

export async function commitClashPerkMerge(sb,plan,{
 clanId,clanTag,assertCurrent,onProgress=()=>{}
}){
 if(plan.conflicts.length)throw Error("Importkonflikte bitte vor dem Speichern klären.");
 if(!assertCurrent())throw Error("Clan gewechselt oder Berechtigung geändert. Bitte Import neu starten.");
 if(!/^#[0289PYLQGRJCUV]{3,15}$/.test(String(clanTag||"").trim().toUpperCase()))
  throw Error("Kein gültiger Clash-Clan für den Import gewählt.");
 // ONE request, ONE PostgreSQL transaction. NEVER silently downgrade to
 // multiple client-side upserts if the database RPC is not yet installed.
 const payload=batchPayload(plan,clanTag);
 if(!payload.wars.length&&!plan.review)return {
  inserted:0,extended:0,skippedApi:plan.skip.length,attacks:0,missed:0,
  completeWars:0
 };
 assertImportSize(payload);
 onProgress("Alle geprüften Kriege werden gemeinsam gespeichert …");
 if(!assertCurrent())throw Error("Clan gewechselt oder Berechtigung geändert. Bitte Import neu starten.");
 const {data,error}=plan.review?await sb.rpc("cwl_clashperk_batch",{
  p_clan:clanId,p_payload:payload,p_revision:plan.review.revision
 }):await sb.rpc("cwl_import_clashperk_enriched_atomic",{
  p_clan:clanId,p_payload:payload
 });
 if(error){
  if(error.code==="PGRST202"||error.code==="42883")
   throw Error("Der aktualisierte ClashPerk-Import ist noch nicht auf dem Server verfügbar. Es wurden keine Daten übernommen.");
  if(plan.review)throw Error(error.code==="40001"?"Die Daten haben sich geändert. Bitte Vorschau neu öffnen.":
   refusalText(error)||"Import nicht bestätigt. Bitte Daten neu laden und Zuordnung, Abdeckung und Rechte prüfen."+diagnosticCode(error));
  const details=String(error.message||"Datenbankfehler").slice(0,230);
  if(details.includes("Stored ClashPerk attack evidence differs")||
     details.includes("Cannot prove complete legacy attack mapping"))
    throw Error("Ein früher gespeicherter Angriff stimmt nicht mit diesem Excel-Export überein. "+
      "Bitte den betreffenden Krieg prüfen. Nichts wurde übernommen. ("+details+")");
  throw Error("Import nicht übernommen: "+details);
 }
 if(!data||typeof data!=="object"||!Number.isInteger(data.inserted)||
    !Number.isInteger(data.extended)||!Number.isInteger(data.attacks)||
    !Number.isInteger(data.missed)||!Number.isInteger(data.skippedApi))
  throw Error("Der Server hat keinen bestätigten Importstatus geliefert. Bitte Statistik neu laden.");
 if(plan.review&&(data.evidence?.added!==plan.review.added||data.evidence?.enriched!==plan.review.enriched))
  throw Error("Belegstatus unklar. Bitte Daten neu laden.");
 if(data.inserted!==plan.insert.length||data.extended!==plan.extend.length||data.skippedApi!==0)
  throw Error("Der Server hat nicht alle geprüften Quellbelege übernommen. "+
    "Bitte die Statistik neu laden und den Importstatus prüfen.");
 if(!assertCurrent())throw Error("Der Clan wurde während des Imports gewechselt. Daten wurden nur im zuvor bestätigten Clan übernommen.");
 return {...data,skippedApi:data.skippedApi+plan.skip.length};
}

// ---- Overview before confirmation and read-back after the commit (pure helpers + one read-only verification) ----
const nf=n=>Number(n||0).toLocaleString("de-DE");
const KIND_LABEL={hit:"Angriffsbelege",round:"CWL-Runden",ranking:"CWL-Wertungen",league:"CWL-Ligen",defense:"Verteidigungen",
 capital:"Clankapital-Wochenenden",raid:"Raid-Wochenenden",war:"Kriegsstatistiken",season:"Saisonwerte",member:"Mitgliederdaten"};
// Compact "at a glance" block shown above the detailed summary. Only counts and reasons, no names or tags.
export function importOverview({fileCount=0,duplicates=0,skipped=[],plan,parsed={},conflicts=0}){
 const skippedFiles=new Set(skipped.map(s=>s.index));
 const groups=new Map();
 for(const s of skipped){
  const key=s.label+"\u0000"+s.reason;
  if(!groups.has(key))groups.set(key,{label:s.label,reason:s.reason,files:new Set()});
  groups.get(key).files.add(s.index);
 }
 const wars=plan.insert.length+plan.extend.length;
 const missedSum=plan.missed.reduce((n,m)=>n+m.missed_count,0);
 const kinds={};for(const f of plan.facts||[])kinds[f.kind]=(kinds[f.kind]||0)+1;
 const kindText=Object.entries(kinds).map(([k,n])=>nf(n)+" "+(KIND_LABEL[k]||k)).join(", ");
 const lines=["Auf einen Blick",
  "Dateien: "+fileCount+" · ausgewertet "+Math.max(0,fileCount-skippedFiles.size-duplicates)+" · nicht übernommen "+skippedFiles.size+
   (duplicates?" · Duplikate "+duplicates:"")];
 const store=[];
 if(wars)store.push(nf(wars)+" Kriege");
 if(plan.attacks.length)store.push(nf(plan.attacks.length)+" eigene Angriffe");
 if(plan.missed.length)store.push(nf(plan.missed.length)+" Missed-Einträge (Summe "+nf(missedSum)+")");
 if(plan.review&&(plan.review.added||plan.review.enriched))
  store.push(nf(plan.review.added)+" neue und "+nf(plan.review.enriched)+" ergänzbare Zusatzbelege");
 lines.push(store.length?"Zum Speichern vorgesehen: "+store.join(" · "):"Zum Speichern vorgesehen: nichts Neues");
 if(kindText)lines.push("Belege in der Auswahl: "+kindText);
 for(const g of groups.values())lines.push("Nicht übernommen · "+g.label+" ("+g.files.size+(g.files.size===1?" Datei":" Dateien")+"): "+g.reason);
 const left=[];
 if(parsed.unmatchedMissed)left.push(nf(parsed.unmatchedMissed)+" Missed-Einträge ohne passenden Attack-Log-Krieg");
 if(parsed.ignoredRecentWars)left.push(parsed.ignoredRecentWars+" laufende oder sehr neue Kriege");
 if(conflicts)left.push(conflicts+" Konflikte");
 if(left.length)lines.push("Ausgelassen: "+left.join(" · "));
 lines.push("Nicht Übernommenes bleibt unbekannt und wird nie als 0 gewertet.");
 return lines.join("\n");
}

// Reads what the commit stored (tenant-bound, read-only) and compares it with what the user confirmed.
// Never throws: "mismatch" and "unreadable" are results, because the atomic commit has already happened.
export async function verifyStoredImport(sb,clanId,clanTag,plan){
 const wars=[...plan.insert,...plan.extend];
 const keys=[...new Set(wars.map(w=>w.war_key))];
 const checked={wars:wars.length,attacks:plan.attacks.length,missed:plan.missed.length,evidence:(plan.facts||[]).length};
 const problems=[];
 try{
  const read=async(table,fields,orders)=>{
   const rows=[];
   for(let i=0;i<keys.length;i+=40){
    for(let offset=0;offset<10000;offset+=500){
     let q=sb.from(table).select(fields).eq("clan_id",clanId).in("war_key",keys.slice(i,i+40));
     for(const o of orders)q=q.order(o);
     const {data,error}=await q.range(offset,offset+499);
     if(error)throw error;
     rows.push(...(data||[]));
     if(!data||data.length<500)break;
     if(offset+500>=10000)throw Error("too large");
    }
   }
   return rows;
  };
  const [dbWars,dbAttacks,dbMissed]=keys.length?await Promise.all([
   read("cwl_stat_wars","war_key,war_type,team_size,opponent_tag",["war_key"]),
   read("cwl_stat_attacks","war_key,attacker_tag,defender_tag,stars,destruction",["war_key","attacker_tag","attack_order"]),
   read("cwl_stat_missed","war_key,player_tag,missed_count",["war_key","player_tag"])
  ]):[[],[],[]];
  const stored=new Map(dbWars.map(w=>[w.war_key,w]));
  let bad=wars.filter(w=>{const d=stored.get(w.war_key);
   return !d||d.war_type!==w.war_type||Number(d.team_size)!==Number(w.team_size)||normalizeTag(d.opponent_tag)!==normalizeTag(w.opponent_tag)}).length;
  if(bad)problems.push(bad+" Kriege fehlen oder weichen ab");
  const sig=a=>a.war_key+"|"+attackSignature({...a,destruction:Math.round(Number(a.destruction))});
  const have=new Map();
  for(const a of dbAttacks)have.set(sig(a),(have.get(sig(a))||0)+1);
  bad=0;
  for(const a of plan.attacks){const k=sig(a),n=have.get(k)||0;if(n<=0)bad++;else have.set(k,n-1)}
  if(bad)problems.push(bad+" eigene Angriffe fehlen oder weichen ab");
  const missed=new Map(dbMissed.map(m=>[m.war_key+"|"+normalizeTag(m.player_tag),Number(m.missed_count)]));
  bad=plan.missed.filter(m=>missed.get(m.war_key+"|"+normalizeTag(m.player_tag))!==Number(m.missed_count)).length;
  if(bad)problems.push(bad+" Missed-Einträge fehlen oder weichen ab");
  if(plan.review&&checked.evidence){
   // The server's own preview must now see everything as identical: nothing left to add, nothing to enrich, no conflict.
   const r=await previewClashPerkEvidence(sb,clanId,clanTag,plan);
   if(r.added||r.enriched||r.conflicts||r.identical!==checked.evidence)
    problems.push((r.added+r.enriched+r.conflicts)+" Belege sind nicht wie bestätigt gespeichert");
  }
 }catch{return {status:"unreadable",checked,problems:[]}}
 return {status:problems.length?"mismatch":"verified",checked,problems};
}
export function verificationText(v){
 if(v.status==="verified"){
  const c=v.checked,parts=[];
  if(c.wars)parts.push(nf(c.wars)+" Kriege");
  if(c.attacks)parts.push(nf(c.attacks)+" Angriffe");
  if(c.missed)parts.push(nf(c.missed)+" Missed-Einträge");
  if(c.evidence)parts.push(nf(c.evidence)+" Belege");
  return "Gespeichert und geprüft: "+(parts.join(", ")||"keine Änderungen")+" wurden aus der Datenbank zurückgelesen und stimmen mit den bestätigten Daten überein.";
 }
 if(v.status==="mismatch")return "Gespeichert, aber die Rückprüfung weicht ab: "+v.problems.join("; ")+
  ". Bitte den Import mit denselben Dateien erneut öffnen, die Vorschau zeigt, was abweicht.";
 return "Gespeichert. Die Rückprüfung konnte nicht gelesen werden (Verbindung oder Rechte). Das Ergebnis ist nicht bestätigt, bitte die Statistik neu laden.";
}

// Players known to this clan from its own stored statistics (tenant-bound reads, RLS applies): every own attacker and
// every missed player, i.e. also former members. Independent of whether the statistics view has finished loading.
// A failed read returns what was read so far; fewer known players only ever means fewer rows are taken over.
export async function readKnownPlayerTags(sb,clanId){
 const tags=new Set();
 for(const [table,column,orders] of [["cwl_stat_attacks","attacker_tag",["war_key","attacker_tag","attack_order"]],["cwl_stat_missed","player_tag",["war_key","player_tag"]]]){
  try{
   for(let offset=0;offset<20000;offset+=1000){
    let q=sb.from(table).select(column).eq("clan_id",clanId);
    for(const o of orders)q=q.order(o);
    const {data,error}=await q.range(offset,offset+999);
    if(error)break;
    for(const row of data||[])if(row?.[column])tags.add(row[column]);
    if(!data||data.length<1000)break;
   }
  }catch{/* fail closed: fewer known players */}
 }
 return tags;
}

// Original ClashPerk XLSX -> verified, tenant-scoped CW/CWL statistics.
// No remote spreadsheet libraries, external downloads, eval, macros or formula execution.
// Chromium/Firefox/Safari 16.4+: native DecompressionStream("deflate-raw").
const validTag=value=>/^#[0289PYLQGRJCUV]{3,15}$/.test(String(value||"").trim().toUpperCase());
const tag=value=>String(value||"").trim().toUpperCase();
const ownWarType=value=>{
 const x=String(value||"").trim().toLowerCase();
 return x==="cwl"?"cwl":x==="regular"||x==="normal"?"normal":null;
};
const integer=(value,min,max)=>value!=null&&value!==""&&Number.isInteger(Number(value))&&Number(value)>=min&&Number(value)<=max;
const dateFromSerial=value=>{
 const n=Number(value);
 if(!Number.isFinite(n)||n<35000||n>100000)throw Error("Ungültiges ClashPerk-Kriegsdatum.");
 return new Date(Date.UTC(1899,11,30)+Math.round(n*86400000)).toISOString();
};
const localElements=(element,name)=>Array.from(element.getElementsByTagNameNS("*",name));
const single=(element,name)=>localElements(element,name)[0]||null;
const xmlDoc=raw=>{
 if(/<!DOCTYPE|<!ENTITY/i.test(raw))throw Error("Unsichere Excel-XML-Struktur.");
 const doc=new DOMParser().parseFromString(raw,"application/xml");
 if(localElements(doc,"parsererror").length||doc.documentElement.localName==="parsererror")
  throw Error("Fehlerhafte Excel-XML-Struktur.");
 return doc;
};
const read16=(dv,i)=>dv.getUint16(i,true),read32=(dv,i)=>dv.getUint32(i,true);

export async function readClashPerkXlsx(file){
 if(!file||!(/\.xlsx$/i).test(file.name||"")||file.size>7500000||file.size<100)
  throw Error("Bitte eine originale ClashPerk-XLSX-Datei (maximal 7,5 MB) auswählen.");
 if(typeof DecompressionStream==="undefined")
  throw Error("Der Browser unterstützt Excel-Entpacken nicht. Bitte aktualisieren.");
 const bytes=new Uint8Array(await file.arrayBuffer());
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let eocd=-1;
 for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--){
  if(read32(dv,p)===0x06054b50){eocd=p;break}
 }
 if(eocd<0)throw Error("Excel-ZIP-Struktur nicht lesbar.");
 const count=read16(dv,eocd+10),cdSize=read32(dv,eocd+12),cdOffset=read32(dv,eocd+16);
 if(!count||count>120||count===65535||cdOffset+cdSize>bytes.length)
  throw Error("Excel-Datei ist zu groß oder beschädigt.");
 const decoder=new TextDecoder("utf-8",{fatal:true});
 const entries=new Map(),zipDays=[];let cursor=cdOffset,totalInflated=0;
 for(let i=0;i<count;i++){
  if(cursor+46>bytes.length||read32(dv,cursor)!==0x02014b50)
   throw Error("Beschädigtes Excel-Dateiverzeichnis.");
  const flags=read16(dv,cursor+8),method=read16(dv,cursor+10);
  const compressed=read32(dv,cursor+20),expanded=read32(dv,cursor+24);
  const nameLength=read16(dv,cursor+28),extra=read16(dv,cursor+30),comment=read16(dv,cursor+32);
  const offset=read32(dv,cursor+42);
  if(!nameLength||cursor+46+nameLength+extra+comment>bytes.length||
     flags&1||![0,8].includes(method)||expanded>18000000||compressed>7500000)
    throw Error("Excel-Datei enthält nicht unterstützte ZIP-Daten.");
  const name=decoder.decode(bytes.subarray(cursor+46,cursor+46+nameLength));
  if(name.includes("..")||name.startsWith("/")||name.includes("\\")||entries.has(name))
    throw Error("Unsichere Excel-Dateistruktur.");
  totalInflated+=expanded;
  if(totalInflated>58000000)throw Error("Excel-Datei ist entpackt zu groß.");
  if(/(?:^|\/)(?:vbaProject\.bin|externalLinks|connections\.xml|embeddings|activeX|macrosheets)(?:\/|$)/i.test(name))
    throw Error("Excel-Datei enthält externe oder aktive Inhalte.");
  // MS-DOS date of the entry as written by the exporting program. Year 1980 (=0) means "no date written".
  const dosDate=read16(dv,cursor+14),dosTime=read16(dv,cursor+12),year=1980+(dosDate>>9),month=(dosDate>>5)&15,dayOfMonth=dosDate&31;
  if(year>=2020&&month>=1&&month<=12&&dayOfMonth>=1&&dayOfMonth<=31&&(dosTime>>11)<24)
   zipDays.push(year+"-"+String(month).padStart(2,"0")+"-"+String(dayOfMonth).padStart(2,"0"));
  entries.set(name,{compressed,expanded,offset,method});
  cursor+=46+nameLength+extra+comment;
 }
 const get=async(name,required=true)=>{
  const ent=entries.get(name);
  if(!ent){if(required)throw Error("Fehlender Excel-Bestandteil: "+name);return null}
  const p=ent.offset;
  if(p+30>bytes.length||read32(dv,p)!==0x04034b50)
   throw Error("Excel-Datei enthält einen beschädigten ZIP-Eintrag.");
  // The central directory is not proof that the local entry points to the
  // same file. Reject mismatched paths/methods rather than parsing substituted
  // worksheet bytes as a verified ClashPerk export.
  const localNameLength=read16(dv,p+26),localExtraLength=read16(dv,p+28);
  const start=p+30+localNameLength+localExtraLength;
  if(!localNameLength||start>cdOffset||read16(dv,p+8)!==ent.method||
     read16(dv,p+6)&1||
     decoder.decode(bytes.subarray(p+30,p+30+localNameLength))!==name)
   throw Error("Excel-ZIP-Eintrag stimmt nicht mit dem Verzeichnis überein.");
  if(start+ent.compressed>cdOffset)throw Error("ZIP-Eintrag abgeschnitten.");
  const payload=bytes.subarray(start,start+ent.compressed);
  let result;
  if(ent.method===0)result=payload;
  else{
   const stream=new Blob([payload]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
   const reader=stream.getReader(),pieces=[];let total=0;
   try{
    while(true){
     const {done,value}=await reader.read();
     if(done)break;
     total+=value.length;
     if(total>18000000||total>ent.expanded){await reader.cancel();throw Error("Excel-ZIP-Limit überschritten.")}
     pieces.push(value);
    }
   }finally{reader.releaseLock()}
   result=new Uint8Array(total);let i=0;
   for(const piece of pieces){result.set(piece,i);i+=piece.length}
  }
  if(result.length!==ent.expanded)throw Error("Excel-ZIP-Eintrag hat eine ungültige Größe.");
  return decoder.decode(result);
 };
 if(/macroEnabled|vbaProject|activeX/i.test(await get("[Content_Types].xml",false)||""))
  throw Error("Aktive Excel-Inhalte sind nicht erlaubt.");
 const workbook=xmlDoc(await get("xl/workbook.xml"));
 if(localElements(workbook,"workbookPr").some(e=>["1","true"].includes(e.getAttribute("date1904"))))
  throw Error("Excel-Datei verwendet ein nicht unterstütztes Datumsformat.");
 const relationships=xmlDoc(await get("xl/_rels/workbook.xml.rels"));
 if(localElements(relationships,"Relationship").some(r=>r.getAttribute("TargetMode")==="External"))
  throw Error("Externe Excel-Verweise sind nicht erlaubt.");
 const rels=new Map(localElements(relationships,"Relationship").map(e=>[
  e.getAttribute("Id"),{target:e.getAttribute("Target"),external:e.getAttribute("TargetMode")==="External"}
 ]));
 const sharedRaw=await get("xl/sharedStrings.xml",false);
 const strings=sharedRaw?localElements(xmlDoc(sharedRaw),"si").map(si=>
  localElements(si,"t").map(t=>t.textContent||"").join("")):[];
 if(strings.length>150000)throw Error("Excel enthält zu viele Textwerte.");
 const sheets=[],targets=new Set();
 if(localElements(workbook,"sheet").length>16)throw Error("Zu viele Excel-Blätter.");
 let cells=0;
 for(const e of localElements(workbook,"sheet")){
  const name=e.getAttribute("name")||"";
  const ref=Array.from(e.attributes).find(a=>a.localName==="id")?.value;
  const relation=rels.get(ref);
  if(!relation||relation.external||!relation.target)
   throw Error("Ungültiger Excel-Tabellenverweis.");
  const dest=relation.target.startsWith("/")?
    relation.target.slice(1):"xl/"+relation.target.replace(/^\.\//,"");
  if(!/^xl\/worksheets\/sheet\d+\.xml$/.test(dest))
   throw Error("Unsicherer Excel-Tabellenpfad.");
  if(targets.has(dest))throw Error("Doppelter Tabellenverweis.");
  targets.add(dest);
  const doc=xmlDoc(await get(dest));
  if(single(doc,"hyperlink")||single(doc,"f"))throw Error("Excel-Formeln und Links sind nicht erlaubt.");
  const rows=[];
  for(const row of localElements(doc,"row")){
   if(rows.length>16000)throw Error("Zu viele Excel-Zeilen.");
   const data=[];
   for(const c of localElements(row,"c")){
    if(single(c,"f"))throw Error("Excel-Formeln in den Exportdaten werden nicht akzeptiert.");
    const ref=c.getAttribute("r")||"";
    const letters=/^([A-Z]{1,2})\d+$/.exec(ref);
    if(!letters)throw Error("Fehlerhafte Excel-Zellenadresse.");
    let col=0;for(const char of letters[1])col=col*26+char.charCodeAt(0)-64;
    if(++cells>350000||col>160||Object.hasOwn(data,col-1))throw Error("Zu viele oder doppelte Excel-Zellen.");
    const kind=c.getAttribute("t"),v=single(c,"v");
    if(kind&&!["inlineStr","s","str","e","n"].includes(kind))throw Error("Unbekannter Zelltyp.");
    let value=null;
    if(kind==="inlineStr")value=localElements(c,"t").map(n=>n.textContent||"").join("");
    else if(kind==="s"){
     if(!/^\d+$/.test(v?.textContent))throw Error("Excel-Textindex ungültig.");
     const idx=Number(v?.textContent);
     if(!Number.isInteger(idx)||idx<0||idx>=strings.length)throw Error("Excel-Textindex ungültig.");
     value=strings[idx];
    }else if(kind==="str")value=v?.textContent??null;
    else if(kind==="e")throw Error("Excel-Zelle enthält einen Fehler.");
    else if(v?.textContent!==null&&v?.textContent!==undefined&&v.textContent!==""){
     if(!v.textContent.trim())throw Error("Leere Zahl in Excel.");
     const n=Number(v.textContent);
     if(!Number.isFinite(n))throw Error("Excel-Zahlenformat ungültig.");
     value=n;
    }
    if(typeof value==="string"&&value.length>500)throw Error("Excel-Text ist zu lang.");
    data[col-1]=value;
   }
   if(data.some(v=>v!==null&&v!==undefined&&v!==""))rows.push(data);
  }
  if(rows.length)sheets.push({name,rows});
 }
 if(!sheets.length)throw Error("Excel-Datei enthält keine Exporttabellen.");
 // Export date proof: only if EVERY entry carries the same plausible day (or two adjacent days around midnight).
 const days=[...new Set(zipDays)].sort(),spread=days.length?(Date.parse(days.at(-1))-Date.parse(days[0]))/86400000:NaN;
 Object.defineProperty(sheets,"exportedAt",{value:zipDays.length===count&&spread<=1?days.at(-1):null,enumerable:false});
 return sheets;
}

const ATTACK_HEADERS=["Tag","Name","Position","Town Hall","War ID","Attack Order",
 "Attacker Tag","Defender Tag","Stars","New Stars","Destruction","Defender Tag",
 "Defender Name","Defender Position","Defender TH","Attacker Home Clan","Clan Tag",
 "Clan Name","Clan League/Level","Enemy Clan Tag","Enemy Clan Name",
 "Enemy Clan League/Level","War Start Time","Team Size","War Type"];
const MISSED_HEADERS=["Name","Tag","Clan","Enemy Clan","War ID","Ended","War Type","Team Size","Missed"];
const sameHeaders=(raw,expected)=>raw.length===expected.length&&expected.every((n,i)=>raw[i]===n);
const keyFor=id=>"cp:"+id;
const string=value=>String(value||"").trim().slice(0,80);
const normalizedName=value=>string(value).toLowerCase();
const DAY_MS=86400000;
const isMissedSheet=head=>sameHeaders(head,MISSED_HEADERS);

function missedRecord(r){
 const id=r[4],type=ownWarType(r[6]),playerTag=tag(r[1]);
 const count=r[8],size=r[7];
 if(r.slice(9).some(v=>v!=null)||!integer(id,1,999999999999999)||!type||!validTag(playerTag)||
    !integer(size,1,50)||!integer(count,1,type==="cwl"?1:2)||
    !string(r[2])||!string(r[3]))
  throw Error("Ungültiger ClashPerk-Missed-Eintrag.");
 return {war_key:keyFor(Number(id)),war_type:type,team_size:Number(size),
  player_tag:playerTag,player_name:string(r[0]),missed_count:Number(count),
  clan_name:normalizedName(r[2]),opponent_name:normalizedName(r[3]),ended_at:dateFromSerial(r[5])};
}

function matchingMissedWar(m,war){
 const delta=Date.parse(m.ended_at)-Date.parse(war.started_at);
 return war.war_type===m.war_type&&Number(war.team_size)===m.team_size&&
  m.opponent_name===normalizedName(war.opponent_name)&&delta>0&&delta<=5*DAY_MS;
}

export async function inspectClashPerkFiles(files,{onFile=()=>{}}={}){
 const sheets=[],reports=[],books=[],seen=new Map();
 let count=0;
 for(const [index,file] of Array.from(files).entries()){
  onFile(index);
  const workbook=await readClashPerkXlsx(file);
  count+=workbook.reduce((sum,s)=>sum+s.rows.reduce((n,r)=>n+r.length,0),0);
  if(count>750000)throw Error("Zu viele Excel-Zellen. Bitte weniger Dateien wählen.");
  const relevant=workbook.filter(({rows:[head]})=>sameHeaders(head,ATTACK_HEADERS)||isMissedSheet(head));
  if(workbook.some(s=>s.rows[0][4]==="War ID"&&!relevant.includes(s)))throw Error("Unbekanntes Kriegsformat.");
  const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",
   new TextEncoder().encode(JSON.stringify(workbook)))),
   byte=>byte.toString(16).padStart(2,"0")).join("");
  const duplicateOf=seen.get(fingerprint);
  if(duplicateOf===undefined){
   seen.set(fingerprint,index);
   sheets.push(...workbook);
   books.push({index,workbook});
  }
  const kinds=new Set(),clans=new Set(),warKeys=new Set(),dates=[];
  let hasAttacks=false,hasMissed=false;
  for(const {rows:[head,...rows]} of relevant){
   const attack=sameHeaders(head,ATTACK_HEADERS);
   hasAttacks||=attack;
   hasMissed||=!attack;
   for(const row of rows){
    const type=ownWarType(row[attack?24:6]);
    if(type)kinds.add(type);
    clans.add(string(row[attack?17:2]));
    if(integer(row[4],1,999999999999999))warKeys.add(keyFor(Number(row[4])));
    dates.push(dateFromSerial(row[attack?22:5]));
   }
  }
  dates.sort();
  reports.push({name:file.name,duplicateOf,kinds:[...kinds],clans:[...clans].filter(Boolean),
   hasAttacks,hasMissed,wars:warKeys.size,from:dates[0],to:dates.at(-1),
   exportedAt:workbook.exportedAt??null,
   fileDate:Number.isFinite(file.lastModified)&&file.lastModified>0?new Date(file.lastModified).toISOString().slice(0,10):null});
 }
 return {sheets,reports,books};
}

export function parseClashPerkSheets(sheets,expectedClanTag,{now=Date.now(),existingWars=[]}={}){
 if(!validTag(tag(expectedClanTag)))throw Error("Kein gültiger Clash-Clan ausgewählt.");
 const wars=new Map(),events=new Map(),missedInput=[],clanNames=new Set(),warnings=[];
 const recentWarIds=new Set(),clanByWar=new Map(),endByWar=new Map();
 let rawEvents=0,aggregateSheets=0;
 for(const sheet of sheets){
  const rows=sheet?.rows||[],head=rows[0]||[];
  if(sameHeaders(head,ATTACK_HEADERS)){
   const sheetTag=/#([0289PYLQGRJCUV]{3,15})\)/.exec(sheet.name||"")?.[0]||null;
   if(sheetTag&&tag(sheetTag.slice(0,-1))!==tag(expectedClanTag))
    throw Error("Der Excel-Export gehört zu einem anderen Clan.");
   for(const r of rows.slice(1)){
    if(!r.length)continue;
    const clanTag=tag(r[16]),opponentTag=tag(r[19]);
    const type=ownWarType(r[24]),warId=Number(r[4]),globalOrder=Number(r[5]);
    const attacker=tag(r[6]),defender=tag(r[7]);
    const team=Number(r[23]),home=Number(r[15]),stars=Number(r[8]),dest=Number(r[10]);
    if(clanTag!==tag(expectedClanTag)||!validTag(opponentTag)||!validTag(attacker)||
       r.slice(25).some(v=>v!=null)||!validTag(defender)||attacker===defender||opponentTag===clanTag||
       tag(r[0])!==attacker||tag(r[11])!==defender||
       (r[2]!=null&&!integer(r[2],1,team))||(r[13]!=null&&!integer(r[13],1,team))||
       (r[9]!=null&&!integer(r[9],0,stars))||!type||!integer(r[4],1,999999999999999)||
       !integer(r[5],1,200)||!integer(r[23],1,50)||
       !integer(r[15],0,1)||!integer(r[8],0,3)||
       r[10]==null||r[10]===""||!Number.isFinite(dest)||dest<0||dest>100||
       (r[3]!=null&&!integer(r[3],3,30))||
       (r[14]!=null&&!integer(r[14],3,30)))
      throw Error("ClashPerk-Angriffszeile ist beschädigt oder gehört zum falschen Clan.");
    const date=dateFromSerial(r[22]),id=keyFor(warId);
    const known=wars.get(id);
    const war={war_key:id,war_type:type,started_at:date,team_size:team,
      opponent_tag:opponentTag,opponent_name:string(r[20]),
      source:"import",roster_tags:null,finalized:true,missed_log_complete:false};
    if(known){
     if(known.war_type!==type||known.started_at!==date||known.team_size!==team||
        known.opponent_tag!==opponentTag)
      throw Error("Widersprüchliche ClashPerk-Kriegs-ID.");
    }else wars.set(id,war);
    const clanName=normalizedName(r[17]);
    clanNames.add(clanName);
    if(!clanByWar.get(id))clanByWar.set(id,clanName);
    const eventKey=id+"/"+globalOrder;
    const event={war_key:id,attacker_tag:attacker,attacker_name:string(r[1]),
      attacker_th:r[3]??null,defender_tag:defender,defender_name:string(r[12]),
      defender_th:r[14]??null,stars,destruction:Math.round(dest),
      position:r[2]??null,target:r[13]??null,gained:r[9]??null,
      home:home===1,globalOrder,reportedDestruction:dest,
      clanLeague:r[18]??null,opponentLeague:r[21]??null};
    const old=events.get(eventKey);
    if(old){
     if(old.attacker_tag!==event.attacker_tag||old.stars!==event.stars||
        old.reportedDestruction!==event.reportedDestruction||
        old.defender_tag!==event.defender_tag||old.home!==event.home)
      throw Error("ClashPerk enthält widersprüchliche doppelte Angriffe.");
     for(const field of ["position","target","gained","attacker_th","defender_th","clanLeague","opponentLeague"]){
      if(old[field]!=null&&event[field]!=null&&old[field]!==event[field])
       throw Error("ClashPerk enthält widersprüchliche doppelte Angriffe.");
      old[field]??=event[field];
     }
     old.attacker_name||=event.attacker_name;
     old.defender_name||=event.defender_name;
    }else events.set(eventKey,event);
    rawEvents++;
   }
  }else if(isMissedSheet(head)){
   for(const r of rows.slice(1)){
    missedInput.push(missedRecord(r));
   }
  }else if(head.includes("Wars Participated")&&head.includes("Total Stars")){
   aggregateSheets++;
  }else if(/^\d Missed Attacks$/.test(sheet.name||"")){
   // ClashPerk pivot summaries of the primary Missed Attacks sheet.
  }else{
   throw Error("Unbekanntes ClashPerk-Tabellenformat: "+String(sheet.name).slice(0,70));
  }
 }
 const uniqueMisses=new Map();
 for(const m of missedInput){
  const key=m.war_key+"/"+m.player_tag,prior=uniqueMisses.get(key);
  if(prior&&["missed_count","ended_at","war_type","team_size","clan_name","opponent_name"].some(k=>prior[k]!==m[k]))
   throw Error("Widersprüchliche Missed-Einträge.");
  uniqueMisses.set(key,m);
 }
 missedInput.splice(0,missedInput.length,...uniqueMisses.values());
 for(const m of missedInput){
  const war=wars.get(m.war_key);
  if(!war)continue;
  const priorEnd=endByWar.get(m.war_key);
  if(!matchingMissedWar(m,war)||!clanNames.has(m.clan_name)||
     (clanByWar.get(m.war_key)&&clanByWar.get(m.war_key)!==m.clan_name)||
     (priorEnd&&priorEnd!==m.ended_at))
   throw Error("Missed-Export gehört zu einem anderen Clan oder Krieg (Gegner, Größe oder Datum).");
  endByWar.set(m.war_key,m.ended_at);
 }
 for(const [id,war] of wars){
  const ended=endByWar.get(id);
  // Match the server's import window even when a recent export has misses.
  if((ended&&Date.parse(ended)>now)||Date.parse(war.started_at)>now-3*DAY_MS){
   recentWarIds.add(id);
   wars.delete(id);
  }
 }
 if(!wars.size){
  throw Error(recentWarIds.size?
   "Die ausgewählten Attack-Logs enthalten nur noch laufende oder sehr neue Kriege. Bitte nach deren Abschluss erneut exportieren.":
   "Bitte mindestens einen /export attack-log (Regular oder CWL) hochladen. War Stats allein reichen nicht.");
 }
 if(wars.size>4000||events.size>140000||missedInput.length>20000)
  throw Error("Zu viele Kriegsdaten in einem Import.");
 const own=new Map(),attacks=[];
 const usableEvents=[...events.values()].filter(e=>wars.has(e.war_key));
 for(const e of usableEvents){
  if(!e.home)continue; // Enemy attacks are not own clan player performances!
  const key=e.war_key+"/"+e.attacker_tag;
  if(!own.has(key))own.set(key,[]);
  own.get(key).push(e);
 }
 for(const items of own.values()){
  items.sort((a,b)=>a.globalOrder-b.globalOrder);
  const war=wars.get(items[0].war_key),limit=war.war_type==="cwl"?1:2;
  if(items.length>limit)throw Error("Mehr Angriffe als für einen Spieler im Krieg erlaubt.");
  items.forEach((e,i)=>attacks.push({
   war_key:e.war_key,attacker_tag:e.attacker_tag,attack_order:i+1,
   attacker_name:e.attacker_name,attacker_th:e.attacker_th,
   defender_tag:e.defender_tag,defender_name:e.defender_name,
   defender_th:e.defender_th,stars:e.stars,destruction:e.destruction
  }));
 }
 const missedMap=new Map(),priorMissed=[];
 const previous=new Map(existingWars.filter(w=>w.source==="import"&&w.finalized).map(w=>[w.war_key,w]));
 let unmatchedMissed=0;
 for(const m of missedInput){
  const war=wars.get(m.war_key);
  if(!war){
   if(recentWarIds.has(m.war_key))continue;
   const prior=previous.get(m.war_key);
   if(prior&&clanNames.has(m.clan_name)&&matchingMissedWar(m,prior))priorMissed.push(m);
   else unmatchedMissed++;
   continue;
  }
  const key=m.war_key+"/"+m.player_tag;
  const prior=missedMap.get(key);
  if(prior&&prior.missed_count!==m.missed_count)
   throw Error("Widersprüchliche Missed-Einträge.");
  if(!prior)missedMap.set(key,m);
 }
 const byWar=new Map();
 for(const w of wars.values())byWar.set(w.war_key,new Map());
 for(const a of attacks){
  const slots=byWar.get(a.war_key);
  slots.set(a.attacker_tag,(slots.get(a.attacker_tag)||0)+1);
 }
 for(const m of missedMap.values()){
  const slots=byWar.get(m.war_key);
  slots.set(m.player_tag,(slots.get(m.player_tag)||0)+m.missed_count);
 }
 let completeWars=0,missingWars=0;
 for(const w of wars.values()){
  const slots=byWar.get(w.war_key),capacity=w.war_type==="cwl"?1:2;
  for(const count of slots.values())if(count>capacity)
   throw Error("Angriffe und Missed-Einträge widersprechen sich.");
  const complete=slots.size===w.team_size&&
   [...slots.values()].every(count=>count===capacity);
  if(complete){
   w.missed_log_complete=true;
   w.roster_tags=[...slots.keys()];
   completeWars++;
  }else missingWars++;
 }
 if(recentWarIds.size)warnings.push(recentWarIds.size+
  " noch laufende oder sehr neue Kriege wurden ausgelassen; alte Kriege bleiben importierbar.");
 if(aggregateSheets)warnings.push(aggregateSheets+" zusammengefasste War-Stats-Tabellen wurden nicht doppelt gezählt.");
 if(unmatchedMissed)warnings.push(unmatchedMissed+" Missed-Einträge ohne zugehörigen Attack-Log-Krieg wurden ausgelassen.");
 if(missingWars)warnings.push(missingWars+" Kriege ohne vollständigen Angriffsnachweis: fehlende Angriffe bleiben unbekannt.");
 const missed=[...missedMap.values()].map(({war_key,player_tag,player_name,missed_count})=>({
  war_key,player_tag,player_name,missed_count
 }));
 const arr=[...wars.values()].sort((a,b)=>a.started_at.localeCompare(b.started_at));
 return {wars:arr,attacks,missed,events:usableEvents,sourceAttacks:rawEvents,duplicates:rawEvents-events.size,
  enemyAttacks:usableEvents.filter(e=>!e.home).length,
  completeWars,missingWars,unmatchedMissed,priorMissed,ignoredRecentWars:recentWarIds.size,warnings};
}

// A /export missed workbook can also be uploaded *after* its attack logs.
// Its clan is only a display name, not a verified clan tag: never create a
// war from this file, and only match exact ClashPerk War IDs against this
// tenant's already imported wars, with independent identity checks.
export function hasClashPerkAttackSheets(sheets){
 return sheets.some(sheet=>sameHeaders(sheet?.rows?.[0]||[],ATTACK_HEADERS));
}
export function parseClashPerkMissedOnly(sheets,expectedClanTag,existingWars=[]){
 if(!validTag(tag(expectedClanTag)))throw Error("Kein gültiger Clash-Clan ausgewählt.");
 const old=new Map(existingWars.filter(w=>w.source==="import"&&
  /^cp:[0-9]+$/.test(String(w.war_key||""))).map(w=>[w.war_key,w]));
 const matched=new Map(),missedMap=new Map(),endedMap=new Map();
 let skipped=0,missedSheets=0;
 for(const sheet of sheets){
  const head=sheet?.rows?.[0]||[];
  if(isMissedSheet(head)){
   missedSheets++;
   for(const r of sheet.rows.slice(1)){
    if(!r.length)continue;
    const m=missedRecord(r);
    const {war_key:warKey,player_tag:playerTag,missed_count:count,ended_at:ended}=m;
    const war=old.get(warKey);
    if(!war){skipped++;continue}
    if(!matchingMissedWar(m,war))
      throw Error("Missed-Datei und gespeicherter Krieg widersprechen sich (Kriegs-ID, Gegner, Größe oder Datum). Nichts wurde gespeichert.");
    const priorEnd=endedMap.get(warKey);
    if(priorEnd&&priorEnd!==ended)
      throw Error("ClashPerk-Missed-Datei enthält widersprüchliche Kriegsdaten.");
    endedMap.set(warKey,ended);
    const key=warKey+"/"+playerTag,previous=missedMap.get(key);
    if(previous&&previous.missed_count!==count)
      throw Error("ClashPerk-Missed-Datei enthält widersprüchliche doppelte Einträge.");
    if(!previous)missedMap.set(key,{
      war_key:warKey,player_tag:playerTag,player_name:string(r[0]),missed_count:count
    });
    matched.set(warKey,war);
   }
  }else if(/^\d Missed Attacks$/.test(sheet.name||"")){
   // Summary pivots are not individual missed events.
  }else{
   throw Error("Diese Datei ist kein eigenständiger ClashPerk-Missed-Export. Bitte den Attack-Log separat importieren.");
  }
 }
 if(!missedSheets)throw Error("Kein ClashPerk-Tabellenblatt „Missed Attacks“ gefunden.");
 if(!matched.size)throw Error(
  "Kein passender Krieg vorhanden. Bitte zuerst die Attack-Logs desselben Clans importieren; verpasste Angriffe allein erzeugen keine Kriege.");
 const wars=[...matched.values()].sort((a,b)=>a.started_at.localeCompare(b.started_at));
 const missed=[...missedMap.values()];
 const warnings=skipped?[skipped+
  " Missed-Zeilen ohne passenden bereits gespeicherten ClashPerk-Krieg wurden übersprungen."]:[];
 return {wars,attacks:[],missed,sourceAttacks:0,duplicates:0,
  enemyAttacks:0,completeWars:0,missingWars:0,unmatchedMissed:skipped,
  ignoredRecentWars:0,warnings,missedOnly:true};
}

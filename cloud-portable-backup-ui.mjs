// #178 – Owner-only CLOUD FILE backup / guarded pristine replacement restore.
// Exactly two primary user actions, under More -> Backup & Import.
// No privileged browser secrets, persistent backup copy or API provenance invention.
// All source/target/actor/CAS checks are independently repeated in Postgres.
import {
 PORTABLE_BACKUP_BYTE_LIMIT,
 exportWitnessedOwnerCloudSnapshot,
 verifyPortableCloudBackup,
 verifyWitnessedOwnerCloudBackup,
 assertOwnBackupOrigin,
 previewWitnessedPristineClanRestore,
 applyWitnessedPristineClanRestore,
 previewWitnessedMultiClanRestore,
 applyWitnessedMultiClanRestore
} from "./cloud-portable-backup-core.mjs";
const NEW_TARGET="__new__";

const TRANSLATIONS=Object.freeze({
 de:{
  title:"Vollständiges Cloud-Backup",summary:"Sichere deinen Plan samt Kriegsstatistiken, CWL-Archiven und Entscheidungen in einer JSON-Datei.",
  download:"Backup herunterladen",restore:"Backup wiederherstellen",
  scope:"Was sichern?",all:"Alle eigenen Clans",current:"Nur aktuellen Clan",
  disclaimer:"Enthält alle 17 Datenbereiche pro Clan. Passwörter und Zugriffsrechte werden nicht exportiert. Bitte bewahre die Datei sicher auf.",
  noOwner:"Nur Clanbesitzer können vollständige Cloud-Sicherungen herunterladen oder wiederherstellen.",
  noCloud:"Bitte melde dich zuerst bei einem Cloud-Clan an.",
  tooMany:"Es sind mehr als zehn eigene Clans vorhanden. Bitte „Nur aktuellen Clan“ wählen; Mehrclan-Restore unterstützt derzeit bis zu zehn Clans.",
  busy:"Die Sicherung wird geprüft …",
  exportBusy:"Alle Datenbereiche werden auf dem Server gesichert …",
  exported:"Backup erstellt und heruntergeladen. Bitte prüfe, ob die Datei wirklich gespeichert wurde.",
  readError:"Die ausgewählte Datei ist ungültig oder beschädigt.",
  fileInfo:"Ausgewählte Sicherung",fileClans:"Clans",fileRows:"gesicherte Datensätze",
  fileServer:"Serverbeleg geprüft in der Datei (auf dem Server erneut zu bestätigen)",
  fileMissingServer:"Kein originaler Serverbeleg – nur ansehen, niemals als vollständigen Cloud-Stand einspielen.",
  chooseTarget:"Neuer, leerer Zielclan",choose:"Zielclan auswählen",newTarget:"Neuen leeren Ersatzclan anlegen",
  noTarget:"Noch kein leerer Clan mit diesem Clash-Tag vorhanden.",
  sourceWarning:"Dein bisheriger Clan wird nie überschrieben. Die Sicherung kommt in einen neuen, leeren Clan mit demselben Clash-Tag, den du hier als Ziel anlegen kannst.",
  preview:"Wiederherstellung sicher prüfen",previewBusy:"Prüfe alle Zielclans, Besitzerrechte und den ursprünglichen Serverbeleg …",
  previewOk:"Die Daten können ausschließlich in die geprüften leeren Ersatzclans übertragen werden.",
  details:"Wird wiederhergestellt",played:"gesperrte CWL-Tage",archives:"Archiv-Einträge",
  apply:"Geprüfte Sicherung wiederherstellen",applyBusy:"Wiederherstellung läuft – bitte nicht wechseln oder schließen …",
  applyOk:"Vollständige Wiederherstellung abgeschlossen. Alle Datenbereiche wurden zusammen gespeichert. Du findest die Clans in der Clanauswahl.",
  mappingError:"Bitte jedem Clan einen anderen neuen, leeren Clan mit demselben Clash-Tag zuordnen.",
  failed:"Bestehende Daten wurden nicht verändert. Wiederherstellung nicht möglich: ",
  exportFailed:"Backup nicht erstellt: ",
  createTitle:"Ersatzclan anlegen?",createConfirm:"Anlegen und prüfen",
  createMessage:"Für die Wiederherstellung wird angelegt: {names}. Dein bisheriger Clan bleibt unverändert. Bis zur Wiederherstellung ist für den neuen Clan der automatische Mitgliederabgleich auf diesem Gerät aus.",
  replacementSuffix:" (Ersatz)",
  confirmTitle:"Alle Clan-Daten wiederherstellen?",
  confirmMessage:"Die ausgewählte Datei wird in die neu angelegten und als leer geprüften Ersatzclans eingespielt. Aktive oder bereits benutzte Clans werden nicht überschrieben. Alle 17 Datenbereiche pro Clan werden in einer Transaktion wiederhergestellt.",
  confirmText:"Weiter zur Bestätigung",
  typeTitle:"Wiederherstellung bestätigen",
  typeMessage:'Gib zur Bestätigung exakt „WIEDERHERSTELLEN“ ein. Das betrifft alle ausgewählten Ersatzclans.',
  typeLabel:"Bestätigungswort",typeWord:"WIEDERHERSTELLEN",
  typeButton:"Jetzt vollständig wiederherstellen",
  cancelled:"Abgebrochen. Keine Daten geändert.",
  contextChanged:"Die Anmeldung oder der Clan hat sich verändert. Bitte die Sicherung erneut prüfen.",
  fileTooLarge:"Datei zu groß oder leer. Maximal 128 MB JSON sind erlaubt.",
  invalidCount:"Die Datei enthält mehr als zehn Clans. Eine gemeinsame atomare Wiederherstellung ist für maximal zehn Clans freigegeben.",
  helpTitle:"So funktioniert die vollständige Sicherung",
  helpText:"„Backup herunterladen“ speichert alle 17 erlaubten Datenbereiche mit einem überprüfbaren Serverbeleg. „Backup wiederherstellen“ prüft zuerst die Datei. Die Daten kommen in einen neuen, leeren Clan mit gleichem Clash-Tag, den du hier direkt anlegen kannst. Bestehende oder aktive CWL-Pläne werden niemals automatisch ersetzt.",
  helpFooter:"Wichtig: Ein rein lokaler JSON-Export ohne noch vorhandenen originalen Serverbeleg beweist nach vollständigem Serververlust nicht die Herkunft alter API-Angriffe. Für diesen Ausnahmefall muss ein aktuelles verschlüsseltes Betreiber-Datenbankbackup vorhanden sein. Auth-Konten und Berechtigungen werden nicht aus JSON neu angelegt."
 },
 en:{
  title:"Full Cloud backup",summary:"Save your plan, war statistics, CWL archives and decisions in one JSON file.",
  download:"Download backup",restore:"Restore backup",
  scope:"What to include?",all:"All clans you own",current:"Current clan only",
  disclaimer:"Includes all 17 data areas per clan. Passwords and access permissions are not exported. Keep the file secure.",
  noOwner:"Only clan owners can download or restore full Cloud backups.",
  noCloud:"Please sign in to a Cloud clan first.",
  tooMany:"You own more than ten clans. Select Current clan only; a multi-clan restore currently supports up to ten clans.",
  busy:"Checking the backup …",
  exportBusy:"The server is collecting every data area …",
  exported:"Backup generated and downloaded. Please verify that the file was saved.",
  readError:"The selected file is invalid or damaged.",
  fileInfo:"Selected backup",fileClans:"Clans",fileRows:"saved records",
  fileServer:"Original server receipt is present (server will verify it again)",
  fileMissingServer:"No original server receipt – preview only, never restore as verified Cloud history.",
  chooseTarget:"New, unused destination clan",choose:"Select destination clan",newTarget:"Create a new empty replacement clan",
  noTarget:"No empty clan with this Clash tag yet.",
  sourceWarning:"Your original clan is never overwritten. The backup goes into a new, empty clan with the same Clash tag, which you can create here as the destination.",
  preview:"Check restore safely",previewBusy:"Checking destinations, owner permissions and original server receipt …",
  previewOk:"Data can only be restored to the verified empty replacement clans.",
  details:"Restore summary",played:"locked CWL days",archives:"archive records",
  apply:"Restore verified backup",applyBusy:"Restoring all data – do not switch clans or close the app …",
  applyOk:"Full restore completed. All data areas were stored atomically. You will find the clans in the clan selector.",
  mappingError:"Assign every source to a different, new, empty clan with the same Clash tag.",
  failed:"Existing data was not changed. Restore not possible: ",
  exportFailed:"Backup not created: ",
  createTitle:"Create replacement clan?",createConfirm:"Create and check",
  createMessage:"To restore, this will be created: {names}. Your original clan stays unchanged. Until the restore is done, automatic member sync is off for the new clan on this device.",
  replacementSuffix:" (replacement)",
  confirmTitle:"Restore all clan data?",
  confirmMessage:"The selected file will be restored to newly created, verified unused replacement clans. Active or previously used clans cannot be overwritten. All 17 data areas per clan are restored in one transaction.",
  confirmText:"Continue to confirmation",
  typeTitle:"Confirm restore",typeMessage:'Type exactly “RESTORE” to confirm for all selected replacement clans.',
  typeLabel:"Confirmation word",typeWord:"RESTORE",
  typeButton:"Restore all verified data now",
  cancelled:"Cancelled. No data changed.",
  contextChanged:"Your sign-in or selected clan changed. Please verify the backup again.",
  fileTooLarge:"File too large or empty. Maximum supported JSON file size is 128 MB.",
  invalidCount:"This backup has more than ten clans. Atomic multi-clan restoration is available for up to ten.",
  helpTitle:"How full backups work",
  helpText:"Download backup saves all 17 supported data areas with a verifiable server receipt. Restore backup checks the file first and shows each source clan; create or choose a new unused replacement clan with the same Clash tag. Existing or active CWL plans are never replaced automatically.",
  helpFooter:"Important: A standalone JSON file without its surviving original server receipt cannot prove historical API-attack provenance after total server loss. An operator-encrypted database backup is required for that case. User accounts and access roles are not recreated from JSON."
 }
});
export function portableBackupText(language="de"){return TRANSLATIONS[language==="en"?"en":"de"];}
export function portableFileSummary(file){
 if(!file||!Array.isArray(file.clans))throw Error("Invalid complete backup");
 const groups=file.clans.map(clan=>{
  const tables=clan.tables||{};
  const rows=Object.values(tables).reduce((n,items)=>n+(Array.isArray(items)?items.length:0),0);
  const archiveRows=(tables.cwl_group_archives?.length||0)+(tables.cwl_own_lineup_archives?.length||0);
  return {id:clan.source_clan_id,name:clan.name,tag:clan.clash_tag,rows,archiveRows};
 });
 return {groups,totalRows:groups.reduce((n,g)=>n+g.rows,0)};
}
export function portableRestoreMapping(file,selected,ownedClans){
 if(!file?.clans?.length||!Array.isArray(ownedClans))throw Error("Missing valid source/targets");
 const ownedById=new Map(ownedClans.map(c=>[c.id,c]));
 const used=new Set();
 const mapping=Object.create(null);
 for(const source of file.clans){
  const targetId=selected[source.source_clan_id],target=ownedById.get(targetId);
  if(!target||target.id===source.source_clan_id||target.clash_tag!==source.clash_tag||used.has(targetId))
   throw Error("Choose distinct owned new clans with matching Clash tags");
  used.add(targetId);mapping[source.source_clan_id]=targetId;
 }
 return mapping;
}

const create=(tag,className,text)=>{
 const el=document.createElement(tag);
 if(className)el.className=className;
 if(text!==undefined)el.textContent=text;
 return el;
};
export function createCloudPortableBackupUI({
 sb,context,ensureSaved,loadProfile,toast,confirmAction,askAction,elements=null,
 ensureEmptyPlan=null,createReplacementClan=null,restoreFinished=null
}){
 // `elements` (id -> node): a second instance for the app shell works on its own nodes; the existing page keeps using document ids.
 const $=id=>elements?(elements[id]??null):document.getElementById(id);
 let file=null,selected=Object.create(null),previewState=null,busy=false,sequence=0;
 let language="de",originalFileName="",lastContext=null;
 const t=()=>portableBackupText(language);
 const ownerContext=()=>{
  const x=context();
  if(!x?.active||!x.userId||!x.clanId||!Array.isArray(x.ownerClanIds)||
     x.ownerClanIds.length===0||!x.role)
    throw Error(t().noOwner);
  return x;
 };
 const token=x=>[x.userId,x.clanId,x.epoch,x.role].join(":");
 const stable=(old,seq)=>{
  if(sequence!==seq||token(ownerContext())!==old)throw Error(t().contextChanged);
 };
 const owned=x=>x.clans.filter(c=>x.ownerClanIds.includes(c.id));
 const setText=(id,value)=>{const e=$(id);if(e)e.textContent=value;};
 const announce=(value,error=false)=>{
  const el=$("cloudPortableStatus");
  if(!el)return;
  el.textContent=value;
  el.dataset.state=error?"error":"status";
  if(busy&&!error&&value)el.dataset.cwlLoading="true";else delete el.dataset.cwlLoading;
 };
 const clearPreview=()=>{
  previewState=null;
  const details=$("cloudPortablePreviewResult");
  if(details){details.replaceChildren();details.hidden=true;}
  const apply=$("cloudPortableApply");
  if(apply)apply.hidden=true;
 };
 const reset=()=>{
  sequence++;file=null;selected=Object.create(null);originalFileName="";
  clearPreview();
  const info=$("cloudPortableFileInfo"),targets=$("cloudPortableTargets");
  if(info){info.replaceChildren();info.hidden=true;}
  if(targets){targets.replaceChildren();targets.hidden=true;}
  if($("cloudPortablePreview"))$("cloudPortablePreview").hidden=true;
  if($("cloudPortableFile"))$("cloudPortableFile").value="";
  announce("");
 };
 function render(){
  const root=$("cloudPortableBackupSection");if(!root)return;
  if(!busy)$("cloudPortableStatus")?.removeAttribute("data-cwl-loading");
  const x=context(),active=!!x?.active;
  root.hidden=!active;
  const local=$("localBackupActions");
  if(local)local.hidden=active;
  const localLast=$("localBackupLast");
  if(localLast)localLast.hidden=active;
  if(!active)return;
  const owner=!!x.ownerClanIds?.length&&!!x.userId;
  setText("cloudPortableTitle",t().title);
  setText("cloudPortableIntro",t().summary);
  setText("cloudPortableScopeLabel",t().scope);
  setText("cloudPortableScopeAll",t().all);
  setText("cloudPortableScopeCurrent",t().current);
  setText("cloudPortableDownload",t().download);
  setText("cloudPortableRestore",t().restore);
  setText("cloudPortableDisclaimer",t().disclaimer);
  setText("cloudPortablePreview",t().preview);
  setText("cloudPortableApply",t().apply);
  setText("cloudPortableLanguageLabel",language==="de"?"Sprache / Language":"Language / Sprache");
  const download=$("cloudPortableDownload"),restore=$("cloudPortableRestore");
  if(download)download.disabled=!owner||busy;
  if(restore)restore.disabled=!owner||busy;
  const scope=$("cloudPortableScope");
  if(scope)scope.disabled=!owner||busy;
  if($("cloudPortableLanguage"))$("cloudPortableLanguage").value=language;
  if(!owner)announce(t().noOwner,true);
  const signature=token(x);
  if(lastContext&&signature!==lastContext&&file)reset();
  lastContext=signature;
  if(file)renderFile();
 }
 function renderFile(){
  if(!file)return;
  const info=$("cloudPortableFileInfo"),targets=$("cloudPortableTargets");
  if(!info||!targets)return;
  info.replaceChildren();targets.replaceChildren();
  const summary=portableFileSummary(file);
  info.append(create("strong",null,t().fileInfo+": "+originalFileName));
  const date=new Date(file.created_at);
  info.append(create("p",null,
   (Number.isFinite(date.getTime())?date.toLocaleString(language==="de"?"de-AT":"en-GB"):"")+
   " · "+summary.groups.length+" "+t().fileClans+
   " · "+summary.totalRows+" "+t().fileRows));
  info.append(create("p",null,file.server_receipt?t().fileServer:t().fileMissingServer));
  info.append(create("p",null,t().sourceWarning));
  info.hidden=false;
  const x=context(),destinations=owned(x);
  summary.groups.forEach(source=>{
   const row=create("div","cloud-portable-target-row");
   const label=create("label",null,source.name+" · "+source.tag+
    " · "+source.rows+" "+t().fileRows+
    " · "+source.archiveRows+" "+t().archives);
   const select=create("select");
   select.dataset.sourceClanId=source.id;
   select.setAttribute("aria-label",t().chooseTarget+" – "+source.name);
   const first=new Option(t().choose,"");select.add(first);
   for(const target of destinations.filter(c=>c.id!==source.id&&c.clash_tag===source.tag)){
    select.add(new Option(target.name+" · "+target.clash_tag,target.id));
   }
   if(createReplacementClan)select.add(new Option(t().newTarget,NEW_TARGET));
   select.value=selected[source.id]||"";
   select.disabled=busy;
   const note=create("p","small",select.options.length===(createReplacementClan?2:1)?t().noTarget:t().chooseTarget);
   row.append(label,select,note);targets.append(row);
  });
  targets.hidden=false;
  const preview=$("cloudPortablePreview");
  if(preview){preview.hidden=false;preview.disabled=busy||!file.server_receipt;}
 }
 async function download(){
  if(busy)return;
  const x=ownerContext(),identity=token(x),stamp=sequence;
  const scope=$("cloudPortableScope")?.value||"all";
  const ids=scope==="current"?[x.clanId]:x.ownerClanIds.slice();
  if(scope==="current"&&!x.ownerClanIds.includes(x.clanId)){
   announce(t().noOwner,true);return;
  }
  if(!ids.length||ids.length>10){
   announce(t().tooMany,true);return;
  }
  busy=true;render();announce(t().exportBusy);
  try{
   await ensureSaved();stable(identity,stamp);
   // A clan whose plan was never changed has no saved plan yet; the server export needs exactly one per clan.
   if(ensureEmptyPlan)for(const id of ids){
    await ensureEmptyPlan({id,name:owned(x).find(c=>c.id===id)?.name||""});
    stable(identity,stamp);
   }
   const exported=await exportWitnessedOwnerCloudSnapshot({sb,clanIds:ids});
   stable(identity,stamp);
   if(exported.clans?.length!==ids.length||!exported.server_receipt)
    throw Error(t().readError);
   const filename="CWL-Cloud-vollstaendig-"+new Date().toISOString().slice(0,10)+
    "-"+ids.length+"-Clans.json";
   const url=URL.createObjectURL(new Blob([JSON.stringify(exported,null,2)],
    {type:"application/json;charset=utf-8"}));
   try{
    const a=document.createElement("a");
    a.href=url;a.download=filename;
    document.body.append(a);a.click();a.remove();
   }finally{setTimeout(()=>URL.revokeObjectURL(url),5000);}
   announce(t().exported);toast?.(t().exported);
  }catch(e){announce(t().exportFailed+(e?.message||String(e)),true);}
  finally{busy=false;render();}
 }
 function pick(){
  if(busy)return;
  try{ownerContext();$("cloudPortableFile").value="";$("cloudPortableFile").click();}
  catch(e){announce(e.message,true);}
 }
 async function readFile(inputFile){
  if(busy)return;
  reset();if(!inputFile)return;
  const identity=token(ownerContext()),stamp=sequence;
  busy=true;render();announce(t().busy);
  try{
   if(inputFile.size<1||inputFile.size>PORTABLE_BACKUP_BYTE_LIMIT)throw Error(t().fileTooLarge);
   const parsed=JSON.parse(await inputFile.text());
   const verified=await verifyPortableCloudBackup(parsed);
   stable(identity,stamp);
   if(verified.clans.length>10)throw Error(t().invalidCount);
   file=parsed;originalFileName=String(inputFile.name||"Backup.json").slice(0,110);
   selected=Object.create(null);clearPreview();renderFile();
   announce(t().sourceWarning);
  }catch(e){reset();announce(t().failed+(e?.message||t().readError),true);}
  finally{busy=false;render();}
 }
 function targetChanged(element){
  if(!file||busy||!element?.dataset?.sourceClanId)return;
  const id=element.dataset.sourceClanId;
  if(!file.clans.some(x=>x.source_clan_id===id))return;
  selected[id]=element.value;
  sequence++;clearPreview();
  announce(t().sourceWarning);
 }
 // Sources mapped to "new replacement clan" get one; it stays selected, so a second check reuses it.
 async function createChosenTargets(identity,stamp){
  const wanted=file.clans.filter(c=>selected[c.source_clan_id]===NEW_TARGET);
  if(!wanted.length)return true;
  // Let the server confirm the file's origin before creating anything.
  const probe={},used=new Set();
  for(const c of file.clans){
   const match=owned(ownerContext()).find(x=>x.clash_tag===c.clash_tag&&!used.has(x.id));
   if(match){used.add(match.id);probe[c.source_clan_id]=match.id;}
  }
  if(Object.keys(probe).length===file.clans.length)await verifyWitnessedOwnerCloudBackup({sb,file,mapping:probe});
  else await assertOwnBackupOrigin({sb,file});
  stable(identity,stamp);
  const named=wanted.map(c=>({source:c.source_clan_id,tag:c.clash_tag,
   name:String(c.name||c.clash_tag).slice(0,80)+t().replacementSuffix}));
  const agreed=await confirmAction(t().createMessage.replace("{names}",named.map(c=>"„"+c.name+"“").join(", ")),
   {title:t().createTitle,confirmText:t().createConfirm});
  if(!agreed){announce(t().cancelled);return false;}
  for(const clan of named){
   stable(identity,stamp);
   selected[clan.source]=await createReplacementClan({name:clan.name,tag:clan.tag});
  }
  return true;
 }
 async function preview(){
  if(!file||busy)return;
  const x=ownerContext(),identity=token(x),stamp=sequence;
  const chosen=file.clans.map(c=>selected[c.source_clan_id]);
  if(chosen.some(id=>!id)){announce(t().mappingError,true);return;}
  busy=true;render();announce(t().previewBusy);
  let mapping;
  try{
   if(!await createChosenTargets(identity,stamp))return;
   stable(identity,stamp);
   try{mapping=portableRestoreMapping(file,selected,owned(ownerContext()));}
   catch{announce(t().mappingError,true);return;}
   // A new clan has no saved plan yet; the server check needs an unused one.
   if(ensureEmptyPlan)for(const id of Object.values(mapping)){
    await ensureEmptyPlan({id,name:owned(ownerContext()).find(c=>c.id===id)?.name||""});
    stable(identity,stamp);
   }
   const result=file.clans.length===1?
    await previewWitnessedPristineClanRestore({
     sb,file,sourceClanId:file.clans[0].source_clan_id,
     targetClanId:mapping[file.clans[0].source_clan_id]}):
    await previewWitnessedMultiClanRestore({sb,file,mapping});
   stable(identity,stamp);
   const rows=file.clans.length===1?[result]:result.previews;
   if(!rows||rows.length!==file.clans.length||
      rows.some(r=>r.restored_table_count!==17||r.applied!==false))
     throw Error(t().readError);
   previewState={mapping,identity,stamp,rows};
   const detail=$("cloudPortablePreviewResult");
   detail.replaceChildren();
   detail.append(create("strong",null,t().previewOk));
   rows.forEach((r,i)=>{
    const source=file.clans[i];
    detail.append(create("p",null,source.name+" → "+
     (owned(ownerContext()).find(c=>c.id===mapping[source.source_clan_id])?.name||"")+
     ": "+r.source_rows+" "+t().fileRows+", "+
     r.source_locked_days+" "+t().played+", "+
     r.source_archive_rows+" "+t().archives));
   });
   detail.hidden=false;
   $("cloudPortableApply").hidden=false;
   announce(t().previewOk);
  }catch(e){clearPreview();announce(t().failed+(e?.message||String(e)),true);}
  finally{busy=false;render();}
 }
 async function apply(){
  if(!file||!previewState||busy)return;
  const state=previewState,identity=token(ownerContext());
  if(identity!==state.identity||sequence!==state.stamp){
   clearPreview();announce(t().contextChanged,true);return;
  }
  const agreed=await confirmAction(t().confirmMessage,{
   title:t().confirmTitle,confirmText:t().confirmText,danger:true
  });
  if(!agreed){announce(t().cancelled);return;}
  const answer=await askAction({
   title:t().typeTitle,message:t().typeMessage,
   inputLabel:t().typeLabel,inputValue:"",
   buttons:[{value:"confirm",text:t().typeButton,danger:true},
    {value:"cancel",text:language==="de"?"Abbrechen":"Cancel"}]
  });
  if(answer?.value!=="confirm"||answer.input!==t().typeWord){
   announce(t().cancelled);return;
  }
  if(busy)return;
  busy=true;render();announce(t().applyBusy);
  try{
   stable(state.identity,state.stamp);
   await ensureSaved();stable(state.identity,state.stamp);
   const restored=file.clans.length===1?
    await applyWitnessedPristineClanRestore({
     sb,file,sourceClanId:file.clans[0].source_clan_id,
     targetClanId:state.mapping[file.clans[0].source_clan_id],
     expectedRevision:state.rows[0].expected_revision,
     expectedTargetFingerprint:state.rows[0].target_fingerprint,
     confirmation:"RESTORE_ORIGINAL_TO_EMPTY_CLAN"}):
    await applyWitnessedMultiClanRestore({
     sb,file,mapping:state.mapping,
     expectedRevisions:state.rows.map(r=>r.expected_revision),
     expectedTargetFingerprints:state.rows.map(r=>r.target_fingerprint),
     confirmation:"RESTORE_ALL_VERIFIED_EMPTY_CLANS"});
   if(!restored?.applied)throw Error(t().readError);
   restoreFinished?.(Object.values(state.mapping));
   const current=ownerContext().clanId;
   if(Object.values(state.mapping).includes(current))await loadProfile();
   reset();announce(t().applyOk);toast?.(t().applyOk);
  }catch(e){clearPreview();announce(t().failed+(e?.message||String(e)),true);}
  finally{busy=false;render();}
 }
 function init(){
  const root=$("cloudPortableBackupSection");
  if(!root)return;
  $("cloudPortableDownload").addEventListener("click",download);
  $("cloudPortableRestore").addEventListener("click",pick);
  $("cloudPortableFile").addEventListener("change",event=>{
   void readFile(event.target.files?.[0]||null);
  });
  $("cloudPortableTargets").addEventListener("change",event=>{
   if(event.target.matches("select[data-source-clan-id]"))targetChanged(event.target);
  });
  $("cloudPortablePreview").addEventListener("click",preview);
  $("cloudPortableApply").addEventListener("click",apply);
  $("cloudPortableLanguage").addEventListener("change",event=>{
   language=event.target.value==="en"?"en":"de";
   // Localized confirmation token and stale prompt must never be reused.
   sequence++;clearPreview();render();
  });
  render();
 }
 return {init,render,reset,download,pick,readFile,preview,apply,
  targetChanged,inspect:()=>({hasFile:!!file,previewReady:!!previewState,busy})};
}

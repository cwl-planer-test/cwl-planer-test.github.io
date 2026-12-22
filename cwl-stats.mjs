import {mountStatistics,readReport} from "./cwl-stats-workspace.mjs?v=1.74.0";
import {validateHistoryFile,computeWarStats,computeRecentAttackStats,computeMemberFormSummary,computeMemberFormV2,compareMemberFormV2,cleanTag} from "./cwl-stats-core.mjs?v=1.74.0";
import {loadMemberFormClans,mergeMemberFormClans} from "./cwl-member-form-history.mjs?v=1.74.0";
import {loadAccessiblePlayerHistory} from "./cwl-player-linked-history.mjs?v=1.21.0";
import {inspectClashPerkFiles,parseClashPerkSheets,hasClashPerkAttackSheets,parseClashPerkMissedOnly} from "./cwl-clashperk-xlsx.mjs?v=1.74.0";
import {classifyBooks,collectAutomaticEvidence,evidenceForWars,clanNamesFromBooks,exportDateBounds,validateExportDate} from "./cwl-clashperk-evidence.mjs?v=1.74.0";
import {previewClashPerkEvidence,readAllStatWars,readStoredContext,planClashPerkMerge,commitClashPerkMerge,importOverview,verifyStoredImport,verificationText,readKnownPlayerTags} from "./cwl-clashperk-import-db.mjs?v=1.74.0";
import {reconcileClashPerkApiHistory,classifyClashPerkApiCandidates,isPotentialClashPerkApiOverlap} from "./cwl-stats-source-reconciliation.mjs?v=1.74.0";
import {sanitizeSnapshot} from "./cwl-live-core.mjs?v=1.74.0";
import {computeComparableForm} from "./cwl-comparable-form.mjs?v=1.16.3";
const $=id=>document.getElementById(id);
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));


const formatDate=value=>value?new Date(value).toLocaleDateString("de-AT"):"–";
const chunks=(xs,n)=>Array.from({length:Math.ceil(xs.length/n)},(_,i)=>xs.slice(i*n,(i+1)*n));
/* Server freshness is distinct from historical completeness. GitHub's
   scheduled collector may be delayed; an old success must not look current. */
export function collectorHealthDisplay(health,enabled,now=Date.now()){
  if(!enabled)return {state:"none",
    text:"Für die automatische Erfassung melde dich an und wähle einen Clan aus."};
  const last=health?.last_success_at?new Date(health.last_success_at):null;
  const valid=last&&!Number.isNaN(last.getTime());
  const lastText=valid?
    last.toLocaleString("de-AT",{dateStyle:"short",timeStyle:"short"}):
    "noch kein erfolgreicher Abgleich";
  if(health?.last_error)return {state:"error",
    text:"Der letzte automatische Abgleich ist fehlgeschlagen. Zuletzt erfolgreich: "+lastText+"."};
  if(!valid)return {state:"none",
    text:"Noch kein erfolgreicher automatischer Abgleich bestätigt."};
  const hoursSinceSuccess=now-last.getTime();
  if(!Number.isFinite(hoursSinceSuccess)||hoursSinceSuccess>3*60*60*1000)
    return {state:"stale",
      text:"Neue Kriegsdaten kommen möglicherweise verspätet. Zuletzt erfolgreich: "+lastText+". Neue Angriffe könnten noch fehlen."};
  return {state:"ok",
    text:"Kriegsdaten zuletzt erfolgreich geprüft: "+lastText+"."};
}
export function statsLoadNotice(wars=[]){
  const items=Array.isArray(wars)?wars:[];
  const finished=items.filter(w=>w?.finalized===true).length;
  const unconfirmed=items.length-finished;
  if(!items.length)return "Noch keine Kriege gespeichert.";
  const finishedText=finished?
    finished+" abgeschlossene"+(finished===1?"r Krieg":" Kriege")+" gespeichert":
    "Noch keine abgeschlossenen Kriege";
  const pendingText=unconfirmed?
    " · "+unconfirmed+(unconfirmed===1?
      " weiterer Krieg noch nicht bestätigt":" weitere Kriege noch nicht bestätigt"):"";
  return "Historie geladen · "+finishedText+pendingText+".";
}
export function createCloudStats({sb,context,notify,confirmAction,askAction}) {
  let memberFormHistory=null,strategicSnapshot=null;
  let scope=null,wars=[],attacks=[],missedEvents=[],collectorHealth=null,loading=false,loadingClan=null,importing=false,version=0,lastCapture=new Set();
  let sourceReconciliation={deduplicatedWars:0,deduplicatedAttacks:0,conflicts:[]};
  let section="overview",groups=[],lastMembersNotifiedVersion=-1,loadError=null;
  // Texts of the import area (feedback, data coverage, reconciliation note): kept here as well so the app shell can show them (getImportInfo).
  const importInfo={feedback:{text:"",kind:"status"},coverage:"",reconciliation:""};
  const emitImportInfo=()=>{try{window.dispatchEvent(new CustomEvent("cwl:stats-import"))}catch{}};
  const importNotice=(message,kind="status")=>{
    importInfo.feedback={text:message||"",kind};emitImportInfo();
    const e=$("statsFeedback");if(!e)return;
    e.textContent=message||"";
    e.dataset.state=kind;
    e.setAttribute("role",kind==="error"?"alert":"status");
  };
  // Keep file-import errors next to the file picker. Reads belong above all six tabs.
  let readNotice="";
  function notice(message,kind="status"){
    if(kind==="status")readNotice=message||"";
    const header=$("statsCollectorHealth")?.parentElement;
    if(!header) return importNotice(message,kind);
    let status=$("statsReadStatus");
    if(!status){
      status=document.createElement("div");
      status.id="statsReadStatus";
      status.className="statusline";
      status.setAttribute("aria-live","polite");
      header.append(status);
    }
    $("statsRefresh")?.setAttribute("aria-busy",String(kind==="loading"));
    const compact=kind==="status" && message && wars.length && !sourceReconciliation.conflicts.length;
    if(compact){
      const disclosure=document.createElement("details"),summary=document.createElement("summary");
      summary.textContent=(message.includes("Ranked geprüft")?"Kriege und Ranked geprüft · ":"")+
        wars.length+" Kriege · Details";
      disclosure.append(summary,document.createTextNode(message+
        (manual && sourceReconciliation.deduplicatedWars?" · "+sourceReconciliation.deduplicatedWars+" doppelte Kriege nur einmal ausgewertet.":"")));
      disclosure.open=!!status.querySelector("details")?.open;
      status.replaceChildren(disclosure);
    }else status.textContent=message;
    status.dataset.state=kind;
    status.setAttribute("role",kind==="error"?"alert":"status");
  }
  let cachedPlayerStats=new Map(),cachedRecentStats=new Map(),cachedMemberForms=new Map(),cachedMemberFormsV2=new Map(),lastMemberFormVersion=-1;
  let comparableProfiles=new Map();
  function getPlayerStats(tag){return scope===context().clanId?cachedPlayerStats.get(cleanTag(tag))||null:null}
  function getRecentPlayerStats(tag){return scope===context().clanId?cachedRecentStats.get(cleanTag(tag))||null:null}
  function getComparablePlayerStats(tag){return scope===context().clanId?comparableProfiles.get(cleanTag(tag))||null:null}
  function getMemberForm(tag){return scope===context().clanId?cachedMemberForms.get(cleanTag(tag))||null:null}
  function getMemberFormV2(tag){return scope===context().clanId?cachedMemberFormsV2.get(cleanTag(tag))||null:null}
  const modelListeners=new Set();let lastModelKey="";
  function readModel(){
    const ctx=context(),ready=scope!==null&&scope===ctx.clanId&&!!ctx.active;
    return{
      ready,loading:loading&&loadingClan===ctx.clanId,active:!!ctx.active&&!!ctx.clanId,clanId:ctx.clanId||null,version,
      clanTag:ctx.clanTag||null,clanName:ctx.clanName||null,role:ctx.role||null,
      memberTags:ctx.memberTags||[],memberProfiles:ctx.memberProfiles||[],
      wars:ready?wars:[],attacks:ready?attacks:[],missedEvents:ready?missedEvents:[],groups:ready?groups:[],
      conflicts:ready?sourceReconciliation.conflicts:[],deduplicatedWars:ready?sourceReconciliation.deduplicatedWars:0,
      collectorHealth:ready?collectorHealth:null,
      error:ready?null:loadError,
      notice:ready?readNotice:"",
      collector:collectorHealthDisplay(collectorHealth,!!ctx.active&&!!ctx.clanId)};
  }
  function notifyModel(){
    const m=readModel(),key=[m.clanId,m.ready,m.loading,m.version,m.memberTags.length].join("|");
    if(key===lastModelKey)return;
    lastModelKey=key;
    for(const fn of [...modelListeners])try{fn(m)}catch(error){console.warn(error)}
    // Window event as well: the app shell can start before or after this module.
    try{window.dispatchEvent(new CustomEvent("cwl:stats-model"))}catch{}
  }
  window.CWLCloudStats={getPlayerStats,getRecentPlayerStats,getComparablePlayerStats,getMemberForm,getMemberFormV2,compareMemberFormV2,onUpdate:()=>window.CWLRefreshMembers?.(),
    // Used by the app shell: it shows its own four tabs and switches the existing panels (same module, same data).
    getSection:()=>section,setSection:next=>{setStatsSection(next);if(section!=="ranked")render();return section},
    // Read model for the app shell: the same reconciled, authorized rows the panels use (never a second query or calculation).
    getModel:()=>readModel(),
    subscribe:fn=>{modelListeners.add(fn);return()=>modelListeners.delete(fn)},
    load:force=>load(force===true),
    // Import area for the app shell: state (access, running, feedback, coverage texts) and the same import path as the file picker above.
    getImportInfo:()=>importState(),importFiles:files=>runImport(Array.from(files||[])),
    // Player profile of the app shell: current API state of a player and other accessible clans (same requests and texts as the buttons of the existing profile).
    currentProfile:tag=>currentProfileOf(tag),linkedClans:tag=>linkedClansOf(tag),
    // War report of the archive for the app shell: the same read (and the same consistency check against the loaded war) as the old report dialog.
    loadReport:w=>loadWarReport(w),
    // Current Ranked row of one player (profile tab "Ranked") and "Turnier & Kampflog": the same read and the same Ranked view as the old page.
    rankedRow:tag=>rankedRowOf(tag),rankedRows:()=>rankedRowsOf(),
    openRankedPlayer:async row=>{showRanked(true);await rankedImport;rankedView?.openPlayer(row)},
    // Ranked block of the overview (participation now, week figures, best player), for the app shell's overview.
    overviewRanked:()=>workspace?.overviewRanked(readModel())??null,
    overviewRankedWeek:week=>workspace?.overviewRankedWeek(week),
    overviewRankedHonor:()=>workspace?.overviewRankedHonor()??null,
    // Ranked tab for the app shell: model (leaderboard, filters, tournament detail) and commands of the ONE Ranked view of this module.
    ranked:{
      model:()=>rankedView?.model()??{active:!!context().active&&!!context().clanId,loaded:false,selected:false,list:null,detail:null,search:"",backLabel:""},
      subscribe:fn=>{rankedListeners.add(fn);return()=>rankedListeners.delete(fn)},
      open:()=>showRanked(true),
      commands:new Proxy({},{get:(_,name)=>(...args)=>rankedView?.commands?.[name]?.(...args)??null})}};
  let rankedView,rankedImport,overviewMemo;
  const reportReads=new Map();
  function loadWarReport(w){
    const clan=context().clanId;
    if(!clan||!w?.war_key)return Promise.reject(Error("report_unavailable"));
    const key=[clan,w.war_key,w.updated_at].join("|");
    if(!reportReads.has(key)){
      const pending=readReport(sb,clan,w);
      pending.catch(()=>reportReads.delete(key));
      reportReads.set(key,pending);
    }
    return reportReads.get(key);
  }
  // All current Ranked rows of the clan (Ranked duel of the comparison); {ok:false} when they cannot be read, never an empty list standing for "nothing".
  async function rankedRowsOf(){
    const clan=context().clanId;
    if(!clan||!sb.rpc)return {ok:false};
    try{
      const result=await readRanked();
      if(context().clanId!==clan||result?.error||!Array.isArray(result?.data?.rows))return {ok:false};
      return {ok:true,rows:result.data.rows};
    }catch{return {ok:false}}
  }
  async function rankedRowOf(tag){
    const clan=context().clanId;
    if(!clan||!sb.rpc)return null;
    try{
      const result=await readRanked();
      if(context().clanId!==clan||result?.error||!Array.isArray(result?.data?.rows))return null;
      const wanted=cleanTag(tag);
      return result.data.rows.find(r=>cleanTag(r.player_tag)===wanted)||null;
    }catch{return null}
  }
  const rankSnapshots=new Map();
  function readRanked(season=null){
    const clan=context().clanId;
    const cached=rankSnapshots.get(season);
    const previous=cached?.clan===clan ? cached : null;
    if(previous && (previous.busy || Date.now()-previous.at<300000))return previous.pending;
    const entry={clan,at:Date.now(),busy:true,rows:previous?.rows};
    rankSnapshots.set(season,entry);
    entry.pending=Promise.resolve().then(()=>sb.rpc("cwl_ranked_overview",{p_clan:clan,p_season:season}))
      .then(result=>{
        const rows=result?.data?.rows;
        if(result?.error || !Array.isArray(rows) || rows.some(row=>!row?.summary || !row.player_tag ||
          (season && row.summary.seasonId!==season)))throw Error("ranked_overview_unavailable");
        const old=new Map(entry.rows?.map(r=>[r.player_tag,r]));
        for(const row of rows){
          const prior=old.get(row.player_tag);
          if(prior && prior.summary.seasonId===row.summary.seasonId &&
            prior.summary.groupTag===row.summary.groupTag && Date.parse(prior.observed_at)>Date.parse(row.observed_at))
            throw Error("ranked_stale_overview");
        }
        entry.rows=rows;
        return result;
      }).catch(error=>{entry.at=0;throw error}).finally(()=>{entry.busy=false});
    return entry.pending;
  }
  const workspace=$("sx-profile")&&mountStatistics({root:$("view-stats"),sb,readRanked,context,
    navigate:next=>{setStatsSection(next);if(next!=="ranked")render()},
    openRanked:(row,back)=>{
      const clan=context().clanId;
      rankedImport?.then(()=>{if(section==="ranked" && context().active && context().clanId===clan)rankedView?.openPlayer(row,back)});
    }});
  function clearWorkspace(){workspace?.reset();groups=[];overviewMemo=null;rankSnapshots.clear();reportReads.clear();importInfo.coverage="";importInfo.reconciliation="";emitImportInfo();for(const id of ["statsReconciliationNote","statsMissedCoverage"])if($(id))$(id).textContent=""}

  const rankedListeners=new Set();
  const notifyRanked=()=>{for(const fn of [...rankedListeners])try{fn()}catch(error){console.warn(error)}try{window.dispatchEvent(new Event("cwl:ranked"))}catch{}};
  // `force`: the app shell shows the Ranked tab natively, the old page's own tab need not be active.
  function showRanked(force=false){
    const root=$("statsRanked");
    if(!root || !context().active || !context().clanId)return;
    if(rankedView){rankedView.show();return}
    rankedImport??=import("./cwl-ranked-view.mjs?v=1.74.0").then(({createRankedView})=>{
      rankedView=createRankedView({root,sb,context,readRanked,onProfile:workspace?.openRankedProfile,onSeason:workspace?.historicalRows});
      rankedView.subscribe(notifyRanked);
      if(section==="ranked"||force)rankedView.show();
      notifyRanked();
    }).catch(()=>{
      rankedImport=null;
      root.querySelector(".ranked-list-status").textContent="Ranked konnte nicht geöffnet werden.";
    });
  }
  function setStatsSection(next){
    if(!["overview","players","form","compare","history","ranked"].includes(next))return;
    section=next;
    for(const button of document.querySelectorAll("#statsSectionTabs [data-stats-section]")){
      const active=button.dataset.statsSection===section;
      button.classList.toggle("active",active);
      button.setAttribute("aria-pressed",String(active));
    }
    for(const panel of document.querySelectorAll("#view-stats [data-stats-panel]"))
      panel.hidden=panel.dataset.statsPanel!==section;
    if($("statsCollectorHealth"))$("statsCollectorHealth").hidden=section==="ranked";
    const description=$("statsHeaderDescription");
    if(description)description.textContent=section==="ranked" ?
      "Turniere, Angriffe und Verteidigungen deines Clans." :
      "Angriffe, Sterne und Zuverlässigkeit – aus den Kriegen, die tatsächlich erfasst wurden.";
    if(section==="ranked")showRanked();
  }
  let manual;
  function render(){try{renderPanels()}finally{notifyModel()}}
  function renderPanels(){
    setStatsSection(section);
    const ctx=context(),view=$("view-stats");
    if(!view)return;
    const enabled=!!ctx.active&&!!ctx.clanId;
    const freshness=$("statsCollectorHealth");
    if(freshness){
      const presentation=collectorHealthDisplay(collectorHealth,enabled);
      freshness.textContent=presentation.text;
      freshness.dataset.health=presentation.state;
    }
    const canImport=enabled&&(ctx.role==="owner"||ctx.role==="editor");
    const ctl=$("statsImportButton");if(ctl)ctl.hidden=!canImport;
    const entry=$("statsImportEntry");if(entry)entry.hidden=!canImport;
    const copy=$("statsNoCloud");if(copy)copy.hidden=enabled;
    if(!enabled){
      clearWorkspace();

      cachedPlayerStats.clear();
      return;
    }
    if(scope===ctx.clanId)workspace?.render(section,{wars,attacks,missedEvents,groups,conflicts:sourceReconciliation.conflicts},manual?.epoch===version?manual:null);
    // The overview and member badges are never restricted by the free
    // player-statistics query. No hidden filter can change their results.
    const overviewKey=JSON.stringify([ctx.clanId,version,ctx.memberTags]);
    const overviewSummary=overviewMemo?.wars===wars&&overviewMemo.key===overviewKey?overviewMemo.value:computeWarStats(wars,attacks,{
      type:"all",last:"all",cwlSeasons:"all",sameHigher:false,showFormer:true,
      memberTags:ctx.memberTags||[],missedEvents
    });
    overviewMemo={wars,key:overviewKey,value:overviewSummary};
    cachedPlayerStats=new Map(overviewSummary.rows.map(p=>[cleanTag(p.tag),p]));
    const summary=overviewSummary;
    const provenanceNote=$("statsReconciliationNote");
    {
      const n=sourceReconciliation.deduplicatedWars,conflicts=sourceReconciliation.conflicts.length;
      const legacy=sourceReconciliation.legacyReclassified||0;
      const incomplete=sourceReconciliation.legacyIncomplete||0;
      const note=[
        n?n+" API-/ClashPerk-Kriege sicher zusammengeführt, "+
          sourceReconciliation.deduplicatedAttacks+" Angriffe nur einmal gezählt.":"",
        legacy?legacy+" ältere importierte Kriege zeitlich abgeschlossen; "+
          (incomplete?incomplete+" davon mit offenen Angriffsnachweisen.":"alle Angriffe belegt."):"",
        conflicts?conflicts+" ähnliche Kriege ohne eindeutige Zuordnung.":""
      ].filter(Boolean).join(" ");
      importInfo.reconciliation=!n&&!conflicts&&!legacy?"":note;
      if(provenanceNote){provenanceNote.hidden=!n&&!conflicts&&!legacy;provenanceNote.textContent=note}
    }
    const displayMissed=(known,complete)=>complete?String(known):(known>0?"mind. "+known:"k. A.");
    // Give each war type its own denominator: 30/30 CWs can be exact even
    // when only 1/22 CWL days has a fully evidenced roster.
    const coverageDescriptions=[["normal","CW"],["cwl","CWL"]]
      .filter(([type])=>summary.missedCoverage[type].wars>0)
      .map(([type,name])=>{
        const c=summary.missedCoverage[type];
        return name+": "+displayMissed(c.missedKnown,c.complete)+
          " verpasst · "+c.coveredWars+"/"+c.wars+" "+
          (c.wars===1?"Krieg":"Kriege")+" mit vollständiger Bilanz";
      });
    const missedCoverageHost=$("statsMissedCoverage");
    const coverageText=summary.wars?
      "Verpasste Angriffe aus gespeicherten Kriegen: "+coverageDescriptions.join(" · "):
      "Noch keine abgeschlossenen Kriege gespeichert.";
    importInfo.coverage=coverageText;emitImportInfo();
    if(missedCoverageHost)missedCoverageHost.textContent=coverageText;
    // Member forms use only the same authorized clan evidence, independently
    // of filter state. Refresh once per data epoch, not per input change.
    if(scope===ctx.clanId&&lastMemberFormVersion!==version){
      const model=computeMemberFormSummary(wars,attacks,{
        memberTags:ctx.memberTags||[],memberProfiles:ctx.memberProfiles||[],missedEvents
      });
      cachedMemberForms=new Map(model.players.map(p=>[p.tag,{
        ...p,latestCwl:model.latestCwl,cwCount:model.cwCount
      }]));
      const basis=memberFormHistory||{wars,attacks,missedEvents,partial:false};
      const v2=computeMemberFormV2(basis.wars,basis.attacks,{memberTags:ctx.memberTags||[],memberProfiles:ctx.memberProfiles||[],missedEvents:basis.missedEvents,cwlSnapshot:ctx.cwlSnapshot||null,cwlScope:basis.cwlScope??null});
      cachedMemberFormsV2=new Map(v2.players.map(p=>[p.tag,{...p,historyPartial:basis.partial===true}]));
      lastMemberFormVersion=version;
    }
    // Membership performance badges depend on loaded attack data, not search/sort/filter state.
    if(scope===ctx.clanId&&lastMembersNotifiedVersion!==version){
      lastMembersNotifiedVersion=version;
      window.CWLCloudStats?.onUpdate?.();
    }
  }
  function reset(){
    clearWorkspace();rankedView?.reset();
    memberFormHistory=null;strategicSnapshot=null;
    scope=null;wars=[];attacks=[];missedEvents=[];collectorHealth=null;
      sourceReconciliation={deduplicatedWars:0,deduplicatedAttacks:0,conflicts:[]};cachedPlayerStats.clear();cachedRecentStats.clear();
    comparableProfiles.clear();lastMembersNotifiedVersion=-1;
    cachedMemberForms.clear();cachedMemberFormsV2.clear();lastMemberFormVersion=-1;
    manual=null;version++;lastCapture.clear();loading=false;importing=false;
    importNotice("");notice("");render();
  }
  async function load(force=false){
    const ctx=context();if(!ctx.active||!ctx.clanId)return;
    const id=ctx.clanId;
    // A request from the OLD clan must never block a refresh of the newly
    // selected clan. Superseding the old epoch also prevents late responses
    // and render() callbacks from presenting cross-clan statistics.
    if(loading&&loadingClan===id&&!force)return;
    const epoch=++version;
    const run=manual?.epoch===epoch?manual:null;
    strategicSnapshot=null;
    loading=true;loadingClan=id;loadError=null;
    notifyModel();
    if(scope!==id){
      // An initial load has nothing to clear. Rendering an EMPTY initial
      // table too early would prime the row caches and suppress the first
      // real table render (seen in unrelated stats browser regressions).
      const hadOtherClan=scope!==null;clearWorkspace();rankedView?.reset();
      for(const k of ["overview","players","form","compare","history"]){
        const host=$("sx-"+k);if(host)host.textContent="Statistik wird geladen …";
      }
      memberFormHistory=null;
      scope=null;wars=[];attacks=[];missedEvents=[];collectorHealth=null;
      cachedMemberFormsV2.clear();lastMemberFormVersion=-1;
      cachedRecentStats=new Map();comparableProfiles=new Map();
      if(hadOtherClan){
        // Clear Clan A's visible data before Clan B finishes its fetch.
        render();
      }
      cachedPlayerStats.clear();lastMembersNotifiedVersion=-1;
    }
    const progress=message=>{
      if(epoch!==version || context().clanId!==id)return;
      if(run)message="Kriege und Ranked werden geprüft · "+message;
      notice(message,"loading");
    };
    progress("Kriegshistorie wird geladen …");
    try{
      // Keep all available completed wars. A pair of ClashPerk limit-100
      // exports already fills 200 rows before the scheduled collector adds
      // any new war. Never silently call a partial sample "all history".
      // Three independent RLS-scoped streams, each with serial pagination.
      // Bound concurrency to three data queries (+ one small health lookup).
      // Do not publish partial results when one stream fails or scope changes.
      let cancelled=false;
      let healthFailed=false;
      async function readWars(){
        const ww=[];
        for(let offset=0;offset<10000;offset+=500){
          const {data:part,error:e1}=await sb.from("cwl_stat_wars").select("clan_id,war_key,war_type,started_at,team_size,opponent_tag,opponent_name,source,roster_tags,finalized,updated_at,missed_log_complete,source_clash_tag,end_time:report->>end,war_state:report->>state,result:report->>result,report_version:report->version,own_pct:report->own->destruction,enemy_pct:report->enemy->destruction,ours:report->own->stars,theirs:report->enemy->stars,badge:report->enemy->>badge,day:report->league->day,rounds:report->league->rounds")
            .eq("clan_id",id).order("started_at",{ascending:false})
            .range(offset,offset+499);
          if(e1)throw e1;
          if(cancelled||epoch!==version||context().clanId!==id)return null;
          ww.push(...(part||[]));
          progress(ww.length.toLocaleString("de-AT")+" Kriege geladen · Kriegshistorie");
          if(!part||part.length<500)break;
          if(offset+500>=10000)throw Error("Statistik umfasst mehr als 10.000 Kriege; Datenabruf bitte erweitern.");
        }
        return ww;
      }
      async function readAttacks(){
        const collected=[];
        for(let offset=0;offset<60000;offset+=800){
          const {data:aa,error:e2}=await sb.from("cwl_stat_attacks").select("*")
            .eq("clan_id",id).order("war_key").order("attacker_tag").order("attack_order")
            .range(offset,offset+799);
          if(e2)throw e2;
          if(cancelled||epoch!==version||context().clanId!==id)return null;
          collected.push(...(aa||[]));
          progress(collected.length.toLocaleString("de-AT")+" Angriffe geladen · Angriffshistorie");
          if(!aa||aa.length<800)break;
          if(offset+800>=60000)throw Error("Zu viele Angriffsdatensätze; vollständiger Abruf erforderlich.");
        }
        return collected;
      }
      async function readMisses(){
        const missedRows=[];
        for(let offset=0;offset<20000;offset+=800){
          const {data:mm,error:e3}=await sb.from("cwl_stat_missed").select("*")
            .eq("clan_id",id).order("war_key").order("player_tag").range(offset,offset+799);
          if(e3)throw e3;
          if(cancelled||epoch!==version||context().clanId!==id)return null;
          missedRows.push(...(mm||[]));
          progress(missedRows.length.toLocaleString("de-AT")+" Nachweise geladen · verpasste Angriffe");
          if(!mm||mm.length<800)break;
          if(offset+800>=20000)throw Error("Zu viele Missed-Datensätze; vollständiger Abruf erforderlich.");
        }
        return missedRows;
      }
      async function readHealth(){
        let latestHealth=null;
        try{
          const {data:healthRows,error:healthError}=await sb.from("cwl_stat_collector_status")
            .select("last_checked_at,last_success_at,last_error,observed_wars,observed_attacks")
            .eq("clan_id",id).limit(1);
          if(!healthError)latestHealth=healthRows?.[0]||null;
          else healthFailed=true;
        }catch{healthFailed=true}
        if(cancelled||epoch!==version||context().clanId!==id)return null;
        return latestHealth;
      }

      let ww,collected,missedRows,latestHealth;
      try{[ww,collected,missedRows,latestHealth]=await Promise.all([readWars(),readAttacks(),readMisses(),readHealth()]);}
      catch(error){cancelled=true;throw error}
      if(epoch!==version||context().clanId!==id||!ww||!collected||!missedRows)return;
      // Collapse only verified duplicate API + ClashPerk wars within this clan.
      // Original source rows remain in the database for traceability.
      if(run && healthFailed)run.errors.add("Collector-Status");
      const reconciled=reconcileClashPerkApiHistory(ww,collected,missedRows,{preferApiOnMissedConflict:true});
      progress("Kriegshistorie und verknüpfte Clan-Daten abgleichen …");
      let linked={sources:[],partial:false};
      if(ctx.clanTag)try{linked=await loadMemberFormClans(sb,ctx)}catch{linked.partial=true}
      if(epoch!==version||context().clanId!==id)return;
      const local={clanTag:ctx.clanTag,clanName:ctx.clanName||ctx.clanTag,...reconciled};
      const merged=ctx.clanTag?mergeMemberFormClans(local,linked.sources):reconciled;
      // Resolve the reference from the selected clan, then include only
      // linked clans' separately documented wars from exactly that season.
      // Archive-read failure is unknown CWL evidence, not permission to
      // revive an older individual league.
      let localGroups=[];let cwlScope=null,archivePartial=false;
      if(ctx.clanTag){
        const {selectStrategicCwlScope,mergeStrategicCwlScopes}=await import("./cwl-strategic-history-adapter.mjs");
        const asOf=Date.now(),month=new Date(asOf).toISOString().slice(0,7),live=ctx.cwlSnapshot;
        const activeSeason=live?.season===month&&live?.clanTag===ctx.clanTag?month:null;
        const readGroups=async(clanId,clanTag)=>{
          const {data,error}=await sb.from("cwl_group_archives").select("clan_id,season,clan_tag,group_json,updated_at")
            .eq("clan_id",clanId).eq("clan_tag",clanTag).order("season",{ascending:false}).limit(500);
          if(error||!Array.isArray(data)||data.length>=500||data.some(g=>g.clan_id!==clanId||g.clan_tag!==clanTag))throw Error("form_archive_scope");
          return data;
        };
        let groups=[];
        try{groups=await readGroups(id,ctx.clanTag);localGroups=groups}catch{archivePartial=true}
        const running=activeSeason||(groups.some(g=>g.season===month)?month:null);
        const primary=selectStrategicCwlScope({groups,clanId:id,clanTag:ctx.clanTag,asOf,activeSeason:running,liveRounds:activeSeason?live.rounds||[]:[]});
        const supplements=[];
        for(const src of linked.sources){
          try{
            const gs=await readGroups(src.clanId,src.clanTag);
            const base={clanId:src.clanId,clanTag:src.clanTag,asOf};
            if(primary.completedSeason)supplements.push(selectStrategicCwlScope({...base,groups:gs.filter(g=>g.season===primary.completedSeason)}));
            if(primary.activeSeason)supplements.push(selectStrategicCwlScope({...base,groups:gs.filter(g=>g.season===primary.activeSeason),activeSeason:primary.activeSeason}));
          }catch{archivePartial=true}
        }
        cwlScope=mergeStrategicCwlScopes(primary,supplements);
      }
      if(epoch!==version||context().clanId!==id)return;
      if(run && (linked.partial || archivePartial || merged.partial)){
        run.errors.add("Clan- oder Saisonhistorie");
        return;
      }
      memberFormHistory={...merged,cwlScope,partial:!!(merged.partial||linked.partial||archivePartial)};
      strategicSnapshot={clanId:id,clanTag:ctx.clanTag,role:ctx.role,version:epoch,at:Date.now(),sourceIds:[id,...linked.sources.map(s=>s.clanId)]};
      sourceReconciliation=reconciled;
      groups=localGroups;scope=id;wars=reconciled.wars;attacks=reconciled.attacks;
      missedEvents=reconciled.missedEvents;collectorHealth=run?.errors.has("Collector-Status")?collectorHealth:latestHealth;
      cachedRecentStats=computeRecentAttackStats(wars,attacks,7);
      const comparable=computeComparableForm(wars,attacks);
      comparableProfiles=comparable.profiles;
      if(!run)notice(statsLoadNotice(wars)+(sourceReconciliation.deduplicatedWars?
        " · "+sourceReconciliation.deduplicatedWars+
        " doppelte API-/ClashPerk-Kriege nur einmal ausgewertet.":"")+
        (sourceReconciliation.conflicts.length?
        " · "+sourceReconciliation.conflicts.length+
        " ähnliche Kriege konnten nicht sicher abgeglichen werden.":""));
    }catch(e){
      if(epoch===version){
        if(!scope)for(const k of ["overview","players","form","compare","history"]){
          const host=$("sx-"+k);if(host)host.textContent="Keine Statistik verfügbar. Bitte erneut aktualisieren.";
        }
        loadError=String(e.message||e);
        if(run)run.errors.add("Kriegshistorie");
        else{notice("Fehler beim Laden der Statistik: "+String(e.message||e),"error")}
      }
    }finally{if(epoch===version){loading=false;loadingClan=null;render()}}
  }
  async function importFile(file){
    const ctx=context();
    if(!ctx.active||!ctx.clanId||!["owner","editor"].includes(ctx.role))throw Error("Nur Besitzer/Vize können importieren.");
    if(importing)throw Error("Import läuft bereits.");
    if(!file||file.size>4000000)throw Error("Bitte die vorbereitete JSON-Datei auswählen (maximal 4 MB).");
    const parsed=validateHistoryFile(JSON.parse(await file.text()),ctx.clanTag);
    const missedCount=parsed.missed.reduce((sum,row)=>sum+row.missed_count,0);
    const message=parsed.wars.length+" Kriege, "+parsed.attacks.length+" Angriffe und "+
      missedCount+" dokumentierte verpasste Angriffe in "+parsed.missed.length+
      " Einträgen übernehmen? Bereits vorhandene Einträge werden aktualisiert statt doppelt angelegt. Der CWL-Plan bleibt unverändert.";
    if(!await confirmAction(message,{title:"Kampfverlauf importieren",confirmText:"Importieren"}))return;
    const id=ctx.clanId;importing=true;$("statsImportButton").disabled=true;emitImportInfo();
    try{
      importNotice("Import: Kriege speichern …");
      for(const batch of chunks(parsed.wars,80)){
        if(context().clanId!==id)throw Error("Clan wurde gewechselt; Import abgebrochen.");
        const {error}=await sb.from("cwl_stat_wars").upsert(
          batch.map(w=>({...w,clan_id:id,missed_log_complete:w.missed_log_complete===true})),
          {onConflict:"clan_id,war_key"});if(error)throw error;
      }
      let done=0;
      for(const batch of chunks(parsed.attacks,80)){
        if(context().clanId!==id)throw Error("Clan wurde gewechselt; Import abgebrochen.");
        const {error}=await sb.from("cwl_stat_attacks").upsert(batch.map(a=>({...a,clan_id:id})),
          {onConflict:"clan_id,war_key,attacker_tag,attack_order"});if(error)throw error;
        done+=batch.length;importNotice("Import: "+done+" / "+parsed.attacks.length+" Angriffe …");
      }
      for(const batch of chunks(parsed.missed,80)){
        if(context().clanId!==id)throw Error("Clan wurde gewechselt; Import abgebrochen.");
        const {error}=await sb.from("cwl_stat_missed").upsert(batch.map(m=>({...m,clan_id:id})),
          {onConflict:"clan_id,war_key,player_tag"});if(error)throw error;
      }
      await load();
      importNotice("✓ Historie importiert: "+parsed.wars.length+" Kriege, "+parsed.attacks.length+
        " Angriffe, "+missedCount+" verpasste Angriffe ("+parsed.missed.length+" Einträge).");
      notify("✓ Kriegsstatistik importiert");
    }finally{importing=false;$("statsImportButton").disabled=false;emitImportInfo()}
  }
  async function importClashPerkFiles(files){
    const ctx=context(),clanId=ctx.clanId,initialRole=ctx.role;
    if(!ctx.active||!clanId||!["owner","editor"].includes(initialRole))
      throw Error("Nur Besitzer und Vize können die gemeinsame Statistik ergänzen.");
    if(!ctx.clanTag)throw Error("Bitte einen mit Clash verbundenen Clan auswählen.");
    if(importing)throw Error("Ein Import ist bereits aktiv.");
    if(!files.length||files.length>20||files.some(f=>f.size>7500000)||
       files.reduce((sum,f)=>sum+f.size,0)>25000000)
      throw Error("Bitte höchstens 20 XLSX-Dateien mit insgesamt maximal 25 MB auswählen.");
    importing=true;$("statsImportButton").disabled=true;emitImportInfo();
    const stillCurrent=()=>{
      const now=context();
      return now.active&&now.clanId===clanId&&
        ["owner","editor"].includes(now.role)&&cleanTag(now.clanTag)===cleanTag(ctx.clanTag);
    };
    try{
      const {books,reports}=await inspectClashPerkFiles(files,{onFile:i=>{
        if(!stillCurrent())throw Error("Clan gewechselt. Bitte Import neu starten.");
        importNotice("ClashPerk-Datei "+(i+1)+" / "+files.length+" prüfen …");
      }});
      if(!stillCurrent())throw Error("Clan gewechselt. Bitte Import neu starten.");
      importNotice("Vorhandene Kriege abgleichen …");
      const old=await readAllStatWars(sb,clanId);
      const {history:sheets,extra,skipped}=classifyBooks(books,cleanTag(ctx.clanTag),{automatic:true});
      const empty={wars:[],attacks:[],missed:[],warnings:[],enemyAttacks:0,completeWars:0,missingWars:0};
      const parsed=!sheets.some(s=>s.rows.length>1)?empty:hasClashPerkAttackSheets(sheets.filter(s=>s.rows.length>1))?
        parseClashPerkSheets(sheets,ctx.clanTag,{existingWars:old}):
        parseClashPerkMissedOnly(sheets.filter(s=>s.rows.length>1),ctx.clanTag,old);
      const stored=extra.some(i=>i.kind==="league"||i.kind==="raid")?await readStoredContext(sb,clanId,old):null;
      if(!stillCurrent())throw Error("Clan gewechselt. Bitte Import neu starten.");
      // Name-only exports (Season) are bound by clan name AND by overlap of player tags with current or former members.
      // Strangers are never stored. A weak match needs a conscious confirmation before anything is previewed.
      const storedTags=extra.some(i=>["season","member"].includes(i.kind))?await readKnownPlayerTags(sb,clanId):new Set();
      const identity={names:[...clanNamesFromBooks(books,cleanTag(ctx.clanTag)),ctx.clanName].filter(Boolean),
        knownTags:new Set([...(ctx.memberTags||[]),
          ...storedTags,
          ...(scope===clanId?[...attacks.map(a=>a.attacker_tag),...missedEvents.map(m=>m.player_tag)]:[])].filter(Boolean)),
        accepted:new Set(),dates:new Map(),
        fileDates:new Map(reports.map((r,i)=>[i,r.fileDate]).filter(([,d])=>d)),
        bounds:exportDateBounds({now:Date.now(),wars:[...old,...parsed.wars]})};
      let evidence=await collectAutomaticEvidence(parsed,extra,cleanTag(ctx.clanTag),{skipped,stored,identity});
      const weak=evidence.skipped.filter(item=>item.confirm);
      if(weak.length&&askAction){
        const decision=await askAction({title:"Clan-Zuordnung unsicher",
          message:weak.map(item=>item.label+" · "+item.reason.replace(" Nur nach ausdrücklicher Bestätigung übernommen.","")).join("\n")+
            "\n\nWenn du übernimmst, werden "+(weak.some(item=>item.confirm.nameOnly)?"alle Einträge der Datei":
              "nur Spieler, die aktuelle oder frühere Mitglieder dieses Clans sind,")+" gespeichert"+
              (weak.some(item=>item.confirm.nameOnly)?"":". Alle anderen bleiben unbekannt")+". Prüfe, ob die Datei wirklich zu "+
              (ctx.clanName||ctx.clanTag)+" gehört.",
          buttons:[{value:"without",text:"Ohne diese Dateien",primary:true},{value:"accept",text:"Trotzdem übernehmen"},{value:"cancel",text:"Abbrechen"}]});
        if(!decision||decision.value==="cancel"){importNotice("Import abgebrochen. Es wurden keine Daten verändert.");return;}
        if(decision.value==="accept"){
          weak.forEach(item=>identity.accepted.add(item.index));
          evidence=await collectAutomaticEvidence(parsed,extra,cleanTag(ctx.clanTag),{skipped,stored,identity});
        }
      }
      // Undated snapshots (Clan Members): the date is never invented. A date proven by the file is pre-filled and labelled;
      // otherwise the user picks one. Either way it only counts after a conscious confirmation, within plausible bounds.
      const needDate=evidence.skipped.filter(item=>item.needsDate);
      if(needDate.length&&askAction){
        for(const item of needDate){
          const d=item.needsDate,range=identity.bounds;
          const answer=await askAction({title:"Exportdatum bestätigen",
            message:item.label+": Der Export enthält kein Datum. "+
              (d.warn?"\n"+d.warn+" Mit der Übernahme bestätigst du, dass die Datei zu diesem Clan gehört.":
               d.nameOnly?"Alle "+d.total+" Einträge tragen den Namen dieses Clans.":"Der Clan passt zu "+d.known+" von "+d.total+" Spielern.")+
              "\nDas Datum bestimmt, für welchen Stand die Werte gelten. "+
              (d.nameOnly?"Gespeichert werden alle Einträge dieser Datei.":"Gespeichert werden nur Spieler, die aktuelle oder frühere Mitglieder dieses Clans sind."),
            dateField:{label:"Exportdatum",value:d.suggested||"",min:range.min,max:range.max,validate:value=>validateExportDate(value,range),
              hint:d.suggested?"Aus der Datei gelesen (Erstellungsdatum der Excel-Datei). Bitte prüfen.":
                d.fileDate?"Kein Beleg in der Datei. Nur ein Hinweis: Das Änderungsdatum der Datei ist der "+formatDate(d.fileDate)+".":
                "Kein Datum in der Datei. Bitte den Tag wählen, an dem du den Export erstellt hast."},
            buttons:[{value:"accept",text:"Mit diesem Datum übernehmen",primary:true,requiresDate:true},
              {value:"without",text:"Ohne diese Datei"},{value:"cancel",text:"Abbrechen"}]});
          if(!answer||answer.value==="cancel"){importNotice("Import abgebrochen. Es wurden keine Daten verändert.");return;}
          if(answer.value==="accept"){
            const problem=validateExportDate(answer.date,range);
            if(problem){importNotice(item.label+" · nicht übernommen: "+problem,"error");continue;}
            identity.dates.set(item.index,answer.date);
          }
        }
        if(identity.dates.size)evidence=await collectAutomaticEvidence(parsed,extra,cleanTag(ctx.clanTag),{skipped,stored,identity});
      }
      if(!stillCurrent())throw Error("Clan gewechselt. Bitte Import neu starten.");
      const importedKeys=new Set(parsed.wars.map(w=>w.war_key));
      const overlaps=old.filter(w=>importedKeys.has(w.war_key)||
        (!parsed.missedOnly&&w.source==="api"&&(!w.source_clash_tag||w.source_clash_tag===ctx.clanTag)&&
         parsed.wars.some(candidate=>isPotentialClashPerkApiOverlap(w,candidate))));
      const comparisonKeys=[...new Set(overlaps.map(w=>w.war_key))];
      const missedKeys=[...new Set([...comparisonKeys,...(parsed.priorMissed||[]).map(m=>m.war_key)])];
      const readEvidence=async(table,fields,orderBy,orderedAttacks)=>{
        const rows=[];
        for(const keys of chunks(orderedAttacks?comparisonKeys:missedKeys,40)){
          for(let offset=0;offset<10000;offset+=500){
            if(!stillCurrent())throw Error("Clan gewechselt. Import neu starten.");
            const query=sb.from(table).select(fields).eq("clan_id",clanId).in("war_key",keys)
              .order("war_key").order(orderBy);
            if(orderedAttacks)query.order("attack_order");
            const {data,error}=await query.range(offset,offset+499);
            if(error)throw error;
            rows.push(...(data||[]));
            if(!data||data.length<500)break;
            if(offset+500>=10000)throw Error("Kriegsabgleich zu groß. Es wurden keine Daten übernommen.");
          }
        }
        return rows;
      };
      const [knownAttacks,knownMisses]=await Promise.all([
        readEvidence("cwl_stat_attacks",
          "war_key,attacker_tag,attack_order,defender_tag,stars,destruction,attacker_th,defender_th","attacker_tag",true),
        readEvidence("cwl_stat_missed","war_key,player_tag,missed_count","player_tag",false)
      ]);
      const verified=parsed.missedOnly?{verified:new Map(),conflicts:[]}:
        classifyClashPerkApiCandidates(parsed,overlaps,knownAttacks,knownMisses);
      const mergeOptions={verifiedApiPairs:verified.verified,unverifiedCandidates:verified.conflicts,
        knownEvidence:{attacks:knownAttacks,missed:knownMisses}};
      let plan;
      if(parsed.wars.length)plan=planClashPerkMerge(parsed,old,mergeOptions);
      else plan=
        {insert:[],extend:[],skip:[],identical:[],conflicts:[],apiMatched:[],partial:[],attacks:[],missed:[],logicalNew:0};
      const prepare=async candidate=>{
        const excluded=new Set([...candidate.conflicts,...candidate.skip]);
        const allowed=new Set([...(stored?.wars||[]).map(w=>w.war_key),...candidate.identical,...candidate.insert.map(w=>w.war_key),...candidate.extend.map(w=>w.war_key)]);
        const {facts,omittedLeagueGroups}=evidenceForWars(evidence.facts,allowed,excluded);
        if(!stillCurrent())throw Error("Clan gewechselt.");
        const review=await previewClashPerkEvidence(sb,clanId,cleanTag(ctx.clanTag),{...candidate,facts});
        if(!stillCurrent())throw Error("Clan gewechselt.");
        if(review.conflicts)throw Error(review.conflicts+" widersprüchliche Belege. Bitte die Exporte getrennt prüfen.");
        return {...candidate,facts,review,omittedLeagueGroups};
      };
      if(parsed===empty&&!evidence.facts.length){
        const message=evidence.skipped.length?"Keine eindeutig zuordenbaren Daten.\n"+evidence.notes.join("\n"):
          "Der Export enthält keine Datenzeilen.";
        if(evidence.skipped.length&&askAction)await askAction({title:"ClashPerk-Exporte prüfen",message,
          buttons:[{value:"cancel",text:"Schließen",primary:true}]});
        importNotice(message);return;
      }
      plan=await prepare(plan);
      const conflicts=new Set(plan.conflicts);
      const reportedFiles=reports.map((file,index)=>{
        const kinds=file.kinds.map(kind=>kind==="normal"?"CW":"CWL").join("/");
        const source=file.hasAttacks?"Angriffe":file.hasMissed?"Verpasste Angriffe":"Zusammenfassung";
        const dateRange=file.from?" · "+formatDate(file.from)+" – "+formatDate(file.to):"";
        const omitted=evidence.skipped.find(x=>x.index===(file.duplicateOf??index));
        if(omitted)return file.name+" · Nicht übernommen: "+omitted.reason;
        if(file.duplicateOf!==undefined)return file.name+" · Duplikat von Datei "+(file.duplicateOf+1);
        const other=extra.find(x=>x.index===index);
        if(other)return file.name+" · "+other.label;
        if(!file.wars)return file.name+" · "+source+" · leer";
        return file.name+" · "+source+(kinds?" "+kinds:"")+" · "+file.wars+
          " Kriege"+dateRange+(file.clans.length?" · "+file.clans.join(", "):"");
      }).join("\n");
      const normal=parsed.wars.filter(w=>w.war_type==="normal").length;
      const league=parsed.wars.length-normal;
      let summary=(ctx.clanName||ctx.clanTag)+" · "+normal+" normale CWs · "+league+" CWL-Tage\n"+
        "Neue Kriege: "+plan.logicalNew+" · bereits vorhanden: "+
        (plan.extend.length+plan.skip.length+plan.identical.length+plan.insert.length-plan.logicalNew)+
        " · mit abgleichbaren Daten: "+(plan.extend.length+plan.apiMatched.length)+"\n";
      if(plan.identical.length)summary+="Bereits identisch gespeichert: "+plan.identical.length+"\n";
      if(parsed.missedOnly)summary+="Passende gespeicherte Kriege: "+parsed.wars.length+"\n";
      if(!parsed.missedOnly)summary+=
        "Vollständig belegte Kriege: "+parsed.completeWars+" · mit offenen Angaben: "+parsed.missingWars+"\n"+
        "Eigene Angriffe: "+parsed.attacks.length+" · gegnerische Angriffe: "+parsed.enemyAttacks+" (geprüft)\n";
      summary+="Nachgewiesene verpasste Angriffe: "+parsed.missed.reduce((n,m)=>n+m.missed_count,0)+" (im Export)\n"+
        "Davon zum Abgleich vorgesehen: "+plan.missed.reduce((n,m)=>n+m.missed_count,0)+"\n"+
        (parsed.duplicates?"Doppelte Angriffe erkannt: "+parsed.duplicates+"\n":"")+
        (plan.apiMatched.length?"Als API-Krieg wiedererkannt: "+plan.apiMatched.length+"\n":"")+
        (plan.partial.length?"Neue Kriege mit offenen Angaben: "+plan.partial.length+" · Übernahme optional\n":"");
      if(parsed.priorMissed?.length){
        const confirmed=parsed.priorMissed.filter(m=>knownMisses.some(row=>row.war_key===m.war_key&&
          row.player_tag===m.player_tag&&row.missed_count===m.missed_count));
        summary+="Ältere Fehlangriffszeilen bereits belegt: "+confirmed.length+" aus "+
          new Set(confirmed.map(m=>m.war_key)).size+" gespeicherten Kriegen.\n";
        if(confirmed.length<parsed.priorMissed.length)summary+=(parsed.priorMissed.length-confirmed.length)+
          " ältere Zeilen weichen ab oder fehlen. Separat mit dem zugehörigen Attack Log prüfen.\n";
      }
      const missingMissedKinds=[["normal","CW"],["cwl","CWL"]].filter(([kind])=>
        parsed.wars.some(w=>w.war_type===kind)&&
        !reports.some((r,i)=>!skipped.some(s=>s.index===(r.duplicateOf??i))&&r.hasMissed&&(!r.kinds.length||r.kinds.includes(kind))));
      if(missingMissedKinds.length)summary+="Kein Export verpasster Angriffe für "+
        missingMissedKinds.map(([,label])=>label).join(" und ")+".\n";
      const recovered=plan.insert.filter(w=>overlaps.some(a=>a.war_key===verified.verified.get(w.war_key)&&a.finalized===false));
      if(recovered.length)summary+="Vorläufige API-Kriege mit vollständigem Export: "+recovered.length+" · "+recovered.map(w=>w.opponent_name).join(", ")+"\n";
      summary+="Zum Abgleich vorgesehene Kriege: "+(plan.insert.length+plan.extend.length)+"\n";
      if(conflicts.size)summary+="Konflikte: "+conflicts.size+"\n"+parsed.wars
        .filter(w=>conflicts.has(w.war_key)).slice(0,8)
        .map(w=>formatDate(w.started_at)+" · "+w.opponent_name+" · "+
          (verified.conflicts.some(x=>x.importKey===w.war_key)?"Angriffe, Aufstellung oder Fehlangriffe nicht eindeutig":"Abweichende gespeicherte Daten oder Kriegskennung")).join("\n")+"\n";
      if(parsed===empty)summary=(ctx.clanName||ctx.clanTag)+" · ClashPerk\n";
      summary+="Zusätzliche Belege · "+plan.review.added+" neu · "+plan.review.enriched+" ergänzbar · "+plan.review.identical+" identisch\n";
      if(plan.omittedLeagueGroups)summary+="CWL-Zusatzbelege für "+plan.omittedLeagueGroups+" Gruppe(n) ausgelassen: Kriegszuordnung nicht vollständig.\n";
      if(extra.length||evidence.skipped.length)summary+="\n"+evidence.notes.join("\n")+"\nQuelle prüfen · "+ctx.clanTag+
        ". Nicht eindeutig zuordenbare Zusatzdaten bleiben unberührt. Zeiträume bleiben getrennt.\n";
      summary=importOverview({fileCount:reports.length,duplicates:reports.filter(r=>r.duplicateOf!==undefined).length,
        skipped:evidence.skipped,plan,parsed,conflicts:conflicts.size})+"\n\n"+summary;
      summary+="\nGeprüfte Dateien\n"+reportedFiles;
      const importantWarnings=parsed.warnings.filter(w=>!w.includes("Kriege ohne vollständigen Angriffsnachweis"));
      if(importantWarnings.length)summary+="\n\nHinweis: "+importantWarnings.join(" ");
      if(conflicts.size&&(plan.insert.length||plan.extend.length||plan.review.added||plan.review.enriched)&&askAction){
        const decision=await askAction({title:"Konflikte ausschließen?",message:summary,
          buttons:[{value:"safe",text:"Nur eindeutige Daten prüfen"},{value:"cancel",text:"Abbrechen"}]});
        if(decision?.value!=="safe")return;
        summary+="\n\n"+conflicts.size+" Konflikte werden ausgeschlossen.";
      }else if(conflicts.size){
        if(askAction)await askAction({title:"ClashPerk-Historie prüfen",message:summary,
          buttons:[{value:"cancel",text:"Schließen",primary:true}]});
        throw Error(conflicts.size+" Kriege lassen sich nicht eindeutig zuordnen. Nichts wurde importiert.");
      }
      if(!plan.insert.length&&!plan.extend.length&&!plan.review.added&&!plan.review.enriched){
        if(askAction)await askAction({title:"ClashPerk-Historie prüfen",message:summary,
          buttons:[{value:"cancel",text:"Schließen",primary:true}]});
        importNotice(evidence.skipped.length?"Keine neuen eindeutig zuordenbaren Daten. Nicht übernommene Dateien siehe Vorschau.":extra.length?"Alle Belege sind bereits gespeichert.":"Alle passenden Kriege sind bereits gespeichert.");
        return;
      }
      const title="ClashPerk-Historie prüfen";
      let accepted;
      if(plan.partial.length&&askAction){
        const complete=planClashPerkMerge(parsed,old,{...mergeOptions,includePartial:false});
        const canImportComplete=complete.insert.length+complete.extend.length>0&&
          !evidence.facts.some(f=>f.kind==="round"&&plan.partial.includes(f.scope));
        const selected=canImportComplete?await prepare(complete):null;
        if(selected&&selected.review.snapshot!==plan.review.snapshot)throw Error("Daten geändert. Bitte erneut prüfen.");
        const choice=await askAction({title,message:summary,buttons:[
          ...(canImportComplete?[{value:"complete",text:"Ohne neue Teilkriege",primary:true}]:[]),
          {value:"all",text:"Mit Teilkriegen übernehmen",primary:!canImportComplete},
          {value:"cancel",text:"Abbrechen"}
        ]});
        accepted=choice?.value==="complete"||choice?.value==="all";
        if(choice?.value==="complete")plan=selected;
      }else accepted=await confirmAction(summary,{title,
        confirmText:extra.length?"Geprüfte Belege übernehmen":parsed.missedOnly?"Fehlangriffe ergänzen":"Geprüfte Kriege übernehmen"});
      if(!accepted){
        importNotice("Import abgebrochen. Es wurden keine Daten verändert.");return;
      }
      if(conflicts.size)plan={...plan,conflicts:[]}; // plan contains only independently accepted rows
      const totalMissed=plan.missed.reduce((n,m)=>n+m.missed_count,0);
      if(!stillCurrent())throw Error("Clan gewechselt. Bitte Import neu starten.");
      importNotice("ClashPerk-Historie wird gespeichert …");
      const result=await commitClashPerkMerge(sb,plan,{clanId,
        clanTag:ctx.clanTag,assertCurrent:stillCurrent,onProgress:notice});
      // A pending pre-upload load may still return old rows. Force a fresh
      // post-commit query; the monotonic version fences its stale response.
      await load(true);
      // Read the stored rows back (read-only) and compare them with what was confirmed.
      const verification=await verifyStoredImport(sb,clanId,ctx.clanTag,plan);
      importNotice((extra.length||!plan.insert.length&&!plan.extend.length?
        "✓ "+(plan.review.added+plan.review.enriched)+" Belege und "+(result.inserted+result.extended)+" Kriege übernommen.":
        parsed.missedOnly?
        "✓ "+result.extended+" vorhandene Kriege abgeglichen, "+totalMissed+
        " nachgewiesene verpasste Angriffe geprüft. Fehlende Angaben bleiben unbekannt.":
        "✓ "+plan.logicalNew+" neue Kriege, "+result.attacks+
        " eigene Angriffe und "+totalMissed+
        " nachgewiesene verpasste Angriffe abgeglichen. "+
        (plan.apiMatched.length?plan.apiMatched.length+
          " bereits bekannte API-Kriege statistisch zusammengeführt. ":"")+
        (result.reconciledLegacyAttacks>0?
          result.reconciledLegacyAttacks+
          " ältere Angriffsnummern sicher angeglichen (Sterne und Ziele unverändert). ":"")+
        (result.enrichedAttacks>0?result.enrichedAttacks+" historische Angriffe um Rathauslevel ergänzt. ":"")+
        (plan.partial.some(key=>plan.insert.some(w=>w.war_key===key))?"Teilweise belegte Kriege wurden gekennzeichnet.":""))+
        " "+verificationText(verification),
        verification.status==="verified"?"success":verification.status==="mismatch"?"error":"status");
      notify("✓ ClashPerk-Statistiken abgeglichen");
    }finally{importing=false;$("statsImportButton").disabled=false;emitImportInfo()}
  }
  async function importSelectedFiles(files){
    const chosen=Array.from(files||[]);
    if(!chosen.length)return;
    if(chosen.length===1&&/\.json$/i.test(chosen[0].name||""))
      return importFile(chosen[0]);
    if(chosen.some(f=>!/\.xlsx$/i.test(f.name||"")))
      throw Error("Bitte nur ClashPerk-XLSX-Dateien oder einzeln eine Statistik-JSON-Datei auswählen.");
    return importClashPerkFiles(chosen);
  }
  // Same handling as the file picker of the statistics page (error text, toast, scroll); also used by the app shell.
  async function runImport(files){
    try{await importSelectedFiles(files);return{ok:true}}catch(e){
      importNotice("Import fehlgeschlagen: "+String(e.message||e),"error");
      notify("Import fehlgeschlagen – Hinweis beim Upload prüfen");
      $("statsFeedback")?.scrollIntoView({block:"nearest",behavior:"smooth"});
      return{ok:false,message:String(e.message||e)};
    }
  }
  function importState(){
    const ctx=context(),enabled=!!ctx.active&&!!ctx.clanId;
    return{canImport:enabled&&(ctx.role==="owner"||ctx.role==="editor"),importing,clanId:enabled?ctx.clanId:null,role:enabled?ctx.role:null,...importInfo,feedback:{...importInfo.feedback}};
  }
  async function captureCwl(payload){
    const ctx=context();
    if(!ctx.active||!ctx.clanId||scope!==ctx.clanId)return;
    const normal=payload?.currentWar;
    const snap=sanitizeSnapshot(payload);
    const ended=[];
    if(normal?.state==="warEnded"&&cleanTag(normal.clan?.tag)===cleanTag(ctx.clanTag)&&normal.startTime)
      ended.push("normal:"+normal.startTime);
    if(snap&&cleanTag(snap.clanTag)===cleanTag(ctx.clanTag)){
      for(const round of snap.rounds){
        if(round.available&&round.state==="warEnded"&&round.warTag)ended.push("cwl:"+round.warTag);
      }
    }
    const unseen=ended.filter(key=>!lastCapture.has(ctx.clanId+":"+key));
    if(!unseen.length)return;
    // The autonomous collector verifies API coverage and is the sole writer
    // of live war evidence. A display snapshot can only refresh our read model.
    unseen.forEach(key=>lastCapture.add(ctx.clanId+":"+key));
    await load(true);
  }
  // Current API profile of one player and the other accessible clans of that player: used by the buttons of the existing profile and by the profile of the app shell.
  // null = the clan or the session changed meanwhile (nothing may be shown); otherwise {ok, text} resp. {clans, intro, note} or {text}.
  async function currentProfileOf(tag){
    const ctx=context();
    if(!ctx.active||scope!==ctx.clanId)return null;
    if(!sb.functions?.invoke)return{ok:false,text:"Aktuelle Profile sind hier nicht verfügbar."};
    const clan=ctx.clanId,atVersion=version;
    try{
      const {data,error}=await sb.functions.invoke("coc-player-profile",{body:{clanId:clan,playerTag:tag}});
      if(scope!==clan||context().clanId!==clan||version!==atVersion)return null;
      const p=data?.profile;
      if(error||!data?.ok||!p||cleanTag(p.tag)!==cleanTag(tag)||!Number.isInteger(p.townHallLevel))throw Error("profile_unavailable");
      const checked=Number.isFinite(Date.parse(p.checkedAt))?new Date(p.checkedAt).toLocaleString("de-AT"):"gerade";
      return{ok:true,text:"Aktueller API-Stand: "+p.name+" · RH "+p.townHallLevel+(p.clan?" · Clan: "+p.clan.name:" · Ohne Clan")+
        " · geprüft: "+checked+". Historische RH der Angriffe bleiben unverändert."};
    }catch{
      return scope===clan?{ok:false,text:"Aktuelles Profil nicht abrufbar. Bitte Anmeldung, Nachweise und API-Verfügbarkeit prüfen."}:null;
    }
  }
  async function linkedClansOf(tag){
    const ctx=context();
    if(!ctx.active||scope!==ctx.clanId)return null;
    const clan=ctx.clanId,atVersion=version;
    try{
      const result=await loadAccessiblePlayerHistory(sb,tag,clan);
      // Never show stale private data after switching clans or sessions.
      if(scope!==clan||context().clanId!==clan||version!==atVersion)return null;
      if(!result.clans.length)return{ok:true,text:"Keine weiteren dokumentierten Angriffe in zugänglichen Clans gefunden."};
      return{ok:true,intro:"Weitere zugängliche Clan-Profile (getrennt, keine globale Summe):",
        clans:result.clans.map(c=>({name:String(c.clanName||""),tag:String(c.clashTag||""),
          rest:c.recordedAttacks+" dokumentierte Angriffe · "+c.rawThreeStarRate+" % 3★ · "+new Date(c.latestAttackDate).toLocaleDateString("de-AT")+
            (c.latestDocumentedTh?" · Zuletzt belegtes RH "+c.latestDocumentedTh:"")+(c.possibleDuplicateSources?" · Mehrere Datenquellen, Rohwerte":"")})),
        note:"Nur Clans mit bestehender Berechtigung. Alte Angriffsdaten sind keine aktuellen API-Profildaten."+(result.truncated?" Auswahl unvollständig; keine abschließende Gesamtstatistik.":"")};
    }catch{
      return scope===clan?{ok:false,text:"Weitere Clan-Daten derzeit nicht abrufbar. Bitte Anmeldung und Berechtigungen prüfen."}:null;
    }
  }
  function bind(){
    const e=id=>$(id);
    e("statsSectionTabs")?.addEventListener("click",event=>{
      const button=event.target.closest("button[data-stats-section]");
      if(!button)return;
      setStatsSection(button.dataset.statsSection);
      if(section!=="ranked")render();
    });
    e("sx-profile")?.addEventListener("click",async event=>{
      const button=event.target.closest("button[data-current-profile]");
      if(!button||button.disabled)return;
      const host=button.parentElement?.querySelector(".stats-current-profile-result");
      const ctx=context();
      if(!host||!ctx.active||scope!==ctx.clanId)return;
      button.disabled=true;host.textContent="Aktuelles Spielerprofil wird geprüft …";
      try{
        const r=await currentProfileOf(button.dataset.currentProfile);
        if(r&&button.isConnected)host.textContent=r.text;
      }finally{
        if(button.isConnected)button.disabled=false;
      }
    });
    e("sx-profile")?.addEventListener("click",async event=>{
      const button=event.target.closest("button[data-linked-player]");
      if(!button||button.disabled)return;
      const host=button.parentElement?.querySelector(".stats-linked-history-result");
      const ctx=context();
      if(!host||!ctx.active||scope!==ctx.clanId)return;
      button.disabled=true;host.textContent="Berechtigte Clans werden geprüft …";
      try{
        const r=await linkedClansOf(button.dataset.linkedPlayer);
        if(!r||!button.isConnected)return;
        if(!r.clans)host.textContent=r.text;
        else host.innerHTML="<p>"+esc(r.intro)+"</p><ul>"+r.clans.map(c=>"<li><strong>"+esc(c.name)+"</strong> ("+esc(c.tag)+"): "+esc(c.rest)+"</li>").join("")+"</ul><small>"+esc(r.note)+"</small>";
      }finally{
        if(button.isConnected)button.disabled=false;
      }
    });
    e("statsRefresh")?.addEventListener("click",async()=>{
      const {active,clanId}=context();
      if(!active || !clanId || manual?.clanId===clanId || importing || (loading && loadingClan===clanId))return;
      const run=manual={clanId,epoch:version+1,errors:new Set(),details:[]};
      const history=load();
      const epoch=version;
      for(const entry of rankSnapshots.values())if(!entry.busy)entry.at=0;
      const ranked=readRanked();
      const projection=workspace?.refreshRanked();
      const current=()=>epoch===version && context().active && context().clanId===clanId;
      try{
        const results=await Promise.allSettled([history,ranked,rankedView?.refresh(ranked),projection]);
        if(!current())return;
        const [warsRead,latest,view,overview]=results;
        if(overview.status==="rejected" || overview.value===false)run.errors.add("Ranked-Überblick");
        if(warsRead.status==="rejected")run.errors.add("Kriegshistorie");
        if(latest.value?.error || !Array.isArray(latest.value?.data?.rows))run.errors.add("Ranked");
        if(view.status==="rejected" || view.value===false)run.errors.add("Ranked-Auswahl");
        const reports=await Promise.allSettled(run.details);
        if(!current())return;
        if(reports.some(r=>r.value!==true))run.errors.add("Kriegsbericht");
        if(run.errors.size)
          notice("Aktualisierung unvollständig · "+[...run.errors].join(", ")+". Bitte erneut prüfen.","error");
        else notice("Kriege und Ranked geprüft · "+new Date().toLocaleTimeString("de-AT")+" · "+statsLoadNotice(wars));
      }finally{if(manual===run)manual=null}
    });
    e("statsImportButton")?.addEventListener("click",()=>e("statsImportFile").click());
    e("statsImportFile")?.addEventListener("change",async ev=>{
      try{await runImport(ev.target.files)}
      finally{ev.target.value=""}
    });
    document.querySelector('[data-view="stats"]')?.addEventListener("click",()=>{if(scope===context().clanId){
      render();
      if(strategicSnapshot&&Date.now()-strategicSnapshot.at<60000)return;
    }
    load()});
  }
  bind();
  setStatsSection(section);
  async function readStrategicHistory(members,{allowRecent=false}={}){
    const ctx=context();
    if(!ctx.active||!ctx.clanId||!ctx.clanTag||!["owner","editor"].includes(ctx.role))throw Error("strategic_access");
    // Only the read-only preview may reuse a recently completed, same-scope
    // history load. Publication still requests fresh evidence. Source access
    // is revalidated below on both paths.
    const recent=strategicSnapshot,age=Date.now()-(recent?.at??0);
    if(!(allowRecent&&!loading&&memberFormHistory&&recent?.version===version&&scope===ctx.clanId&&
      recent.clanId===ctx.clanId&&recent.clanTag===ctx.clanTag&&recent.role===ctx.role&&age>=0&&age<=30000))
      await load(true);
    const captured=strategicSnapshot,history=memberFormHistory;
    const valid=()=>captured&&strategicSnapshot===captured&&version===captured.version&&scope===ctx.clanId&&
      context().active&&context().clanId===ctx.clanId&&context().role===ctx.role&&context().clanTag===ctx.clanTag;
    if(!valid()||!history)throw Error("strategic_history_unavailable");
    const {data:visible,error}=await sb.from("cwl_clans").select("id").in("id",captured.sourceIds);
    if(error||!Array.isArray(visible)||!valid()||captured.sourceIds.some(id=>!visible.some(c=>c.id===id)))throw Error("strategic_history_scope");
    const {adaptStrategicHistory}=await import("./cwl-strategic-history-adapter.mjs");
    if(!valid()||!history.cwlScope)throw Error("strategic_history_scope");
    const result=adaptStrategicHistory({history,members,selectedClanId:ctx.clanId,authorizedClanIds:captured.sourceIds,snapshotAt:captured.at,asOf:captured.at,cwlScope:history.cwlScope});
    return {...result,sourceClanCount:new Set(captured.sourceIds).size};
  }
  return {load,reset,render,captureCwl,readStrategicHistory};
}

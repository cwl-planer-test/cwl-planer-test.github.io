const markup = value => String(value ?? "").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const locale = new Intl.NumberFormat("de-AT",{maximumFractionDigits:2});
const percent = new Intl.NumberFormat("de-AT",{style:"percent",maximumFractionDigits:1});
const date = new Intl.DateTimeFormat("de-AT",{dateStyle:"medium",timeZone:"Europe/Vienna"});
const dateTime = new Intl.DateTimeFormat("de-AT",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Vienna"});
const value = number => Number.isFinite(number) ? locale.format(number) : "–";
const rate = number => Number.isFinite(number) ? percent.format(number) : "–";
const duration = number => Number.isFinite(number) ? Math.floor(Math.round(number)/60)+" m "+Math.round(number)%60+" s" : "–";
const signed = number => Number.isFinite(number) && number>0 ? "+"+value(number) : value(number);
const count = side => side?.limit==null ? value(side?.count) : value(side?.count)+" / "+value(side.limit);
const league = entry => entry.tierName?.replace("Legend League","Legenden-Liga")
  || ({105000034:"Legenden-Liga III",105000035:"Legenden-Liga II",105000036:"Legenden-Liga I"})[entry.tierId]
  || (entry.tierId>=105000001&&entry.tierId<=105000033 ? "Liga "+(entry.tierId-105000000) : "Liga unbekannt");
function seasonDate(id) {
  const ms = /^\d{10}$/.test(id) ? Number(id)*1000 : /^\d{4}-\d{2}-\d{2}$/.test(id) ? Date.parse(id) : NaN;
  return Number.isFinite(ms) ? date.format(ms) : "Saison "+id;
}
const playerName = row => row.summary.name || row.player_tag || "Spieler";
const sourceNote = row => {
  const entry = row.summary;
  if (row.active) return "Laufend";
  if (entry.source === "history") return "Historischer Import";
  return entry.phase === "finished" ? "Abgeschlossen" : "Abschluss offen";
};
const dataCoverage = entry => entry.attack.complete && entry.defense.complete
  ? "Kampflog vollständig" : entry.attack.hasLog || entry.defense.hasLog ? "Kampflog teilweise erfasst" : "Kampflog nicht verfügbar";
const viewLabels = {all:"Gesamt",attack:"Angriff",defense:"Defense"};
const detailLabels = {overview:"Übersicht",log:"Kampflog",history:"Ligaverlauf"};
const sides = {attack:"Angriffe",defense:"Verteidigungen"};
const sortOptions = {
  all:[["trophies","Gesamttrophäen"],["attack","Angriffe"],["defense","Verteidigungen"],["placement","Turnierplatz"],["name","Spielername"]],
  attack:[["trophies","Angriffstrophäen"],["average","Ø Trophäen"],["triples","Triple-Quote"],["stars","Ø Sterne"],["destruction","Ø Zerstörung"],["name","Spielername"]],
  defense:[["trophies","Defense-Trophäen"],["average","Ø Trophäen"],["triples","Wenigste erhaltene Triples"],["destruction","Niedrigste Ø Zerstörung"],["name","Spielername"]]
};
function sortMetric(row, mode, choice) {
  const s = row.summary;
  const side = s[mode];
  if (mode==="all") return {trophies:s.totalTrophies,attack:s.attack.count,defense:s.defense.count,placement:s.placement}[choice];
  return {trophies:mode==="defense" ? side.totalTrophies ?? side.trophies : side.trophies,
    average:side.averageTrophies,triples:side.tripleRate,stars:side.averageStars,destruction:side.averageDestruction}[choice];
}
function compare(left,right,mode,choice) {
  if (choice!=="name") {
    const a=sortMetric(left,mode,choice), b=sortMetric(right,mode,choice);
    if (Number.isFinite(a)!==Number.isFinite(b)) return Number.isFinite(a) ? -1 : 1;
    if (Number.isFinite(a) && a!==b) {
      const ascending=choice==="placement" || mode==="defense" && ["triples","destruction"].includes(choice);
      return ascending ? a-b : b-a;
    }
  }
  return playerName(left).localeCompare(playerName(right),"de-AT");
}
const buttons = (items,selected,kind) => Object.entries(items).map(([id,label])=>
  '<button type="button" class="stats-section-tab" data-ranked-action="'+kind+'" data-value="'+id+
  '" aria-pressed="'+(id===selected)+'">'+label+"</button>").join("");
const options = (values,selected) => values.map(([key,label])=>'<option value="'+markup(key)+'"'+
  (String(key)===selected ? " selected" : "")+">"+markup(label)+"</option>").join("");
const metricFact = (label,text,samples,side) => '<div><dt>'+label+'</dt><dd>'+text+(samples>0 ?
  ' <small>aus '+value(samples)+(side==='attack'?(samples===1?' Angriff':' Angriffen'):(samples===1?' Verteidigung':' Verteidigungen'))+'</small>' : '')+'</dd></div>';
const highlight = (label,text) => '<div><dt>'+label+'</dt><dd>'+text+'</dd></div>';
const rowStats = (entry,mode) => {
  if (mode==="all") return [
    ["Gesamt",value(entry.totalTrophies)],["Angriffe",count(entry.attack)],["Defense",count(entry.defense)],
    ["Turnierplatz",entry.placement ? "#"+value(entry.placement) : "–"]
  ];
  const side=entry[mode];
  const trophyLabel=mode==="defense" && side.totalTrophies==null ? "Trophäen im Log" : "Trophäen";
  const trophies=mode==="defense" ? side.totalTrophies ?? side.trophies : side.trophies;
  return [[sides[mode],count(side)],[trophyLabel,signed(trophies)],["Ø Trophäen",value(side.averageTrophies)],
    [mode==="attack" ? "Triple-Quote" : "Erh. Triples",rate(side.tripleRate)],["Ø Sterne",value(side.averageStars)],
    ["Ø Zerstörung",rate(side.averageDestruction==null ? null : side.averageDestruction/100)]];
};
const formatMatch = row => row.at && Number.isFinite(Date.parse(row.at)) ? dateTime.format(Date.parse(row.at)) : null;
function fightCard(row,side,layout) {
  const tone = row.kind==="credit" ? "credit" : row.stars===3 ? side==="attack" ? "triple" : "received" : "";
  const time=formatMatch(row);
  const title=row.kind==="credit" ? "Automatische Gutschrift" : row.opponent || "Gegner unbekannt";
  const subtitle=[row.opponentTownHall ? "RH "+row.opponentTownHall : null,time,row.duration!=null ? duration(row.duration) : null].filter(Boolean).join(" · ");
  if (row.kind==="credit") return '<li data-tone="credit" class="ranked-fight-credit"><strong>'+
    markup(signed(row.trophies))+' 🏆</strong><span>Automatische Gutschrift'+
    (row.slots ? " bei "+value(row.slots)+" offenen Defense-Slots" : "")+'</span></li>';
  const stars=row.stars==null ? "– ★" : "★".repeat(row.stars)+"☆".repeat(3-row.stars);
  const destruction=rate(row.destruction==null ? null : row.destruction/100);
  return '<li data-tone="'+tone+'"><div class="ranked-fight-name"><b>'+markup(title)+'</b>'+
    (layout==="list" && subtitle ? '<small>'+markup(subtitle)+'</small>' : '')+
    '</div><span class="ranked-fight-score"><span aria-label="'+
    (row.stars==null ? "Sterne unbekannt" : row.stars+" Sterne")+'">'+stars+'</span><small>'+destruction+
    '</small></span><strong aria-label="'+markup(signed(row.trophies))+' Trophäen">'+markup(signed(row.trophies))+' 🏆</strong></li>';
}
function fightColumn(detail,side,layout,shownSide) {
  const entry=detail.summary, sideData=entry[side];
  const rows=detail[side+"_rows"];
  const credits=side==="defense" && sideData.unloggedCredit ? [{kind:"credit",trophies:sideData.unloggedCredit,slots:sideData.unloggedCreditSlots}] : [];
  const items=rows?.length || credits.length ? [...(rows ?? []),...credits].map(row=>fightCard(row,side,layout)).join("") : "";
  return '<section class="ranked-fight-side" data-mobile-shown="'+(side===shownSide)+'"><h4>'+sides[side]+
    ' <small>'+count(sideData)+'</small></h4>'+
    (items ? '<ol class="ranked-fights" data-layout="'+layout+'">'+items+'</ol>' :
    '<p class="stats-note">'+(rows ? "Keine Kämpfe im erfassten Log." : "Für dieses Turnier ist kein Kampflog verfügbar.")+'</p>')+
    '</section>';
}
function summarySide(entry,side) {
  const fact=(label,text,samples)=>metricFact(label,text,samples,side);
  const s=entry[side];
  const trophyTotal=side==="attack" ? s.trophies : s.totalTrophies ?? s.trophies;
  const values=[
    fact(side==="defense" && s.totalTrophies==null ? "Trophäen im Kampflog" : "Trophäen",signed(trophyTotal)),
    ...(side==="defense" && s.creditTrophies!=null ? [fact("Davon ohne Kampf",signed(s.creditTrophies))] : []),
    fact("Ø Trophäen / Kampf",value(s.averageTrophies),s.trophySamples),
    fact("Ø Sterne",value(s.averageStars),s.starSamples),
    fact("Ø Zerstörung",rate(s.averageDestruction==null ? null : s.averageDestruction/100),s.destructionSamples),
    fact(side==="attack" ? "Eigene Triples" : "Erhaltene Triples",
      s.triples==null ? "–" : value(s.triples)+" · "+rate(s.tripleRate),s.tripleSamples),
    ...(side==="attack" ? [fact("Ø Angriffsdauer",duration(s.averageDuration),s.durationSamples)] : [])
  ];
  return '<section><h4>'+sides[side]+'</h4><dl class="ranked-metrics">'+values.join("")+'</dl></section>';
}
function historyRows(rows,selected) {
  return rows.map(({summary:s,active},i)=>{
    const earlier=rows[i+1]?.summary;
    const movement=earlier && s.tierId && earlier.tierId && s.tierId!==earlier.tierId && s.seasonId!==earlier.seasonId
      ? (s.tierId>earlier.tierId ? "↑ Liga gestiegen" : "↓ Liga gesunken") : "";
    const label=sourceNote({summary:s,active});
    return '<li><button type="button" data-ranked-action="history" data-season="'+markup(s.seasonId)+
      '" data-group="'+markup(s.groupTag)+'" aria-current="'+(s.seasonId===selected.seasonId && s.groupTag===selected.groupTag)+'">'+
      '<span><b>'+markup(league(s))+'</b><small>'+markup(seasonDate(s.seasonId)+" · "+label+(movement ? " · "+movement : ""))+
      '</small></span><span><b>'+value(s.totalTrophies)+' 🏆</b><small>'+markup((s.placement ? "#"+s.placement+" · " : "")+
        count(s.attack)+" AG · "+count(s.defense)+" DEF")+'</small></span></button></li>';
  }).join("");
}

export function createRankedView({root,sb,context,readRanked,onProfile,onSeason}) {
  const filters = root.querySelector(".ranked-filters");
  const results = root.querySelector(".ranked-results");
  const resultsStatus = root.querySelector(".ranked-list-status");
  const detail = root.querySelector(".ranked-detail");
  const detailBody = root.querySelector(".ranked-detail-body");
  const modeHost = root.querySelector(".ranked-modes");
  const syncStatus = root.querySelector(".ranked-sync");
  const controls = Object.fromEntries([...root.querySelectorAll("[data-ranked-filter]")].map(el=>[el.dataset.rankedFilter,el]));
  let clan, epoch=0, selectionEpoch=0, opened=false, overview=new Map(), overviewRequests=new Map();
  const rowKey=row=>JSON.stringify([row.player_tag,row.summary.seasonId,row.summary.groupTag]);
  let origin, backToOverview;
  function returnToList(){
    selectionEpoch++;selected=null;playerData=null;
    visibleRows=renderList();
    if(backToOverview){
      const back=backToOverview;
      backToOverview=null;back();return;
    }
    const target=[...results.querySelectorAll("button")].find(b=>b.dataset.key===origin?.key && b.dataset.rankedAction===origin.action);
    (target||controls.search).focus({preventScroll:true});
    if(target)window.scrollBy(0,target.getBoundingClientRect().top-origin.top);
    origin=null;
  }
  let selected, playerData, playerError, view, side, layout, mode, sort, search, tier, townHall, season;
  function reset() {
    origin=backToOverview=null;visibleRows=[];clan=null;epoch++;selectionEpoch++;opened=false;overview.clear();overviewRequests.clear();
    selected=null;playerData=null;playerError=false;view="overview";side="attack";layout="tiles";
    mode="all";sort="trophies";search="";tier="";townHall="";season="";
    controls.search.value="";
    results.replaceChildren();detailBody.replaceChildren();syncStatus.textContent="";resultsStatus.textContent="";
    filters.hidden=true;results.hidden=false;detail.hidden=true;
  }
  let visibleRows=[];
  reset();

  function renderList() {
    const focus=root.ownerDocument.activeElement;
    const keep=results.contains(focus)||modeHost.contains(focus);
    const state=overview.get(season), rows=state?.data?.rows ?? [];
    const seasons=[...(state?.data?.seasons ?? overview.get("")?.data?.seasons ?? [])];
    if(season && !seasons.includes(season))seasons.push(season);
    const sync=state?.data?.sync;
    const term=search.trim().toLocaleLowerCase("de-AT");
    const filtered=rows.filter(row=>(!term || (playerName(row)+" "+row.player_tag).toLocaleLowerCase("de-AT").includes(term))
      && (!tier || String(row.summary.tierId)===tier) && (!townHall || String(row.summary.townHallLevel)===townHall));
    filtered.sort((a,b)=>compare(a,b,mode,sort));
    filters.hidden=false;results.hidden=!!selected;detail.hidden=!selected;
    syncStatus.textContent=sync?.last_success_at ? "Zuletzt erfolgreich aktualisiert "+dateTime.format(Date.parse(sync.last_success_at))
      +(Date.now()-Date.parse(sync.last_success_at)>2*3600000 ? " · Datenstand älter als 2 Stunden" : "")+
      (sync.errors ? " · Einzelne Abrufe fehlgeschlagen" : "") : "";
    modeHost.innerHTML=buttons(viewLabels,mode,"mode");
    controls.season.innerHTML=options([["","Jeweils neuestes"],...seasons.sort((a,b)=>b.localeCompare(a,"de",{numeric:true}))
      .map(id=>[id,seasonDate(id)])],season);
    const tiers=new Map(rows.filter(r=>r.summary.tierId!=null).map(r=>[String(r.summary.tierId),league(r.summary)]));
    const halls=[...new Set(rows.map(r=>r.summary.townHallLevel).filter(Number.isFinite))].sort((a,b)=>b-a);
    const tierOptions=[...tiers].sort(([a],[b])=>Number(b)-Number(a));
    if (tier && !tiers.has(tier)) tierOptions.push([tier,"Gewählte Liga"]);
    if (townHall && !halls.includes(Number(townHall))) halls.push(Number(townHall));
    controls.tier.innerHTML=options([["","Alle Ligen"],...tierOptions],tier);
    controls.townHall.innerHTML=options([["","Alle Rathäuser"],...halls.map(level=>[level,"RH "+level])],townHall);
    controls.sort.innerHTML=options(sortOptions[mode],sort);
    filters.hidden=!!selected;
    resultsStatus.hidden=!!selected;
    if (!selected) {
      resultsStatus.textContent=!state ? "Ranked-Daten werden geladen …" : state.error
        ? (rows.length ? "Aktualisierung fehlgeschlagen. Gespeicherter Stand wird angezeigt." : "Ranked-Daten konnten nicht geladen werden.") : filtered.length ? filtered.length+" Spieler in der Auswahl"
        : rows.length ? "Keine Spieler für diese Filter." : "Für diese Auswahl sind noch keine Ranked-Turniere erfasst.";
      results.innerHTML='<ol class="ranked-leaderboard" data-mode="'+mode+'">'+filtered.map((row,i)=>{
        const s=row.summary;
        const metrics=rowStats(s,mode).map(([label,score])=>'<span class="ranked-row-stat"><small>'+label+
          '</small><b>'+score+'</b></span>').join("");
        const key=markup(rowKey(row)), name=markup(playerName(row));
        return `<li class="stats-action-row"><button type="button" data-ranked-action="player" data-key="${key}" aria-label="Profil von ${name}">
          <span class="ranked-clan-position" aria-label="Clanrang ${i+1}">${i+1}</span>
          <span class="ranked-player-name"><b><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 7 0 0 1 16 0v2"/></svg> ${name}</b></span></button>
          <button type="button" data-ranked-action="tournament" data-key="${key}">
          <span class="ranked-context"><span class="sr-only">Turnierdetails </span>${markup([league(s),s.townHallLevel ? "RH "+s.townHallLevel : "",sourceNote(row),season ? "" : seasonDate(s.seasonId)].filter(Boolean).join(" · "))}</span>
          ${metrics}<span aria-hidden="true" class="ranked-chevron">›</span></button></li>`;
      }).join("")+'</ol>';
    }
    if(keep)[...root.querySelectorAll("button")].find(b=>b.dataset.rankedAction===focus.dataset.rankedAction &&
      b.dataset.key===focus.dataset.key && b.dataset.value===focus.dataset.value)?.focus({preventScroll:true});
    return filtered;
  }
  function renderDetail(){
    const active=root.ownerDocument.activeElement;
    const restore=detail.contains(active) && active.dataset.rankedAction;
    paintDetail();
    if(restore)[...detail.querySelectorAll("button")].find(b=>JSON.stringify(b.dataset)===JSON.stringify(active.dataset))?.focus({preventScroll:true});
  }
  function paintDetail() {
    filters.hidden=!!selected;results.hidden=!!selected;resultsStatus.hidden=!!selected;detail.hidden=!selected;
    if (!selected) return;
    const row=playerData?.detail ?? selected, s=row.summary;
    const phase=sourceNote(row);
    const placement=s.placement || s.calculatedPlacement;
    const modeLabel={ranked:"Ranked",legend_modified:"Legenden-Liga mit Modifikatoren",legend1:"Legenden-Liga I · Defense mit Trophäenabzug"}[s.mode];
    root.querySelector(".ranked-detail-name").textContent=playerName(row);
    root.querySelector(".ranked-detail-context").textContent=[league(s),seasonDate(s.seasonId),phase,s.townHallLevel ? "RH "+s.townHallLevel : null].filter(Boolean).join(" · ");
    root.querySelector(".ranked-headline-metrics").innerHTML=[
      highlight("Gesamttrophäen",value(s.totalTrophies)),
      highlight(!s.placement && s.calculatedPlacement ? "Gruppenrang" : "Turnierplatz",placement ? "#"+value(placement) : "–"),
      highlight("Angriffstrophäen",signed(s.attack.trophies)),
      highlight(s.defense.totalTrophies==null?"Defense im Log":"Defense-Trophäen",signed(s.defense.totalTrophies ?? s.defense.trophies)),
      highlight("Angriffe",count(s.attack)),highlight("Defense",count(s.defense))
    ].join("");
    root.querySelector(".ranked-detail-tabs").innerHTML=buttons(detailLabels,view,"detail");
    const status=playerError ? "Spielerdetails konnten nicht geladen werden."+(playerData?" Gespeicherter Stand wird angezeigt.":"")
      : !playerData ? "Spielerdetails werden geladen …" : "";
    root.querySelector(".ranked-detail-status").textContent=status;
    if (view==="history") {
      detailBody.innerHTML=playerData?.history?.length ? '<ol class="ranked-history">'+historyRows(playerData.history,s)+'</ol>' : "";
      return;
    }
    if (view==="log") {
      detailBody.innerHTML='<div class="ranked-log-controls"><div class="ranked-log-switch" role="group" aria-label="Kampfseite">'+
        buttons({attack:"Angriffe",defense:"Defense"},side,"side")+
        '</div><div role="group" aria-label="Darstellung">'+buttons({tiles:"Kacheln",list:"Liste"},layout,"layout")+
        '</div></div>'+(playerData?.detail ? '<div class="ranked-columns">'+
          Object.keys(sides).map(key=>fightColumn(row,key,layout,side)).join("")+'</div>' : "");
      return;
    }
    const note=[modeLabel,dataCoverage(s),s.trophyDifference ? "Turniersumme und Kampflog weichen um "+value(s.trophyDifference)+" Trophäen ab." : null].filter(Boolean).join(" · ");
    detailBody.innerHTML='<p class="stats-note">'+markup(note)+'</p><div class="ranked-columns">'+
      Object.keys(sides).map(key=>summarySide(s,key)).join("")+'</div>';
  }

  async function load(force=false) {
    const contextNow=context();
    if (!contextNow.active || !contextNow.clanId) { reset(); return; }
    if (clan!==contextNow.clanId) { reset();clan=contextNow.clanId; }
    opened=true;
    const scope=clan, stamp=epoch, key=season;
    if (!selected) visibleRows=renderList();
    if (!force && overview.has(key)) return;
    if (overviewRequests.has(key) && !force) return;
    const pending=overviewRequests.get(key) ?? (readRanked?readRanked(key||null):Promise.resolve().then(()=>sb.rpc("cwl_ranked_overview",{p_clan:scope,p_season:key||null})));
    overviewRequests.set(key,pending);
    try {
      const {data,error}=await pending;
      if (epoch!==stamp || context().clanId!==scope) return;
      if (error || !Array.isArray(data?.rows) || data.rows.some(r=>!r.summary || (key && r.summary.seasonId!==key))) throw new Error("ranked_overview_unavailable");
      const previous=new Map(overview.get(key)?.data?.rows.map(r=>[r.player_tag,r]));
      for(const row of data.rows){
        const old=previous.get(row.player_tag);
        if(old && old.summary.seasonId===row.summary.seasonId &&
           old.summary.groupTag===row.summary.groupTag && Date.parse(row.observed_at)<Date.parse(old.observed_at))
          throw Error("ranked_stale_overview");
      }
      overview.set(key,{data});
      if(key && key===season)onSeason?.(data.rows);
    } catch {
      if (epoch!==stamp || context().clanId!==scope) return;
      const previous=overview.get(key)?.data;
      overview.set(key,{data:previous,error:true});
    } finally {
      if (overviewRequests.get(key)===pending) overviewRequests.delete(key);
    }
    if (season===key && !selected) visibleRows=renderList();
    return season===key && !overview.get(key)?.error;
  }
  async function loadPlayer(row,nextView,focus=false,seasonId=row.summary.seasonId,groupTag=row.summary.groupTag,refresh=false) {
    const stamp=++selectionEpoch, scope=clan, tag=row.player_tag;
    selected={...row,summary:{...row.summary,seasonId,groupTag}};
    if(!refresh)playerData=null;
    playerError=false;view=nextView;
    renderDetail();
    if (focus) {
      root.scrollIntoView({block:"start"});
      root.querySelector('[data-ranked-action="back"]').focus({preventScroll:true});
    }
    try {
      const {data,error}=await sb.rpc("cwl_ranked_player",{p_clan:scope,p_player:tag,p_season:seasonId,p_group:groupTag});
      if (stamp!==selectionEpoch || context().clanId!==scope) return;
      if (error || !data?.detail?.summary || !Array.isArray(data.history) ||
          (refresh && Date.parse(data.detail.observed_at)<Date.parse(playerData?.detail?.observed_at)) || data.detail.summary.seasonId!==seasonId ||
          (data.detail.summary.groupTag??"")!==(groupTag??"") ||
          (data.detail.player_tag && data.detail.player_tag!==tag)) throw new Error("ranked_player_unavailable");
      playerData={history:data.history,detail:{...data.detail,player_tag:tag}};
    } catch {
      if (stamp!==selectionEpoch || context().clanId!==scope) return;
      playerError=true;
    }
    renderDetail();
    return !playerError;
  }
  root.addEventListener("input",event=>{
    if (event.target!==controls.search) return;
    search=controls.search.value;visibleRows=renderList();
  });
  root.addEventListener("change",event=>{
    const target=event.target;
    if (target===controls.season) {season=target.value;tier="";townHall="";void load();return;}
    if (target===controls.tier) tier=target.value;
    else if (target===controls.townHall) townHall=target.value;
    else if (target===controls.sort) sort=target.value;
    else return;
    visibleRows=renderList();
  });
  root.addEventListener("click",event=>{
    const button=event.target.closest("[data-ranked-action]");
    if (!button) return;
    const {rankedAction:action,value:next}=button.dataset;
    if (action==="mode") {mode=next;sort="trophies";visibleRows=renderList();}
    if (action==="player" || action==="tournament") {
      const row=visibleRows.find(r=>rowKey(r)===button.dataset.key);
      if(!row)return;
      root.querySelector('[data-ranked-action="back"]').textContent="← Zur Clan-Rangliste";
      origin={key:rowKey(row),action,top:button.getBoundingClientRect().top};
      if(action==="player" && onProfile){button.focus({preventScroll:true});return onProfile(row)}
      void loadPlayer(row,"overview",true);
      return;
    }
    if (action==="back") {returnToList();return;}
    if (action==="history") {void loadPlayer(selected,"overview",true,button.dataset.season,button.dataset.group);return;}
    if (action==="detail") {view=next;renderDetail();}
    if (action==="side") {side=next;renderDetail();}
    if (action==="layout") {layout=next;renderDetail();}
    if (next) root.querySelector('[data-ranked-action="'+action+'"][data-value="'+next+'"]')?.focus({preventScroll:true});
  });
  return {
    openPlayer:(row,back)=>{
      backToOverview=back;
      root.querySelector('[data-ranked-action="back"]').textContent=back?"← Zum Überblick":"← Zur Clan-Rangliste";
      if(origin?.key!==rowKey(row))origin=null;
      return loadPlayer(row,"overview",true);
    },
    show:()=>{if (!opened || context().clanId!==clan) void load();},
    async refresh(latest) {
      if(!opened)return true;
      const stamp=epoch, key=season, jobs=[load(true)];
      if(selected)jobs.push(loadPlayer(selected,view,false,selected.summary.seasonId,selected.summary.groupTag,true));
      const results=await Promise.allSettled(jobs);
      if(stamp!==epoch || context().clanId!==clan || key!==season)return false;
      if(key && latest){
        const {data,error}=await latest;
        if(stamp!==epoch || context().clanId!==clan || key!==season)return false;
        if(!error && Array.isArray(data?.rows))overview.set("",{data});
        else if(overview.has(""))overview.set("",{...overview.get(""),error:true});
      }
      return results.every(r=>r.value===true);
    },
    reset
  };
}

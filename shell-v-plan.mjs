// GENERIERT aus planner-ui/views/plan.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
import { h, icon, fmtNum } from "./shell-dom.mjs?v=1.74.0";
import { surface, row, list, chip, button, segmented, banner, emptyState, errorState, lockedPanel, thBadge, environmentHint } from "./shell-c-ui.mjs?v=1.74.0";
import { computePlan, participants, planToText, lineupPlayer } from "./shell-plan-adapter.mjs?v=1.74.0";
import { can, planEditable } from "./shell-permissions.mjs?v=1.74.0";
import { renderOnboarding } from "./shell-v-onboarding.mjs?v=1.74.0";
import { guestBanner } from "./shell-c-guest-notice.mjs?v=1.74.0";
import { draftBanner, pendingSuggestionsBanner } from "./shell-c-save-status.mjs?v=1.74.0";
import { liveDaySection, liveSelectedView, clashLineupItems, tagKey } from "./shell-c-live-day.mjs?v=1.74.0";
import { liveOverview } from "./shell-c-live-overview.mjs?v=1.74.0";
import { recapSection } from "./shell-c-season-views.mjs?v=1.74.0";
import { currentWarSection } from "./shell-c-current-war.mjs?v=1.74.0";
import { strategicAvailable } from "./shell-c-strategic-panel.mjs?v=1.74.0";
import { displayName } from "./shell-c-lineup-picker.mjs?v=1.74.0";
import { planToolsModel, planToolsPanel, planPerformance, sharedGaps, sharedGapsNote, copyChangesButton, copyFullPlan, whyButton } from "./shell-c-plan-tools.mjs?v=1.74.0";

// The same day conflict for several war days reads once, with its days ("Tag 1–7: …").
export function condenseDays(messages) {
  const parts = messages.flatMap(m => String(m).split(/(?=Tag \d+: )/)).map(s => s.trim()).filter(Boolean), byText = new Map(), other = [];
  for (const part of parts) {
    const m = /^Tag (\d+): (.+)$/.exec(part);
    if (!m) { if (!other.includes(part)) other.push(part); continue; }
    (byText.get(m[2]) || byText.set(m[2], new Set()).get(m[2])).add(Number(m[1]));
  }
  const ranges = days => [...days].sort((a, b) => a - b).reduce((out, d) => { const last = out.at(-1); if (last && d === last[1] + 1) last[1] = d; else out.push([d, d]); return out; }, [])
    .map(([a, b]) => a === b ? String(a) : `${a}${b === a + 1 ? " und " : "–"}${b}`).join(", ");
  return [...[...byText].map(([text, days]) => `Tag ${ranges(days)}: ${text}`), ...other];
}

export const planModel = state => {
  // Live app: the plan is exactly the one the existing app computed (API locks, strategic plan, 1 to 7 days). Never recomputed here.
  if (state.planSource === "app") return state.plan || { status: "error", message: "Der Plan wird gerade berechnet.", days: [], counts: {}, playedCounts: {} };
  const slots = state.cwl.sizeConfirmed ? state.cwl.size : null;
  return computePlan({ members: participants(state.members), lockedLineups: state.lockedLineups, lockedSnapshots: state.lockedSnapshots, slots });
};

/** One empty state for every view that needs participants before it can show anything. */
export function rosterEmptyState(ctx, noRoster, result) {
  const { state } = ctx, has = state.members.length;
  return emptyState({
    title: has ? "Noch keine Teilnehmer" : "Noch kein Kader",
    message: has ? `Setze im Kader mindestens so viele Spieler auf „Dabei“, wie ein Krieg braucht. Danach entsteht ${result} hier.` : noRoster,
    action: button(can(state.role, "kaderEdit") ? "Kader öffnen" : "Kader ansehen", { variant: "primary", key: "plan-empty-kader", onClick: () => ctx.navigate("kader") })
  });
}

export function renderPlan(ctx) {
  const page = planPage(ctx), war = currentWarSection(ctx);
  // Like the old page: the clan-war card sits at the top while a war is on (or the next one follows a CWL), otherwise at the end of the page.
  if (war && ctx.state.clan) { if (ctx.state.currentWar.placement === "top") { const head = page.querySelector(".pl-pagehead"); head ? head.after(war) : page.prepend(war); } else page.append(war); }
  return page;
}

function planPage(ctx) {
  const { state } = ctx;
  if (!state.clan) return renderOnboarding(ctx);
  let plan = planModel(state);
  const planError = plan.status === "error" && plan.errorDays?.length ? plan.message : null;
  if (planError) plan = { ...plan, days: plan.errorDays }; // the existing page still shows its day cards next to the notice
  const part = participants(state.members);
  const page = h("div", { class: "pl-page" });
  page.append(h("div", { class: "pl-pagehead" },
    h("div", {}, h("span", { class: "pl-eyebrow", text: "Planung" }), h("h1", { text: "CWL-Plan" }),
      // the status line of the existing plan page ("CWL läuft · 3/7 gespielt · Nächster Krieg: Tag 4"), where that page provides it
      h("p", { class: "pl-sub", text: `${state.clan.name} · ${state.planTools?.status || `${state.playedDays.length}/${state.days ?? 7} gespielt`}` })),
    h("div", { class: "pl-actions" }, ctx.helpButton("plan"))));
  // After a CWL and in a confirmed CWL pause the old page shows only the recap (or the pause note): the overview with its buttons, day cards, day bar and review panel are hidden.
  const recap = recapSection(ctx);
  if (recap) { page.append(...[environmentHint(ctx), draftBanner(ctx), guestBanner(ctx)].filter(Boolean), recap); return page; }
  // Without anyone taking part there is nothing to calculate, release or copy: one clear empty state instead of several warnings (played days and a running CWL keep the full page).
  if (!part.length && !state.playedDays.length && state.live?.mode !== "live" && plan.status !== "provisional" && !Object.keys(state.lockedLineups || {}).length) {
    page.append(...[environmentHint(ctx), draftBanner(ctx), guestBanner(ctx)].filter(Boolean), rosterEmptyState(ctx, "Sobald Spieler im Kader stehen, entsteht der CWL-Plan hier.", "der Plan"));
    return page;
  }
  page.append(...[environmentHint(ctx), draftBanner(ctx), pendingSuggestionsBanner(ctx), guestBanner(ctx)].filter(Boolean));

  if (plan.status === "provisional") {
    page.append(surface({ title: "Vorläufige Teilnehmerplanung" },
      h("p", { class: "pl-muted", text: "Die offizielle CWL-Größe steht noch nicht fest. Lege schon jetzt fest, wer dabei sein soll. Die Aufstellung pro Tag erscheint, sobald Clash die Größe bestätigt." }),
      h("div", { class: "pl-kpis" },
        kpi(part.length, "Teilnehmer vorgemerkt"), kpi(state.members.filter(m => m.fixed && m.participating).length, "Fixspieler"), kpi(state.members.length - part.length, "Nicht dabei")),
      h("div", { class: "pl-actions", style: "margin-top:10px" }, button(can(state.role, "kaderEdit") ? "Kader bearbeiten" : "Kader ansehen", { onClick: () => ctx.navigate("kader"), variant: "primary", key: "to-kader" }))));
    page.append(lockedPanel({ title: "Tagesaufstellung", reason: "Wird freigeschaltet, sobald die offizielle Größe bestätigt ist." }));
    return page;
  }
  if (plan.status === "error" && !planError) { page.append(errorState({ title: "Plan nicht berechenbar", message: plan.message })); return page; }
  // One notice for an incomplete plan; the day cards do not repeat it.
  const shown = planError ? condenseDays([planError, ...plan.days.flatMap(d => d.warnings || [])]) : [];
  if (planError) page.append(banner({ title: "Plan nicht berechenbar", text: shown.join(" "), tone: "warn", iconName: "alert" }));
  if (!plan.days.length) { page.append(emptyState({ title: "Noch keine Teilnehmer", message: "Wähle im Kader mindestens einen Teilnehmer aus.", action: button("Zum Kader", { onClick: () => ctx.navigate("kader") }) })); return page; }

  // Without an own choice the plan shows the next open day (after the consecutively played ones), as the day tabs of the existing page do.
  let prefix = 0; while (state.playedDays.includes(prefix + 1)) prefix++;
  const days = state.days ?? 7, day = Math.min(Math.max(state.selectedDay ?? prefix + 1, 1), days);
  const byId = new Map(state.members.map(m => [m.id, m]));
  const editable = planEditable(state); // guests never get a "played" state: that is a cloud-clan record; a released plan locks Vize out
  const lastPlayed = state.playedDays.length ? Math.max(...state.playedDays) : 0;
  const nextUnfixed = plan.days.findIndex(p => !p.locked); // same rule as the existing day cards (API-fixed days count as locked)
  const tools = planToolsModel(state, ctx.source), allDays = tools?.dayView === "all";

  const daybar = h("div", { class: "pl-daybar", role: "group", "aria-label": "Kriegstag wählen" });
  for (let i = 1; i <= days; i++) {
    const played = state.playedDays.includes(i), fixed = !played && plan.days.find(p => p.day === i)?.locked === true, next = !played && !fixed && i === prefix + 1;
    daybar.append(h("button", { class: "pl-day", type: "button", "aria-pressed": String(allDays ? false : i === day), "data-key": "day:" + i,
      onClick: () => { ctx.set({ selectedDay: i }); if (allDays) ctx.source.planTools.setDayView("single"); }, "aria-label": `Tag ${i}${played ? ", gespielt" : fixed ? ", Team steht fest" : next ? ", nächster Krieg" : ""}` },
      h("span", { class: "pl-day-no" }, "Tag ", h("b", { text: String(i) })), played ? icon("check", "pl-lockmark") : fixed ? icon("lock", "pl-lockmark") : h("span", { class: next ? "pl-day-next" : "pl-day-planned", text: next ? "Nächster" : "Geplant" })));
  }

  const dayCardFor = day => {
    const d = plan.days.find(x => x.day === day);
    if (!d) return null;
    // Live CWL of the day (existing cwl-live module): while a day view other than "Aufstellung" is open, the planned lineup steps back.
    const liveSec = liveDaySection(ctx, day), liveD = state.live?.mode === "live" ? state.live.days?.[day] : null;
    const showPlan = !liveD?.available || !liveD.workspace || liveSelectedView(state, liveD) === "plan";
    // As in the existing app: where Clash knows the war, the view "Aufstellung" always shows the players; only purely planned days can be folded.
    const foldable = !(liveD?.available && liveD.workspace), collapsed = foldable && state.planCollapsed;
    const gaps = sharedGaps(state, d.lineup), phone = state.compactTiles;
    const nameKey = n => String(n ?? "").trim().toLocaleLowerCase("de"), twice = m => m && !m.playerTag && state.members.filter(x => nameKey(x.name) === nameKey(m.name)).length > 1;
    const lineupItem = (id, { plain = false } = {}) => { // plain: without the phone toggle (swap tiles bring their own)
      const m = lineupPlayer(state, id, day), key = day + ":" + id, open = phone && !plain && state.tileOpen === key, name = m ? displayName(state, m) : id;
      const toggle = phone && !plain ? h("button", { type: "button", class: "pl-tile-toggle", "aria-expanded": String(open), "aria-label": `Alle Werte von ${name} ${open ? "ausblenden" : "anzeigen"}`, "data-key": "tile:" + key, onClick: () => ctx.set({ tileOpen: open ? null : key }) }) : null; // covers the whole tile
      return { tag: m?.playerTag, li: h("li", { class: "pl-tile" + (phone ? " pl-tile-fold" : "") + (open ? " open" : "") }, h("span", { class: "pl-row-title" + (name.length > 12 ? " long" : ""), title: name }, name, twice(m) ? h("span", { class: "pl-dup", title: "Doppelter Name", "aria-label": "Doppelter Name", text: " !" }) : null), m?.fixed ? h("span", { class: "pl-fixmark", text: "FIX", title: "Fix gesetzt" }) : null, thBadge(m?.townHall), planPerformance(ctx, id, gaps), toggle) };
    };
    const lineup = h("ul", { class: "pl-lineup pl-tiles", hidden: collapsed || !showPlan },
      clashLineupItems(ctx, day, d.lineup.map(id => lineupItem(id)), tag => { const m = state.members.find(x => tagKey(x.playerTag) === tagKey(tag)); return m ? lineupItem(m.id, { plain: true }).li : null; }));
    const names = (ids, onDay) => ids.length ? ids.map(id => { const m = lineupPlayer(state, id, onDay) ?? byId.get(id); return m ? displayName(state, m) : id; }).join(", ") : "Keine Wechsel";
    const played = state.playedDays.includes(day);
    // Day whose lineup Clash already fixed (running war): not a manual lock, so it is never offered as "Manuell als gespielt bestätigen"; Clash takes it over after the war.
    const fixedFromApi = d.locked === true && !played;
    const swap = day > 1 ? h("div", { class: "pl-swap", style: "margin-top:14px" },
      h("div", { class: "in" }, h("h3", { text: "Rein" }), h("p", { class: "pl-muted", text: names(d.rein, day) })),
      h("div", { class: "out" }, h("h3", { text: "Raus" }), h("p", { class: "pl-muted", text: names(d.raus, day - 1) }))) : null;
    // Clash-linked clan: the plan rotation is only a backup view (same wording as the existing page); it does not show who is in the Clash preparation.
    const rotation = swap && tools?.apiLinked ? h("details", { class: "pl-rotation-backup", "data-key": "rotation:" + day },
      h("summary", { text: "Geplante Rotation (ohne Clash) anzeigen" }),
      h("p", { class: "pl-hint", text: "Diese Ansicht vergleicht die geplanten Teams von zwei aufeinanderfolgenden Kriegstagen. Sie zeigt nicht, welche Spieler aktuell in der Clash-Vorbereitung stehen. Dafür ausschließlich den aktuellen Clash-Abgleich verwenden. Die Aufstellung eines bereits gestarteten Kriegs bleibt als Grundlage fix." }), swap) : swap;
    return surface({ title: `Tag ${day}`, cls: "pl-daycard", actions: h("span", { class: "pl-actions" },
      tools && foldable && showPlan && d.lineup.length ? h("button", { class: "pl-btn quiet pl-collapse", type: "button", "data-key": "lineup-toggle:" + day, "aria-expanded": String(!state.planCollapsed), onClick: () => ctx.set({ planCollapsed: !state.planCollapsed }) },
        h("span", { text: state.planCollapsed ? `${d.lineup.length} Spieler anzeigen` : "Einklappen" })) : null, chip(played ? "Gespielt" : day === state.playedDays.length + 1 ? "Nächster" : "Geplant", played ? "good" : "gold"), whyButton(ctx, day)) },
      h("p", { class: "pl-hint pl-dayinfo", text: `${d.lineup.length}/${state.cwl.size} Spieler${played ? " · tatsächlich gespielt" : fixedFromApi ? " · Aufstellung in Clash fix" : " · automatisch berechnet"}` }, phone && showPlan && !collapsed ? h("span", { class: "pl-tap-hint", text: "Antippen zeigt mehr" }) : null),
      !planError && d.warnings?.length ? banner({ title: "Hinweis", text: condenseDays(d.warnings).join(" "), tone: "info", iconName: "alert" }) : null,
      liveSec,
      gaps.size && showPlan && !collapsed ? sharedGapsNote(ctx, day, gaps) : null,
      lineup, showPlan ? rotation : null,
      h("div", { class: "pl-actions", style: "margin-top:14px" },
        fixedFromApi ? h("p", { class: "pl-hint", "data-key": "clash-fixed:" + day, text: "Aufstellung durch Clash bestätigt · Krieg läuft. Als gespielt wird der Tag erst nach Kriegsende übernommen." })
        : editable ? (played ? [button("Gespielte Aufstellung ändern", { onClick: () => ctx.openLineupEditor(day, state.lockedLineups[day]), key: "edit-day" }),
                              day === lastPlayed ? button("Tag entsperren", { onClick: () => ctx.unlockDay(day), key: "unlock" }) : h("p", { class: "pl-hint", text: "Nur der zuletzt gespielte Tag lässt sich wieder entsperren." })]
                         : day === lastPlayed + 1 ? button("Manuell als gespielt bestätigen", { variant: d.lineup.length === state.cwl.size ? "primary" : "quiet", onClick: () => ctx.openLineupEditor(day, d.lineup), key: "lock", iconName: "check" }) : day - 1 === nextUnfixed && tools?.apiLinked && nextUnfixed > lastPlayed ? h("p", { class: "pl-hint", "data-key": "next-war", text: "Nächster Krieg · aktuelle Wechsel bitte im Clash-Abgleich prüfen." }) : h("p", { class: "pl-hint", text: "Spiele zuerst die davor liegenden Tage ab." }))
                 : lockedPanel({ title: state.role === "guest" ? "Nicht gespeichert" : "Nur lesen", reason: state.role === "guest" ? "Gespielte Tage speichert nur ein Cloud-Clan mit Konto." : state.planLocked && can(state.role, "planEdit") ? "Plan freigegeben – diese Aktion ist nur für den Clanführer möglich." : "Aufstellungen speichern Vize und Eigentümer." }),
        copyChangesButton(ctx, day),
        allDays && day < days ? null : button("Gesamtplan kopieren", { onClick: () => copyFullPlan(ctx, () => planToText(plan, state.members, state.clan.name, state.lockedSnapshots)), iconName: "share", key: "copy" })));
  };
  const dayCards = allDays ? plan.days.map(x => dayCardFor(x.day)).filter(Boolean) : [dayCardFor(day)].filter(Boolean);
  // Once someone works in the automatically opened day, a later data refresh no longer moves them to another day.
  if (!allDays && state.selectedDay == null) for (const card of dayCards) card.addEventListener("click", () => ctx.set({ selectedDay: day }, "silent"), true);

  page.querySelector(".pl-pagehead").after(h("ul", { class: "pl-facts", "aria-label": "Überblick", title: state.planSource === "app" ? "Die Teamgröße kommt aus den Einstellungen dieses Plans." : "Größe laut Clash-Saisondaten bestätigt (Vorschau: Fixture). Sie lässt sich nicht manuell ändern." },
    fact(part.length, "Teilnehmer"), fact(state.members.filter(m => m.fixed && m.participating).length, "Fixspieler"), fact(state.cwl.size, "pro Krieg"), fact(rotation(state, plan, part), "Rotation")));

  // Standing of the running CWL first: it is the question during a CWL, everything below is about single war days.
  const season = !state.localProfile && state.season?.state === "ready" && state.season.shortcut ? surface({ flush: true, cls: "pl-season-entry" }, row({ title: "CWL aktuell · Gruppenstand", sub: state.season.hint, lead: "archive", chevron: true, onClick: () => ctx.navigate("plan", "saison"), key: "plan-season" })) : null;
  page.append(h("div", { class: "pl-stack" }, season, liveOverview(ctx), surface({ cls: "pl-planbar" }, daybar, planToolsPanel(ctx), planningStatus(ctx)), ...dayCards,
    state.role !== "guest" ? null : lockedPanel({ title: "Intelligenter Planer", reason: "Mit Konto und verbundenem Clan verfügbar." })));
  return page;
}

/** Which plan is shown (status line of the existing plan page); the mode itself is set on the Kader page. */
function planningStatus(ctx) {
  const p = ctx.state.planTools?.planning;
  if (!p) return null;
  const link = strategicAvailable(ctx), text = h("span", { role: "status", text: p.text });
  return h(link ? "button" : "p", { class: "pl-planning-status", "data-key": "planning-status", "data-stale": p.stale ? "true" : null, ...(link ? { type: "button", title: "Planungsmodus öffnen", onClick: () => ctx.navigate("kader", "planung") } : {}) },
    text, link ? h("span", { class: "pl-planning-link" }, "Planungsmodus", icon("chevron")) : null);
}
const kpi = (v, label) => h("div", { class: "pl-kpi" }, h("b", { text: typeof v === "number" ? fmtNum(v) : v }), h("span", { text: label }));
const fact = (v, label) => h("li", {}, h("b", { text: typeof v === "number" ? fmtNum(v) : v }), " " + label);
/** Fewest and most days per rotating player as actually planned (fixed players play every day and are not part of the rotation). */
function rotation(state, plan, part) {
  const rows = state.planSource === "app" && Array.isArray(state.summary) ? state.summary.filter(r => r.current && r.participating && !r.fixed).map(r => r.count)
    : part.filter(m => !m.fixed).map(m => plan.days.filter(d => d.lineup.includes(m.id)).length);
  const known = rows.filter(Number.isFinite);
  return known.length ? `${Math.min(...known)}–${Math.max(...known)}×` : "–";
}

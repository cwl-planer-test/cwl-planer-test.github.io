// GENERIERT aus planner-ui/components/member-tools.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Roster tools of the Kader page: display order and performance chip, adding (one, many, list file, template), selection tools and removal.
// Everything writes through the SAME functions as the buttons of the existing page (source.members -> CWLLegacy.commands.members): rules, texts,
// confirmation prompts and the save path are those of the existing app. The shell only shows the controls and passes ids/values.
import { openChoiceDialog } from "./shell-c-choice-picker.mjs?v=1.74.0";
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, button, chip, check } from "./shell-c-ui.mjs?v=1.74.0";
import { can } from "./shell-permissions.mjs?v=1.74.0";
import { openDialog } from "./shell-c-ui.mjs?v=1.74.0";
import { askDialog } from "./shell-c-legacy-dialog.mjs?v=1.74.0";

/** Texts of the existing page (drift-tested against cloud-app.html). */
export const MEMBER_COPY = {
  addTitle: "Mitglied hinzufügen", addLabel: "Name des neuen Mitglieds",
  manyTitle: "Mehrere Mitglieder hinzufügen", manySub: "Ein Name pro Zeile – nach jedem Namen einfach Enter drücken.",
  manyTip: "Ersten Namen eingeben → Enter → nächsten Namen eingeben. Gleiche Namen sind in Clash möglich und werden zugelassen. Namensdopplungen werden anschließend mit einem ! markiert; dort ist ein Player-Tag empfohlen.",
  manyDefaults: "Neue Mitglieder werden hier standardmäßig als Dabei, nicht als Fixspieler, mit Prio 0, ohne Rathausangabe, mit unbekannter 3★-Stärke und AUTO an allen Tagen angelegt.",
  manySave: "Mitglieder hinzufügen", cancel: "Abbrechen",
  emptyLocal: "Füge einen Namen hinzu, mehrere Namen untereinander ein oder importiere eine Liste.",
  bulkTitle: "Mehrfachbearbeitung", bulkGuide: "Spieler auswählen und eine gemeinsame Änderung anwenden.", bulkDone: "Fertig",
  mark: "Spieler markieren", markAll: "Alle angezeigten auswählen", markFiltered: "Alle gefilterten auswählen", markNone: "Auswahl aufheben",
  part: "Teilnahme ändern", partOn: "Als Dabei markieren", partOff: "Auf Pause setzen",
  fix: "Fixstatus ändern", fixOn: "Als Fix markieren", fixOff: "Fix entfernen",
  rotation: "Rotation", rotationPlaceholder: "Rotation setzen …", rotationLabel: "Rotationsgewichtung für ausgewählte Spieler",
  townHall: "Rathaus (optional)", townHallPlaceholder: "Rathaus setzen …", townHallNone: "RH entfernen",
  strength: "3★-Stärke", strengthPlaceholder: "3★-Stärke setzen …",
  del: "Löschen", delSelected: "Ausgewählte löschen", delAll: "Alle Mitglieder löschen", delAllBlocked: "Filter zurücksetzen, um den gesamten Kader löschen zu können",
  sortLabel: "Mitglieder sortieren", metricLabel: "Leistungsanzeige",
};

// Messages the existing page already shows itself (toast): the shell stays silent so nothing appears twice.
const SILENT = new Set(["edge", "roster_managed", "no_name", "none_added", "refused", "cancelled", "blocked", "import_failed", "not_removed"]);

/** Run a command of the existing app; refusals without a toast of their own get the shell's text. */
export async function runMemberCommand(ctx, call) {
  let res;
  try { res = await call(); } catch { res = { ok: false, reason: "unavailable" }; }
  if (!res?.ok && !SILENT.has(res?.reason)) ctx.toast(res?.message || ctx.commandMessage(res?.reason));
  return res || { ok: false };
}

const norm = n => n.toLocaleLowerCase("de");
/** Same count line as the existing dialog (countBulkNames). */
export function detectedLine(text, existing) {
  const names = text.split(/\r?\n/).map(x => x.trim()).filter(Boolean), counts = {};
  names.forEach(n => { counts[norm(n)] = (counts[norm(n)] || 0) + 1; });
  const have = new Set(existing.map(n => norm(String(n).trim())).filter(Boolean));
  const dups = names.filter(n => have.has(norm(n)) || counts[norm(n)] > 1).length;
  return `${names.length} ${names.length === 1 ? "Name" : "Namen"} erkannt${dups ? ` · ${dups} Namensdopplung${dups === 1 ? "" : "en"}` : ""}`;
}

export async function addOneDialog(ctx) {
  const a = await askDialog({ title: MEMBER_COPY.addTitle, inputLabel: MEMBER_COPY.addLabel, inputValue: "", buttons: [{ value: "save", text: "Hinzufügen", primary: true }, { value: "cancel", text: MEMBER_COPY.cancel }] });
  if (a.value !== "save") return;
  await runMemberCommand(ctx, () => ctx.source.members.add(a.input));
}

export function addManyDialog(ctx) {
  const area = h("textarea", { class: "pl-input pl-textarea", rows: "10", "data-key": "many-names", "aria-label": "Namen, ein Name pro Zeile", placeholder: "Spieler Alpha\nSpieler Bravo\nSpieler Charlie" });
  const count = h("p", { class: "pl-hint", role: "status", "aria-live": "polite", "data-key": "many-count", text: detectedLine("", []) });
  const names = () => ctx.state.members.map(m => m.name);
  area.addEventListener("input", () => { count.textContent = detectedLine(area.value, names()); });
  let busy = false;
  const save = button(MEMBER_COPY.manySave, { variant: "primary", key: "many-save", onClick: async () => {
    if (busy) return; busy = true;
    const r = await runMemberCommand(ctx, () => ctx.source.members.addMany(area.value));
    busy = false;
    if (r.ok) dlg.close(); else if (r.reason === "no_name") area.focus();
  } });
  const dlg = openDialog({ title: MEMBER_COPY.manyTitle, body: h("div", { class: "pl-stack" },
    h("p", { class: "pl-muted", text: MEMBER_COPY.manySub }), h("p", { class: "pl-muted", text: MEMBER_COPY.manyTip }), area, count,
    h("p", { class: "pl-muted", text: MEMBER_COPY.manyDefaults }),
    h("div", { class: "pl-actions" }, save, button(MEMBER_COPY.cancel, { variant: "quiet", key: "many-cancel", onClick: () => dlg.close() }))) });
  area.focus({ preventScroll: true });
  return dlg;
}

/** Hidden file input of the list import: one persistent node (survives re-renders), the same CSV/TXT types as the existing page. */
let importInput = null;
function pickListFile(ctx) {
  if (!importInput) {
    importInput = h("input", { type: "file", accept: ".csv,.txt,text/csv,text/plain", hidden: true, "data-key": "members-file", tabindex: "-1" });
    importInput.addEventListener("change", async () => {
      const f = importInput.files?.[0]; if (!f) return;
      const run = importInput.__ctx; importInput.value = "";
      await runMemberCommand(run, () => run.source.members.importFile(f));
    });
  }
  importInput.__ctx = ctx;
  if (!importInput.isConnected) document.body.append(importInput);
  importInput.click();
}

/** Add / import actions (local lists: the existing page offers them only when the roster is not managed by Clash). */
export function manageSurface(ctx) {
  const view = ctx.state.memberView;
  const acts = [
    button("+ Mitglied", { variant: "primary", key: "m-add", onClick: () => addOneDialog(ctx) }),
    button("+ Mehrere Mitglieder", { key: "m-many", onClick: () => addManyDialog(ctx) }),
    button("Mitgliederliste importieren", { key: "m-import", onClick: () => pickListFile(ctx) }),
    // The template belongs to the local list; a Clash clan in emergency mode offers add, add many and import only (like the existing page).
    view?.cloud ? null : button("Leere Mitglieder-Vorlage", { variant: "quiet", key: "m-template", onClick: () => ctx.source.members.template() }),
  ];
  return surface({ title: view?.cloud ? "Spieler manuell hinzufügen" : "Mitglieder hinzufügen" }, h("div", { class: "pl-actions" }, acts));
}

const selectOf = (label, key, placeholder, options, onPick, disabled, cls = "") => {
  const sel = h("select", { class: "pl-select " + cls, "aria-label": label, "data-key": key, disabled }, h("option", { value: "", text: placeholder }), ...options.map(o => h("option", { value: o.value, text: o.label })));
  sel.value = "";
  sel.addEventListener("change", () => { const v = sel.value; sel.value = ""; if (v !== "") onPick(v); });
  return sel;
};

/** Bulk bar of the selection mode: the same groups, labels and enabling rules as the existing bar. */
export function bulkBar(ctx, shown, filtered) {
  const s = ctx.state, sel = s.kader.selected.filter(id => s.members.some(m => m.id === id)), n = sel.length, view = s.memberView;
  const setSel = ids => ctx.set(st => ({ kader: { ...st.kader, selected: ids } }));
  const run = (field, value) => runMemberCommand(ctx, () => ctx.source.members.bulk(field, value, sel));
  const group = (label, ...kids) => h("div", { class: "pl-bulk-group" }, h("span", { class: "pl-label", text: label }), h("div", { class: "pl-actions" }, kids));
  const off = n === 0, deleteLocked = s.role === "editor" && s.planLocked;
  const deleteHint = "Plan freigegeben – Spieler nicht löschen, stattdessen Teilnahme ändern.";
  const th = [{ value: "none", label: MEMBER_COPY.townHallNone }, ...(view?.bulk.townHall || []).map(v => ({ value: String(v), label: `RH ${v}` }))];
  const filterOn = s.kader.query.trim() !== "" || s.kader.filter !== "all";
  return surface({ cls: "pl-bulk", title: MEMBER_COPY.bulkTitle, actions: button(MEMBER_COPY.bulkDone, { variant: "quiet", key: "bulk-done", onClick: () => ctx.set(st => ({ kader: { ...st.kader, selecting: false, selected: [] } })) }) },
    h("div", { class: "pl-stack", "data-key": "bulkbar" },
      h("p", { class: "pl-muted", role: "status", "aria-live": "polite", "data-key": "bulk-count", text: `${n} ${n === 1 ? "Mitglied" : "Mitglieder"} ausgewählt` }),
      off ? h("p", { class: "pl-hint", text: MEMBER_COPY.bulkGuide }) : null,
      group(MEMBER_COPY.mark, button(filterOn ? MEMBER_COPY.markFiltered : MEMBER_COPY.markAll, { key: "bulk-all", onClick: () => setSel([...new Set([...sel, ...shown])]) }), button(MEMBER_COPY.markNone, { key: "bulk-none", onClick: () => setSel([]) })),
      // the changes only take room once something is marked
      h("div", { class: "pl-bulk-actions", "data-key": "bulk-actions", hidden: off },
      group(MEMBER_COPY.part, button(MEMBER_COPY.partOn, { key: "bulk-part-on", disabled: off, onClick: () => run("participating", true) }), button(MEMBER_COPY.partOff, { key: "bulk-part-off", disabled: off, onClick: () => run("participating", false) })),
      group(MEMBER_COPY.fix, button(MEMBER_COPY.fixOn, { key: "bulk-fix-on", disabled: off, onClick: () => run("fixed", true) }), button(MEMBER_COPY.fixOff, { key: "bulk-fix-off", disabled: off, onClick: () => run("fixed", false) })),
      group(MEMBER_COPY.rotation, selectOf(MEMBER_COPY.rotationLabel, "bulk-rotation", MEMBER_COPY.rotationPlaceholder, view?.bulk.rotation || [], v => run("rotationWeight", v), off)),
      group(MEMBER_COPY.townHall, selectOf("Rathaus für ausgewählte Spieler", "bulk-th", MEMBER_COPY.townHallPlaceholder, th, v => run("townHall", v === "none" ? null : Number(v)), off, "pl-choice-select"),
        button("RH auswählen …", { key: "bulk-th-picker", disabled: off, variant: "pl-choice-open", onClick: () => openChoiceDialog({ title: "Rathaus auswählen", options: [{ value: "none", label: "RH –" }, ...th.slice(1)], current: null, onPick: v => run("townHall", v === "none" ? null : Number(v)) }) })),
      ...(view?.strengthManual === false ? [] : [group(MEMBER_COPY.strength, selectOf("3★-Stärke für ausgewählte Spieler", "bulk-strength", MEMBER_COPY.strengthPlaceholder, view?.bulk.strength || [], v => run("threeStar", v), off))]),
      group(MEMBER_COPY.del,
        button(MEMBER_COPY.delSelected, { variant: "danger", key: "bulk-del", disabled: off || deleteLocked, title: deleteLocked ? deleteHint : null, onClick: async () => { const r = await runMemberCommand(ctx, () => ctx.source.members.removeSelected(sel)); if (r.ok) setSel([]); } }),
        deleteLocked ? h("p", { class: "pl-hint", text: deleteHint }) : null)),
      // deleting the whole squad is never next to deleting the marked players
      h("div", { class: "pl-bulk-squad" }, group("Ganzer Kader",
        button(MEMBER_COPY.delAll, { variant: "danger", key: "bulk-del-all", disabled: deleteLocked || filterOn || !s.members.length, title: deleteLocked ? deleteHint : filterOn ? MEMBER_COPY.delAllBlocked : null, onClick: async () => { const r = await runMemberCommand(ctx, () => ctx.source.members.removeAll()); if (r.ok) setSel([]); } })))));
}

/** Sort (and, in a Clash clan, performance display) selects of the list toolbar. */
export function sortControls(ctx) {
  const view = ctx.state.memberView; if (!view) return null;
  const pick = (label, key, options, value, run) => {
    const sel = h("select", { class: "pl-select", "aria-label": label, title: label, "data-key": key }, options.map(o => h("option", { value: o.value, text: o.label })));
    sel.value = value ?? ""; sel.addEventListener("change", () => runMemberCommand(ctx, () => run(sel.value)));
    return h("div", { class: "pl-field" }, h("span", { class: "pl-label", text: label }), sel);
  };
  return h("div", { class: "pl-sortbar" },
    view.sortOptions.length ? pick(MEMBER_COPY.sortLabel, "m-sort", view.sortOptions, view.sort, v => ctx.source.members.setSort(v)) : null,
    view.cloud && view.metricOptions.length ? pick(MEMBER_COPY.metricLabel, "m-metric", view.metricOptions, view.metric, v => ctx.source.members.setMetric(v)) : null);
}

// Same three levels as the existing list (green, amber, red); no value stays neutral.
const TONES = { good: "good", medium: "warn", low: "bad", unknown: "none" };
/** Row chip with the same number and texts as the performance column of the existing list. */
export function performanceChip(view, id) {
  const p = view?.perf?.[id]; if (!p) return null;
  if (p.local) return h("span", { class: "pl-chip", "data-key": "perf:" + id, text: p.label });
  const c = chip(`${p.score} ${p.unitText}`.trim(), TONES[p.tone] ?? "");
  c.setAttribute("data-key", "perf:" + id);
  c.title = `${p.title} · ${[p.source, p.basisDetail].filter(Boolean).join(" · ")}`;
  c.setAttribute("aria-label", `${p.title} ${p.score} ${p.unitText}${p.qualityNote ? " · " + p.qualityNote : ""}`);
  if (!p.qualityNote) return c;
  return h("span", { class: "pl-m-quality" }, c, h("small", { text: p.qualityNote }));
}

export const selectBox = (ctx, m, on) => check("", on, v => ctx.set(st => ({ kader: { ...st.kader, selected: v ? [...new Set([...st.kader.selected, m.id])] : st.kader.selected.filter(i => i !== m.id) } })), { key: "sel:" + m.id, ariaLabel: `${m.name}: auswählen` });

/** Manual order: one step up or down (only with the sort "Eigene Reihenfolge", for people who may edit the list). The position is that of the underlying list, like the arrows of the member card. */
export function orderButtons(ctx, m) {
  const s = ctx.state, view = s.memberView;
  if (!ctx.source.members?.move || !view || view.sort !== "manual" || !can(s.role, "kaderEdit")) return null;
  const i = s.members.findIndex(x => x.id === m.id), last = s.members.length - 1;
  const go = d => runMemberCommand(ctx, () => ctx.source.members.move(m.id, d));
  return h("span", { class: "pl-order" },
    button("↑", { variant: "quiet", key: "up:" + m.id, disabled: i <= 0, title: "Nach oben", onClick: () => go(-1) }),
    button("↓", { variant: "quiet", key: "down:" + m.id, disabled: i < 0 || i >= last, title: "Nach unten", onClick: () => go(1) }));
}

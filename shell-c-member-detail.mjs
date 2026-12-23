// GENERIERT aus planner-ui/components/member-detail.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Details of one player (the fields of the member card of the existing app): Rathaus, 3★-Stärke, Rotation, Einsatzziel, Tagesregeln, Notiz, Name.
// Read model and every edit come from the source (`memberDetail`, `commands.editMember`): the existing app applies its own rules and limits.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { openDialog, button, chip, banner } from "./shell-c-ui.mjs?v=1.74.0";
import { choiceField } from "./shell-c-choice-picker.mjs?v=1.74.0";

const DAY_LABEL = { auto: "AUTO", must: "MUSS", out: "RAUS" };
const selectField = ({ id, label, value, options, onChange, disabled = false, key, hint = null }) => {
  const sel = h("select", { class: "pl-select", id, disabled, "data-key": key, "aria-label": label },
    options.map(o => { const el = h("option", { value: o.value, text: o.label }); if (o.disabled) el.disabled = true; return el; }));
  sel.value = value ?? "";
  sel.addEventListener("change", () => onChange(sel.value));
  return h("div", { class: "pl-field" }, h("label", { for: id, text: label }), sel, hint ? h("span", { class: "pl-hint", text: hint }) : null);
};

// Rathaus and 3★ strength: select on wide screens, grid picker (like the existing member card) on narrow ones; 3★ strength always uses the picker.
const choiceRow = ({ id, label, value, options, key, onPick, always = false, title }) => {
  const [sel, btn] = choiceField({ label, id, value, options, onPick, key, always, title });
  return h("div", { class: "pl-field" }, h("label", { for: id, text: label }), sel, btn);
};

/** Pure: the field rows of a detail model (what is editable and with which options). Used by the dialog and testable without a browser. */
export function detailFields(d) {
  const ro = d.readOnly;
  const f = detailFieldsRaw(d);
  // read only: show the current value as text, never an empty paragraph
  const names = { townHall: "Rathaus", strength: "3★-Stärke", rotation: "Rotation", target: "Einsatzziel" };
  for (const [k, spec] of Object.entries(f)) if (spec && !spec.editable && spec.text == null) spec.text = `${names[k]}: ${spec.options?.find(o => o.value === spec.value)?.label ?? "–"}`;
  return f;
}
function detailFieldsRaw(d) {
  const ro = d.readOnly;
  return {
    townHall: d.thEditable
      ? { editable: !ro, value: d.townHall == null ? "" : String(d.townHall), options: [{ value: "", label: "RH –" }, ...d.thOptions.map(v => ({ value: String(v), label: "RH " + v }))] }
      : { editable: false, text: `Rathausstufe ${d.townHall ?? "–"} · aus Clash übernommen` },
    strength: d.strengthEditable
      ? { editable: !ro, value: d.threeStar, options: d.strengthOptions }
      : { editable: false, text: d.strengthAuto },
    rotation: d.fixed ? { editable: false, text: "Fixspieler werden an allen verfügbaren Tagen gesetzt" }
      : { editable: !ro, value: d.rotationWeight, options: [...(d.legacyPriority ? [{ value: "__legacy__", label: `Alte Prio ${d.legacyPriority} (beibehalten)`, disabled: true }] : []), ...d.rotationOptions] },
    target: d.fixed ? null
      : { editable: !ro, value: d.targetDays ? String(d.targetDays) : "", options: [{ value: "", label: "Automatisch" },
        ...(d.legacyTarget ? [{ value: String(d.legacyTarget), label: `Altes Ziel: ${d.legacyTarget} Tage (bitte ändern)`, disabled: true }] : []),
        ...d.targetOptions.map(n => ({ value: String(n), label: `Genau ${n} ${n === 1 ? "Tag" : "Tage"}` }))] },
  };
}

export function openMemberDetail(ctx, id) {
  let dlg, busy = false, note = null;
  const render = () => {
    const d = ctx.memberDetail(id);
    if (!d) { dlg?.close(); return null; }
    const f = detailFields(d), ro = d.readOnly;
    const edit = async (field, value) => { if (busy) return; busy = true; try { await ctx.editMember(id, field, value); } finally { busy = false; paint(); } };
    const root = h("div", { class: "pl-stack", "data-key": "member-detail" });
    root.append(h("div", {}, h("b", { text: d.name }), d.former ? chip("Ausgetreten", "warn") : null, d.fixed ? chip("Fix", "gold") : null, h("span", { class: "pl-muted", text: [d.participating ? " · Dabei" : " · Pause", ctx.state.members.find(m => m.id === id)?.playerTag].filter(Boolean).join(" · ") })));
    if (ro) root.append(banner({ title: "Nur lesen", text: d.former ? "Ausgetretene Spieler lassen sich nicht ändern." : "Den Kader ändern Vize und Eigentümer.", tone: "info", iconName: "lock" }));
    const row = (spec, mk) => spec.editable ? mk() : h("p", { class: "pl-muted", text: spec.text });
    if (f.townHall.editable || f.townHall.text) root.append(row(f.townHall, () => choiceRow({ id: "md-th", label: "Rathaus", value: f.townHall.value, options: f.townHall.options, key: "md-th", onPick: v => edit("townHall", v), title: "Rathaus auswählen" })));
    root.append(row(f.strength, () => choiceRow({ id: "md-str", label: "3★-Stärke", value: f.strength.value, options: f.strength.options, key: "md-str", onPick: v => edit("threeStar", v), always: ctx.state.memberView?.cloud === true, title: "3★-Stärke auswählen" })));
    root.append(row(f.rotation, () => selectField({ id: "md-rot", label: "Rotation", value: f.rotation.value, options: f.rotation.options, key: "md-rot", hint: "Beeinflusst die Verteilung freier Einsätze, niemals ein genaues Einsatzziel.", onChange: v => v !== "__legacy__" && edit("rotationWeight", v) })));
    if (f.target) root.append(row(f.target, () => selectField({ id: "md-tgt", label: "Einsatzziel", value: f.target.value, options: f.target.options, key: "md-tgt", hint: "Genau so viele Einsätze über die gesamte CWL – der Planer verteilt die Tage automatisch.", onChange: v => edit("targetDays", v) })));
    root.append(h("div", { class: "pl-field" }, h("span", { class: "pl-label", text: "Tagesregeln" }),
      h("div", { class: "pl-dayrules", role: "group", "aria-label": "Tagesregeln" }, d.dayRules.map(r => h("button", { type: "button", class: "pl-dayrule " + r.status, "data-key": "md-day:" + r.day, disabled: ro || r.played,
        title: r.played ? "Tag abgeschlossen – für Änderungen die Aufstellung im Plan öffnen" : "Antippen: AUTO → MUSS → RAUS", "aria-label": `Tag ${r.day}: ${r.played ? "gespielt" : DAY_LABEL[r.status]}`, onClick: () => edit("statusDay", r.day) },
        h("span", { text: "T" + r.day }), h("b", { text: r.played ? "🔒" : DAY_LABEL[r.status] })))),
      h("span", { class: "pl-hint", text: "Fix und MUSS werden berücksichtigt. Ein RAUS-Tag wird nach Möglichkeit an anderen Tagen ausgeglichen. Feste Einsatzziele haben Vorrang." })));
    if (d.availability) root.append(chip(d.availability, d.availability.startsWith("Keine") ? "warn" : ""));
    // note
    const ta = h("textarea", { class: "pl-input", id: "md-note", rows: "3", maxlength: "200", "data-key": "md-note", disabled: ro, "aria-label": "Spielernotiz" }); ta.value = note ?? d.note;
    ta.addEventListener("input", () => { note = ta.value; });
    root.append(h("div", { class: "pl-field" }, h("label", { for: "md-note", text: "Notiz (bis 200 Zeichen)" }), ta,
      ro ? null : h("div", { class: "pl-actions" }, button("Notiz speichern", { key: "md-note-save", onClick: async () => { await edit("note", ta.value); note = null; } }))));
    if (d.canEditName && !ro) {
      const nm = h("input", { class: "pl-input", id: "md-name", value: d.name, "data-key": "md-name", maxlength: "40", "aria-label": "Spielername" });
      root.append(h("div", { class: "pl-field" }, h("label", { for: "md-name", text: "Name" }), nm, h("div", { class: "pl-actions" }, button("Namen speichern", { key: "md-name-save", onClick: () => edit("name", nm.value) }))));
    }
    // Remove the player (same prompt and rules as the delete button of the member card); a former Clash member may be removed for good.
    const mayRemove = ctx.source.members?.removeOne && ctx.state.role !== "viewer" && (!d.apiManaged || d.former);
    if (mayRemove && ctx.state.role === "editor" && ctx.state.planLocked) root.append(h("p", { class: "pl-hint", text: "Plan freigegeben – Spieler nicht löschen, stattdessen Teilnahme ändern." }));
    else if (mayRemove) root.append(h("div", { class: "pl-actions" }, button(d.former ? "Ausgetretenen Spieler dauerhaft entfernen" : "Spieler entfernen", { variant: "danger", key: "md-remove", onClick: async () => {
      const r = await ctx.source.members.removeOne(id);
      if (r.ok) dlg.close(); else if (!["cancelled", "not_removed", "blocked"].includes(r.reason)) ctx.toast(r.message || ctx.commandMessage(r.reason));
    } })));
    return root;
  };
  const paint = () => { const body = dlg.querySelector(".pl-dialog-body"); const next = render(); if (next) body.replaceChildren(next); };
  dlg = openDialog({ title: "Spielerdetails", body: h("div", {}), side: true });
  paint();
  return dlg;
}

// GENERIERT aus planner-ui/components/choice-picker.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Grid picker ("Rathaus auswählen", "3★-Stärke auswählen"): the same choice dialog as the existing member card (options as large touch buttons, the current one marked).
// On narrow screens (below 700 px, like the existing page) the Rathaus uses it instead of the select; the 3★ strength always does (cloud clans).
import { h } from "./shell-dom.mjs?v=1.74.0";
import { openDialog } from "./shell-c-ui.mjs?v=1.74.0";

/** options: [{value, label}] · current: value as string · onPick(value) is called after the dialog has closed. */
export function openChoiceDialog({ title, options, current, onPick }) {
  let chosen = null;
  const wide = options.some(o => String(o.label).length > 12); // long names: two columns instead of four (as in the existing picker)
  const grid = h("div", { class: "pl-choice-grid" + (wide ? " wide" : ""), "data-key": "choice-grid" },
    options.map((o, i) => h("button", { type: "button", class: "pl-choice" + (String(o.value) === String(current) ? " chosen" : ""), "data-key": "choice:" + o.value, "data-choice": String(i),
      "aria-pressed": String(String(o.value) === String(current)), text: o.label, onClick: () => { chosen = o.value; dlg.close(); } })));
  const dlg = openDialog({ title, body: grid, onClose: () => { if (chosen !== null) onPick(chosen); }, labelledBy: "pl-choice-title" });
  return dlg;
}

/** A field that is a select on wide screens and a button opening the grid on narrow ones (`always` = button on every screen). Returns [select, button]. */
export function choiceField({ label, id, value, options, onPick, key, disabled = false, always = false, title }) {
  const sel = h("select", { class: "pl-select pl-choice-select" + (always ? " always-picker" : ""), id, disabled, "data-key": key, "aria-label": label }, options.map(o => { const el = h("option", { value: o.value, text: o.label }); if (o.disabled) el.disabled = true; return el; }));
  sel.value = value ?? "";
  sel.addEventListener("change", () => onPick(sel.value));
  const shown = options.find(o => String(o.value) === String(value ?? ""))?.label ?? "–";
  const btn = h("button", { type: "button", class: "pl-btn pl-choice-open" + (always ? " always-picker" : ""), "data-key": key + "-picker", disabled, "aria-label": label, text: shown + " ▾",
    onClick: () => openChoiceDialog({ title: title || label + " auswählen", options: options.filter(o => !o.disabled), current: value ?? "", onPick }) });
  return [sel, btn];
}

// GENERIERT aus planner-ui/components/legacy-dialog.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Native stand-in for the confirmation / input panel of the existing app (askInlineAction). The existing functions keep their
// rules and texts; only the panel is the shell's dialog. Answers {value, input, date} like the existing panel; closing = "cancel".
import { h } from "./shell-dom.mjs?v=1.74.0";
import { button, openDialog } from "./shell-c-ui.mjs?v=1.74.0";

/** Long multi-line messages of the existing app (import preview, checks) as readable blocks: facts as lines, the file list folded. Every line is kept. */
export function messageBody(message, cls, role) {
  const text = String(message);
  if (!text.includes("\n")) return h("p", { class: cls, role, text });
  const line = l => { const m = /^([^:]{2,56}):\s+(.+)$/.exec(l); return h("li", {}, m ? [h("span", { text: m[1] + ":" }), " ", h("b", { text: m[2] })] : l); };
  return h("div", { class: "pl-msg " + cls, role }, text.split(/\n{2,}/).map(block => {
    const lines = block.split("\n").filter(l => l.trim());
    if (!lines.length) return null;
    if (/^Geprüfte Dateien$/.test(lines[0]) && lines.length > 1) return h("details", { class: "pl-msg-files", "data-key": "ask-files" },
      h("summary", { text: `${lines[0]} (${lines.length - 1})` }), h("ul", {}, lines.slice(1).map(l => h("li", { text: l }))));
    return h("ul", { class: "pl-msg-block" }, lines.map(line));
  }));
}

export function askDialog({ title = "Bitte bestätigen", message = "", inputLabel = "", inputValue = null, buttons = null, error = false, maxLength = null, dateField = null } = {}) {
  return new Promise(resolve => {
    let done = false;
    const answer = v => { if (done) return; done = true; resolve(v); };
    const defs = buttons || [{ value: "confirm", text: "Bestätigen", primary: true }, { value: "cancel", text: "Abbrechen" }];
    const hasInput = inputValue !== null && inputValue !== undefined;
    const input = hasInput ? h("input", { class: "pl-input", type: "text", id: "pl-ask-input", value: String(inputValue ?? ""), maxlength: maxLength == null ? null : maxLength, "data-key": "ask-input", autocomplete: "off" }) : null;
    if (input) input.value = String(inputValue ?? "");
    const date = dateField ? h("input", { class: "pl-input", type: "date", id: "pl-ask-date", min: dateField.min || null, max: dateField.max || null, value: dateField.value || "", "data-key": "ask-date" }) : null;
    if (date) date.value = dateField.value || "";
    const hint = dateField ? h("span", { class: "pl-hint", role: "status", text: dateField.hint || "" }) : null;
    const dateMsg = () => !date.value ? "Bitte ein Datum wählen." : dateField.validate ? dateField.validate(date.value) : date.validity.valid ? null : "Bitte ein gültiges Datum wählen.";
    const btns = defs.map(d => {
      const b = button(d.text, { variant: d.danger ? "danger" : d.primary ? "primary" : "quiet", key: "ask:" + d.value, onClick: () => { answer({ value: d.value, input: hasInput ? input.value : "", date: date ? date.value : "" }); dlg.close(); } });
      if (d.requiresDate && date) { const sync = () => { const m = dateMsg(); b.disabled = !!m; b.setAttribute("aria-disabled", String(!!m)); hint.textContent = m && date.value ? m : (dateField.hint || ""); hint.classList.toggle("err", !!m && !!date.value); }; date.addEventListener("input", sync); date.addEventListener("change", sync); sync(); }
      return b;
    });
    const body = h("div", { class: "pl-stack" }, message ? messageBody(message, error ? "pl-hint err" : "pl-muted", error ? "alert" : null) : null,
      input ? h("div", { class: "pl-field" }, h("label", { for: "pl-ask-input", text: inputLabel || "Eingabe" }), input) : null,
      date ? h("div", { class: "pl-field" }, h("label", { for: "pl-ask-date", text: dateField.label || "Datum" }), date, hint) : null,
      h("div", { class: "pl-actions pl-ask-actions" }, btns));
    const dlg = openDialog({ title, body, wide: String(message).length > 300, onClose: () => answer({ value: "cancel", input: "", date: "" }), labelledBy: "pl-ask-title" });
    (input || btns.find(b => b.classList.contains("primary")))?.focus?.({ preventScroll: true });
  });
}

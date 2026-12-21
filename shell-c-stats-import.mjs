// GENERIERT aus planner-ui/components/stats-import.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// ClashPerk import area of the statistics overview. The import itself (file checks, source matching, preview dialog, writes) stays in the existing
// statistics module (cwl-stats.mjs: importSelectedFiles); the shell supplies the button, the feedback line and the guide, and forwards the chosen files.
// Only owner and Vize may import (decided by that module); everyone with access to the clan statistics sees the coverage and the guide.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, button } from "./shell-c-ui.mjs?v=1.74.0";
import { IMPORT_GUIDE, IMPORT_COPY } from "./shell-c-stats-import-copy.mjs?v=1.74.0";

const ACCEPT = ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.json,application/json";
// ONE file input for the whole session: a re-render while the file dialog is open must not lose the selection.
let input = null, current = null;

function fileInput() {
  if (input) return input;
  input = h("input", { type: "file", accept: ACCEPT, multiple: true, hidden: true, "data-key": "stats-import-file", "aria-label": IMPORT_COPY.title });
  input.addEventListener("change", async () => {
    const files = Array.from(input.files || []), run = current;
    input.value = "";
    if (files.length && run) await run(files);
  });
  return input;
}

/** The import surface, or null when the statistics module of the existing app is not there. */
export function importSurface(ctx) {
  const stats = ctx.source.stats, info = stats?.importInfo?.();
  if (!info) return null;
  current = files => stats.importFiles(files);
  const guide = h("details", { class: "pl-minor", "data-key": "stats-import-help" }, h("summary", { text: IMPORT_COPY.summary }),
    info.coverage ? h("p", { class: "pl-hint", "data-key": "stats-coverage", "aria-live": "polite", text: info.coverage }) : null,
    info.reconciliation ? h("p", { class: "pl-hint", "data-key": "stats-reconciliation", "aria-live": "polite", text: info.reconciliation }) : null,
    IMPORT_GUIDE.map(p => h("p", { class: "pl-muted" }, p.map(([bold, text]) => bold ? h("strong", { text }) : text))));
  const feedback = h("p", { class: "pl-hint" + (info.feedback.kind === "error" ? " err" : ""), role: info.feedback.kind === "error" ? "alert" : "status", "aria-live": "polite", "data-key": "stats-import-feedback", "data-state": info.feedback.kind, text: info.feedback.text });
  if (!info.canImport) return surface({ title: IMPORT_COPY.title }, guide);
  const pick = button(IMPORT_COPY.button, { variant: "primary", iconName: "backup", key: "stats-import-pick", disabled: info.importing, onClick: () => fileInput().click() });
  return surface({ title: IMPORT_COPY.title }, h("div", { class: "pl-actions" }, pick, fileInput()), feedback, guide);
}

// GENERIERT aus planner-ui/views/archiv.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// CWL-Archiv (Mehr): visible for every role, like in the existing app (viewers only lose "delete"). Native list for sources without a
// hosted existing view; the live app shows its own full archive (group results, recap, delete) through the host.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, list, row } from "./shell-c-ui.mjs?v=1.74.0";
import { EXISTING_APP_URL } from "./shell-nav-config.mjs?v=1.74.0";
import { isUnwired, unwiredNote } from "./shell-c-ui.mjs?v=1.74.0";
import { archiveList, archiveRefresh } from "./shell-c-archive-views.mjs?v=1.74.0";

/** Newest first, same order as the existing archive list. Pure. */
export const sortArchives = items => [...(items || [])].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
export const archiveLine = a => [a.playedCount != null && a.days != null ? `${a.playedCount}/${a.days} gespielt` : null, a.slots ? `${a.slots}vs${a.slots}` : null, a.complete ? "abgeschlossen" : "unvollständig"].filter(Boolean).join(" · ");

export function renderArchiv(ctx) {
  const { state } = ctx;
  const page = h("div", { class: "pl-page" });
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "Rückblick" }), h("h1", { text: "CWL-Archiv" }),
    h("p", { class: "pl-sub", text: "Deine vergangenen CWLs an einem Ort: Kriegstage, Tabellen, Spieler und Einsätze." }))));
  // existing archive module: seasons with group table, own line-ups and saved plans in one list (model of the app, drawn natively)
  if (state.archive?.available && ctx.source.archive) { page.append(surface({ title: "Vergangene CWL-Saisons" }, h("div", { class: "pl-stack" }, archiveRefresh(ctx), archiveList(ctx)))); return page; }
  const rows = sortArchives(state.archives);
  page.append(surface({ title: "Archivierte CWL-Pläne", flush: true }, rows.length
    ? list(rows.map(a => row({ title: a.label, sub: archiveLine(a), lead: "archive", key: "arch:" + a.id })))
    : h("p", { class: "pl-muted", style: "padding:14px", "data-key": "archive-empty", text: "Noch keine CWL-Pläne archiviert. Gespeicherte Gruppenergebnisse findest du im Abschnitt darüber." })));
  if (isUnwired(ctx.source, "groupArchive")) page.append(surface({ title: "Vergangene CWL-Saisons (Gruppenergebnisse)", flush: true }, unwiredNote("Das Gruppenarchiv mit Tabellen und Spielerleistungen", EXISTING_APP_URL)));
  return page;
}

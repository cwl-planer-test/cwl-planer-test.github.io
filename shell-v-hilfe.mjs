// GENERIERT aus planner-ui/views/hilfe.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, list, row, field, chip, button, check, banner, isUnwired } from "./shell-c-ui.mjs?v=1.74.0";
import { topicsFor, searchHelp, legacyTopics, sectionsOf, segmentsText, matchSnippet, forRole } from "./shell-help-content.mjs?v=1.74.0";
import { LEGACY_HELP } from "./shell-help-legacy.mjs?v=1.74.0";

const runs = segs => (segs || []).map(x => (typeof x === "string" ? x : h("strong", { text: x.b })));
function legacyBody(t) { // help text of the existing app, word for word
  const steps = t.legacy.blocks.filter(b => b.li);
  return h("div", { class: "pl-stack", "data-key": "help-legacy-body" },
    t.legacy.blocks.filter(b => b.p).map(b => h("p", { lang: b.lang || null }, runs(b.p))),
    steps.length ? h("ol", { class: "pl-steps" }, steps.map(b => h("li", {}, h("span", {}, runs(b.li))))) : null);
}
export function topicBody(t) {
  if (t.legacy) return legacyBody(t);
  return h("div", { class: "pl-stack" }, h("p", { text: t.summary }), t.steps?.length ? h("ol", { class: "pl-steps" }, t.steps.map(s => h("li", {}, h("span", { text: s })))) : null,
    t.note ? banner({ title: "Gut zu wissen", text: t.note, tone: "info", iconName: "info" }) : null);
}

export function renderHilfe(ctx) {
  const { state } = ctx;
  const q = state.help.query;
  const TOPICS = forRole([...topicsFor(ctx.source), ...legacyTopics(LEGACY_HELP, { cloud: state.role !== "guest" && !state.localProfile })], state.role), topicById = id => TOPICS.find(t => t.id === id) || null;
  const found = searchHelp(q, TOPICS);
  const page = h("div", { class: "pl-page" });
  page.append(h("div", { class: "pl-pagehead" }, h("div", {}, h("span", { class: "pl-eyebrow", text: "Hilfe" }), h("h1", { text: "Hilfe und Fragen" }), h("p", { class: "pl-sub", text: "Kurze Antworten zu dem, was du gerade tun willst." })),
    h("div", { class: "pl-actions" }, isUnwired(ctx.source, "report") ? null : button("Problem melden", { onClick: ctx.openReport, iconName: "flag", key: "help-report" }))));
  const selected = topicById(state.help.topic) || (q ? found[0] : null) || TOPICS[0];
  const nav = h("div", { class: "pl-stack" }, surface({}, field({ label: "Hilfe durchsuchen", id: "help-q", value: q, placeholder: "z. B. Gast, Backup, Statistik", key: "help-q", onInput: v => ctx.set(s => ({ help: { ...s.help, query: v, topic: null } })) })),
    ...sectionsOf(TOPICS).map(sec => { const items = found.filter(t => t.section === sec); if (!items.length) return null;
      const choose = t => { ctx.set(s => ({ help: { ...s.help, topic: t.id } })); if (matchMedia?.("(max-width: 899px)").matches) requestAnimationFrame(() => document.querySelector('[data-key="help-content"]')?.scrollIntoView?.({ block: "start" })); };
      const body = list(items.map(t => row({ title: t.title, sub: q ? matchSnippet(t, q) || null : null, onClick: () => choose(t), key: "topic:" + t.id, chevron: true })));
      // long lists stay folded unless searched or holding the open topic
      const open = Boolean(q) || sec === selected.section || sec === sectionsOf(TOPICS)[0];
      return h("details", { class: "pl-surface pl-flush pl-help-sec", "data-key": "help-sec:" + sec, open: open || null }, h("summary", { class: "pl-help-sec-h", text: sec + " (" + items.length + ")" }), body); }),
    found.length ? null : surface({}, h("p", { class: "pl-muted", text: "Keine Treffer. Versuche ein anderes Wort oder melde dein Problem." })));
  page.append(h("div", { class: "pl-helplayout" }, nav, h("div", { "data-key": "help-content" }, surface({ title: selected.title, actions: selected.section === selected.title ? null : chip(selected.section) }, topicBody(selected)))));
  return page;
}

/** Context help (the "?" button of every view): topics for the current route in one dialog body. */
export function contextHelpBody(topics, onMore) {
  return h("div", { class: "pl-stack" }, topics.length ? topics.map(t => h("section", { class: "pl-stack" }, h("h3", { text: t.title }), topicBody(t))) : h("p", { class: "pl-muted", text: "Zu dieser Ansicht gibt es noch keine Hilfe." }),
    button("Alle Hilfethemen", { onClick: onMore, iconName: "help", key: "ctx-help-all" }));
}

/** Private problem report: the user sees exactly what would be sent. Sink is injected (fixture in the prototype). */
export function reportBody({ route, variant, onSend, onCancel }) {
  const st = { text: "", withView: true, withDevice: false, withVersion: true, sent: false };
  const root = h("div", { class: "pl-stack" });
  const payload = () => ({ beschreibung: st.text.trim(), ...(st.withView ? { ansicht: route } : {}), ...(st.withDevice ? { geraeteklasse: innerWidth < 700 ? "Smartphone" : innerWidth < 1100 ? "Tablet" : "Desktop" } : {}), ...(st.withVersion ? { app: "Shell-Prototyp", navigation: variant } : {}) });
  const render = () => {
    root.replaceChildren();
    if (st.sent) { root.append(banner({ title: "Danke, die Meldung ist angekommen", iconName: "check", text: "Im Prototyp wird nichts gesendet. In der App geht sie privat an die Entwicklung und erscheint nicht öffentlich." }), button("Schließen", { onClick: onCancel, key: "report-close" })); return; }
    const ta = h("textarea", { class: "pl-input", id: "report-text", rows: "4", "data-key": "report-text", maxlength: "1000", placeholder: "Was ist passiert? Was hast du erwartet?", "aria-describedby": "report-hint" }); ta.value = st.text;
    ta.addEventListener("input", () => { st.text = ta.value; send.disabled = !st.text.trim(); pre.textContent = JSON.stringify(payload(), null, 2); });
    const send = h("button", { class: "pl-btn primary", type: "button", "data-key": "report-send", disabled: !st.text.trim(), onClick: () => { onSend(payload()); st.sent = true; render(); } }, h("span", { text: "Privat senden" }));
    const pre = h("pre", { class: "pl-input", style: "white-space:pre-wrap;overflow:auto;max-height:160px;font-size:12px", "aria-label": "Vorschau der gesendeten Angaben" }, JSON.stringify(payload(), null, 2));
    root.append(h("div", { class: "pl-field" }, h("label", { for: "report-text", text: "Beschreibung" }), ta, h("span", { class: "pl-hint", id: "report-hint", text: "Keine Passwörter oder private Daten eintragen. Meldungen sind nicht öffentlich." })),
      h("div", {}, check("Aktuelle Ansicht mitsenden", st.withView, v => { st.withView = v; pre.textContent = JSON.stringify(payload(), null, 2); }, { key: "rep-view" }), check("Gerätetyp mitsenden (Smartphone, Tablet, Desktop)", st.withDevice, v => { st.withDevice = v; pre.textContent = JSON.stringify(payload(), null, 2); }, { key: "rep-dev" }), check("App-Version mitsenden", st.withVersion, v => { st.withVersion = v; pre.textContent = JSON.stringify(payload(), null, 2); }, { key: "rep-ver" })),
      h("div", { class: "pl-field" }, h("span", { class: "pl-label", text: "Das wird gesendet" }), pre), h("div", { class: "pl-actions" }, send, button("Abbrechen", { onClick: onCancel, variant: "quiet", key: "report-cancel" })));
  };
  render();
  return root;
}

// GENERIERT aus planner-ui/views/hilfe.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
import { h, icon } from "./shell-dom.mjs?v=1.76.0";
import { surface, list, row, field, button, check, banner, isUnwired } from "./shell-c-ui.mjs?v=1.76.0";
import { topicsFor, searchHelp, matchSnippet, topicById, targetOf, plain, CATEGORIES, AUDIENCE, GUEST_EXTRAS, FAQ } from "./shell-help-content.mjs?v=1.76.0";

/** `[[label]]` marks a label of the app. Text nodes only, never HTML. */
const rich = text => String(text).split(/\[\[(.+?)\]\]/).map((part, i) => (i % 2 ? h("b", { class: "pl-help-label", text: part }) : part));
/** Who can use it. "Mit Anmeldung" tells signed-in people nothing, so only guests see it. */
const badgeFor = guest => who => (who && (guest || who !== "cloud") ? h("span", { class: "pl-help-who", text: AUDIENCE[who] }) : null);
const CAT_ICON = { start: "flag", plan: "plan", war: "bolt", summary: "einsaetze", stats: "statistik", clan: "share", management: "tools", goldpass: "gold", data: "backup", app: "install", problems: "alert" };
const openDetails = new Set(); // unfolded questions and details of this visit: they survive a background refresh
function fold(key, cls, summary, ...children) {
  const d = h("details", { class: "pl-help-fold " + cls, "data-key": key, open: openDetails.has(key) }, h("summary", {}, summary), children);
  d.addEventListener("toggle", () => openDetails[d.open ? "add" : "delete"](key));
  return d;
}

function block(b, key) {
  if (b.p) return h("p", {}, rich(b.p));
  if (b.head) return h("h3", { class: "pl-help-sub" }, rich(b.head));
  if (b.note) return h("p", { class: "pl-help-note" }, rich(b.note));
  if (b.steps) return h("ol", { class: "pl-steps" }, b.steps.map(x => h("li", {}, h("span", {}, rich(x)))));
  if (b.list) return h("ul", { class: "pl-help-list" }, b.list.map(x => h("li", {}, rich(x))));
  if (b.terms) return h("dl", { class: "pl-help-terms" }, b.terms.map(([term, text]) => h("div", {}, h("dt", {}, rich(term)), h("dd", {}, rich(text)))));
  if (b.calc) return h("figure", { class: "pl-help-calc" }, h("figcaption", { text: b.calc[0] }), b.calc.slice(1).map(([label, value]) => h("div", {}, h("span", {}, rich(label)), h("strong", { text: value }))));
  if (b.more) { const d = fold(key, "", b.more[0], b.more.slice(1).map(x => h("p", {}, rich(x)))); if (b.lang) d.lang = b.lang; return d; }
  return null;
}
export const topicBody = t => h("div", { class: "pl-help-body" }, h("p", { class: "pl-help-lead" }, rich(t.summary)), t.blocks.map((b, i) => block(b, `help-more:${t.id}:${i}`)));

/** Help is one start page with sub-pages (#/hilfe/<topic>, #/hilfe/bereich-<id>, #/hilfe/fragen), so the browser's back works everywhere. */
export function renderHilfe(ctx) {
  const { state } = ctx, topics = topicsFor(ctx.source), sub = state.sub, query = state.help.query.trim();
  const guest = state.role === "guest" || Boolean(state.localProfile), badge = badgeFor(guest), open = to => ctx.navigate("hilfe", to);
  const topicRow = (t, extra = null) => row({ title: h("span", {}, t.title, " ", badge(t.who)), sub: extra || plain(t.summary), onClick: () => open(t.id), key: "topic:" + t.id, chevron: true });
  const topicList = (items, extra) => list(items.map(t => topicRow(t, extra?.(t))), "pl-help-topics");
  const faqList = items => h("div", { class: "pl-help-faq" }, items.map(f => { const t = f.topic && topicById(f.topic, topics);
    return fold("help-faq:" + f.q, "", f.q, h("p", {}, rich(f.a)), t ? h("button", { class: "pl-link", type: "button", "data-key": "faq-topic:" + f.q, onClick: () => open(t.id), text: "Ausführlich: " + t.title }) : null); }));

  const topic = topicById(sub, topics), category = CATEGORIES.find(c => "bereich-" + c.id === sub), faq = sub === "fragen", detail = Boolean(topic || category || faq);
  const onSearch = value => { // typing on a sub-page (wide screens) leads to the results without losing the focus of the field
    if (location.hash !== "#/hilfe") history.pushState(null, "", "#/hilfe"); // one history entry, however fast someone types
    ctx.set(s => ({ sub: null, help: { ...s.help, query: value } }));
  };
  const nav = h("nav", { class: "pl-help-nav", "aria-label": "Hilfebereiche" }, [{ to: null, title: "Übersicht", on: false }, ...CATEGORIES.map(c => ({ to: "bereich-" + c.id, title: c.title, on: c === category || topic?.cat === c.id })), { to: "fragen", title: "Häufige Fragen", on: faq }]
    .map(e => h("button", { type: "button", "data-key": "help-nav:" + (e.to || "start"), "aria-current": e.on ? "page" : null, onClick: () => { if (!e.to) ctx.set(st => ({ help: { ...st.help, query: "" } })); open(e.to); }, text: e.title })));
  const side = h("div", { class: "pl-help-side" }, field({ label: "Hilfe durchsuchen", id: "help-q", value: detail ? "" : state.help.query, placeholder: "z. B. Backup, Form, Einladung", key: "help-q", onInput: onSearch }), nav);

  const content = h("div", { class: "pl-stack", "data-key": "help-content" });
  if (topic) {
    const target = targetOf(topic, state), cat = CATEGORIES.find(c => c.id === topic.cat);
    const related = [...new Set([...(topic.related || []).map(id => topicById(id, topics)), ...topics.filter(t => t.cat === topic.cat && t !== topic)])].filter(Boolean).slice(0, 4);
    content.append(surface({ cls: "pl-help-article" }, h("button", { class: "pl-link pl-help-crumb", type: "button", "data-key": "help-crumb", onClick: () => open("bereich-" + cat.id), text: cat.title }),
      h("h2", {}, topic.title, " ", badge(topic.who)), topicBody(topic),
      target ? h("div", { class: "pl-actions" }, button("Direkt dorthin", { variant: "primary", key: "help-go", onClick: () => { if (target.goldpassTab) ctx.set({ goldpassTab: target.goldpassTab }); ctx.navigate(target.route, target.sub); } })) : null));
    if (related.length) content.append(surface({ title: "Das könnte auch helfen", flush: true }, topicList(related)));
  } else if (category) content.append(surface({ title: category.title, flush: true }, topicList(topics.filter(t => t.cat === category.id))));
  else if (faq) content.append(surface({ title: "Häufige Fragen", flush: true }, faqList(FAQ)));
  else if (query) {
    const found = searchHelp(query, topics), total = found.topics.length + found.faq.length;
    content.append(h("p", { class: "pl-sr", role: "status", text: total + " Treffer" }));
    if (found.topics.length) content.append(surface({ title: "Suchergebnisse", flush: true }, topicList(found.topics, t => matchSnippet(t, query))));
    if (found.faq.length) content.append(surface({ title: "Häufige Fragen", flush: true }, faqList(found.faq)));
    if (!total) content.append(surface({}, h("p", { class: "pl-muted", text: "Keine Treffer. Versuche ein anderes Wort, zum Beispiel „Backup“, „Form“ oder „Einladung“." })));
  } else {
    if (guest) content.append(surface({ title: GUEST_EXTRAS.title }, h("ul", { class: "pl-help-list" }, GUEST_EXTRAS.items.map(x => h("li", {}, rich(x)))),
      h("div", { class: "pl-actions" }, button(GUEST_EXTRAS.action, { key: "help-guest", onClick: () => open(GUEST_EXTRAS.topic) }))));
    content.append(h("div", { class: "pl-help-cats" }, CATEGORIES.map(c => h("button", { class: "pl-help-cat", type: "button", "data-key": "help-cat:" + c.id, onClick: () => open("bereich-" + c.id) }, icon(CAT_ICON[c.id]), h("span", {}, h("b", { text: c.title }), h("small", { text: c.sub }))))),
      surface({ title: "Häufige Fragen", flush: true }, faqList(FAQ.slice(0, 4)), h("div", { class: "pl-actions pl-help-allfaq" }, button("Alle Fragen ansehen", { key: "help-faq-all", onClick: () => open("fragen") }))));
  }

  const report = ctx.source.bugReport ? h("a", { class: "pl-btn", href: ctx.source.bugReport(), target: "_blank", rel: "noopener", "data-key": "help-report", title: "Öffnet ein öffentliches Formular auf GitHub" }, icon("flag"), h("span", { text: "Fehler / Problem melden" }))
    : isUnwired(ctx.source, "report") ? null : button("Problem melden", { onClick: ctx.openReport, iconName: "flag", key: "help-report" });
  const page = h("div", { class: "pl-page pl-help", "data-detail": detail ? "true" : null, "data-start": !detail && !query ? "true" : null },
    h("div", { class: "pl-pagehead" }, h("div", {}, h("h1", { text: "Hilfe und Fragen" })), report ? h("div", { class: "pl-actions" }, report) : null));
  if (detail) page.append(h("div", { class: "pl-help-bar" }, button("Zur Hilfe-Startseite", { iconName: "back", variant: "quiet", key: "help-back", onClick: () => open(null) })));
  page.append(h("div", { class: "pl-helplayout" }, side, content));
  return page;
}

/** Context help (the "?" button of every view): the topics of this place, the first one opened. */
export function contextHelpBody(topics, { onTopic, onMore }) {
  const [first, ...rest] = topics;
  return h("div", { class: "pl-stack" }, first ? h("section", {}, h("h3", { text: first.title }), topicBody(first)) : h("p", { class: "pl-muted", text: "Wähle in der Hilfe einen Bereich oder suche nach einem Wort." }),
    rest.length ? h("section", {}, h("h3", { text: "Passt auch dazu" }), list(rest.map(t => row({ title: t.title, sub: plain(t.summary), onClick: () => onTopic(t.id), key: "ctx-topic:" + t.id, chevron: true })), "pl-help-topics")) : null,
    h("div", { class: "pl-actions" }, button("Alle Hilfethemen", { onClick: onMore, iconName: "help", key: "ctx-help-all" })));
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

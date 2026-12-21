// GENERIERT aus planner-ui/components/season-views.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// CWL season views, natively in the shell: group table / opponents, rounds, players, the recap of the last CWL on the plan page and the
// CWL pause. Texts and values come from the models of the existing app (cwl-season-view.mjs, cwl-live.mjs; `source.season`,
// `state.live.recap`); the shell only draws them. The old page draws the same models as HTML.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { surface, segmented } from "./shell-c-ui.mjs?v=1.74.0";

const safeUrl = u => (typeof u === "string" && /^https:\/\//.test(u) ? u : null);

function badge(url) {
  const safe = safeUrl(url);
  const fallback = () => h("span", { class: "pl-season-badge pl-season-badge-ph", "aria-hidden": "true", text: "◇" });
  if (!safe) return fallback();
  const img = h("img", { class: "pl-season-badge", src: safe, alt: "", loading: "lazy", decoding: "async", referrerpolicy: "no-referrer" });
  img.addEventListener("error", () => img.replaceWith(fallback()), { once: true });
  return img;
}
const clan = (side, extra = "") => h("span", { class: "pl-season-clan" + extra }, badge(side.badge), h("b", { text: side.name }));
const info = (...nodes) => h("div", { class: "pl-season-info" }, ...nodes.filter(Boolean));
const explain = (title, text) => h("details", { class: "pl-season-explain" }, h("summary", { text: title }), h("p", { text }));
const table = (cls, headers, rows) => h("div", { class: "pl-season-scroll" }, h("table", { class: cls },
  h("thead", {}, h("tr", {}, headers.map(x => h("th", { scope: "col", text: x })))), h("tbody", {}, rows)));

export function badgeNode(url) { return badge(url); }
export const clanNode = clan;
export const tableNode = table;
function groupView(m) {
  if (m.kind === "table") return h("div", { class: "pl-season-view", "data-view": "group" },
    info(h("b", { text: m.title }), h("p", { text: m.summary }), explain(m.explainTitle, m.explainText)),
    table("pl-season-table", m.headers, m.rows.map(r => h("tr", { class: r.own ? "pl-season-own" : null },
      h("td", {}, h("b", { text: r.position + "." })), h("td", {}, clan(r)), h("td", { text: r.wins }),
      h("td", {}, h("b", { text: r.stars }), r.bonusStars ? h("small", { text: "+ " + r.bonusStars + " Bonus" }) : null), h("td", { text: r.destruction })))));
  return h("div", { class: "pl-season-view", "data-view": "group" },
    info(h("b", { text: m.title }), h("p", { text: m.summary }), explain(m.explainTitle, m.explainText)),
    m.opponents.length ? h("div", { class: "pl-season-opponents" }, m.opponents.map(p => h("div", { class: "pl-season-opponent" }, badge(p.badge), h("span", {}, h("b", { text: p.name }), h("small", { text: p.label })))))
      : h("p", { class: "pl-muted", text: m.empty }));
}

export function roundsView(m) {
  if (m.kind === "group") return h("div", { class: "pl-season-view", "data-view": "rounds" }, info(h("p", { text: m.intro })),
    h("div", { class: "pl-season-rounds" }, m.rounds.map(round => h("div", { class: "pl-season-round" },
      h("div", { class: "pl-season-round-head" }, h("b", { text: round.heading }), h("span", { class: "pl-season-state", text: round.known })),
      round.matches.length ? h("div", { class: "pl-season-matches" }, round.matches.map(match => (!match.available
        ? h("div", { class: "pl-season-match pl-season-missing", text: match.text })
        : h("div", { class: "pl-season-match" + (match.own ? " pl-season-own" : "") }, clan(match.clan),
            h("span", { class: "pl-season-score" }, h("b", { text: match.score }), h("small", { text: match.state })), clan(match.opponent, " right")))))
        : h("div", { class: "pl-muted", text: round.empty })))));
  return h("div", { class: "pl-season-view", "data-view": "rounds" }, h("div", { class: "pl-season-rounds" }, m.rounds.map(r => (!r.available
    ? h("div", { class: "pl-season-round pl-season-missing" }, h("b", { text: r.heading }), h("span", { text: r.text }))
    : h("div", { class: "pl-season-round" },
        h("div", { class: "pl-season-round-head" }, h("b", { text: r.heading }), h("span", { class: "pl-season-state " + r.state, text: r.stateLabel })),
        h("div", { class: "pl-season-pair" }, clan(r.own), h("b", { class: "pl-season-score", text: r.score }), clan(r.opponent, " right")),
        h("div", { class: "pl-season-meta" }, r.teamSize ? h("span", { text: r.teamSize }) : null, h("span", { text: r.attacks })))))));
}

export function playersView(m) {
  if (m.kind === "empty") return h("div", { class: "pl-season-view", "data-view": "players" }, h("p", { class: "pl-muted", text: m.text }));
  return h("div", { class: "pl-season-view", "data-view": "players" }, info(h("p", { text: m.intro }), explain(m.explainTitle, m.explainText)),
    table("pl-season-table", m.headers, m.rows.map(p => h("tr", {}, h("td", {}, h("b", { text: p.name }), h("small", { text: p.rh })), h("td", { text: p.days }), h("td", { text: p.attacks }), h("td", { text: p.stars }), h("td", { text: p.average })))));
}

/** The selected view of a season or recap model (group / rounds / players). */
export function seasonViewBody(views, tab) {
  return tab === "group" ? groupView(views.group) : tab === "players" ? playersView(views.players) : roundsView(views.rounds);
}

/** Tab bar with the labels of the model; the selected tab is view state of the shell. */
export function seasonTabs(tabs, selected, onSelect, { label, key }) {
  const ids = tabs.map(t => t.id), value = ids.includes(selected) ? selected : ids.includes("rounds") ? "rounds" : ids[0];
  return segmented(tabs.map(t => ({ value: t.id, label: t.label })), value, onSelect, { label, key });
}

/** Recap of the last CWL on the plan page, or the CWL pause; null in all other phases. The old page's day cards stay hidden in both. */
export function recapSection(ctx) {
  const { state } = ctx, r = state.live?.recap;
  if (!r) return null;
  if (r.kind === "between") return surface({ cls: "pl-season-recap" }, h("div", { "data-key": "cwl-pause" }, h("h2", { text: r.title }), h("p", { class: "pl-muted", text: r.text })));
  const c = r.recap, tab = c?.tabs.some(t => t.id === state.recapTab) ? state.recapTab : "rounds";
  const body = h("div", { class: "pl-season-recap-body", "data-key": "cwl-recap" });
  if (r.transition) body.append(h("p", { class: "pl-hint", role: "status", "data-key": "recap-transition", text: r.transition }));
  if (c) body.append(h("div", { class: "pl-season-heading" }, h("span", { class: "pl-eyebrow", text: c.kicker }), h("h2", { text: c.title }), h("p", { class: "pl-muted", text: c.status })),
    seasonTabs(c.tabs, tab, id => ctx.set({ recapTab: id }), { label: "CWL-Rückblick", key: "recap-tab" }),
    h("div", { role: "tabpanel", "data-postseason-panel": tab }, seasonViewBody(c.views, tab)),
    c.hint ? h("p", { class: "pl-hint", text: c.hint }) : null);
  // Outside a running clan war the recap is the page itself (never collapsible, like on the old page); during one it steps back to a closed disclosure.
  if (!r.battleOngoing) return surface({ cls: "pl-season-recap" }, body);
  const details = h("details", { class: "pl-season-recap", "data-key": "cwl-recap-disclosure", open: state.recapOpen === true ? "" : null }, h("summary", { text: r.summary }), body);
  details.addEventListener("toggle", () => { if (details.open !== (state.recapOpen === true)) ctx.set({ recapOpen: details.open }); });
  return details;
}

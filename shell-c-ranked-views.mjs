// GENERIERT aus planner-ui/components/ranked-views.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Ranked tab of the statistics, natively in the shell: clan leaderboard (filters, sort, modes Gesamt/Angriff/Defense) and the tournament
// detail of one player (Übersicht, Kampflog, Ligaverlauf). Texts, numbers and rules come from the model of the existing Ranked view
// (cwl-ranked-view.mjs, `source.ranked`); the shell draws them and calls the same commands as the old page.
import { h } from "./shell-dom.mjs?v=1.74.0";
import { button, surface, segmented, emptyState } from "./shell-c-ui.mjs?v=1.74.0";
import { openProfileDialog } from "./shell-c-stats-open.mjs?v=1.74.0";

const cmd = (ctx, name, ...args) => ctx.source.ranked.command(name, ...args);
const seg = (items, onPick, label, key) => segmented(items.map(x => ({ value: x.id, label: x.label })), (items.find(x => x.pressed) || {}).id, onPick, { label, key, role: "group" });

function select(label, key, items, onChange) {
  return h("label", { class: "pl-field pl-statsel" }, h("span", { text: label }),
    h("select", { class: "pl-select", "data-key": "ranked-" + key, "aria-label": label, onChange: e => onChange(e.target.value) },
      items.map(o => { const n = h("option", { value: o.value, text: o.label }); if (o.selected) n.selected = true; return n; })));
}

// "Profil von …": the profile dialog of the statistics on its Ranked tab, with the row of this list entry (same as the old page).
function openProfile(ctx, key) {
  const row = cmd(ctx, "rowOf", key);
  if (row) void openProfileDialog(ctx, { tag: row.player_tag, tab: "ranked", rankedRow: row });
}

function leaderboard(ctx, m) {
  const l = m.list;
  const search = h("input", { class: "pl-input", type: "search", placeholder: "Name oder Spieler-Tag", "aria-label": "Spielersuche", "data-key": "ranked-search", autocomplete: "off" });
  search.value = m.search;
  search.addEventListener("input", () => cmd(ctx, "setSearch", search.value));
  const rows = l.rows.map(r => h("li", { class: "pl-rk-row", "data-key": "ranked-row:" + r.key },
    h("button", { type: "button", class: "pl-rk-player", "data-key": "ranked-player:" + r.key, "aria-label": "Profil von " + r.name, onClick: () => openProfile(ctx, r.key) },
      h("span", { class: "pl-rk-pos", "aria-label": "Clanrang " + r.position, text: String(r.position) }),
      h("span", { class: "pl-rk-name" }, h("b", { text: r.name }))),
    h("button", { type: "button", class: "pl-rk-main", "data-key": "ranked-open:" + r.key, "aria-label": "Turnier von " + r.name, onClick: () => cmd(ctx, "openRow", r.key, "tournament") },
      h("span", { class: "pl-rk-context", text: r.context }),
      h("span", { class: "pl-rk-stats" }, r.stats.map(x => h("span", { class: "pl-rk-stat" }, h("small", { text: x.label }), h("b", { text: x.value })))),
      h("span", { class: "pl-rk-chev", "aria-hidden": "true", text: "›" }))));
  return [
    surface({ title: "Ranked", actions: l.sync ? h("span", { class: "pl-hint", role: "status", "data-key": "ranked-sync", text: l.sync }) : null },
      seg(l.modes, id => cmd(ctx, "setMode", id), "Statistikansicht", "ranked-mode"),
      h("div", { class: "pl-rk-filters" },
        h("label", { class: "pl-field pl-statsel" }, h("span", { text: "Spielersuche" }), search),
        select("Turnier", "season", l.seasons, v => cmd(ctx, "setSeason", v)), select("Liga", "tier", l.tiers, v => cmd(ctx, "setTier", v)),
        select("Rathaus", "townhall", l.townHalls, v => cmd(ctx, "setTownHall", v)), select("Sortierung", "sort", l.sorts, v => cmd(ctx, "setSort", v))),
      h("p", { class: "pl-hint", role: "status", "data-key": "ranked-status", text: l.status }),
      rows.length ? h("ol", { class: "pl-rk-list", "data-mode": l.mode }, rows) : null),
  ];
}

const fact = f => h("div", { class: "pl-rk-fact" }, h("dt", { text: f.label }), h("dd", {}, f.text, f.samples ? h("small", { text: " " + f.samples }) : null));
function fightCard(f) {
  if (f.kind === "credit") return h("li", { class: "pl-rk-fight pl-rk-credit", "data-tone": "credit" }, h("b", { text: f.trophies + " 🏆" }), h("span", { text: f.text }));
  return h("li", { class: "pl-rk-fight", "data-tone": f.tone },
    h("div", { class: "pl-rk-fname" }, h("b", { text: f.title }), f.subtitle ? h("small", { text: f.subtitle }) : null),
    h("span", { class: "pl-rk-fscore" }, h("span", { "aria-label": f.starsLabel, text: f.stars }), h("small", { text: f.destruction })),
    h("b", { "aria-label": f.trophies + " Trophäen", text: f.trophies + " 🏆" }));
}

function detail(ctx, m) {
  const d = m.detail, b = d.body;
  const body = [];
  if (b.kind === "history") {
    body.push(b.rows.length ? h("ol", { class: "pl-rk-history" }, b.rows.map(r => h("li", {}, h("button", { type: "button", "data-key": "ranked-hist:" + r.seasonId + ":" + r.groupTag, "aria-current": String(r.current), onClick: () => cmd(ctx, "openHistory", r.seasonId, r.groupTag) },
      h("span", {}, h("b", { text: r.title }), h("small", { text: r.sub })), h("span", {}, h("b", { text: r.total + " 🏆" }), h("small", { text: r.subRight })))))) : null);
  } else if (b.kind === "log") {
    body.push(h("div", { class: "pl-rk-logctl" }, seg(b.sideTabs, id => cmd(ctx, "setSide", id), "Kampfseite", "ranked-side"), seg(b.layoutTabs, id => cmd(ctx, "setLayout", id), "Darstellung", "ranked-layout")));
    if (b.columns) body.push(h("div", { class: "pl-rk-cols" }, b.columns.map(c => h("section", { class: "pl-rk-side", "data-mobile-shown": String(c.shown), "data-key": "ranked-col:" + c.side },
      h("h3", {}, c.title, " ", h("small", { text: c.count })), c.items.length ? h("ol", { class: "pl-rk-fights", "data-layout": c.layout }, c.items.map(fightCard)) : h("p", { class: "pl-hint", text: c.note })))));
  } else {
    body.push(h("p", { class: "pl-hint", text: b.note }), h("div", { class: "pl-rk-cols" }, b.sides.map(x => h("section", { class: "pl-rk-side", "data-key": "ranked-sum:" + x.side }, h("h3", { text: x.title }), h("dl", { class: "pl-rk-facts" }, x.facts.map(fact))))));
  }
  return surface({ cls: "pl-rk-detail" },
    button(m.backLabel || "← Zur Clan-Rangliste", { variant: "quiet", key: "ranked-back", onClick: () => cmd(ctx, "back") }),
    h("div", { class: "pl-rk-head" }, h("h2", { text: d.name }), h("p", { class: "pl-sub", text: d.context })),
    h("dl", { class: "pl-rk-headline", "data-key": "ranked-headline" }, d.headline.map(x => h("div", {}, h("dt", { text: x.label }), h("dd", { text: x.value })))),
    seg(d.tabs, id => cmd(ctx, "setDetailView", id), "Spieleransicht", "ranked-detail"),
    d.status ? h("p", { class: "pl-hint", role: "status", "data-key": "ranked-detail-status", text: d.status }) : null,
    h("div", { "data-key": "ranked-body", "data-view": b.kind }, body));
}

/** The Ranked tab as page content (array of nodes) for the statistics view. */
export function rankedPanel(ctx) {
  const m = ctx.state.ranked;
  if (!m || !m.active) return [emptyState({ title: "Noch kein Clan", message: "Lade oder verbinde zuerst einen Clan. Ohne Clan gibt es keine Statistik.", iconName: "statistik" })];
  if (!m.loaded || !m.list) return [h("p", { class: "pl-hint", role: "status", "data-key": "ranked-loading", text: "Ranked-Daten werden geladen …" })];
  return m.selected && m.detail ? [detail(ctx, m)] : leaderboard(ctx, m);
}

// GENERIERT aus planner-ui/components/current-war.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Current normal clan war on the plan page, natively in the shell: score, four key figures, top attack, latest attacks and both teams with
// their attacks. Texts and values come from the model of the existing card (cwl-current-war.mjs, `source.currentWar`); the shell draws them.
// Open/closed state of the disclosures lives in the shell state (kept across the five-minute refresh of the model, like on the old page).
import { h } from "./shell-dom.mjs?v=1.74.0";
import { button, surface } from "./shell-c-ui.mjs?v=1.74.0";
import { lead } from "./shell-c-live-day.mjs?v=1.74.0";

const stars = n => "★".repeat(n) + "☆".repeat(3 - n);
function badge(side) {
  if (!side.badgeUrl) return h("span", { class: "pl-cw-shield", "aria-hidden": "true", text: "🛡️" });
  const img = h("img", { class: "pl-cw-badge", src: side.badgeUrl, alt: "Clanwappen von " + side.name, loading: "lazy", referrerpolicy: "no-referrer" });
  img.addEventListener("error", () => img.replaceWith(h("span", { class: "pl-cw-shield", "aria-hidden": "true", text: "🛡️" })), { once: true });
  return img;
}
const kpi = k => h("div", { class: "pl-cw-kpi" }, h("small", { text: k.name }), h("b", { text: k.value }), k.description ? h("span", { text: k.description }) : null);
const attackLine = a => [h("span", { class: "pl-cw-stars", text: stars(a.stars) }), " · " + a.text];

function disclosure(ctx, m, name, summary, children, cls = "") {
  const key = m.key + "|" + name, want = () => ctx.state.warOpen[key] === true;
  const d = h("details", { class: "pl-cw-det " + cls, "data-key": "cw-det:" + name, open: want() ? "" : null }, h("summary", { text: summary }), children);
  d.addEventListener("toggle", () => { if (d.open !== want()) ctx.set({ warOpen: { ...ctx.state.warOpen, [key]: d.open } }); });
  return d;
}


/** The card as one surface, or null without a prepared / running / finished clan war. `m.placement` ("top" while a war is on) is decided by the caller. */
export function currentWarSection(ctx) {
  const m = ctx.state.currentWar;
  if (!m) return null;
  const refresh = ctx.source.currentWar?.refresh ? button("Aktualisieren", { key: "cw-refresh", onClick: () => ctx.source.currentWar.refresh() }) : null;
  const head = m.head;
  const team = t => disclosure(ctx, m, t.key, t.summary, t.entries.length ? h("div", { class: "pl-tiles" }, t.entries.map(e => {
    const results = e.attacks.map(a => h("div", { class: "pl-cw-attack" }, h("b", { text: a.label }), " · ",
      a.stars === null ? "Ergebnis noch offen" : h("span", { class: "pl-cw-res" }, h("span", { class: "pl-cw-stars", text: stars(a.stars) }), " · " + a.percent), h("span", { class: "pl-cw-target", text: " gegen " + a.target })));
    return h("div", { class: "pl-tile pl-cw-player" },
      h("span", { class: "pl-cw-pname" }, e.position !== null ? h("small", { text: "#" + e.position + " · " }) : null, h("b", { text: e.name }), " ", h("small", { text: "RH " + e.townHall })),
      h("span", { class: "pl-cw-pdata" }, e.count, results.length ? h("div", {}, results) : h("small", { text: e.note })));
  })) : h("p", { class: "pl-muted", text: t.empty }));
  return surface({ title: m.title, actions: refresh, cls: "pl-cw" },
    h("div", { "data-key": "cw-now", "data-state": m.state },
      h("p", { class: "pl-muted pl-cw-status" }, h("span", { text: m.status }), m.fetched ? h("span", { class: "pl-cw-fetched", text: m.fetched }) : null),
      h("div", { class: "pl-cw-head" },
        h("div", { class: "pl-cw-clan" }, badge(head.clan), h("b", { text: head.clan.name })),
        h("div", { class: "pl-cw-score", role: "img", "aria-label": head.scoreLabel }, h("span", { "data-lead": lead(head.clanStars, head.opponentStars), text: head.clanStars }), h("i", { text: ":" }), h("span", { text: head.opponentStars }), h("small", { text: "★ Sterne" })),
        h("div", { class: "pl-cw-clan" }, badge(head.opponent), h("b", { text: head.opponent.name }))),
      h("div", { class: "pl-cw-kpis" }, m.kpis.map(kpi)),
      m.highlights ? h("div", { class: "pl-cw-highlights" }, m.highlights.kpis.map(kpi),
        h("div", { class: "pl-cw-top" }, h("small", { text: m.highlights.topLabel }), h("b", {}, m.highlights.top ? attackLine(m.highlights.top) : m.highlights.topEmpty))) : null,
      m.events ? disclosure(ctx, m, "events", m.events.summary, h("ol", { class: "pl-cw-events" }, m.events.items.map(e => h("li", {}, h("small", { text: e.side + " · #" + e.order }), " ", attackLine(e.attack))))) : null,
      m.teams.map(team),
      disclosure(ctx, m, "info", m.info.summary, h("p", { class: "pl-hint", text: m.info.text }))));
}

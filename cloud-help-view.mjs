// Darstellung der In-App-Hilfe. Inhalte stehen in cloud-help-content.mjs (ohne DOM, wiederverwendbar).
// Ein Zustand, ein Rendern: Start → Unterseite (Bereich, Thema, FAQ), dazu die Suche. Jeder Wechsel zeigt den Inhalt oben.
// „Zurück“ führt aus jeder Unterseite direkt zur Hilfe-Startseite, auch nach mehreren Sprüngen.
import { CATEGORIES, AUDIENCE, GUEST_EXTRAS, TOPICS, FAQ, searchHelp, topicsForView, topicById, plain } from "./cloud-help-content.mjs?v=1.76.0";

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};
// [[Beschriftung]] wird als App-Beschriftung hervorgehoben. Nur Textknoten, nie HTML.
const rich = (node, text) => {
  String(text).split(/\[\[(.+?)\]\]/).forEach((part, i) => {
    if (part) node.append(i % 2 ? el("b", "help-label", part) : document.createTextNode(part));
  });
  return node;
};
// Strichsymbole wie im Menü „Mehr“; reine Zierde, die Kachel ist beschriftet.
const ICONS = {
  start: "M5 3v18M5 4h11l-2 4 2 4H5",
  plan: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4",
  war: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4",
  summary: "M5 20V11M12 20V4M19 20v-6",
  stats: "M3 17l6-6 4 4 8-8M15 7h6v6",
  clan: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c0-4 3-6 7-6s7 2 7 6M17 5a3 3 0 010 6M18 15c2.5.6 4 2.400 4 5",
  management: "M4 6h16M4 12h16M4 18h16M9 4v4M15 10v4M7 16v4",
  goldpass: "M4 9h16v11H4zM4 9V6h16v3M12 6v14M12 6C9 6 8 3 10 3s2 3 2 3 0-3 2-3 1 3-2 3",
  data: "M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6",
  app: "M7 3h10v18H7zM11 18h2",
  problems: "M12 21a9 9 0 100-18 9 9 0 000 18zM9.500 9.500a2.500 2.500 0 114 2c-1 .7-1.500 1.200-1.500 2.500M12 17h.01",
};
const icon = id => {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: "22", height: "22", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", class: "help-card-icon" })) svg.setAttribute(k, v);
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", ICONS[id]);
  svg.append(path);
  return svg;
};
const button = (cls, text, data) => {
  const b = el("button", cls, text);
  b.type = "button";
  Object.assign(b.dataset, data || {});
  return b;
};

export function createHelpView({ root, context = () => ({}), open = () => false, available = () => true, close = null, closeLabel = () => "" }) {
  const state = { page: "home", id: null, query: "" };
  root.replaceChildren();
  const search = el("input", "help-search");
  search.type = "search";
  search.id = "helpSearch";
  search.placeholder = "Hilfe durchsuchen …";
  search.autocomplete = "off";
  search.setAttribute("aria-label", "Hilfe durchsuchen");
  const nav = el("nav", "help-nav");
  nav.setAttribute("aria-label", "Hilfebereiche");
  const side = el("div", "help-side");
  side.append(search, nav);
  const content = el("div", "help-content");
  const status = el("p", "help-sr");
  status.setAttribute("role", "status");
  root.append(side, content, status);

  const badge = who => (who ? el("span", "help-badge", AUDIENCE[who]) : null);
  const category = id => CATEGORIES.find(c => c.id === id);

  function topicList(topics, { withCategory = false } = {}) {
    const list = el("ul", "help-list");
    for (const t of topics) {
      const item = el("li");
      const b = button("help-row", null, { helpTopic: t.id });
      const text = el("span", "help-row-text");
      const title = el("strong", null, t.title);
      if (t.who) title.append(" ", badge(t.who));
      text.append(title, el("small", null, (withCategory ? category(t.cat).title + " · " : "") + plain(t.summary)));
      b.append(text, el("span", "help-chevron", "›"));
      item.append(b);
      list.append(item);
    }
    return list;
  }

  function faqList(entries) {
    const box = el("div", "help-faq");
    for (const f of entries) {
      const d = el("details");
      d.append(el("summary", null, f.q), rich(el("p"), f.a));
      if (f.topic) d.append(button("help-more-link", "Ausführlich: " + topicById(f.topic).title, { helpTopic: f.topic }));
      box.append(d);
    }
    return box;
  }

  function renderBlock(block) {
    if (block.p) return rich(el("p"), block.p);
    if (block.head) return rich(el("h5", "help-sub"), block.head);
    if (block.terms) {
      const dl = el("dl", "help-terms");
      for (const [term, text] of block.terms) dl.append(rich(el("dt"), term), rich(el("dd"), text));
      return dl;
    }
    if (block.calc) {
      const [title, ...rows] = block.calc;
      const box = el("figure", "help-calc");
      box.append(el("figcaption", null, title));
      for (const [label, value] of rows) {
        const row = el("div", "help-calc-row");
        row.append(rich(el("span"), label), el("strong", null, value));
        box.append(row);
      }
      return box;
    }
    if (block.note) return rich(el("p", "help-note"), block.note);
    if (block.more) {
      const [title, ...paragraphs] = block.more;
      const d = el("details", "help-details");
      if (block.lang) d.lang = block.lang;
      d.append(el("summary", null, title), ...paragraphs.map(p => rich(el("p"), p)));
      return d;
    }
    const list = el(block.steps ? "ol" : "ul", block.steps ? "help-steps" : "help-bullets");
    list.append(...(block.steps || block.list).map(x => rich(el("li"), x)));
    return list;
  }

  // Unterseiten haben genau eine Navigationszeile: „Zurück“ zur Hilfe-Startseite und der Seitentitel.
  // Schmal: fest unter der Kopfzeile, von Anfang an in deren Farbe und Breite (kein Wechsel beim Scrollen).
  // Breit: in der ohnehin mitlaufenden Seitenspalte.
  // Wurde ein Thema direkt aus der App geöffnet, führt ein beschrifteter zweiter Knopf dorthin zurück.
  const view = root.closest(".view");
  const wide = window.matchMedia("(min-width: 900px)");
  let direct = false;
  const bar = title => {
    const node = el("div", "help-bar");
    const back = button("btn small help-back", "‹ Zurück", { helpBack: "1" });
    back.setAttribute("aria-label", "Zurück zur Hilfe-Startseite");
    const current = el("span", "help-bar-title", title);
    current.setAttribute("aria-hidden", "true");
    node.append(back, current);
    const label = direct && close ? closeLabel() : "";
    if (label) node.append(button("btn small help-close", label, { helpClose: "1" }));
    node.addEventListener("click", onClick);
    return node;
  };
  let subBar = null;
  function placeBar() {
    for (const old of (view || root).querySelectorAll(".help-bar")) if (old !== subBar) old.remove();
    if (!subBar) return;
    subBar.removeAttribute("style");
    if (wide.matches) side.prepend(subBar);
    else {
      const card = root.closest(".help-page") || root;
      card.before(subBar);
    }
    dock();
  }
  function dock() {
    if (!subBar?.isConnected) return;
    const header = document.querySelector(".topbar");
    const position = header && getComputedStyle(header).position;
    const top = position === "sticky" || position === "fixed" ? header.getBoundingClientRect().height + "px" : "env(safe-area-inset-top, 0px)";
    if (root.style.getPropertyValue("--help-dock") !== top) root.style.setProperty("--help-dock", top);
    if (wide.matches) return;
    subBar.style.setProperty("--help-dock", top);
    // Deckend in der Farbe der Kopfzeile, auch wenn diese selbst leicht durchsichtig ist.
    const rgb = header && getComputedStyle(header).backgroundColor.match(/[\d.]+/g);
    if (rgb && (rgb.length < 4 || Number(rgb[3]) > 0)) subBar.style.setProperty("--help-bar-bg", "rgb(" + rgb.slice(0, 3).join(",") + ")");
    // Ränder und oberen Innenabstand des Inhaltsbereichs aufheben: bündig unter der Kopfzeile, so breit wie diese.
    const host = subBar.parentElement, box = host.getBoundingClientRect();
    const outer = header?.getBoundingClientRect() || box;
    subBar.style.marginLeft = Math.min(0, outer.left - box.left) + "px";
    subBar.style.marginRight = Math.min(0, box.right - outer.right) + "px";
    subBar.style.marginTop = -(parseFloat(getComputedStyle(host.parentElement).paddingTop) || 0) + "px";
    // Der Seitentitel erscheint in der Zeile erst, wenn die Überschrift darunter verschwunden ist.
    const title = content.querySelector(".help-heading");
    subBar.classList.toggle("is-scrolled", !!title && title.getBoundingClientRect().bottom <= subBar.getBoundingClientRect().bottom);
  }
  const heading = text => {
    const h = el("h4", "help-heading", text);
    h.tabIndex = -1;
    return h;
  };

  function renderHome() {
    const out = [];
    const view = context().view;
    const here = view ? topicsForView(view) : [];
    if (here.length) {
      const box = el("section", "help-section help-here");
      box.append(el("h4", null, "Passend zu dieser Seite"), topicList(here));
      out.push(box);
    }
    if (context().guest) {
      const box = el("section", "help-section help-guest");
      const list = el("ul", "help-bullets");
      list.append(...GUEST_EXTRAS.items.map(x => rich(el("li"), x)));
      box.append(el("h4", null, GUEST_EXTRAS.title), list, button("btn small", GUEST_EXTRAS.action, { helpTopic: GUEST_EXTRAS.topic }));
      out.push(box);
    }
    const cats = el("section", "help-section help-categories");
    cats.append(el("h4", null, "Was möchtest du tun?"));
    const grid = el("div", "help-grid");
    for (const c of CATEGORIES) {
      const b = button("help-card", null, { helpCategory: c.id });
      const text = el("span");
      text.append(el("strong", null, c.title), el("small", null, c.sub));
      b.append(icon(c.id), text);
      grid.append(b);
    }
    cats.append(grid);
    const faq = el("section", "help-section");
    faq.append(el("h4", null, "Häufige Fragen"), faqList(FAQ.slice(0, 4)), button("btn small", "Alle Fragen ansehen", { helpPage: "faq" }));
    out.push(cats, faq);
    return out;
  }

  function renderSearch() {
    const found = searchHelp(state.query);
    const total = found.topics.length + found.faq.length;
    status.textContent = total + (" Treffer");
    const out = [heading(total ? "Suchergebnisse" : "Keine Treffer")];
    if (!total) out.push(el("p", null, "Versuche ein anderes Wort, zum Beispiel „Backup“, „Form“ oder „Einladung“."));
    if (found.topics.length) out.push(topicList(found.topics, { withCategory: true }));
    if (found.faq.length) out.push(el("h4", null, "Häufige Fragen"), faqList(found.faq));
    return out;
  }

  function renderTopic(t) {
    const c = category(t.cat);
    const article = el("article", "help-article");
    const head = heading(t.title);
    if (t.who) head.append(" ", badge(t.who));
    article.append(head, rich(el("p", "help-lead"), t.summary), ...t.blocks.map(renderBlock));
    if (t.go && available(t.go, t.who)) article.append(button("btn primary help-go", "Direkt dorthin", { helpGo: t.go }));
    const related = [...(t.related || []).map(topicById), ...TOPICS.filter(x => x.cat === t.cat && x !== t)];
    const more = [...new Set(related)].filter(Boolean).slice(0, 4);
    if (more.length) {
      const box = el("section", "help-section");
      box.append(el("h4", null, "Das könnte auch helfen"), topicList(more));
      article.append(box);
    }
    article.prepend(button("help-crumb help-eyebrow", c.title, { helpCategory: c.id }));
    return [article];
  }

  function render() {
    for (const b of nav.querySelectorAll("button")) {
      const current = !state.query && (b.dataset.helpCategory
        ? (state.page === "category" && state.id === b.dataset.helpCategory) || (state.page === "topic" && topicById(state.id)?.cat === b.dataset.helpCategory)
        : state.page === b.dataset.helpPage);
      current ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
    }
    let nodes;
    if (state.query) nodes = renderSearch();
    else if (state.page === "topic") nodes = renderTopic(topicById(state.id));
    else if (state.page === "category") {
      const c = category(state.id);
      nodes = [heading(c.title), el("p", "help-lead", c.sub), topicList(TOPICS.filter(t => t.cat === c.id))];
    } else if (state.page === "faq") nodes = [heading("Häufige Fragen"), faqList(FAQ)];
    else nodes = renderHome();
    content.replaceChildren(...nodes);
    root.dataset.page = state.query ? "search" : state.page;
    const sub = !state.query && state.page !== "home";
    subBar = sub ? bar(state.page === "topic" ? topicById(state.id).title : state.page === "category" ? category(state.id).title : "Häufige Fragen") : null;
    placeBar();
  }

  // Startseite ist der einzige Rücksprungpunkt; eine Suche bleibt dabei erhalten.
  // Für die Zurück-Geste des Browsers liegt genau ein Verlaufseintrag an, solange eine Unterseite offen ist.
  const win = root.ownerDocument.defaultView;
  const marked = () => !!win.history.state?.cwlHelp;
  let homeQuery = "", leaving = false;
  const mark = () => {
    if (marked() || leaving) return;
    try {
      // Sonst stellt der Browser beim Zurückgehen die alte Scrollposition wieder her.
      win.history.scrollRestoration = "manual";
      win.history.pushState({ cwlHelp: true }, "");
    } catch { /* In eingebetteten Seiten gesperrt: dann ohne Zurück-Geste. */ }
  };
  function go(page, id = null) {
    if (page === "home") return home();
    if (state.page === "home") homeQuery = state.query;
    Object.assign(state, { page, id, query: "" });
    search.value = "";
    render();
    mark();
    reveal();
  }
  function showHome() {
    direct = false;
    Object.assign(state, { page: "home", id: null, query: homeQuery });
    search.value = homeQuery;
    homeQuery = "";
    render();
    reveal();
  }
  function home() {
    showHome();
    if (marked() && !leaving) { leaving = true; win.history.back(); }
  }
  win.addEventListener("popstate", event => {
    if (leaving) {
      leaving = false;
      // Inzwischen schon wieder auf einer Unterseite: deren Eintrag nachholen.
      if (state.page !== "home" && (!view || view.classList.contains("active"))) mark();
      return;
    }
    if (event.state?.cwlHelp || state.page === "home") return;
    if (view && !view.classList.contains("active")) return;
    showHome();
  });
  // Wird die Hilfe verlassen (Knopf oder untere Leiste), den offenen Verlaufseintrag wieder abräumen.
  if (view) new win.MutationObserver(() => {
    if (!view.classList.contains("active") && marked() && !leaving) { leaving = true; win.history.back(); }
  }).observe(view, { attributes: true, attributeFilter: ["class"] });
  function reveal() {
    const target = content.querySelector(".help-heading") || content;
    // Seitenanfang der Hilfe zeigen, ohne dass die fixierte Kopfzeile ihn verdeckt. Unterseiten schließen bündig an.
    const header = document.querySelector(".topbar")?.getBoundingClientRect().bottom || 0;
    const home = state.page === "home";
    const bare = !home && !wide.matches && subBar;
    const top = (home ? root.closest(".help-page") || root : bare ? subBar.parentElement : content).getBoundingClientRect().top;
    const inset = bare ? parseFloat(getComputedStyle(subBar.parentElement.parentElement).paddingTop) || 0 : 0;
    const offset = top - inset - Math.max(header, 0) - (home || wide.matches ? 10 : 0);
    // Am großen Bildschirm bleibt eine bereits sichtbare Seite stehen.
    if (offset < 0 || !wide.matches) window.scrollBy({ top: offset, behavior: "instant" });
    dock();
    target.focus?.({ preventScroll: true });
  }
  window.addEventListener("scroll", dock, { passive: true });
  window.addEventListener("resize", dock);
  wide.addEventListener?.("change", placeBar);

  for (const [label, data] of [["Start", { helpPage: "home" }], ...CATEGORIES.map(c => [c.title, { helpCategory: c.id }]), ["Häufige Fragen", { helpPage: "faq" }]])
    nav.append(button("help-nav-item", label, data));

  function onClick(event) {
    const b = event.target.closest("button");
    // Die Navigationszeile liegt auf schmalen Bildschirmen außerhalb von root und hat einen eigenen Listener.
    if (!b || (event.currentTarget === root && b.closest(".help-bar"))) return;
    const { helpTopic, helpCategory, helpPage, helpBack, helpGo, helpClose } = b.dataset;
    if (helpTopic) go("topic", helpTopic);
    else if (helpCategory) go("category", helpCategory);
    else if (helpPage) go(helpPage);
    else if (helpBack) home();
    else if (helpClose) close();
    else if (helpGo) open(helpGo);
  }
  root.addEventListener("click", onClick);

  // Rückmeldung beim Antippen. Ein Wischen löst keinen Klick aus und hebt deshalb nichts hervor.
  // Seitenwechsel warten kurz, sonst wäre die angetippte Fläche schon ersetzt, bevor man etwas sieht.
  // Maus und Tastatur bleiben unverändert.
  const surface = view || root;
  let touched = false, flashing = false;
  surface.addEventListener("pointerdown", event => { touched = event.pointerType === "touch"; }, true);
  surface.addEventListener("click", event => {
    const target = event.target.closest("button, summary");
    // detail 0: Tastatur oder der nachgeholte Klick von unten.
    if (!target || !touched || event.detail === 0) return;
    const delay = target.tagName === "BUTTON" && target.id !== "helpReportBug";
    if (delay) { event.preventDefault(); event.stopPropagation(); }
    if (delay && flashing) return;
    target.classList.add("is-tapped");
    if (delay) flashing = true;
    setTimeout(() => {
      target.classList.remove("is-tapped");
      if (!delay) return;
      flashing = false;
      if (target.isConnected) target.click();
    }, 140);
  }, true);
  search.addEventListener("input", () => {
    state.query = search.value.trim();
    // Eine neue Suche beginnt wieder auf der Startseite.
    if (state.query) Object.assign(state, { page: "home", id: null });
    render();
  });

  return {
    /** Öffnen aus der App: optional direkt auf einem Thema, sonst Startseite der Hilfe. */
    show(topic) {
      direct = !!(topic && topicById(topic));
      homeQuery = "";
      state.query = "";
      search.value = "";
      state.page = topic && topicById(topic) ? "topic" : "home";
      state.id = state.page === "topic" ? topic : null;
      render();
      if (state.page === "topic") { mark(); reveal(); }
    },
  };
}

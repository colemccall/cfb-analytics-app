// menuChrome.js — the frame every menu screen sits in (v4.39): one app bar across the top, the screen's header with its page row,
// the tab strip, and the toast.
//
// The app bar names the site and its five places (Dynasty, Season, What If, Recruiting, Library), marks the one you are in with
// its colour, and carries light/dark and the all-pages menu. Under it, the header: the team's logo on a light disc with a stripe
// of its colour, the breadcrumb, the title and the season stepper, then the pages of the app as one row. There is no bottom bar:
// v4.39 removed the button-prompt bar, its badge and the Top 25 ticker (owner, 2026-12-29: gamepad and keyboard navigation are
// not needed), so every action a screen offers is a button on the screen itself.
//
// Must never contain: data fetching or screen content. Screens hand it a header description; it only draws it.
//
// Load order: after menuInput.js and menuFocus.js, before menuRouter.js.

const menuChrome = { el: {}, toastTimer: null };

// The five places in the app bar, in order: [id, label]. "library" is the reader pages (How It Works, Methods, Research, Build
// Log), which open in whichever app you are in, and from the bar in the front door.
const MENU_BAR_APPS = [["dynasty", "Dynasty"], ["season", "Season"], ["whatif", "What If"], ["recruiting", "Recruiting"], ["library", "Library"]];

// A link that leaves the app you are in for another (v4.40, hub plan phases 2-3): a box that names the app it opens, in that app's
// colour, then where in it. `app` is a MENU_BAR_APPS id; "library" opens in the app you are in, so it carries no data-app.
// `compact` draws it as one line, for a row of chips; `focus` is a team id the destination selects (Rankings reads it, menuRouter.follow);
// `season` (v4.45) opens it in that season, for a link into the offseason season.
function menuGo(app, label, to, { sub = "", compact = false, focus = null, season = null } = {}) {
  const name = (MENU_BAR_APPS.find(a => a[0] === app) || [, app])[1];
  return `<button class="m-go${compact ? " m-go--compact" : ""} m-go--${_esc(app)}" type="button" data-nav${app !== "library" ? ` data-app="${_esc(app)}"` : ""} ${season != null ? ` data-season="${season}"` : ""} data-to="${_esc(to)}"${focus != null ? ` data-focus="${_esc(focus)}"` : ""}>
      <span class="m-go-app"><i class="m-appdot"></i>${_esc(name)}</span><span class="m-go-label">${_esc(label)}${sub ? ` <small>${_esc(sub)}</small>` : ""} →</span></button>`;
}

// Builds the frame inside `root` once: app bar, header, page bars, stage and toast. Returns the stage element, which the router
// fills with each screen.
menuChrome.build = function (root) {
  root.innerHTML = `
    <header class="m-appbar">
      <button class="m-brand" type="button" data-nav data-app="front" data-to="#/apps" aria-label="CFB Analytics: all apps"><span class="m-brand-mark" aria-hidden="true">CFB</span><span class="m-brand-name">CFB Analytics</span></button>
      <nav class="m-appsnav" id="m-appsnav" aria-label="Apps"></nav>
      <div class="m-appbar-end">
        <div class="m-season" id="m-season" role="group" aria-label="Season">
          <button class="m-step" type="button" data-nav data-step="1" aria-label="Previous season">◀</button>
          <span class="m-season-label" id="m-season-label"></span>
          <button class="m-step" type="button" data-nav data-step="-1" aria-label="Next season">▶</button>
        </div>
        <button class="m-iconbtn" id="m-mode" type="button" data-nav></button>
        <button class="m-iconbtn" id="m-more" type="button" data-nav data-nav-more aria-haspopup="dialog">All pages</button>
      </div>
    </header>
    <div class="m-header">
      <div class="m-banner" id="m-banner" aria-hidden="true"></div>
      <div class="m-titles">
        <div class="m-crumb" id="m-crumb"></div>
        <h1 class="m-title" id="m-title">Home</h1>
      </div>
      <nav class="m-nav" id="m-nav" aria-label="Pages"></nav>
    </div>
    <nav class="m-subnav" id="m-subnav" aria-label="Pages in this section" hidden></nav>
    <nav class="m-tabs" id="m-tabs" aria-label="Screen tabs" hidden></nav>
    <main class="m-stage" id="m-stage" tabindex="-1"></main>
    <div class="m-toast" id="m-toast" role="status" aria-live="polite"></div>`;
  for (const id of ["banner", "crumb", "title", "season", "season-label", "appsnav", "nav", "subnav", "tabs", "stage", "mode", "more", "toast"]) {
    this.el[id] = root.querySelector(`#m-${id}`);
  }
  this.el.season.querySelectorAll(".m-step").forEach(b =>
    b.addEventListener("click", () => menuRouter.stepSeason(parseInt(b.dataset.step))));
  this.el.mode.addEventListener("click", () => this.toggleMode());
  this.el.more.addEventListener("click", () => this.openMenu());
  root.querySelector(".m-brand").addEventListener("click", e => menuRouter.follow(e.currentTarget));
  this.root = root;
  this.setMode(menuChrome.savedMode(), false);
  return this.el.stage;
};

// The section names crumbs were written with before the v4.35 apps split.
const MENU_OLD_SECTIONS = new Set(["LEAGUE", "NEWS", "TEAM", "SEASON", "PLAYERS", "PLAYER", "ABOUT"]);
// A screen's breadcrumb with its first step named for the app it is showing in (v4.38). Screens still declare crumbs written
// for the old seven sections ("LEAGUE › PLAYOFF", "NEWS › SEASON", "TEAM › ROSTER"), which named sections that no longer exist
// after the v4.35 apps split; the app is decided by menuAppFor, the same rule the bars use, so a shared screen says the app it
// opened in, and a reader page says LIBRARY. Repeated steps collapse ("LEAGUE › WHAT IF" in What If is "WHAT IF").
function menuCrumbForApp(crumb, route) {
  const parts = String(crumb || "").split(" › ").filter(Boolean);
  const library = route && MENU_LIBRARY_PAGES.some(p => p[2].includes(route.id));
  const appId = library ? "library" : route && typeof menuAppFor === "function" ? menuAppFor(route) : null;
  if (!parts.length || !appId || appId === "front" || !MENU_OLD_SECTIONS.has(parts[0])) return parts.join(" › ");
  const label = (MENU_BAR_APPS.find(a => a[0] === appId) || [, MENU_APPS[appId].label])[1];      // v4.39: the app bar's name
  const steps = [label.toUpperCase(), ...(parts[0] === "PLAYER" ? parts : parts.slice(1))];
  return steps.filter((s, i) => s !== steps[i - 1]).join(" › ");
}

// v4.51 (declutter): true when every step of a breadcrumb is already on screen: its first the app the app bar underlines, each
// other a page a bar underlines or the title. "RECRUITING › BOARD" under an underlined Recruiting and Board says nothing; a step
// that names something no bar shows ("DYNASTY › PLAYER" on a card) keeps the breadcrumb.
function menuCrumbRepeats(text, title, hereLabels) {
  const parts = String(text || "").split(" › ").filter(Boolean);
  if (!parts.length) return true;
  const apps = MENU_BAR_APPS.map(a => a[1].toUpperCase());
  const seen = new Set([...hereLabels, String(title || "").toUpperCase()]);
  return parts.every((p, i) => (i === 0 && apps.includes(p)) || seen.has(p));
}

// Draws the header from a description: { title, crumb, team, season }. `team` is a
// team row with a colour; its banner is the block in the top-left corner.
menuChrome.setHeader = function ({ title, crumb, team, season, route }) {
  this.drawNav(route, team);
  this.el.title.textContent = title;
  this.el.crumb.textContent = menuCrumbForApp(crumb, route);
  this.el.crumb.hidden = menuCrumbRepeats(this.el.crumb.textContent, title, this.hereLabels || []);
  this.el.season.hidden = season == null;
  // v4.52: the tag is its own span, so a phone's app bar can show the year alone (the tag stays in the tooltip).
  const tag = season == null ? "" : menuIsOffseason(season) ? "OFFSEASON" : !CONFIG.LIVE_SEASONS.includes(season) && isProjectedSeason(season) ? "PROJECTED" : "";
  this.el["season-label"].innerHTML = season == null ? "" : `${season}${tag ? `<span class="m-season-tag"> · ${tag}</span>` : ""}`;
  this.el["season-label"].title = season == null ? "" : `${season}${tag ? ` ${tag.toLowerCase()}` : ""}`;   // v4.38: no "IN PROGRESS" (owner, 2026-12-29: the season is nearly over and the to-date marks already say so)
  // v4.46: the arrows stop at the ends, and ▶ on the newest season of a screen with no offseason view says where the offseason is.
  if (season != null) {
    const [oldest, newest] = menuRouter.seasonRange();
    const next = Math.max(CONFIG.CURRENT_SEASON, ...(CONFIG.OFFSEASON_SEASONS || []));
    const [back, fwd] = [this.el.season.querySelector('[data-step="1"]'), this.el.season.querySelector('[data-step="-1"]')];
    back.setAttribute("aria-disabled", String(season <= oldest));
    fwd.setAttribute("aria-disabled", String(season >= newest));
    fwd.title = season >= newest && newest < next
      ? `${next} is the offseason: step forward on This Week, a team's Overview or Roster, or Recruiting` : "Next season";
  }
  this.el.banner.style.setProperty("--m-team", team?.color || "");      // the team's colour is the stripe beside its logo disc
  this.el.banner.innerHTML = team ? teamMark(team, "m-banner-mark") : "";
  this.el.banner.classList.toggle("has-team", !!team);
};

// ── The apps (v4.35) ───────────────────────────────────────────────────────────────────────────────────────────────
// The site is four apps and a front door, all in this one page. An app is a set of screens with one job; its bar lists its own
// pages and nothing else. A screen either belongs to one app (Rankings is Season's) or is shared (a team's pages, the player card,
// a game, the reader pages), and a shared screen opens inside whichever app you are in. Each app has its own address
// (season.html#/rankings), a stub that opens this page with ?app=season; the router keeps the address and the app in step.
// A row of a page list is [label, route, ids, test(route)?, app?]: ids are the screens that are that page, the test narrows it.
const MENU_TEAM_PAGES = [["Overview", "", ["team"]], ["Roster", "roster", ["roster"]], ["Depth Chart", "depth", ["depth"]], ["Ratings", "ratings", ["team-ratings"]],
  ["Schedule", "schedule", ["schedule", "game"]], ["Recruiting", "recruiting", ["team-recruiting"]], ["Transfers", "transfers", ["team-portal"]],
  ["History", "history", ["team-history"]]];
const MENU_TEAM_ROUTES = new Set(MENU_TEAM_PAGES.flatMap(p => p[2]));
const MENU_LIBRARY_PAGES = [["Start Here", "#/start", ["start"]], ["How It Works", "#/guide", ["guide"]], ["Methods", "#/methods", ["methods"]], ["Research", "#/research", ["research"]], ["Build Log", "#/changes", ["changes"]]];
const MENU_APPS = {
  front: { label: "All Apps", title: "CFB Analytics", file: "menu.html", start: "#/apps", screens: ["apps"],
    pages: [["Dynasty", "#/team", [], null, "dynasty"], ["Season", "#/home", [], null, "season"], ["What If", "#/whatif/start", [], null, "whatif"],
            ["Recruiting & Portal", "#/recruiting", [], null, "recruiting"], ["Research & Methods", "#/research", ["guide", "methods", "research", "changes"]]] },
  dynasty: { label: "Dynasty", title: "CFB Analytics · Dynasty", file: "dynasty.html", start: "#/team", screens: ["team-select"] },
  season: { label: "Season", title: "CFB Analytics · Season", file: "season.html", start: "#/home",
    screens: ["home", "rankings", "standings", "conferences", "playoff", "season", "compare", "players", "scatter", "map"],
    pages: [["This Week", "#/home", ["home"]], ["Rankings", "#/rankings", ["rankings"]], ["Standings", "#/standings", ["standings"]], ["Conferences", "#/conferences", ["conferences"]], ["Playoff", "#/playoff", ["playoff"]],
            ["The Season", "#/season", ["season"]], ["Compare", "#/compare", ["compare"]], ["Players", "#/players", ["players", "scatter", "map"]]],
    subs: { "#/players": [["Leaders", "#/players", ["players"]], ["Talent vs Production", "#/scatter", ["scatter"]], ["Where They're From", "#/map", ["map"]]] } },
  whatif: { label: "What If", title: "College Football What If", file: "whatif.html", start: "#/whatif/start", screens: ["whatif"],
    pages: [["What If", "#/whatif/start", ["whatif"]], ["Real rankings", "#/rankings", [], null, "season"]] },
  recruiting: { label: "Recruiting & Portal", title: "CFB Analytics · Recruiting & Portal", file: "recruiting.html", start: "#/portal", screens: ["board", "recruiting", "portal", "portal27", "class27", "portal-results"],
    // v4.45: the 2027 offseason is these pages one season step forward, not pages of its own.
    pages: [["Portal", "#/portal", ["portal"]], ["Board", "#/board", ["board"]], ["Classes", "#/recruiting", ["recruiting"], r => r.params[0] !== "prospects"], ["Prospects", "#/recruiting/prospects", ["recruiting"], r => r.params[0] === "prospects"],
            ["Portal Results", "#/portal-results", ["portal-results"]]] },
};
const MENU_APP_ORDER = ["dynasty", "season", "whatif", "recruiting"];

// Which app a screen belongs to, or null for a shared screen.
function menuAppOwning(screen) {
  return Object.keys(MENU_APPS).find(k => MENU_APPS[k].screens.includes(screen)) || null;
}

// The app the address names: dynasty.html is Dynasty, and so on; menu.html (and anything else) is the front door.
function menuAppOfPath(pathname = location.pathname) {
  const file = String(pathname).split("/").pop();
  return Object.keys(MENU_APPS).find(k => k !== "front" && MENU_APPS[k].file === file) || "front";
}

// The app a route opens in: its owner, else the app the address is in, else (a shared screen reached from the front door or an
// old menu.html address) Dynasty for a team or a player, Season for a game, the front door for a reader page.
function menuAppFor(route, pathApp = menuAppOfPath()) {
  const owner = menuAppOwning(route.id);
  if (owner) return owner;
  // v4.45: one team page. A team's screens and a player's card are Dynasty's wherever the link was (it was two copies, one per app,
  // with an "Open in Dynasty" button). A game stays in the app it was opened from.
  if (MENU_TEAM_ROUTES.has(route.id) && route.id !== "game" || route.id === "player") return "dynasty";
  if (pathApp !== "front") return pathApp;
  if (route.id === "game") return "season";
  return "front";
}

// v4.45: whether a page belongs in the rows for the season being viewed: always, except in the offseason season, where only a page
// one of whose screens has an offseason view is listed. v4.51: a page whose screens all exist only in the offseason is the reverse.
function menuPageInSeason(ids) {
  const has = key => (ids || []).some(id => menuScreens[id] && menuScreens[id][key]);
  if (!menuIsOffseason(MENU.season)) return !(ids || []).length || (ids || []).some(id => !(menuScreens[id] && menuScreens[id].offseasonOnly));
  return has("offseason") || has("offseasonOnly");          // v4.51: an offseason-only page (Board) is listed in the offseason alone
}

// The pages of a list as { label, to, here, app }.
function menuPageRows(list, route) {
  return (list || []).filter(p => p[4] || menuPageInSeason(p[2])).map(([label, to, ids, test, app]) => ({ label, to, app: app || null, here: ids.includes(route.id) && (!test || test(route)) }));
}

// The team a screen is about, for the team pages in the bars: the route's team, else the team on the screen (a player's), else
// the team you follow when the screen is one of a team's.
function menuNavTeam(route, team) {
  if (route.teamId) return route.teamId;
  if (team && team.id) return team.id;
  return MENU_TEAM_ROUTES.has(route.id) ? MENU.teamId : null;
}

// The two bars of the app in use: { top, sub }. Each is a list of { label, to, here, app }. Dynasty's top bar names the teams (All
// Teams, the team in view, My Team when that is another); every other app's top bar is its own pages. The second bar is the pages
// under the top page you are on, or the reader pages. v4.45: a team's and a player's screens are Dynasty's only (menuAppFor), so no
// other app draws a team's pages or an "Open in Dynasty" button. In the offseason season a row lists only the pages that have an
// offseason view.
menuChrome.bars = function (app, route, team) {
  const A = MENU_APPS[app];
  const teamId = menuNavTeam(route, team);
  const teamScreen = MENU_TEAM_ROUTES.has(route.id) || (route.id === "player" && teamId);
  const teamRows = () => MENU_TEAM_PAGES.filter(p => menuPageInSeason(p[2])).map(([label, sub, ids]) => ({ label, to: menuTeamPath(teamId, sub), here: ids.includes(route.id), app: null }));
  let top, sub = [];
  const library = MENU_LIBRARY_PAGES.some(p => p[2].includes(route.id));
  if (app === "dynasty") {
    // v4.39: one row. On a team's screen it is the team's pages, with All Teams before them and My Team after when that is another
    // team (the team's name is the title and the breadcrumb). Elsewhere it is All Teams and My Team.
    const all = { label: "All Teams", to: "#/team-select", here: route.id === "team-select", app: null };
    const mine = MENU.teamId && MENU.teamId !== teamId ? [{ label: "My Team", to: menuTeamPath(MENU.teamId), here: false, app: null }] : [];
    if (teamId && teamScreen) top = [all, ...teamRows(), ...mine];
    else if (library) { top = menuPageRows(MENU_LIBRARY_PAGES, route); sub = []; }
    else top = [all, ...(teamId ? [{ label: team && team.id === teamId ? team.school : "This Team", to: menuTeamPath(teamId), here: false, app: null }] : []), ...mine];
  } else if (app === "front") {
    // The front door's own pages are the apps, which the app bar already lists: its row is the library on a reader page, else none.
    top = library ? menuPageRows(MENU_LIBRARY_PAGES, route) : [];
  } else {
    top = menuPageRows(A.pages, route);
    const on = (A.pages || []).find(p => A.subs && A.subs[p[1]] && p[2].includes(route.id));
    if (on) sub = menuPageRows(A.subs[on[1]], route);
    else if (library) sub = menuPageRows(MENU_LIBRARY_PAGES, route);
  }
  return { top, sub };
};

// A bar button. `app` makes it a hand-off: it opens its route in that app. A hand-off to another app (v4.40) wears that app's dot and
// says the app's name, as every link that leaves an app does (menuGo).
function menuNavButton(p, cls) {
  const away = p.app && p.app !== (menuRouter.app || "front") && p.app !== "front";
  const name = away ? (MENU_BAR_APPS.find(a => a[0] === p.app) || [, p.app])[1] : "";
  const label = away && !p.label.includes(name) ? `${p.label} in ${name}` : p.label;
  return `<button class="${cls}${p.here ? " is-here" : ""}${p.handoff ? ` ${cls}--handoff` : ""}${away ? ` ${cls}--away m-go--${p.app}` : ""}" type="button" data-nav data-to="${_esc(p.to)}"${p.app ? ` data-app="${p.app}"` : ""}${p.here ? ' aria-current="page"' : ""}>${away ? '<i class="m-appdot" aria-hidden="true"></i>' : ""}${_esc(label)}</button>`;
}

// Draws the app bar and the app's page bars. `route` is the parsed route; `team` the team on the screen. The app bar marks the app
// you are in, or Library on a reader page, and the root carries it as data-place, which picks the colour of the marks. A second
// bar with fewer than two pages is not drawn.
menuChrome.drawNav = function (route, team) {
  route = route || { id: "apps", params: [] };
  const app = menuRouter.app || "front";
  const place = MENU_LIBRARY_PAGES.some(p => p[2].includes(route.id)) ? "library" : app;
  this.root.dataset.place = place;
  this.el.appsnav.innerHTML = MENU_BAR_APPS.map(([id, label]) => {
    const to = id === "library" ? "#/guide" : MENU_APPS[id].start;
    return `<button class="m-appbtn m-appbtn--${id}${id === place ? " is-here" : ""}" type="button" data-nav data-app="${id === "library" ? "front" : id}" data-to="${to}"${id === place ? ' aria-current="page"' : ""}><i class="m-appdot" aria-hidden="true"></i>${_esc(label)}</button>`;
  }).join("");
  const { top, sub } = this.bars(app, route, team);
  this.hereLabels = [...top, ...sub].filter(p => p.here).map(p => String(p.label).toUpperCase());   // v4.51: menuCrumbRepeats reads these
  this.el.nav.hidden = !top.length;
  this.el.nav.innerHTML = top.map(p => menuNavButton(p, "m-navbtn")).join("");
  const bar = this.el.subnav;
  bar.hidden = sub.length < 2;
  bar.innerHTML = sub.length < 2 ? "" : sub.map(p => menuNavButton(p, "m-subbtn")).join("");
  for (const el of [this.el.appsnav, this.el.nav, bar]) el.querySelectorAll("[data-to]").forEach(b => b.addEventListener("click", () => menuRouter.follow(b)));
  for (const el of [this.el.nav, bar]) {                    // a narrow screen scrolls a bar: the current page must be in view
    const here = el.querySelector(".is-here");
    if (here && el.scrollWidth > el.clientWidth) el.scrollLeft = Math.max(0, el.scrollLeft + here.getBoundingClientRect().left - el.getBoundingClientRect().left - 24);
  }
};

// Draws the tab strip for a screen: { items: [{id,label}], active, go(id) }, or hides it.
menuChrome.setTabs = function (tabs) {
  const el = this.el.tabs;
  if (!tabs || !tabs.items?.length) { el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  el.innerHTML = tabs.items.map(t =>
    `<button class="m-tab${t.id === tabs.active ? " is-active" : ""}" type="button" data-tab="${_esc(t.id)}">${_esc(t.label)}</button>`
  ).join("");
  el.querySelectorAll(".m-tab").forEach(b => b.addEventListener("click", () => tabs.go(b.dataset.tab)));
};

// The light/dark button's label names the mode it switches to.
menuChrome.labelMode = function () {
  if (this.el.mode) { this.el.mode.textContent = this.mode === "light" ? "Dark" : "Light"; this.el.mode.setAttribute("aria-label", this.mode === "light" ? "Dark mode" : "Light mode"); }
};

// Switches to the other colour mode and redraws the screen.
menuChrome.toggleMode = function () {
  this.setMode(this.mode === "light" ? "dark" : "light", true);
};

// A short message, bottom-centre, that fades by itself.
menuChrome.toast = function (msg) {
  const el = this.el.toast;
  el.textContent = msg;
  el.classList.add("is-on");
  clearTimeout(this.toastTimer);
  this.toastTimer = setTimeout(() => el.classList.remove("is-on"), 2400);
};

// The saved colour mode ("dark" or "light"). With nothing saved, the device's own setting
// (v4.61: a first visit used to open dark whatever the reader's system asked for); "dark"
// when neither can be read.
menuChrome.savedMode = function () {
  let saved = null;
  try { saved = localStorage.getItem("cfb-menu-mode"); } catch (e) { /* storage blocked */ }
  if (saved === "light" || saved === "dark") return saved;
  try { return matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"; } catch (e) { return "dark"; }
};

// Switches the menu between its dark (dusk) and light (daylight) look. The rating pills take
// their colours from the site theme, so the page theme follows the mode, and the current
// screen is drawn again so its JS-computed colours are not left stale. `redraw` is false
// on the first call, before the router has drawn anything.
menuChrome.setMode = function (mode, redraw) {
  this.mode = mode;
  this.root.dataset.mode = mode;
  document.documentElement.setAttribute("data-theme", mode === "light" ? "light" : "dark");
  // Saved only when the reader chooses (v4.61): the first call follows the device, and saving it would freeze that choice.
  if (redraw) { try { localStorage.setItem("cfb-menu-mode", mode); } catch (e) { /* the mode still applies */ } }
  this.labelMode();
  if (redraw) { menuRouter.render(); this.toast(mode === "light" ? "Light mode" : "Dark mode"); }
};

// The quick menu: every page of every app in one overlay, from All pages in the app bar (or Back at the start of an app). One
// column per app, each listing that app's pages; a choice opens in its own app. The Dynasty column is the team being looked at
// (else the one you follow). Escape, a click outside it or choosing an item closes it. Opening it twice does nothing.
menuChrome.openMenu = function () {
  if (this.overlay) return;
  const here = menuRouter.current && menuRouter.current.ctx && menuRouter.current.ctx.route ? menuRouter.current.ctx.route.teamId : null;
  const teamId = here != null ? here : MENU.teamId;
  const item = (route, label, app) => `<button class="m-item" type="button" data-nav data-go="${route}"${app ? ` data-app="${app}"` : ""}><span class="m-item-label">${_esc(label)}</span></button>`;
  const dyn = (sub, label) => item(menuTeamPath(teamId, sub), label, "dynasty");
  const teamCol = teamId
    ? `<h3 class="m-ovl-h">DYNASTY · ${here != null && here !== MENU.teamId ? "THIS TEAM" : "MY TEAM"}</h3>${dyn("", "Team Page")}${dyn("roster", "Roster")}${dyn("depth", "Depth Chart")}${dyn("ratings", "Ratings")}${dyn("schedule", "Schedule")}${dyn("recruiting", "Recruiting Class")}${dyn("transfers", "Transfers")}${dyn("history", "Team History")}${item("#/team-select", "All Teams", "dynasty")}`
    : `<h3 class="m-ovl-h">DYNASTY</h3>${item("#/team-select", "Pick a Team", "dynasty")}`;
  const el = document.createElement("div");
  el.className = "m-overlay";
  el.innerHTML = `<div class="m-ovl-panel m-panel" role="dialog" aria-label="Apps and pages">
      <h2 class="m-ovl-title">APPS</h2>
      <div class="m-ovl-cols">
        <div>${teamCol}</div>
        <div><h3 class="m-ovl-h">SEASON</h3>${item("#/home", "This Week")}${item("#/rankings", "Rankings")}${item("#/standings", "Standings")}${item("#/conferences", "Conferences")}${item("#/playoff", "Playoff Picture")}${item("#/season", "The Season")}${item("#/compare", "Compare ratings")}${item("#/players", "Players & Leaders")}${item("#/scatter", "Talent vs Production")}</div>
        <div><h3 class="m-ovl-h">WHAT IF</h3>${item("#/whatif/start", "What If")}<h3 class="m-ovl-h">RECRUITING</h3>${item("#/portal", "Transfer Portal")}${item("#/recruiting", "Recruiting Classes")}${item("#/recruiting/prospects", "Prospect Board")}</div>
        <div><h3 class="m-ovl-h">LIBRARY</h3>${item("#/start", "Start Here")}${item("#/guide", "How It Works")}${item("#/methods", "Methods")}${item("#/research", "Research")}${item("#/changes", "Build Log")}<h3 class="m-ovl-h">HOME</h3>${item("#/apps", "Home", "front")}</div>
      </div>
      <div class="m-ovl-opts">
          <button class="m-item" type="button" data-nav data-act="season"><span class="m-item-label">Change Year</span></button>
          <button class="m-item" type="button" data-nav data-act="mode"><span class="m-item-label">${this.mode === "light" ? "Dark Mode" : "Light Mode"}</span></button>
          <button class="m-item" type="button" data-nav data-act="close"><span class="m-item-label">Close</span></button>
      </div>
      <p class="m-ovl-credit">CFB Analytics ${CONFIG.VERSION} · Data: <a href="https://collegefootballdata.com" target="_blank" rel="noopener">CollegeFootballData.com</a></p></div>`;
  this.root.appendChild(el);
  this.overlay = el;
  const prev = menuFocus.current;
  const close = () => {
    for (const off of offs) off();
    el.remove(); this.overlay = null;
    if (prev && prev.isConnected) menuFocus.set(prev, { scroll: false });
    return true;
  };
  const offs = [menuInput.on("back", close)];
  el.addEventListener("click", e => { if (e.target === el) close(); });
  el.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => { close(); if (b.dataset.app) menuRouter.open(b.dataset.app, b.dataset.go); else menuRouter.go(b.dataset.go); }));
  el.querySelectorAll("[data-act]").forEach(b => b.addEventListener("click", () => {
    const act = b.dataset.act;
    close();
    if (act === "mode") this.toggleMode(); else if (act === "season") menuRouter.stepSeason(1);
  }));
  menuFocus.set(el.querySelector("[data-go]"), { scroll: false, focus: true });
};

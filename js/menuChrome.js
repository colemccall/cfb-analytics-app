// menuChrome.js — the frame every menu screen sits in: header, tab strip, the
// button-prompt bar along the bottom, and the toast.
//
// The header carries the screen title, a breadcrumb, the team banner in the team's
// colours and the season stepper. The prompt bar tells the player what each button
// does RIGHT NOW on this screen, in the labels of the device they are using
// (keyboard keys, controller buttons), and every prompt is also a clickable button,
// so a mouse user can go back, switch tabs or change season without a keyboard.
//
// Must never contain: data fetching or screen content. Screens hand it a header
// description and a list of prompts; it only draws them.
//
// Load order: after menuInput.js and menuFocus.js, before menuRouter.js.

// What each action is called on each device. The mouse shows the keyboard labels:
// those are the ones a mouse user who wants a shortcut needs.
const MENU_GLYPHS = {
  keys: { select: "Enter", back: "Esc", tabs: "Q / E", page: "PgUp / PgDn", alt: "Space", season: "Y", home: "H", mode: "M", move: "↑ ↓ ← →" },
  pad:  { select: "A",     back: "B",   tabs: "LB / RB", page: "LT / RT",   alt: "X",     season: "Y", home: "Start", mode: "Select", move: "D-pad" },
};

const menuChrome = { el: {}, prompts: [], toastTimer: null };

// Builds the frame inside `root` once: header, stage, prompt bar and toast. Returns
// the stage element, which the router fills with each screen.
menuChrome.build = function (root) {
  root.innerHTML = `
    <header class="m-header">
      <div class="m-banner" id="m-banner" aria-hidden="true"></div>
      <div class="m-titles">
        <div class="m-crumb" id="m-crumb"></div>
        <h1 class="m-title" id="m-title">Home</h1>
      </div>
      <nav class="m-nav" id="m-nav" aria-label="Sections"></nav>
      <div class="m-season" id="m-season">
        <button class="m-step" type="button" data-nav data-nav-group="season" data-step="1" aria-label="Previous season">◀</button>
        <span class="m-season-label" id="m-season-label"></span>
        <button class="m-step" type="button" data-nav data-nav-group="season" data-step="-1" aria-label="Next season">▶</button>
      </div>
    </header>
    <nav class="m-subnav" id="m-subnav" aria-label="Pages in this section" hidden></nav>
    <nav class="m-tabs" id="m-tabs" aria-label="Screen tabs" hidden></nav>
    <main class="m-stage" id="m-stage" tabindex="-1"></main>
    <footer class="m-bottom">
      <div class="m-prompts" id="m-prompts" aria-label="Controls"></div>
      <div class="m-ticker" aria-label="Top 25 teams"><span class="m-ticker-tag">TOP 25</span>
        <div class="m-ticker-run"><div class="m-ticker-track" id="m-ticker-track"></div></div><span class="m-ticker-end">CFB</span></div>
    </footer>
    <div class="m-toast" id="m-toast" role="status" aria-live="polite"></div>`;
  for (const id of ["banner", "crumb", "title", "season", "season-label", "nav", "subnav", "tabs", "stage", "prompts", "ticker-track", "toast"]) {
    this.el[id] = root.querySelector(`#m-${id}`);
  }
  window.addEventListener("menu:device", () => this.renderPrompts());
  window.addEventListener("menu:pad", e => {
    this.toast(e.detail.connected ? "Controller connected" : "Controller disconnected");
    if (e.detail.connected) menuInput._setDevice("pad");
  });
  this.el.season.querySelectorAll(".m-step").forEach(b =>
    b.addEventListener("click", () => menuRouter.stepSeason(parseInt(b.dataset.step))));
  this.root = root;
  this.setMode(menuChrome.savedMode(), false);
  menuInput.on("mode", () => { this.setMode(this.mode === "light" ? "dark" : "light", true); return true; });
  this.loadTicker();
  return this.el.stage;
};

// Draws the header from a description: { title, crumb, team, season }. `team` is a
// team row with a colour; its banner is the block in the top-left corner.
menuChrome.setHeader = function ({ title, crumb, team, season, route }) {
  this.drawNav(route, team);
  this.el.title.textContent = title;
  this.el.crumb.textContent = crumb || "";
  this.el.season.hidden = season == null;
  this.el["season-label"].textContent = season == null ? "" :
    `${season}${CONFIG.LIVE_SEASONS.includes(season) ? " · IN PROGRESS" : isProjectedSeason(season) ? " · PROJECTED" : ""}`;
  this.el.banner.style.setProperty("--m-team", team?.color || "");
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
const MENU_LIBRARY_PAGES = [["How It Works", "#/guide", ["guide"]], ["Methods", "#/methods", ["methods"]], ["Research", "#/research", ["research"]], ["Build Log", "#/changes", ["changes"]]];
const MENU_APPS = {
  front: { label: "All Apps", title: "CFB Analytics", file: "menu.html", start: "#/apps", screens: ["apps"],
    pages: [["Dynasty", "#/team", [], null, "dynasty"], ["Season", "#/home", [], null, "season"], ["What If", "#/whatif/start", [], null, "whatif"],
            ["Recruiting & Portal", "#/recruiting", [], null, "recruiting"], ["Research & Methods", "#/research", ["guide", "methods", "research", "changes"]]] },
  dynasty: { label: "Dynasty", title: "CFB Analytics · Dynasty", file: "dynasty.html", start: "#/team", screens: ["team-select"] },
  season: { label: "Season", title: "CFB Analytics · Season", file: "season.html", start: "#/home",
    screens: ["home", "rankings", "standings", "conferences", "playoff", "season", "compare", "players", "scatter"],
    pages: [["This Week", "#/home", ["home"]], ["Rankings", "#/rankings", ["rankings"]], ["Standings", "#/standings", ["standings"]], ["Conferences", "#/conferences", ["conferences"]], ["Playoff", "#/playoff", ["playoff"]],
            ["The Season", "#/season", ["season"]], ["Compare", "#/compare", ["compare"]], ["Players", "#/players", ["players", "scatter"]]],
    subs: { "#/players": [["Leaders", "#/players", ["players"]], ["Talent vs Production", "#/scatter", ["scatter"]]] } },
  whatif: { label: "What If", title: "College Football What If", file: "whatif.html", start: "#/whatif/start", screens: ["whatif"],
    pages: [["What If", "#/whatif/start", ["whatif"]], ["Real Rankings ↗", "#/rankings", [], null, "season"]] },
  recruiting: { label: "Recruiting & Portal", title: "CFB Analytics · Recruiting & Portal", file: "recruiting.html", start: "#/recruiting", screens: ["recruiting", "portal"],
    pages: [["Classes", "#/recruiting", ["recruiting"], r => r.params[0] !== "prospects"], ["Prospects", "#/recruiting/prospects", ["recruiting"], r => r.params[0] === "prospects"],
            ["Transfer Portal", "#/portal", ["portal"]]] },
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
  if (pathApp !== "front") return pathApp;
  if (MENU_TEAM_ROUTES.has(route.id) && route.id !== "game" || route.id === "player") return "dynasty";
  if (route.id === "game") return "season";
  return "front";
}

// The pages of a list as { label, to, here, app }.
function menuPageRows(list, route) {
  return (list || []).map(([label, to, ids, test, app]) => ({ label, to, app: app || null, here: ids.includes(route.id) && (!test || test(route)) }));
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
// under the top page you are on, or, on a shared screen, that screen's own set: a team's pages (with the way into Dynasty), or the
// reader pages.
menuChrome.bars = function (app, route, team) {
  const A = MENU_APPS[app];
  const teamId = menuNavTeam(route, team);
  const teamScreen = MENU_TEAM_ROUTES.has(route.id) || (route.id === "player" && teamId);
  const teamRows = () => MENU_TEAM_PAGES.map(([label, sub, ids]) => ({ label, to: menuTeamPath(teamId, sub), here: ids.includes(route.id), app: null }));
  let top, sub = [];
  if (app === "dynasty") {
    top = [{ label: "All Teams", to: "#/team-select", here: route.id === "team-select", app: null }];
    if (teamId) top.push({ label: team && team.id === teamId ? team.school : "This Team", to: menuTeamPath(teamId), here: !!teamScreen, app: null });
    if (MENU.teamId && MENU.teamId !== teamId) top.push({ label: "My Team", to: menuTeamPath(MENU.teamId), here: false, app: null });
    if (teamId && teamScreen) sub = teamRows();
  } else {
    top = menuPageRows(A.pages, route);
    const on = (A.pages || []).find(p => A.subs && A.subs[p[1]] && p[2].includes(route.id));
    if (on) sub = menuPageRows(A.subs[on[1]], route);
    else if (teamScreen && teamId) sub = [...teamRows(), { label: "Open in Dynasty ↗", to: location.hash || menuTeamPath(teamId), here: false, app: "dynasty", handoff: true }];
    else if (MENU_LIBRARY_PAGES.some(p => p[2].includes(route.id))) sub = menuPageRows(MENU_LIBRARY_PAGES, route);
  }
  return { top, sub };
};

// A bar button. `app` makes it a hand-off: it opens its route in that app.
function menuNavButton(p, cls, group) {
  return `<button class="${cls}${p.here ? " is-here" : ""}${p.handoff ? ` ${cls}--handoff` : ""}" type="button" data-nav data-nav-group="${group}" data-to="${_esc(p.to)}"${p.app ? ` data-app="${p.app}"` : ""}${p.here ? ' aria-current="page"' : ""}>${_esc(p.label)}</button>`;
}

// Draws the app's bars. `route` is the parsed route; `team` the team on the screen. The first button names the app and opens the
// app switcher (the quick menu). A second bar with fewer than two pages is not drawn.
menuChrome.drawNav = function (route, team) {
  route = route || { id: "apps", params: [] };
  const app = menuRouter.app || "front";
  const { top, sub } = this.bars(app, route, team);
  this.el.nav.innerHTML = `<button class="m-navbtn m-navbtn--app" type="button" data-nav data-nav-group="nav" data-nav-more aria-haspopup="dialog">${_esc(MENU_APPS[app].label)} ▾</button>`
    + top.map(p => menuNavButton(p, "m-navbtn", "nav")).join("");
  this.el.nav.querySelector("[data-nav-more]").addEventListener("click", () => this.openMenu());
  const bar = this.el.subnav;
  bar.hidden = sub.length < 2;
  bar.innerHTML = sub.length < 2 ? "" : sub.map(p => menuNavButton(p, "m-subbtn", "subnav")).join("");
  for (const el of [this.el.nav, bar]) el.querySelectorAll("[data-to]").forEach(b => b.addEventListener("click", () => menuRouter.follow(b)));
  const here = bar.querySelector(".is-here");              // a narrow screen scrolls the bar: the current page must be in view
  if (here && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = Math.max(0, here.offsetLeft - 16);
};

// Draws the tab strip for a screen: { items: [{id,label}], active, go(id) }, or hides
// it. The strip has LB / RB markers at its ends, which are also clickable.
menuChrome.setTabs = function (tabs) {
  const el = this.el.tabs;
  if (!tabs || !tabs.items?.length) { el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  const label = (side) => `<button class="m-bumper" type="button" data-prompt="${side}" tabindex="-1" aria-label="${side === "tabPrev" ? "Previous tab" : "Next tab"}"></button>`;
  el.innerHTML = label("tabPrev") + tabs.items.map(t =>
    `<button class="m-tab${t.id === tabs.active ? " is-active" : ""}" type="button" data-nav data-nav-group="tabs" data-tab="${_esc(t.id)}">${_esc(t.label)}</button>`
  ).join("") + label("tabNext");
  el.querySelectorAll(".m-tab").forEach(b => b.addEventListener("click", () => tabs.go(b.dataset.tab)));
  el.querySelectorAll(".m-bumper").forEach(b => b.addEventListener("click", () => menuInput.dispatch(b.dataset.prompt)));
  this.renderPrompts();
};

// Sets the prompts a screen offers: a list of { action, label } where action is one
// of "select" "back" "tabs" "page" "alt" "season" "home" "move". Redrawn in the
// labels of the current device.
menuChrome.setPrompts = function (prompts) {
  this.prompts = prompts || [];
  this.renderPrompts();
};

// Draws the prompt bar in the labels of whichever device was used last. The LB/RB
// markers on the tab strip pick up the same labels.
menuChrome.renderPrompts = function () {
  const g = MENU_GLYPHS[menuInput.device === "pad" ? "pad" : "keys"];
  const run = { select: "select", back: "back", home: "home", season: "season", alt: "alt", mode: "mode" };
  // Back, Year and Menu are on every screen, whatever the screen lists, so the way out and the
  // way to change season are never a guess on a controller.
  const have = new Set(this.prompts.map(p => p.action));
  const fixed = [];
  if (!have.has("back")) fixed.push({ action: "back", label: "Back" });
  if (!have.has("season")) fixed.push({ action: "season", label: "Year" });
  if (!have.has("home")) fixed.push({ action: "home", label: "Menu" });
  const pad = menuInput.device === "pad";
  // With a controller the bar lists its buttons, moving and tabs included. With the mouse it is a row of
  // on-screen buttons only (Back, Year, Menu, the sort, light and dark): moving is pointing, tabs are the
  // strip above, and no key labels are drawn.
  const shown = pad ? this.prompts : this.prompts.filter(p => run[p.action] && p.action !== "select");
  const all = [...shown, ...fixed, { action: "mode", label: this.mode === "light" ? "Dark mode" : "Light mode" }];
  this.el.prompts.innerHTML = all.map(p => {
    const act = run[p.action];
    const glyph = pad ? `<span class="m-glyph m-glyph--pad">${_esc(g[p.action] || "")}</span>` : "";
    return act
      ? `<button class="m-prompt" type="button" data-prompt="${act}">${glyph}<span>${_esc(p.label)}</span></button>`
      : `<span class="m-prompt is-static">${glyph}<span>${_esc(p.label)}</span></span>`;
  }).join("");
  this.el.prompts.querySelectorAll("[data-prompt]").forEach(b =>
    b.addEventListener("click", () => menuInput.dispatch(b.dataset.prompt)));
  const bumpers = this.el.tabs.querySelectorAll(".m-bumper");
  bumpers.forEach(b => { b.hidden = !pad; });
  if (bumpers.length === 2) { bumpers[0].textContent = "LB"; bumpers[1].textContent = "RB"; }
};

// A short message, bottom-centre, that fades by itself.
menuChrome.toast = function (msg) {
  const el = this.el.toast;
  el.textContent = msg;
  el.classList.add("is-on");
  clearTimeout(this.toastTimer);
  this.toastTimer = setTimeout(() => el.classList.remove("is-on"), 2400);
};

// The saved colour mode ("dark" or "light"), or "dark" when nothing is saved or storage is
// blocked.
menuChrome.savedMode = function () {
  try { return localStorage.getItem("cfb-menu-mode") === "light" ? "light" : "dark"; } catch (e) { return "dark"; }
};

// Switches the menu between its dark (dusk) and light (daylight) look. The rating pills take
// their colours from the site theme, so the page theme follows the mode, and the current
// screen is drawn again so its JS-computed colours are not left stale. `redraw` is false
// on the first call, before the router has drawn anything.
menuChrome.setMode = function (mode, redraw) {
  this.mode = mode;
  this.root.dataset.mode = mode;
  document.documentElement.setAttribute("data-theme", mode === "light" ? "light" : "dark");
  try { localStorage.setItem("cfb-menu-mode", mode); } catch (e) { /* the mode still applies */ }
  this.renderPrompts();
  if (redraw) { menuRouter.render(); this.toast(mode === "light" ? "Light mode" : "Dark mode"); }
};

// Fills the scores ticker with the top 25 by our team rating (earned to date when the season
// has it, else the projection), each with its record. The text is written twice so the
// marquee can loop without a gap. A failed load leaves the ticker empty, which is harmless.
menuChrome.loadTicker = async function () {
  const season = MENU.season;
  this.tickerSeason = season;          // the router redraws the ticker when the season it shows is not the season being viewed
  try {
    const d = await menuTeams(season);
    const top = d.teams.filter(t => menuTeamRankValue(t, d) != null).sort((a, b) => menuTeamRankValue(b, d) - menuTeamRankValue(a, d)).slice(0, 25);
    const one = top.map((t, i) => {
      const s = d.standings[t.id];
      return `<a href="${menuTeamPath(t.id)}">#${i + 1} <b>${_esc(t.school)}</b>${s ? ` (${s.w}-${s.l})` : ""}</a>`;
    }).join("");
    if (season === MENU.season) this.el["ticker-track"].innerHTML = one + one;     // a slower, older request must not overwrite a newer one
  } catch (e) { /* no ticker */ }
};

// The quick menu, which is also the app switcher: an overlay reachable from anywhere (the app's name at the left of the bar, Back at the
// start of an app, Start or H, or the Menu prompt). One column per app, each listing that app's pages; a choice opens in its own
// app. The Dynasty column is the team being looked at (else the one you follow). It takes over the selection while it is open, and
// Back, Menu or choosing an item closes it. Opening it twice does nothing.
menuChrome.openMenu = function () {
  if (this.overlay) return;
  const here = menuRouter.current && menuRouter.current.ctx && menuRouter.current.ctx.route ? menuRouter.current.ctx.route.teamId : null;
  const teamId = here != null ? here : MENU.teamId;
  const item = (route, label, app) => `<button class="m-item" type="button" data-nav data-nav-group="ovl" data-go="${route}"${app ? ` data-app="${app}"` : ""}><span class="m-item-label">${_esc(label)}</span></button>`;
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
        <div><h3 class="m-ovl-h">WHAT IF</h3>${item("#/whatif/start", "What If")}<h3 class="m-ovl-h">RECRUITING &amp; PORTAL</h3>${item("#/recruiting", "Recruiting Classes")}${item("#/recruiting/prospects", "Prospect Board")}${item("#/portal", "Transfer Portal")}</div>
        <div><h3 class="m-ovl-h">RESEARCH &amp; METHODS</h3>${item("#/guide", "How It Works")}${item("#/methods", "Methods")}${item("#/research", "Research")}${item("#/changes", "Build Log")}<h3 class="m-ovl-h">FRONT DOOR</h3>${item("#/apps", "All Apps", "front")}</div>
      </div>
      <div class="m-ovl-opts">
          <button class="m-item" type="button" data-nav data-nav-group="ovl" data-act="season"><span class="m-item-label">Change Year</span></button>
          <button class="m-item" type="button" data-nav data-nav-group="ovl" data-act="mode"><span class="m-item-label">${this.mode === "light" ? "Dark Mode" : "Light Mode"}</span></button>
          <button class="m-item" type="button" data-nav data-nav-group="ovl" data-act="close"><span class="m-item-label">Close</span></button>
      </div>
      <p class="m-ovl-credit">CFB Analytics ${CONFIG.VERSION} · Data: <a href="https://collegefootballdata.com" target="_blank" rel="noopener">CollegeFootballData.com</a></p></div>`;
  this.root.appendChild(el);
  this.overlay = el;
  const prev = menuFocus.current;
  menuFocus.scope = el;
  const close = () => {
    for (const off of offs) off();
    el.remove(); this.overlay = null; menuFocus.scope = null;
    if (prev && prev.isConnected) menuFocus.set(prev, { scroll: false });
    return true;
  };
  const offs = [menuInput.on("back", close), menuInput.on("home", close)];
  el.addEventListener("click", e => { if (e.target === el) close(); });
  el.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => { close(); if (b.dataset.app) menuRouter.open(b.dataset.app, b.dataset.go); else menuRouter.go(b.dataset.go); }));
  el.querySelectorAll("[data-act]").forEach(b => b.addEventListener("click", () => {
    const act = b.dataset.act;
    close();
    if (act === "mode") menuInput.dispatch("mode"); else if (act === "season") menuRouter.stepSeason(1);
  }));
  menuFocus.set(el.querySelector("[data-go]"), { scroll: false });
};

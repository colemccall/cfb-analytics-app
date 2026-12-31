// menuRouter.js — which screen is showing, and how you get to the next one.
//
// Screens are registered by id (menuScreens.js) and reached by hash routes —
// #/hub, #/roster/QB, #/player/12345 — so the browser's back button, a bookmark and
// a link all work. Going somewhere sets the hash; the hashchange handler renders it.
//
// A screen is { title, crumb(ctx), tabs(ctx), render(ctx) → html, mount(stage, ctx),
// prefer(ctx) }. The router renders the screen into the stage, fills the header and
// tab strip from what the screen declares, highlights its preferred row, and slides
// the new screen in.
//
// State the whole menu shares lives in MENU: the season being viewed and "My Team",
// both remembered in localStorage (read and written inside try/catch: the menu must
// work with storage blocked).
//
// Must never contain: any screen's content or any fetch.
//
// Load order: after menuChrome.js, before menuScreens.js.

// Which app this visit's address asked for: ?app=season (season.html forwards with it), or the old ?entry=whatif. The address is then
// put back as the app's own (season.html#/rankings), so a reload or a copied address comes through the same app (v4.35).
// MENU_ENTRY is "whatif" when the visit came in through What If's own door: What If then starts on its start view and offers its tour.
const MENU_DOOR = (() => {
  const q = new URLSearchParams(location.search);
  const app = q.get("app") || (q.get("entry") === "whatif" ? "whatif" : null);
  return app && MENU_APPS[app] && app !== "front" ? app : null;
})();
const MENU_ENTRY = MENU_DOOR === "whatif" ? "whatif" : null;
if (MENU_DOOR) { try { history.replaceState(history.state, "", `${MENU_APPS[MENU_DOOR].file}${location.hash}`); } catch (e) { /* the address stays as it was */ } }

const MENU = { season: CONFIG.CURRENT_SEASON, teamId: null };

// v4.54: does a projection that predicts `predicts` belong on a screen showing `season`? On the season it is for (v4.25), and on the
// season it is made from while the season it predicts is only an offseason: there is no 2027 card or This Week to show it on, and
// every place it appears names the season it predicts.
function menuProjectionFits(predicts, season) {
  const p = Number(predicts ?? CONFIG.CURRENT_SEASON), s = Number(season);
  return p === s || (p === s + 1 && menuIsOffseason(p));
}

// v4.45: true for the season after the current one while it is only an offseason (CONFIG.OFFSEASON_SEASONS).
function menuIsOffseason(season = MENU.season) {
  return (CONFIG.OFFSEASON_SEASONS || []).includes(Number(season));
}

// Reads what the menu remembers. Anything missing or malformed is ignored.
function menuLoadState() {
  try {
    const t = parseInt(localStorage.getItem("cfb-menu-team"));
    if (t > 0) MENU.teamId = t;
    const s = parseInt(localStorage.getItem("cfb-menu-season"));
    if (s >= CONFIG.FIRST_SEASON && (s <= CONFIG.CURRENT_SEASON || menuIsOffseason(s))) MENU.season = s;
  } catch (e) { /* storage blocked: start fresh */ }
}

// Remembers My Team and the season across visits.
function menuSaveState() {
  try {
    if (MENU.teamId) localStorage.setItem("cfb-menu-team", String(MENU.teamId)); else localStorage.removeItem("cfb-menu-team");
    localStorage.setItem("cfb-menu-season", String(MENU.season));
  } catch (e) { /* storage blocked: nothing to do */ }
}

const menuScreens = {};
const menuRouter = { current: null, token: 0, cleanups: [] };

// Adds a screen to the registry under `id`.
menuRouter.register = function (id, def) {
  menuScreens[id] = def;
};

// The screens about one team, and how a team route names them: #/team/52 is the team's page,
// #/team/52/roster/QB its roster, and so on. Any team has a page; "My Team" is only the one the
// old short routes (#/roster) and the home page default to.
const MENU_TEAM_SUBS = { ratings: "team-ratings", roster: "roster", depth: "depth", schedule: "schedule", recruiting: "team-recruiting", transfers: "team-portal", history: "team-history", outlook: "team-outlook" };
const MENU_TEAM_SCREENS = new Set(["team", "team-ratings", "roster", "depth", "schedule", "team-recruiting", "team-portal", "team-history", "team-outlook"]);

// Splits "#/team/52/roster/QB" into { id: "roster", params: ["QB"], teamId: 52 }, and a short route
// like "#/roster/QB" into the same with teamId taken from My Team. An empty route is the start of the app
// the address is in (the front door on menu.html); an unknown one is Season's This Week. A team screen with
// no team to show (no team in the route, none followed) is team select.
menuRouter.parse = function (hash) {
  let parts = String(hash || "").replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  if (!parts.length) parts = MENU_APPS[menuAppOfPath()].start.slice(2).split("/");
  let id = parts[0], params = parts.slice(1), teamId = null;
  if (id === "team" && /^\d+$/.test(parts[1] || "")) {
    teamId = Number(parts[1]);
    id = parts[2] ? (MENU_TEAM_SUBS[parts[2]] || "team") : "team";
    params = parts.slice(3);
  } else if (id === "hub") {                       // the old Dynasty hub: My Team's page, or the home page for its League and News tabs
    id = ["league", "news"].includes(parts[1]) ? "home" : "team";
    params = [];
  }
  if (!menuScreens[id] && !MENU_LAZY_SCREENS[id]) id = "home";      // v4.64: a screen whose code loads on demand is still a screen
  if (MENU_TEAM_SCREENS.has(id) && !teamId) {
    teamId = MENU.teamId;
    if (!teamId) id = "team-select";
  }
  return { id, params, teamId };
};

// Goes to a route by setting the hash; the hashchange handler does the rendering. The
// same route again re-renders it (a season change uses that).
menuRouter.go = function (path) {
  const next = path.startsWith("#") ? path : `#${path}`;
  if (location.hash === next) this.render(); else location.hash = next;
};

// Opens a route in a given app (a hand-off: "Open in Dynasty", an app card, the switcher). The app's own address is pushed, so
// the browser's Back returns to the app you came from; the page is not reloaded, so every file already loaded is reused.
menuRouter.open = function (app, path) {
  const hash = path.startsWith("#") ? path : `#${path}`;
  const url = `${MENU_APPS[app].file}${hash}`;
  if (menuAppOfPath() === app && location.hash === hash) { this.render(); return; }
  try { history.pushState(null, "", url); } catch (e) { location.href = url; return; }
  this.render();
};

// Follows a link element: data-to is the route, data-app (when present) the app to open it in.
menuRouter.follow = function (el) {
  MENU.focus = el.dataset.focus ? Number(el.dataset.focus) : null;      // v4.40: a team the destination selects (menuGo's focus)
  if (el.dataset.season) { MENU.season = Number(el.dataset.season); menuSaveState(); }   // v4.45: a link into the offseason season
  if (el.dataset.app) this.open(el.dataset.app, el.dataset.to); else this.go(el.dataset.to);
};

// One step back: the browser's history if there is any, else the start of the app. At the start of an app there is nowhere to go
// back to, and back does nothing (v4.45).
menuRouter.back = function () {
  const id = this.current && this.current.id;
  const start = MENU_APPS[this.app || "front"].start;
  const startId = start.slice(2).split("/")[0];
  const atStart = this.app === "dynasty"
    ? id === "team-select" || (id === "team" && [null, MENU.teamId].includes(this.current.ctx.route.teamId))      // My Team's page, or the picker
    : id === startId && (this.app !== "whatif" || this.current.ctx.view === "start");
  if (atStart) return;            // v4.45: nowhere further back; it used to open All pages, which read as being pushed somewhere
  if (history.length > 1 && this.current) history.back();
  else this.go(start);
};

// Moves the season one step (±1) within the seasons that exist, wrapping, and
// re-renders. The step is positive for older.
menuRouter.stepSeason = function (step) {
  // v4.46: the stepper stops at both ends (it wrapped: ▶ on 2026 went to 2008, which read as 2027 being missing).
  const [oldest, newest] = this.seasonRange();
  const next = Math.min(newest, Math.max(oldest, MENU.season - step));
  if (next === MENU.season) return;
  MENU.season = next;
  menuSaveState();
  this.render();
};

// The seasons the stepper reaches on the current screen: [oldest, newest]. v4.45: a screen with an offseason view steps one season
// further, into the offseason (CONFIG.OFFSEASON_SEASONS).
menuRouter.seasonRange = function () {
  const def = this.current && menuScreens[this.current.id];
  const off = Math.max(CONFIG.CURRENT_SEASON, ...CONFIG.OFFSEASON_SEASONS);
  if (def && def.offseasonOnly) return [off, off];          // v4.51: a screen that exists only in the offseason (Recruiting › Board)
  return [CONFIG.FIRST_SEASON, def && def.offseason ? off : CONFIG.CURRENT_SEASON];
};

// A visible, retryable error: role=alert text and a Retry button that renders the route again
// (a failed file is never cached, so the retry really asks again). `inline` is a banner above a
// screen that did render; otherwise it is the whole screen.
function menuErrorPanel(message, inline = false) {
  return `<div class="m-error${inline ? " m-error--banner" : ""}" role="alert"><span class="m-error-text">${_esc(message)}</span>
      <button class="m-retry" type="button" data-nav data-retry>Retry</button></div>`;
}

// Renders the route in the hash: fetch the screen's markup, fill the frame, wire its
// tabs, reset the selection, run its mount(). A newer render supersedes an older one
// still waiting on data (the token check), so quick navigation never paints a stale
// screen over a fresh one.
// v4.64: screens whose code loads only when one opens (menuLoadScript, together): What If is 24 KB of the code every first visit
// downloaded before anything drew, and only What If reads it.
const MENU_LAZY_SCREENS = { whatif: ["menuWhatIf", "menuWhatIfPick"] };

menuRouter.render = async function () {
  const route = this.parse(location.hash);
  if (!menuScreens[route.id] && MENU_LAZY_SCREENS[route.id]) {
    try { await Promise.all(MENU_LAZY_SCREENS[route.id].map(menuLoadScript)); }     // the files only define and register; order is free
    catch (e) {
      const st = menuChrome.el.stage;
      st.classList.remove("is-loading");
      st.innerHTML = menuErrorPanel(`This screen's code did not load: ${e.message}.`, true);
      st.querySelector("[data-retry]")?.addEventListener("click", () => menuRouter.render());
      return;
    }
  }
  let def = menuScreens[route.id];
  // v4.45: the offseason season is a season step, not a page. An old address of one of its views (#/portal27, #/class27,
  // #/team/13/outlook) is replaced by the page it is now the 2027 view of.
  if (def && def.offseasonOf) {
    MENU.season = Math.max(...CONFIG.OFFSEASON_SEASONS); menuSaveState();
    try { history.replaceState(history.state, "", def.offseasonOf(route)); } catch (e) { location.hash = def.offseasonOf(route); return; }
    return this.render();
  }
  // A screen with no offseason view shows the current season instead; one with a view shows that view in the offseason season.
  // v4.51: a screen that exists only in the offseason (offseasonOnly) opens in it.
  if (menuIsOffseason(MENU.season)) {
    if (def && def.offseason) def = menuScreens[def.offseason];
    else if (!(def && def.offseasonOnly)) { MENU.season = CONFIG.CURRENT_SEASON; menuSaveState(); }
  } else if (def && def.offseasonOnly) { MENU.season = Math.max(...CONFIG.OFFSEASON_SEASONS); menuSaveState(); }
  // v4.45: each history entry remembers the season it was drawn in, so Back from a player's card (a current-season screen) to a
  // team's offseason view returns to the offseason. What If's own entries ({ wi: true }) keep their mark.
  try {
    const st = history.state && typeof history.state === "object" ? history.state : {};
    if (st.menuSeason !== MENU.season) history.replaceState({ ...st, menuSeason: MENU.season }, "", location.href);
  } catch (e) { /* Back keeps the season as it is */ }
  // The app this route opens in. A screen that belongs to another app moves the address to that app (a link to #/rankings from
  // What If lands in season.html); a shared one stays where it is.
  const fromPath = menuAppOfPath();
  this.app = menuAppFor(route, fromPath);
  if (this.app !== fromPath) { try { history.replaceState(history.state, "", `${MENU_APPS[this.app].file}${location.hash}`); } catch (e) { /* the address stays as it was */ } }
  this.path = location.pathname;
  this.popDrawn = null;
  menuChrome.root.dataset.app = this.app;
  const ctx = { params: route.params, state: MENU, route };
  const token = ++this.token;
  const stage = menuChrome.el.stage;
  const startedAt = Date.now();
  stage.classList.add("is-loading");

  let html, renderFailed = false;
  try { html = await def.render(ctx); }
  catch (e) {
    renderFailed = true;
    const files = dataFailures(startedAt).map(f => `${f.file} (${f.message})`);
    html = menuErrorPanel(`That screen failed to load: ${e && e.message ? e.message : e}${files.length ? `. Data that did not load: ${files.join(", ")}` : ""}`);
  }
  if (token !== this.token) return;

  // The screen we are leaving lets go of anything it subscribed to (input handlers).
  // A screen's mount() pushes its own unsubscribe functions onto ctx.cleanups.
  for (const fn of this.cleanups) { try { fn(); } catch (e) { /* ignore */ } }
  this.cleanups = ctx.cleanups = [];
  this.current = { id: route.id, ctx };
  const team = (ctx.team !== undefined ? ctx.team : null);
  // The header and tabs read what the screen's render() left in ctx, which a screen
  // that failed part-way did not finish: a throw there must not take the frame down with it.
  const safe = (fn, fallback) => { try { return fn(); } catch (e) { return fallback; } };
  const title = safe(() => (typeof def.title === "function" ? def.title(ctx) : def.title), "Menu");
  menuChrome.setHeader({
    title,
    crumb: safe(() => (typeof def.crumb === "function" ? def.crumb(ctx) : def.crumb), ""),
    team: def.banner === false ? null : team || ctx.bannerTeam || null,
    season: def.season === false ? null : MENU.season,
    route,
  });
  const tabs = safe(() => (def.tabs ? def.tabs(ctx) : null), null);
  this.tabs = tabs;
  menuChrome.setTabs(tabs);

  stage.innerHTML = html;
  stage.classList.remove("is-loading");
  stage.classList.remove("is-entering");
  void stage.offsetWidth;              // restart the enter animation
  stage.classList.add("is-entering");
  stage.scrollTop = 0;
  // A file that failed to load while this screen was being built is said so at the top of it,
  // with a Retry, instead of leaving what looks like an empty or partial screen.
  const failed = renderFailed ? [] : dataFailures(startedAt);
  if (failed.length) stage.insertAdjacentHTML("afterbegin", menuErrorPanel(`Some data did not load: ${failed.map(f => `${f.file} (${f.message})`).join(", ")}.`, true));
  // A screen whose mount() throws still gets its frame and focus; the failure is shown, not swallowed.
  if (def.mount && !renderFailed) {
    try { await def.mount(stage, ctx); }
    catch (e) { stage.insertAdjacentHTML("afterbegin", menuErrorPanel(`Part of this screen failed to start: ${e && e.message ? e.message : e}`, true)); }
  }
  stage.querySelectorAll("[data-retry]").forEach(b => b.addEventListener("click", () => menuRouter.render()));
  if (!menuChrome.overlay) menuFocus.reset(def.prefer ? def.prefer(ctx) : null, def.chosen ? def.chosen(ctx) : null);      // a window the screen opened keeps the selection
  document.title = title === MENU_APPS[this.app].title ? title : `${title} — ${MENU_APPS[this.app].title}`;
};

// Old addresses (v4.25). The classic pages are retired; each is a stub that forwards its query string to this page, and this turns
// what it carries into a route: ?season=2023 sets the season being viewed, ?player=ID opens his card, ?team=Boise%20State (or the
// old team page's #boise-state) opens the team's page. A team name the season does not have goes to the team picker. The query is
// then dropped from the address so it cannot fight the season stepper.
async function menuResolveLegacyLink() {
  const q = new URLSearchParams(location.search);
  const slug = /^#[a-z0-9-]+$/.test(location.hash) ? location.hash.slice(1) : "";
  if (![...q.keys()].length && !slug) return;
  // The link's season applies to this visit only; it is saved when you step the season yourself, so a shared link is not sticky.
  const season = parseInt(q.get("season"));
  if (season >= CONFIG.FIRST_SEASON && season <= CONFIG.CURRENT_SEASON) MENU.season = season;
  let route = null;
  const player = parseInt(q.get("player"));
  if (player > 0) route = menuPlayerPath(player);
  else if (q.get("team") || slug) {
    const teams = await fetchTeams(MENU.season);
    const name = (q.get("team") || "").toLowerCase();
    const team = name ? teams.find(t => t.school.toLowerCase() === name)
                      : teams.find(t => t.school.toLowerCase().replace(/[^a-z0-9]+/g, "-") === slug);
    route = team ? menuTeamPath(team.id) : "#/team-select";
  }
  // Replaced, not pushed: Back from the page it opens must not return to an address that forwards again.
  try { history.replaceState(null, "", location.pathname + (route || (slug ? "" : location.hash))); } catch (e) { /* the address stays as it was */ }
}

// Starts the router: load what the menu remembers, wire Escape (back) and the hash, and
// render the first route.
menuRouter.start = async function () {
  menuLoadState();
  menuInput.on("back", () => { this.back(); return true; });
  // Anything on a screen that names a destination (data-to="#/team/52") opens it when activated, by
  // mouse, touch or keyboard alike: one rule, so every team, player and ranking row can link without a handler.
  menuChrome.el.stage.addEventListener("click", e => {
    const el = e.target.closest && e.target.closest("[data-to]");
    if (el && el.dataset.to) { e.preventDefault(); this.follow(el); }
  });
  // Within an app, Back and Forward change only the hash, and hashchange draws the route, as it always has. Across apps they change
  // the path too: popstate draws those, and only those. A screen's own history steps (What If's window pushes entries at the same
  // address) must not redraw it. A step that changes both the path and the hash fires both events; the hashchange after a
  // popstate that drew the same address is skipped.
  // v4.45: an entry Back or Forward reaches is drawn in the season it was drawn in.
  const seasonOfEntry = () => {
    const s = history.state && typeof history.state === "object" ? Number(history.state.menuSeason) : NaN;
    if (s && s !== MENU.season && s >= CONFIG.FIRST_SEASON && (s <= CONFIG.CURRENT_SEASON || menuIsOffseason(s))) { MENU.season = s; menuSaveState(); }
  };
  window.addEventListener("popstate", () => {
    if (location.pathname === this.path) return;
    seasonOfEntry();
    this.render();
    this.popDrawn = location.href;
  });
  window.addEventListener("hashchange", () => {
    if (this.popDrawn === location.href) { this.popDrawn = null; return; }
    seasonOfEntry();
    this.render();
  });
  // An old address is resolved after the keys and the hash are wired, so a slow file cannot leave the menu deaf, and a failure
  // leaves the address as it was and renders it.
  try { await menuResolveLegacyLink(); } catch (e) { /* render what the address says */ }
  this.render();
};

// menuApps.js — the landing page and Start Here (v4.40, hub plan phase 2).
//
// The site is four apps in one page (menuChrome.js MENU_APPS): Dynasty (one team), Season (the league this year), What If (change
// a result) and Recruiting (players arriving), plus the library. The landing page (#/apps) is where a visit with no app in its
// address starts: what the site is, the top of the rankings, the team you follow with one link into each app, one card per app,
// and the library in one line. Start Here (#/start) is the four steps, how the apps connect, how to read a number and how to get
// around. Every word of Start Here is the GUIDE registry's (guide.js entries the-apps, getting-around, tiers and the marks flagged
// brief), so it cannot drift from How It Works.
//
// Must never contain: fetch calls or routing logic (links are data-to routes, with data-app when they open in an app).
//
// Load order: after menuHome.js (team rows, the followed team), guide.js and guidePage.js, before menu start-up.

// The pages each app's card links to, at most three: [label, route]. Dynasty's are the team you follow, built when the card is drawn.
const MENU_APP_CARDS = {
  season: [["This Week", "#/home"], ["Rankings", "#/rankings"], ["Playoff", "#/playoff"]],
  whatif: [["Start", "#/whatif/start"], ["By week", "#/whatif/week"]],
  recruiting: [[`${CONFIG.CURRENT_SEASON + 1} Portal`, "#/portal27"], [`${CONFIG.CURRENT_SEASON + 1} Class`, "#/class27"], ["Past classes", "#/recruiting"]],
};

// The GUIDE entry with this id, or an empty one, so a renamed entry blanks a block instead of the screen.
function menuGuide(id) {
  return (typeof GUIDE !== "undefined" && GUIDE.find(e => e.id === id)) || {};
}

// One app's card: its name (the button that opens it), its question from GUIDE the-apps, a live line (`now`, HTML, or a placeholder a
// mount fills) and up to three pages.
function menuAppCard(app, pages, now) {
  const A = MENU_APPS[app], g = (menuGuide("the-apps").apps || []).find(a => a.app === app) || {};
  const name = (MENU_BAR_APPS.find(a => a[0] === app) || [, A.label])[1];
  const link = ([label, to]) => `<button class="m-applink" type="button" data-nav data-nav-group="app-${app}" data-app="${app}" data-to="${_esc(to)}">${_esc(label)}</button>`;
  return `<section class="m-panel m-appcard m-go--${app}" aria-label="${_esc(name)}">
      <button class="m-apphead" type="button" data-nav data-nav-group="app-${app}" data-app="${app}" data-to="${_esc(A.start)}">
        <span class="m-appname"><i class="m-appdot"></i>${_esc(name)}</span><span class="m-appopen">Open →</span></button>
      <p class="m-appq">${_esc(g.question || "")}</p>
      <p class="m-appnow" data-now="${app}">${now}</p>
      <nav class="m-applist" aria-label="${_esc(name)} pages">${pages.map(link).join("")}</nav></section>`;
}

// The live line on each card, from files every screen already loads: your team's record and rank, how many teams are ranked and
// the week the results reach (the top five are in the hero, so the card does not repeat #1), What If's range. Recruiting's is filled after the screen draws (menuAppsFillNow), from the classes file.
function menuAppsNow(d, ranked) {
  const mine = menuMyTeam(d);
  const st = mine ? d.standings[mine.id] : null, rank = mine ? menuTeamRank(mine, d) : null;
  return {
    dynasty: mine ? `Following <b>${_esc(mine.school)}</b>` : `${d.teams.length} FBS teams`,
    season: `<b>${ranked.length} teams ranked</b>${d.live && d.live.through_week ? ` · through week ${d.live.through_week}` : ""}`,
    whatif: `Any FBS result, ${WHATIF.first}–${CONFIG.CURRENT_SEASON}`,
    recruiting: `${CONFIG.CURRENT_SEASON + 1} offseason`,
  };
}

// Fills Recruiting's live line from the next offseason's file (v4.42): how many are in the portal and how many commits the class has.
// The followed team's strip gains its outlook box from the same file. A failed file leaves the placeholders, which are still true.
async function menuAppsFillNow(stage) {
  try {
    const O = await menuOffseason();
    const el = stage.querySelector('[data-now="recruiting"]');
    if (O && el) el.innerHTML = `<b>${O.portal.entries.toLocaleString()} in the ${MENU_NEXT} portal</b> · ${O.class.committed_fbs.toLocaleString()} class commits`;
    const box = stage.querySelector("[data-outlook]");
    const tm = O && box ? O.teams[box.dataset.outlook] : null;
    if (tm && box.querySelector(".m-go-label small")) box.querySelector(".m-go-label small").textContent = `${tm.out} out · ${tm.in} in`;
  } catch (e) { /* the placeholders stay */ }
}

// The team you follow, with one link into each app: its page, its place in the rankings, its games in What If, its class, and (v4.42)
// its next-season outlook, whose counts fill in from the offseason file.
function menuFrontMine(d, mine) {
  const st = d.standings[mine.id], rank = menuTeamRank(mine, d);
  const whatif = MENU.season >= WHATIF.first ? menuGo("whatif", "Change a result", `#/whatif/${mine.id}/${MENU.season}`) : "";
  return `<section class="m-panel m-mine" style="--m-team:${_esc(mine.color || "")}" aria-label="Your team">
      <div class="m-mine-id">${teamMark(mine, "m-banner-mark")}<div><small class="m-kicker">Your team</small><b>${_esc(mine.school)}</b>
        <span>${st ? _esc(recordText(st)) : "No results yet"}${rank != null ? ` · #${rank}` : ""}</span></div></div>
      <div class="m-mine-go" data-outlook="${mine.id}">${menuGo("dynasty", "Team page", menuTeamPath(mine.id))}${rank != null ? menuGo("season", `#${rank} in the rankings`, "#/rankings", { focus: mine.id }) : ""}${whatif}${menuGo("recruiting", `${MENU.season} class`, menuTeamPath(mine.id, "recruiting"))}${menuGo("dynasty", `${MENU_NEXT} outlook`, menuTeamPath(mine.id, "outlook"), { sub: "portal and class" })}</div></section>`;
}

menuRouter.register("apps", {
  title: "Home",
  crumb: () => "",
  banner: false,
  prompts: [{ action: "move", label: "Move" }, { action: "select", label: "Open" }, { action: "season", label: "Year" }],
  async render(ctx) {
    const d = await menuTeams(MENU.season);
    const mine = menuMyTeam(d);
    const ranked = d.teams.filter(t => menuTeamRankValue(t, d) != null).sort((a, b) => menuTeamRankValue(b, d) - menuTeamRankValue(a, d));
    const dynastyPages = mine ? [["Team page", menuTeamPath(mine.id)], ["Roster", menuTeamPath(mine.id, "roster")], ["All Teams", "#/team-select"]] : [["Pick a team", "#/team-select"]];
    const now = menuAppsNow(d, ranked);
    const cards = MENU_APP_ORDER.map(app => menuAppCard(app, app === "dynasty" ? dynastyPages : MENU_APP_CARDS[app], now[app])).join("");
    const live = d.live && d.live.through_week ? `results through week ${d.live.through_week}` : "";
    const top = ranked.slice(0, 5).map((t, i) => menuHomeTeamRow(t, i + 1, d)).join("");
    const library = MENU_LIBRARY_PAGES.slice(1).map(([label, to]) => `<button class="m-textlink" type="button" data-nav data-nav-group="library" data-to="${to}">${_esc(label)}</button>`).join("");
    return `<div class="m-front">
      <section class="m-lead">
        <div class="m-lead-main">
          <small class="m-kicker">${MENU.season} season${live ? ` · ${live}` : ""}</small>
          <h2 class="m-lead-h">Every FBS team and player, rated on what they did.</h2>
          <p class="m-lead-p">Four apps over one set of numbers. Follow a team and every app starts from it.</p>
          <div class="m-lead-cta">
            <button class="m-btn m-btn--primary" type="button" data-nav data-nav-group="hero" data-app="dynasty" data-to="${mine ? menuTeamPath(mine.id) : "#/team-select"}">${mine ? `Open ${_esc(mine.school)}` : "Pick your team"} →</button>
            <button class="m-btn" type="button" data-nav data-nav-group="hero" data-to="#/start">New here? Start here</button></div></div>
        <section class="m-panel m-hp m-lead-top" aria-label="Top five"><h3 class="m-h3">Top 5 · ${MENU.season}</h3>${top || '<p class="m-empty">No rankings for this season.</p>'}
          <button class="m-textlink" type="button" data-nav data-nav-group="hero" data-app="season" data-to="#/rankings">Full rankings →</button></section>
      </section>
      ${mine ? menuFrontMine(d, mine) : ""}
      <div class="m-apps">${cards}</div>
      <p class="m-libline"><span class="m-kicker">Library</span>${library}</p>
      <p class="m-foot">CFB Analytics ${CONFIG.VERSION} · Data: <a href="https://collegefootballdata.com" target="_blank" rel="noopener">CollegeFootballData.com</a></p>
    </div>`;
  },
  mount(stage) {
    menuAppsFillNow(stage);       // not awaited: the cards are already useful without it
  },
  prefer: () => ".m-lead-cta .m-btn--primary",
});

// Start Here: the four steps (GUIDE the-apps), how the apps connect, how to read a number (the tier legend and the marks flagged
// brief) and how to get around (getting-around's controls). Each block ends at the full entry in How It Works.
menuRouter.register("start", {
  title: "Start Here",
  crumb: () => "LIBRARY › START HERE",
  banner: false,
  prompts: [{ action: "move", label: "Move" }, { action: "select", label: "Open" }],
  async render() {
    const d = await menuTeams(MENU.season);
    const mine = menuMyTeam(d);
    const apps = menuGuide("the-apps"), tiers = menuGuide("tiers"), marks = menuGuide("marks"), around = menuGuide("getting-around");
    const name = id => (MENU_BAR_APPS.find(a => a[0] === id) || [, id])[1];
    const full = id => `<button class="m-textlink" type="button" data-nav data-nav-group="start-more" data-to="#/guide/${id}">The full entry in How It Works →</button>`;
    const step = (a, i) => {
      const go = a.app === "dynasty" && mine ? [`Open ${mine.school}`, menuTeamPath(mine.id)] : a.go;
      return `<section class="m-panel m-startstep m-go--${a.app}"><span class="m-startstep-n">${i + 1}</span><span class="m-go-app"><i class="m-appdot"></i>${_esc(name(a.app))}</span>
        <h3 class="m-startstep-h">${_esc(a.question)}</h3><p>${_esc(a.what)}</p>
        <button class="m-btn" type="button" data-nav data-nav-group="steps" data-app="${a.app}" data-to="${_esc(go[1])}">${_esc(go[0])} →</button></section>`;
    };
    const connect = c => `<li><span class="m-go-app m-go--${c.from}"><i class="m-appdot"></i>${_esc(name(c.from))}</span><span class="m-arrow">→</span>
        <span class="m-go-app m-go--${c.to}"><i class="m-appdot"></i>${_esc(name(c.to))}</span><span>${_esc(c.via)}</span></li>`;
    let tierBlock = "";
    try { tierBlock = tiers.render ? tiers.render() : ""; } catch (e) { tierBlock = ""; }
    const sample = g => { try { return g.sample(); } catch (e) { return "—"; } };
    const brief = (marks.glossary || []).filter(g => g.brief).map(g => `<div class="m-mark"><div class="m-mark-sample">${sample(g)}</div><div><b>${_esc(g.term)}</b><p>${_esc(g.meaning)}</p></div></div>`).join("");
    const controls = (around.controls || []).map(c => `<div class="m-mark"><b>${_esc(c.name)}</b><p>${_esc(c.what)}</p></div>`).join("");
    return `<div class="m-front m-start">
      <div class="m-start-intro">${apps.summary ? prose(apps.summary) : ""}</div>
      <div class="m-steps">${(apps.apps || []).map(step).join("")}</div>
      <section class="m-panel m-hp"><h3 class="m-h3">How the apps connect</h3><ul class="m-connects">${(apps.connects || []).map(connect).join("")}</ul>${full("the-apps")}</section>
      <div class="m-start-grid">
        <section class="m-panel m-hp"><h3 class="m-h3">Reading a number</h3>${tiers.summary ? `<div class="m-note">${prose(tiers.summary)}</div>` : ""}${tierBlock}${brief}${full("marks")}</section>
        <section class="m-panel m-hp"><h3 class="m-h3">Getting around</h3>${controls}${full("getting-around")}</section>
      </div>
    </div>`;
  },
  prefer: () => ".m-startstep .m-btn",
});

// menuApps.js — the front door (v4.35): the four apps, the team you follow, and the research library.
//
// The site is four apps in one page (menuChrome.js MENU_APPS): Dynasty (one team), Season (the league this year), What If (change
// a result) and Recruiting & Portal (players arriving). This screen is where a visit with no app in its address starts. It shows
// each app's job in one sentence and its pages as links, and nothing else: the week's panels are Season's This Week.
//
// Must never contain: fetch calls or routing logic (links are data-to routes, with data-app when they open in an app).
//
// Load order: after menuHome.js (it uses the followed-team strip), before menu start-up.

// What each app is for, in one sentence, and the pages its card links to. A page is [label, route]. Dynasty's are the team you
// follow, so they are built when the card is drawn.
const MENU_APP_CARDS = {
  dynasty: { says: "One team at a time: its roster, depth chart, ratings, schedule, recruiting class, transfers and history." },
  season: { says: "The league this season: the week's results, the rankings, the standings, the playoff picture and the players leading it.",
    pages: [["This Week", "#/home"], ["Rankings", "#/rankings"], ["Standings", "#/standings"], ["Conferences", "#/conferences"], ["Playoff", "#/playoff"], ["The Season", "#/season"], ["Compare", "#/compare"], ["Players", "#/players"]] },
  whatif: { says: "Change a result, or a whole schedule, and see how the rankings and the playoff field would have moved.",
    pages: [["Start", "#/whatif/start"], ["By week", "#/whatif/week"]] },
  recruiting: { says: "Players arriving: the high school classes, the prospect board and the transfer portal.",
    pages: [["Classes", "#/recruiting"], ["Prospects", "#/recruiting/prospects"], ["Transfer Portal", "#/portal"]] },
};

// One app's card: its name, what it is for, a line of live facts (`now`, HTML, or a placeholder a mount fills), the button that opens
// it and its pages. On a desktop the pages are a list down the card; on a phone they are one row of chips that scrolls.
function menuAppCard(app, pages, now) {
  const A = MENU_APPS[app], card = MENU_APP_CARDS[app];
  const link = ([label, to]) => `<button class="m-applink" type="button" data-nav data-nav-group="app-${app}" data-app="${app}" data-to="${_esc(to)}">${_esc(label)}</button>`;
  return `<section class="m-panel m-appcard m-appcard--${app}" aria-label="${_esc(A.label)}">
      <div class="m-apphead"><h2 class="m-appname">${_esc(A.label)}</h2>
        <button class="m-chip m-chip--lead" type="button" data-nav data-nav-group="app-${app}" data-app="${app}" data-to="${_esc(A.start)}">Open →</button></div>
      <p class="m-appnow" data-now="${app}">${now}</p>
      <p class="m-appsays">${_esc(card.says)}</p>
      <nav class="m-applist" aria-label="${_esc(A.label)} pages">${pages.map(link).join("")}</nav></section>`;
}

// The live line on each card, from files every screen already loads: your team's record and rank, the top team and the week the
// results reach, What If's range. Recruiting's is filled after the screen draws (menuAppsFillNow), from the classes file.
function menuAppsNow(d) {
  const mine = menuMyTeam(d);
  const st = mine ? d.standings[mine.id] : null, rank = mine ? menuTeamRank(mine, d) : null;
  const ranked = d.teams.filter(t => menuTeamRankValue(t, d) != null).sort((a, b) => menuTeamRankValue(b, d) - menuTeamRankValue(a, d));
  const top = ranked[0], topSt = top ? d.standings[top.id] : null;
  const live = d.live && d.live.through_week ? ` · results through week ${d.live.through_week}` : "";
  return {
    dynasty: mine ? `<b>${_esc(mine.school)}</b>${st ? ` · ${_esc(recordText(st))}` : ""}${rank != null ? ` · #${rank}` : ""}` : `${d.teams.length} FBS teams · follow one to keep it here`,
    season: top ? `<b>#1 ${_esc(top.school)}</b>${topSt ? ` (${_esc(recordText(topSt))})` : ""}${live}` : `${MENU.season}`,
    whatif: `Any FBS result from ${WHATIF.first} to ${CONFIG.CURRENT_SEASON}`,
    recruiting: `${MENU.season} classes`,
  };
}

// Fills Recruiting & Portal's live line with the top class of the season, once the classes file is in. A failed file leaves the
// placeholder, which is still true.
async function menuAppsFillNow(stage, season) {
  try {
    const r = await fetchRecruiting(season);
    const top = r && r.teams ? r.teams.filter(t => t.class_rank != null).sort((a, b) => a.class_rank - b.class_rank)[0] : null;
    const el = stage.querySelector('[data-now="recruiting"]');
    if (top && el && season === MENU.season) el.innerHTML = `<b>#1 class: ${_esc(top.team)}</b> · ${top.five_stars} five-star, ${top.four_stars} four-star`;
  } catch (e) { /* the placeholder stays */ }
}

menuRouter.register("apps", {
  title: "CFB Analytics",
  crumb: () => "ALL APPS",
  banner: false,
  prompts: [{ action: "move", label: "Move" }, { action: "select", label: "Open" }, { action: "season", label: "Year" }],
  async render(ctx) {
    const d = await menuTeams(MENU.season);
    const mine = menuMyTeam(d);
    const dynastyPages = mine
      ? MENU_TEAM_PAGES.slice(0, 6).map(([label, sub]) => [label === "Overview" ? "Team page" : label, menuTeamPath(mine.id, sub)]).concat([["All Teams", "#/team-select"]])
      : [["Pick a team", "#/team-select"]];
    const now = menuAppsNow(d);
    const cards = MENU_APP_ORDER.map(app => menuAppCard(app, app === "dynasty" ? dynastyPages : MENU_APP_CARDS[app].pages, now[app])).join("");
    const latest = findingsOfKind("research").filter(f => f.status === "live").slice(-2).reverse()
      .map(f => `<button class="m-applink m-applink--finding" type="button" data-nav data-nav-group="library" data-to="#/research/${f.id}"><b>${_esc(f.title)}</b><small>${_esc(f.question)}</small></button>`).join("");
    const library = MENU_LIBRARY_PAGES.map(([label, to]) => `<button class="m-chip" type="button" data-nav data-nav-group="library" data-to="${to}">${_esc(label)}</button>`).join("");
    return `<div class="m-home m-front">
      ${menuHomeMyTeam(d)}
      <div class="m-apps">${cards}</div>
      <section class="m-panel m-library" aria-label="Research and methods">
        <div class="m-apphead"><h2 class="m-appname">Research &amp; Methods</h2><div class="m-quick">${library}</div></div>
        <p class="m-appsays">How every number is worked out, the research behind it, and a log of every change. Newest research:</p>
        <div class="m-latest">${latest}</div></section>
      <p class="m-foot">CFB Analytics ${CONFIG.VERSION} · Data: <a href="https://collegefootballdata.com" target="_blank" rel="noopener">CollegeFootballData.com</a></p>
    </div>`;
  },
  mount(stage) {
    menuAppsFillNow(stage, MENU.season);       // not awaited: the cards are already useful without it
  },
  prefer: () => ".m-appcard .m-chip--lead",
});

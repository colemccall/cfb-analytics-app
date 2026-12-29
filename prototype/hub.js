// hub.js — the hub overhaul prototype (2026-12-29). Not shipped.
//
// What it proposes, in code you can click:
//   1. A landing page that says what the site is, shows the season right now, and puts the four apps side by side.
//   2. A Start Here guide: four steps, how the hub is laid out, how to read a number.
//   3. One top bar for every app. Each app has a colour; the bar, the breadcrumb and the page all wear it, so you always
//      know which app you are in.
//   4. Every link that leaves the app you are in says where it goes ("SEASON → #1 in the rankings"), in that app's colour.
//   5. No photo backdrops. Team identity is the logo on a disc, the team colour as a stripe or a solid header band.
//
// It draws no new number: every figure is read from data/ through the site's own dataLoader.js and shown with the site's
// own ratingColor()/ratingTextColor()/teamMark(). Screens it does not rebuild link to the current site, marked ↗.
//
// Must never contain: fetch calls (dataLoader.js owns those).

const S = CONFIG.CURRENT_SEASON;
const SITE = "../";   // the current site, for hand-offs to screens this prototype does not rebuild

const APPS = {
  hub:        { label: "Hub",        route: "#/",           q: "" },
  dynasty:    { label: "Dynasty",    route: "#/teams",      q: "How is my team built?" },
  season:     { label: "Season",     route: "#/week",       q: "Who is best this season?" },
  whatif:     { label: "What If",    route: "#/whatif",     q: "What if a game had gone the other way?" },
  recruiting: { label: "Recruiting", route: "#/portal",     q: "Who is coming in?" },
  library:    { label: "Library",    route: "#/library",    q: "How is every number made?" },
};
const APP_KEYS = ["dynasty", "season", "whatif", "recruiting", "library"];
// Each app's own pages: one row of tabs under the breadcrumb, the only second level the hub has. [key, label, route, current site?]
const APP_PAGES = {
  season: [["week", "This Week", "#/week"], ["rankings", "Rankings", "#/season"], ["standings", "Standings", "#/standings"], ["conferences", "Conferences", "#/conferences"],
           ["players", "Players", "#/players"], ["playoff", "Playoff ↗", "../season.html#/playoff", true]],
  recruiting: [["portal", `${S + 1} Portal`, "#/portal"], ["class27", `${S + 1} Class`, "#/class27"], ["recruiting", `${S} Classes`, "#/recruiting"], ["prospects", "Prospects ↗", "../recruiting.html#/recruiting/prospects", true]],
};

const H = { ready: false };

// ── Data ─────────────────────────────────────────────────────────────────
async function hubLoad() {
  const [teams, live, schedules, powerGames, recruiting, conf, off] = await Promise.all([
    fetchTeams(S), fetchLive(S), fetchSeasonSchedules(S), fetchPowerGames(S), fetchRecruiting(S), fetchConferenceStrength(S), fetchOffseason(S + 1),
  ]);
  H.off = off;
  markScheduleGames(schedules, powerGames);
  H.teams = teams;
  H.byId = Object.fromEntries(teams.map(t => [t.id, t]));
  H.live = live;
  H.liveById = Object.fromEntries((live?.teams || []).map(t => [t.team_id, t]));
  H.schedules = schedules;
  H.standings = computeStandings(schedules, teams);
  H.recruit = recruiting;
  H.classById = Object.fromEntries((recruiting?.teams || []).map(c => [c.team_id, c]));
  H.conf = conf;
  H.ranked = teams.filter(t => rankValue(t) != null).sort((a, b) => rankValue(b) - rankValue(a));
  H.rankById = Object.fromEntries(H.ranked.map((t, i) => [t.id, i + 1]));
  H.ready = true;
}

// The site's rank order (menuScreens.js menuTeamRankValue): earned once rankings open, else power.
function rankValue(t) {
  const lv = H.liveById[t.id];
  if (H.live && H.live.through_week < CONFIG.RANKINGS_FIRST_WEEK) return t.power_rating ?? null;
  return lv?.earned_rating ?? t.earned_rating ?? lv?.power_rating ?? t.live_power_rating ?? t.power_rating ?? null;
}
const ovr = t => H.liveById[t.id]?.overall_rating ?? t.overall_rating ?? null;
const rec = t => recordText(H.standings[t.id]);
// A record for a narrow column: the regular season, with the postseason on a second line when there is one.
const recCell = t => { const st = H.standings[t.id]; return st ? `${st.w}-${st.l}${st.pw + st.pl ? `<small>post ${st.pw}-${st.pl}</small>` : ""}` : "—"; };
const signed = v => v == null ? "—" : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`;
const followed = () => { try { return H.byId[parseInt(localStorage.getItem("cfb-menu-team"))] || null; } catch (e) { return null; } };
function follow(id) { try { localStorage.setItem("cfb-menu-team", String(id)); } catch (e) {} }

// ── Shared pieces ────────────────────────────────────────────────────────
const mark = (t, size = "") => `<span class="mark ${size}">${teamMark(t || {}, "")}</span>`;
function badge(v, live = true) {
  if (v == null) return `<span class="badge muted">—</span>`;
  const r = Math.round(v);
  return `<span class="badge${live ? " is-live" : ""}" style="background:${ratingColor(r)};color:${ratingTextColor(r)}">${r}</span>`;
}
// A link into another app: always names that app, in its colour.
function go(app, title, sub, href, external = false) {
  return `<a class="go app-${app}" href="${_esc(href)}"><div><div class="go-app"><i class="dot"></i>${_esc(APPS[app].label)}${external ? " · current site ↗" : ""}</div>
    <div class="go-t">${title}</div>${sub ? `<div class="go-s">${sub}</div>` : ""}</div><span class="go-arrow">→</span></a>`;
}
function liveLine() {
  const L = H.live;
  if (!L) return `${S}`;
  const post = L.postseason_completed ? ` · ${L.postseason_completed} of ${L.postseason_scheduled} bowl and playoff games, through ${new Date(L.postseason_through + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : "";
  return `Results through week ${L.through_week}${post}`;
}
function oppOf(g, tid) {
  const id = String(g.home_team_id) === String(tid) ? g.away_team_id : g.home_team_id;
  return H.byId[id] || { school: g.opponent, abbreviation: "" };
}

// ── Chrome ───────────────────────────────────────────────────────────────
function chrome(app, crumbs, body, here = null) {
  const nav = APP_KEYS.map(k => `<a class="app-${k}${k === app ? " is-on" : ""}" href="${APPS[k].route}"><i class="dot"></i>${APPS[k].label}</a>`).join("");
  const light = document.documentElement.getAttribute("data-theme") === "light";
  const trail = [`<a href="#/">Hub</a>`, ...crumbs.map((c, i) => i === crumbs.length - 1 ? `<span class="here">${c[0]}</span>` : `<a href="${c[1]}">${c[0]}</a>`)];
  return `<header class="top app-${app}"><div class="top-in">
      <a class="brand" href="#/"><span class="brand-mark">CFB</span><span>CFB Analytics</span></a>
      <nav class="apps-nav" aria-label="Apps">${nav}</nav>
      <div class="top-right"><span class="season-pill"><a href="#/week"><b>${S}</b> season</a> · <a href="#/portal"><b>${S + 1}</b> offseason</a></span>
        <a class="icon-btn icon-btn--strong" href="#/start">Start here</a>
        <button class="icon-btn" type="button" data-mode>${light ? "Dark" : "Light"}</button></div></div></header>
    ${crumbs.length ? `<div class="crumbs app-${app}"><i class="dot"></i>${trail.join(`<span class="sep">›</span>`)}</div>` : ""}
    <main class="app-${app}">${here && APP_PAGES[app] ? `<nav class="pagetabs" aria-label="${APPS[app].label} pages">${APP_PAGES[app].map(([k, l, h]) => `<a class="${k === here ? "is-on" : ""}" href="${h}">${l}</a>`).join("")}</nav>` : ""}${body}</main>`;
}

// ── Landing ──────────────────────────────────────────────────────────────
function screenLanding() {
  const mine = followed();
  const top = H.ranked.slice(0, 10);
  const no1 = H.ranked[0], topClass = (H.recruit?.teams || []).find(c => c.class_rank === 1);
  const nowRows = top.map((t, i) => `<a class="now-row" href="#/team/${t.id}"><span class="rk">${i + 1}</span>${mark(t)}<span class="nm">${_esc(t.school)}</span><span class="rc">${_esc(rec(t))}</span><span class="num" style="font-size:18px;min-width:48px;text-align:right" title="Earned: what the order sorts by">${signed(rankValue(t))}</span></a>`).join("");

  const yourTeam = mine ? `<section class="panel app-dynasty" style="margin-top:6px"><div class="panel-h"><div class="label">Your team</div><a class="label" href="#/teams">Change</a></div>
      <div class="panel-b"><div style="display:flex;gap:14px;align-items:center;margin-bottom:14px">${mark(mine, "mark--md")}<div><h2 style="font-size:28px">${_esc(mine.school)}</h2><div class="muted">${_esc(rec(mine))} · #${H.rankById[mine.id] ?? "—"} · ${_esc(mine.conference)}</div></div></div>
      <div class="grid g4">${go("dynasty", "Team page", "Roster, depth chart, schedule", `#/team/${mine.id}`)}${go("season", `#${H.rankById[mine.id] ?? "—"} in the rankings`, "See who is around it", `#/season/${mine.id}`)}${go("whatif", "Change one of its games", "And watch the rankings move", `#/whatif/${mine.id}`)}${go("recruiting", H.classById[mine.id] ? `Class #${H.classById[mine.id].class_rank}` : "Its recruiting class", H.classById[mine.id] ? `${H.classById[mine.id].commits} commits` : "", `#/recruiting/${mine.id}`)}</div></div></section>` : "";

  const card = (k, live, pages, linksTo) => `<section class="panel appcard app-${k}"><h3><i class="dot"></i>${APPS[k].label}</h3>
      <div class="q">${APPS[k].q}</div><div class="live">${live}</div>
      <ul>${pages.map(([l, h, ext]) => `<li><a href="${h}">${l}<span>${ext ? "↗" : "→"}</span></a></li>`).join("")}</ul>
      <div class="links-to">Hands off to ${linksTo.map(a => `<span class="chip app-${a}"><i class="dot"></i>${APPS[a].label}</span>`).join("")}</div>
      <a class="btn btn--primary open" href="${APPS[k].route}">Open ${APPS[k].label} →</a></section>`;
  const dyn = mine ? `#/team/${mine.id}` : "#/teams";
  const cards = [
    card("dynasty", mine ? `<b>${_esc(mine.school)}</b> · ${_esc(rec(mine))}` : `${H.teams.length} FBS teams`,
      [["Pick a team", "#/teams"], ["Team page", dyn], ["Roster", mine ? `#/team/${mine.id}/roster` : "#/teams"], [`${S + 1} outlook`, mine ? `#/team/${mine.id}/2027` : "#/teams"], ["History", mine ? `#/team/${mine.id}/history` : "#/teams"]], ["season", "whatif", "recruiting"]),
    card("season", no1 ? `<b>#1 ${_esc(no1.school)}</b> (${_esc(rec(no1))})` : "",
      [["This Week", "#/week"], ["Rankings", "#/season"], ["Standings", "#/standings"], ["Conferences", "#/conferences"], ["Players", "#/players"]], ["dynasty", "whatif"]),
    card("whatif", `Any ${S} FBS result`, [["Pick a team's game", "#/whatif"], ["By week", `${SITE}whatif.html#/whatif/week`, 1]], ["season", "dynasty"]),
    card("recruiting", H.off ? `<b>${H.off.portal.entries.toLocaleString()} in the ${S + 1} portal</b> · ${H.off.class.committed_fbs.toLocaleString()} ${S + 1} commits` : (topClass ? `<b>#1 class: ${_esc(topClass.team)}</b>` : ""),
      [[`${S + 1} transfer portal`, "#/portal"], [`${S + 1} high school class`, "#/class27"], [`${S} classes`, "#/recruiting"]], ["dynasty"]),
  ].join("");

  const node = (k, small) => `<div class="flow-node app-${k}"><b>${APPS[k].label}</b><small>${small}</small></div>`;
  const edge = (a, via, b) => `<div class="edge"><span class="from app-${a}">${APPS[a].label}</span><span class="via">${via}</span><span>→</span><span class="to app-${b}">${APPS[b].label}</span></div>`;

  return chrome("hub", [], `
    <section class="hero">
      <div><div class="label">${S} season · ${_esc(liveLine())}</div>
        <h1>Every FBS team and player, rated on what they <em>actually did.</em></h1>
        <p>Four apps that share one set of numbers. Follow a team and it travels with you: its page in Dynasty, its rank in Season, its games in What If, its class in Recruiting.</p>
        <div class="hero-cta app-dynasty"><a class="btn btn--primary" href="${dyn}">${mine ? `Open ${_esc(mine.school)} →` : "Pick your team →"}</a><a class="btn" href="#/start">New here? Start here</a></div></div>
      <div class="panel now app-season"><div class="panel-h" style="padding:0 0 8px"><div class="label">Right now · top 10 · earned</div><a class="label" href="#/season">All ${H.ranked.length} →</a></div>${nowRows}</div>
    </section>
    ${yourTeam}
    ${typeof offseasonStrip === "function" ? offseasonStrip(mine) : ""}
    <div class="section-h"><h2>Four apps, one question each</h2><span class="muted">Colour tells you which app you are in</span></div>
    <div class="grid g4">${cards}</div>
    <div class="section-h"><h2>How they connect</h2><span class="muted">A link that leaves an app always names where it goes</span></div>
    <section class="panel flow"><div class="flow-grid">${node("dynasty", "One team, every season")}${node("season", "The league this year")}${node("whatif", "Change a result")}${node("recruiting", "Classes and the portal")}</div>
      <div class="flow-edges">${edge("season", "click a team in any ranking or standing", "dynasty")}${edge("dynasty", "a team's rank opens its place in the list", "season")}
        ${edge("dynasty", "any game on a schedule: change the result", "whatif")}${edge("whatif", "compare the new order with the real one", "season")}
        ${edge("dynasty", "the team's class and its portal moves", "recruiting")}${edge("recruiting", "a class or a transfer opens the team", "dynasty")}</div></section>
    <div class="section-h"><h2>The library</h2><span class="muted">Every number links here</span></div>
    <div class="library app-library">${libCards()}</div>`);
}
function libCards() {
  return [["How it works", "What each screen answers, and how to read a number", "guide"], ["Methods", "How every rating is computed, and what it cannot support", "methods"],
          ["Research", "Findings with the evidence and the table behind them", "research"], ["Build log", "What changed, why, and what it cost", "changes"]]
    .map(([t, s, r]) => `<a class="panel lib" href="${SITE}menu.html#/${r}"><b>${t} ↗</b><span>${s}</span></a>`).join("");
}

// ── Start Here ───────────────────────────────────────────────────────────
function screenStart() {
  const mine = followed();
  const ramp = CONFIG.RATING_RAMP[document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark"];
  const tiers = { 90: "Elite", 80: "Gold", 70: "Silver", 55: "Bronze", 40: "Below", 0: "Low" };
  const cells = ramp.map(([min, c], i) => `<div class="ramp-cell" style="background:${c};color:${ratingTextColor(c)}"><b>${min}${i ? `–${ramp[i - 1][0] - 1}` : "+"}</b><small>${tiers[min] || ""}</small></div>`).join("");
  const step = (k, h, p, link) => `<section class="panel step app-${k}"><div class="go-app"><i class="dot"></i>${APPS[k].label}</div><h3>${h}</h3><p>${p}</p>${link}</section>`;
  const sample = H.ranked[0];
  return chrome("hub", [["Start here", "#/start"]], `
    <div class="section-h" style="margin-top:8px"><h2 style="font-size:40px">Start here</h2><span class="muted">Two minutes, four steps</span></div>
    <div class="steps">
      ${step("dynasty", "Pick your team", "Follow one team. Every app opens on it from then on, and the hub keeps a strip for it at the top.", `<a class="btn btn--primary" href="#/teams">${mine ? `Following ${_esc(mine.school)}` : "Pick a team"} →</a>`)}
      ${step("season", "Check the season", "Rankings, standings and the playoff picture. Click any team to open its page.", `<a class="btn btn--primary" href="#/season">Rankings →</a>`)}
      ${step("whatif", "Change a result", "Flip any score and see how the rankings and the playoff field would have moved.", `<a class="btn btn--primary" href="#/whatif">What If →</a>`)}
      ${step("recruiting", "See who is coming", `The ${S + 1} transfer portal and high school class, each linked to the team a player leaves and the one he joins.`, `<a class="btn btn--primary" href="#/portal">The portal →</a>`)}
    </div>
    <div class="grid g2" style="margin-top:16px">
      <section class="panel"><div class="panel-h"><h2>Getting around</h2></div><div class="panel-b glossary">
        <span class="chip is-on app-season"><i class="dot"></i>Season</span><span>The top bar is the apps. The underline and dot colour show which one you are in.</span>
        <span class="label">Hub › Season › Rankings</span><span>The breadcrumb under it: where you are, and one click back to anything above.</span>
        <span>${go("dynasty", "Team page", "", "#/start").replace('href="#/start"', 'tabindex="-1" aria-hidden="true"')}</span><span>A box like this leaves the app you are in. It always names the app it goes to.</span>
        <span class="muted">↗</span><span>Opens a screen in the current site that this prototype does not rebuild.</span>
      </div></section>
      <section class="panel app-library"><div class="panel-h"><h2>Reading a number</h2><a class="label" href="${SITE}menu.html#/guide">Full guide ↗</a></div><div class="panel-b">
        <p class="muted" style="margin-top:0">Ratings run 0–100 on fixed anchors, so a 90 means the same thing in 2010 and 2026. The colour is the tier.</p>
        <div class="ramp">${cells}</div>
        <div class="glossary" style="margin-top:16px">
          ${badge(sample ? ovr(sample) : 90)}<span>A rating to date: earned on this season's games so far (${_esc(liveLine().toLowerCase())}).</span>
          <span class="num" style="font-size:20px">${signed(sample ? rankValue(sample) : 18.8)}</span><span><b>Earned</b>: points a game above an average team, with wins and losses counted first. This is what the rankings sort by.</span>
          <span class="badge muted" style="border:1px dashed var(--line-strong)">—</span><span>No number. A dash is unknown or withheld, never zero.</span>
        </div></div></section>
    </div>`);
}

// ── Dynasty: team picker ─────────────────────────────────────────────────
function screenTeams(q = "") {
  const mine = followed();
  const match = t => !q || t.school.toLowerCase().includes(q.toLowerCase()) || (t.abbreviation || "").toLowerCase() === q.toLowerCase();
  const byConf = {};
  for (const t of H.teams.filter(match)) (byConf[t.conference] = byConf[t.conference] || []).push(t);
  const confs = Object.keys(byConf).sort((a, b) => (a === "FBS Independents") - (b === "FBS Independents") || a.localeCompare(b));
  const tile = t => `<a class="tile" href="#/team/${t.id}" style="${t.color ? `--team:${_esc(t.color)}` : ""}">${mark(t)}<div><b>${_esc(t.school)}</b><small>${_esc(rec(t))}${H.rankById[t.id] ? ` · #${H.rankById[t.id]}` : ""}</small></div></a>`;
  const groups = confs.map(c => `<div class="picker-conf"><h3>${_esc(c)}</h3><div class="tiles">${byConf[c].sort((a, b) => a.school.localeCompare(b.school)).map(tile).join("")}</div></div>`).join("");
  return chrome("dynasty", [["Dynasty", "#/teams"], ["Pick a team", "#/teams"]], `
    <div class="section-h" style="margin-top:4px"><h2 style="font-size:40px">Pick a team</h2><span class="muted">${H.teams.length} FBS teams, by conference</span></div>
    ${mine ? `<div class="tiles" style="margin-bottom:18px"><div class="label" style="grid-column:1/-1">Following</div>${tile(mine)}</div>` : ""}
    <input class="search" id="q" type="search" placeholder="Search a school  ( / )" value="${_esc(q)}" autocomplete="off">
    <div style="margin-top:18px" id="groups">${groups || `<div class="empty">No school matches “${_esc(q)}”.</div>`}</div>`);
}

// ── Dynasty: team page ───────────────────────────────────────────────────
function screenTeam(id) {
  const t = H.byId[id];
  if (!t) return screenTeams();
  const lv = H.liveById[t.id] || {}, st = H.standings[t.id], rk = H.rankById[t.id], cls = H.classById[t.id];
  const games = (H.schedules[t.id] || []).slice().sort((a, b) => String(a.game_date).localeCompare(String(b.game_date)));
  const played = games.filter(g => g.result === "W" || g.result === "L"), next = games.find(g => g.result == null);
  const confRow = H.conf?.current?.conferences?.find(c => c.conference === t.conference);
  const nConf = H.conf?.current?.conferences?.length;
  const mine = followed()?.id === t.id;
  const ink = t.color ? ratingTextColor(t.color) : "";
  const bar = (label, now, pre) => {
    const v = now == null ? null : Math.round(now), p = pre == null ? null : Math.round(pre);
    return `<div class="bar"><span class="label">${label}</span><span class="bar-track"><i style="width:${v ?? 0}%;background:${v == null ? "transparent" : ratingColor(v)}"></i>${p == null ? "" : `<em style="left:${p}%" title="Preseason projection ${p}"></em>`}</span>
      <span class="v num" style="font-size:22px">${v ?? "—"}${p == null ? "" : `<small>pre ${p}</small>`}</span></div>`;
  };
  const gameRow = g => {
    const o = oppOf(g, t.id), at = g.neutral_site ? "vs" : g.is_home ? "vs" : "at";
    const wk = g.season_type === "postseason" ? "Bowl" : `W${g.week}`;
    const res = g.result ? `<span class="${g.result}">${g.result} ${g.team_score}–${g.opp_score}</span>` : `<span class="muted">${new Date(g.game_date + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>`;
    return `<a class="game" href="${o.id ? `#/team/${o.id}` : "#"}"><span class="wk">${wk}</span>${mark(o)}<span>${at} <b>${_esc(o.school)}</b>${o.id && H.rankById[o.id] <= 25 ? ` <span class="muted">#${H.rankById[o.id]}</span>` : ""}</span><span class="res">${res}</span></a>`;
  };
  return chrome("dynasty", [["Dynasty", "#/teams"], [_esc(t.school), `#/team/${t.id}`]], `
    <section class="team-head" style="${t.color ? `--team:${_esc(t.color)};--team-ink:${ink}` : ""}">
      <span class="mark mark--lg">${teamMark(t, "")}</span>
      <div style="position:relative;z-index:1"><div class="label" style="color:inherit;opacity:.8">${_esc(t.conference)} · ${_esc(t.city || "")}${t.state ? `, ${_esc(t.state)}` : ""}</div><h1>${_esc(t.school)}</h1>
        <div class="sub">${st ? `${st.w}-${st.l}${st.cw + st.cl ? ` · ${st.cw}-${st.cl} conference` : ""}${st.pw + st.pl ? ` · postseason ${st.pw}-${st.pl}` : ""}` : ""}</div></div>
      <div class="hstats"><div><b>${rk ? `#${rk}` : "—"}</b><small>Rank</small></div><div><b>${ovr(t) == null ? "—" : Math.round(ovr(t))}</b><small>Rating</small></div><div><b>${signed(rankValue(t))}</b><small>Earned</small></div>
        <button class="btn follow" type="button" data-follow="${t.id}">${mine ? "✓ Following" : "Follow"}</button></div>
    </section>
    ${teamTabs(t, "overview")}
    <div class="split split--aside-first">
      <div class="stack">
        <section class="panel"><div class="panel-h"><h2>Ratings to date</h2><span class="label">Tick = preseason projection</span></div><div class="panel-b">
          ${bar("Overall", lv.overall_rating ?? t.overall_rating, lv.preseason_overall)}${bar("Offense", lv.offense_rating, null)}${bar("Defense", lv.defense_rating, null)}</div></section>
        <section class="panel"><div class="panel-h"><h2>Schedule</h2><span class="muted">${played.length} played${next ? ", 1 to play next" : ""}</span></div><div class="panel-b">${games.map(gameRow).join("") || `<div class="empty">No games.</div>`}</div></section>
      </div>
      <aside class="stack">
        <section class="panel"><div class="panel-h"><h2>Elsewhere in the hub</h2></div><div class="panel-b go-list">
          ${go("season", rk ? `#${rk} in the rankings` : "The rankings", "Open the list at this team", `#/season/${t.id}`)}
          ${confRow ? go("season", `${_esc(t.conference)}: ${confRow.rank} of ${nConf} conferences`, `Strength ${signed(confRow.strength)} points a game`, `${SITE}season.html#/conferences`, true) : ""}
          ${go("whatif", played.length ? `Change any of its ${played.length} results` : "Change a result", "See how the rankings would move", `#/whatif/${t.id}`)}
          ${go("recruiting", cls ? `${S} class: #${cls.class_rank}` : `${S} class`, cls ? `${cls.commits} commits · ${cls.five_stars} five-star, ${cls.four_stars} four-star` : "No class on file", `#/recruiting/${t.id}`)}
          ${go("library", "How a team rating is made", "Methods: inputs, weights, limits", `${SITE}menu.html#/methods`, true)}
        </div></section>
        ${next ? `<section class="panel"><div class="panel-h"><h2>Next</h2></div><div class="panel-b">${gameRow(next)}</div></section>` : ""}
        <div class="note"><b>Prototype.</b> Only Overview is rebuilt here. The other tabs open the current site (↗) so you can compare the two.</div>
      </aside>
    </div>`);
}

// ── Season: rankings ─────────────────────────────────────────────────────
function screenSeason(selId, filter = "25") {
  const confs = ["SEC", "Big Ten", "Big 12", "ACC"];
  const list = H.ranked.filter((t, i) => filter === "all" ? true : filter === "25" ? i < 25 : t.conference === filter);
  const sel = H.byId[selId] || list[0];
  const row = t => `<a class="row${sel && t.id === sel.id ? " is-sel" : ""}" href="#/season/${t.id}${filter !== "25" ? `/${encodeURIComponent(filter)}` : ""}"><span class="rk">${H.rankById[t.id]}</span><span class="stripe" style="${t.color ? `background:${_esc(t.color)}` : ""}"></span>${mark(t)}
      <span class="nm"><b>${_esc(t.school)}</b><small>${_esc(t.conference)}</small></span><span class="r muted rec">${recCell(t)}</span><span class="r">${badge(ovr(t))}</span><span class="r num" style="font-size:18px">${signed(rankValue(t))}</span></a>`;
  const chip = (f, l) => `<a class="chip${filter === f ? " is-on" : ""}" href="#/season${sel ? `/${sel.id}` : "/0"}/${encodeURIComponent(f)}">${l}</a>`;
  const side = sel ? (() => {
    const st = H.standings[sel.id], cls = H.classById[sel.id];
    const played = (H.schedules[sel.id] || []).filter(g => g.result === "W" || g.result === "L").length;
    return `<aside class="panel side"><div class="side-team">${mark(sel, "mark--md")}<div><div class="label">#${H.rankById[sel.id]} · ${_esc(sel.conference)}</div><h2>${_esc(sel.school)}</h2></div></div>
      <div class="facts"><div class="fact"><span class="label">Record</span><b>${st ? `${st.w}-${st.l}` : "—"}</b></div><div class="fact"><span class="label">Rating</span><b>${ovr(sel) == null ? "—" : Math.round(ovr(sel))}</b></div><div class="fact"><span class="label">Earned</span><b>${signed(rankValue(sel))}</b></div></div>
      <div class="panel-b go-list" style="padding-top:16px">
        ${go("dynasty", "Open the team page", "Roster, ratings, schedule", `#/team/${sel.id}`)}
        ${go("whatif", `Change one of its ${played} results`, "See this list re-sort", `#/whatif/${sel.id}`)}
        ${go("recruiting", cls ? `${S} class: #${cls.class_rank}` : `${S} class`, cls ? `${cls.commits} commits` : "", `#/recruiting/${sel.id}`)}
      </div></aside>`;
  })() : "";
  return chrome("season", [["Season", "#/week"], ["Rankings", "#/season"]], `
    <div class="section-h" style="margin-top:4px"><h2 style="font-size:40px">Rankings</h2><span class="muted">${_esc(liveLine())}</span></div>
    <div class="split">
      <section class="panel"><div class="panel-h"><span class="label">Ranked by earned: wins and losses first, then how well</span><a class="label" href="${SITE}season.html#/rankings">Today ↗</a></div>
        <div class="filters">${chip("25", "Top 25")}${chip("all", `All ${H.ranked.length}`)}${confs.map(c => chip(c, c)).join("")}</div>
        <div class="rowhead label"><span style="text-align:right">#</span><span></span><span></span><span>Team</span><span>Record</span><span>Rating</span><span>Earned</span></div>
        <div class="list">${list.map(row).join("")}</div></section>
      ${side}
    </div>`, "rankings");
}

// ── What If: the hand-off ────────────────────────────────────────────────
function screenWhatIf(id, fresh) {
  const t = H.byId[id] || (fresh ? followed() : null);
  if (!t) {
    const tiles = H.ranked.slice(0, 24).map(x => `<a class="tile" href="#/whatif/${x.id}" style="${x.color ? `--team:${_esc(x.color)}` : ""}">${mark(x)}<div><b>${_esc(x.school)}</b><small>${_esc(rec(x))}</small></div></a>`).join("");
    return chrome("whatif", [["What If", "#/whatif"]], `<div class="section-h" style="margin-top:4px"><h2 style="font-size:40px">Whose game?</h2><a class="label" href="#/teams">All teams →</a></div><div class="tiles">${tiles}</div>`);
  }
  const games = (H.schedules[t.id] || []).filter(g => g.result === "W" || g.result === "L").sort((a, b) => String(a.game_date).localeCompare(String(b.game_date)));
  const row = g => { const o = oppOf(g, t.id); return `<a class="game" href="${SITE}whatif.html#/whatif/${t.id}/${S}"><span class="wk">${g.season_type === "postseason" ? "Bowl" : `W${g.week}`}</span>${mark(o)}<span>${g.is_home && !g.neutral_site ? "vs" : g.neutral_site ? "vs" : "at"} <b>${_esc(o.school)}</b></span><span class="res"><span class="${g.result}">${g.result} ${g.team_score}–${g.opp_score}</span></span></a>`; };
  return chrome("whatif", [["What If", "#/whatif"], [_esc(t.school), `#/whatif/${t.id}`]], `
    <div class="section-h" style="margin-top:4px"><h2 style="font-size:40px">Change a ${_esc(t.school)} result</h2><a class="label" href="#/whatif/0">Another team →</a></div>
    <div class="split"><section class="panel"><div class="panel-h"><h2>${games.length} games played</h2><span class="label">Pick one to flip</span></div><div class="panel-b">${games.map(row).join("")}</div></section>
      <aside class="stack"><section class="panel"><div class="panel-h"><h2>Then compare</h2></div><div class="panel-b go-list">
        ${go("season", "The real rankings", `${_esc(t.school)} is #${H.rankById[t.id] ?? "—"} today`, `#/season/${t.id}`)}
        ${go("dynasty", `${_esc(t.school)}'s team page`, "", `#/team/${t.id}`)}</div></section>
        <div class="note"><b>Prototype.</b> The What If engine is unchanged; a game opens it in the current site with this team loaded.</div></aside></div>`);
}

// ── Recruiting: class rankings ───────────────────────────────────────────
function screenRecruiting(selId) {
  const classes = (H.recruit?.teams || []).filter(c => c.class_rank != null).sort((a, b) => a.class_rank - b.class_rank);
  const sel = classes.find(c => c.team_id === selId) || classes[0];
  const row = c => { const t = H.byId[c.team_id] || { school: c.team };
    return `<a class="row${sel && c.team_id === sel.team_id ? " is-sel" : ""}" href="#/recruiting/${c.team_id}"><span class="rk">${c.class_rank}</span><span class="stripe" style="${t.color ? `background:${_esc(t.color)}` : ""}"></span>${mark(t)}
      <span class="nm"><b>${_esc(c.team)}</b><small>${_esc(t.conference || "")}</small></span><span class="r muted">${c.commits}</span><span class="r">${c.five_stars}</span><span class="r">${c.four_stars}</span></a>`; };
  const t = sel ? H.byId[sel.team_id] : null;
  const top = sel ? (sel.players || []).slice(0, 6) : [];
  return chrome("recruiting", [["Recruiting", "#/portal"], [`${S} classes`, "#/recruiting"]], `
    <div class="section-h" style="margin-top:4px"><h2 style="font-size:40px">${S} classes</h2><a class="label" href="${SITE}recruiting.html#/recruiting">Today ↗</a></div>
    <div class="split"><section class="panel"><div class="rowhead label" style="padding-top:14px"><span style="text-align:right">#</span><span></span><span></span><span>School</span><span>Commits</span><span>5★</span><span>4★</span></div><div class="list">${classes.map(row).join("")}</div></section>
      ${sel ? `<aside class="panel side"><div class="side-team">${mark(t || { school: sel.team }, "mark--md")}<div><div class="label">Class #${sel.class_rank}</div><h2>${_esc(sel.team)}</h2></div></div>
        <div class="panel-b" style="padding-top:12px">${top.map(p => `<div class="game" style="grid-template-columns:44px minmax(0,1fr) 60px"><span class="label">${_esc(p.position || "")}</span><span><b>${_esc(p.name)}</b></span><span class="res muted">${p.stars ? "★".repeat(p.stars) : ""}</span></div>`).join("")}</div>
        <div class="panel-b go-list">${t ? go("dynasty", `${_esc(sel.team)}'s team page`, `Where this class lands on the depth chart`, `#/team/${t.id}`) : ""}${t ? go("season", `#${H.rankById[t.id] ?? "—"} on the field this season`, "", `#/season/${t.id}`) : ""}</div></aside>` : ""}</div>`, "recruiting");
}

// ── Library ──────────────────────────────────────────────────────────────
function screenLibrary() {
  return chrome("library", [["Library", "#/library"]], `<div class="section-h" style="margin-top:4px"><h2 style="font-size:40px">The library</h2><span class="muted">Not an app: the evidence behind all of them</span></div>
    <div class="library">${libCards()}</div>`);
}

// ── Router ───────────────────────────────────────────────────────────────
async function render() {
  const root = document.getElementById("hub");
  if (!H.ready) { root.innerHTML = `<div class="empty">Loading…</div>`; return; }
  const [id, a, b, c] = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  const n = Number(a);
  // Screens in hub-more.js register by id (a team's sub-pages as "team:<sub>"); each may name the files it needs, loaded first.
  const key = id === "team" && b ? `team:${b}` : id;
  const def = typeof HUB_SCREENS !== "undefined" ? HUB_SCREENS[key] : null;
  if (def) {
    const tok = H.tok = (H.tok || 0) + 1;
    if (def.need) { root.innerHTML = chrome(def.app, [], `<div class="empty">Loading…</div>`); await def.need(a, b, c); if (tok !== H.tok) return; }
    root.innerHTML = def.draw(a, b, c);
    document.title = `${def.title ? `${def.title(a)} · ` : ""}CFB Analytics · Hub prototype`;
    const sel = root.querySelector(".row.is-sel");
    if (sel && a) sel.scrollIntoView({ block: "center" }); else window.scrollTo(0, 0);
    return;
  }
  const html = id === "start" ? screenStart() : id === "teams" ? screenTeams() : id === "team" ? screenTeam(n)
    : id === "season" ? screenSeason(n, b || "25") : id === "whatif" ? screenWhatIf(n, a === undefined) : id === "recruiting" ? screenRecruiting(n)
    : id === "library" ? screenLibrary() : screenLanding();
  root.innerHTML = html;
  const title = { start: "Start here", teams: "Pick a team", team: H.byId[n]?.school, season: "Rankings", whatif: "What If", recruiting: "Recruiting", library: "Library" }[id];
  document.title = `${title ? `${title} · ` : ""}CFB Analytics · Hub prototype`;
  const sel = ["season", "recruiting"].includes(id) && a ? document.querySelector(".row.is-sel") : null;
  if (sel) sel.scrollIntoView({ block: "center" }); else window.scrollTo(0, 0);
}

document.addEventListener("click", e => {
  const m = e.target.closest("[data-mode]");
  if (m) { const light = document.documentElement.getAttribute("data-theme") !== "light";
    document.documentElement.setAttribute("data-theme", light ? "light" : "dark");
    try { localStorage.setItem("cfb-hub-mode", light ? "light" : "dark"); } catch (x) {}
    render(); return; }
  const f = e.target.closest("[data-follow]");
  if (f) { follow(f.dataset.follow); render(); }
});
document.addEventListener("input", e => {
  if (e.target.dataset.filter && typeof hubFilter === "function") { hubFilter(e.target); return; }
  if (e.target.id !== "q") return;
  const q = e.target.value, pos = e.target.selectionStart;
  document.getElementById("hub").innerHTML = screenTeams(q);
  const box = document.getElementById("q"); box.focus(); box.setSelectionRange(pos, pos);
});
window.addEventListener("hashchange", render);
render();
hubLoad().then(render).catch(err => { document.getElementById("hub").innerHTML = `<div class="empty">Could not load the data: ${_esc(err.message)}</div>`; });

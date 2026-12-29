// hub-more.js — the rest of the hub prototype's screens (2026-12-29): Season (This Week, Standings, Conferences, Players), a team's
// Roster, History and 2027 outlook, and Recruiting's 2027 Portal and 2027 Class. Registered in HUB_SCREENS, which hub.js's router
// reads: { app, title(a), need(a, b, c) → Promise (the files the screen draws, loaded first), draw(a, b, c) → html }.
//
// The 2027 screens read offseason_2027.json (pipeline script 28). Every rating on them is a 2026 rating to date, labelled; there is
// no 2027 projection yet (docs/PLAN_2027_OFFSEASON.md items 1 and 3 come first, each with its backtest).
//
// Must never contain: fetch calls (dataLoader.js owns those).

const NEXT = S + 1;
const HUB_SCREENS = {};

// A team's tabs: the pages this prototype rebuilds, then the ones that open the current site.
function teamTabs(t, here) {
  const own = [["overview", "Overview", ""], ["roster", "Roster", "/roster"], ["2027", `${NEXT} outlook`, "/2027"], ["history", "History", "/history"]];
  const site = [["Depth chart", "depth"], ["Ratings", "ratings"], ["Recruiting", "recruiting"], ["Transfers", "transfers"]];
  return `<nav class="tabs app-dynasty">${own.map(([k, l, sub]) => `<a class="${k === here ? "is-on" : ""}" href="#/team/${t.id}${sub}">${l}</a>`).join("")}
    ${site.map(([l, sub]) => `<a class="is-stub" href="${SITE}dynasty.html#/team/${t.id}/${sub}">${l} ↗</a>`).join("")}</nav>`;
}

// The compact team header the sub-pages share: the team band at half height.
function teamBand(t) {
  const ink = t.color ? ratingTextColor(t.color) : "";
  return `<section class="team-head team-head--slim" style="${t.color ? `--team:${_esc(t.color)};--team-ink:${ink}` : ""}">
    <span class="mark mark--md" style="background:var(--disc)">${teamMark(t, "")}</span>
    <div style="position:relative;z-index:1"><h1 style="font-size:34px">${_esc(t.school)}</h1><div class="sub">${_esc(t.conference)} · ${_esc(rec(t))}${H.rankById[t.id] ? ` · #${H.rankById[t.id]}` : ""}</div></div></section>`;
}

const posLabel = p => _esc(p || "—");
const dateText = d => d ? new Date(d + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—";

// ── Season › This Week ───────────────────────────────────────────────────
// The latest results and what is next, from the schedules. In the postseason that is the bowls and the playoff, by date.
function weekGames() {
  const seen = new Set(), games = [];
  for (const [tid, list] of Object.entries(H.schedules)) for (const g of list) {
    if (seen.has(g.game_id)) continue; seen.add(g.game_id);
    const home = H.byId[g.home_team_id], away = H.byId[g.away_team_id];
    const mine = String(g.home_team_id) === tid;
    const hs = mine ? g.team_score : g.opp_score, as = mine ? g.opp_score : g.team_score;
    games.push({ ...g, home: home || { school: mine ? "?" : g.opponent }, away: away || { school: mine ? g.opponent : "?" }, hs, as });
  }
  return games;
}
function gameCard(g) {
  const side = (t, sc, win) => `<a class="gc-side${win ? " is-win" : ""}" href="${t.id ? `#/team/${t.id}` : "#/week"}">${mark(t)}<span class="gc-nm">${H.rankById[t.id] <= 25 ? `<small>${H.rankById[t.id]}</small> ` : ""}${_esc(t.school)}</span><b class="num">${sc ?? ""}</b></a>`;
  const done = g.result != null;
  return `<div class="gcard"><div class="gc-meta"><span class="label">${g.season_type === "postseason" ? "Bowl / playoff" : `Week ${g.week}`} · ${dateText(g.game_date)}</span>
      ${done && g.home.id ? `<a class="gc-wi app-whatif" href="${SITE}whatif.html#/whatif/${g.home.id}/${S}"><i class="dot"></i>What if ↗</a>` : ""}</div>
    ${side(g.away, g.as, done && g.as > g.hs)}${side(g.home, g.hs, done && g.hs > g.as)}
    <div class="gc-venue">${_esc(g.venue || "")}</div></div>`;
}
HUB_SCREENS.week = {
  app: "season", title: () => "This Week",
  draw() {
    const games = weekGames();
    const post = games.filter(g => g.season_type === "postseason");
    const pool = post.length ? post : games.filter(g => g.week === H.live?.through_week);
    const done = pool.filter(g => g.result != null).sort((a, b) => String(b.game_date).localeCompare(String(a.game_date))).slice(0, 12);
    const next = pool.filter(g => g.result == null).sort((a, b) => String(a.game_date).localeCompare(String(b.game_date))).slice(0, 12);
    const movers = (H.live?.teams || []).filter(t => t.preseason_overall != null && t.overall_rating != null)
      .map(t => ({ t: H.byId[t.team_id], d: t.overall_rating - t.preseason_overall })).filter(x => x.t).sort((a, b) => b.d - a.d);
    const mv = (x) => `<a class="now-row" href="#/team/${x.t.id}">${mark(x.t)}<span class="nm">${_esc(x.t.school)}</span><span class="num" style="font-size:18px">${signed(x.d)}</span></a>`;
    return chrome("season", [["Season", "#/week"], ["This Week", "#/week"]], `
      <div class="section-h" style="margin-top:4px"><h2 style="font-size:40px">This Week</h2><span class="muted">${_esc(liveLine())}</span></div>
      <div class="split">
        <div class="stack">
          <section class="panel"><div class="panel-h"><h2>Latest results</h2><span class="muted">${done.length} most recent</span></div><div class="panel-b gcards">${done.map(gameCard).join("") || `<div class="empty">No results yet.</div>`}</div></section>
          <section class="panel"><div class="panel-h"><h2>Coming up</h2><span class="muted">${next.length} next on the schedule</span></div><div class="panel-b gcards">${next.map(gameCard).join("") || `<div class="empty">Nothing scheduled.</div>`}</div></section>
        </div>
        <aside class="stack">
          <section class="panel"><div class="panel-h"><h2>Beat the projection</h2><span class="label">Rating to date − preseason</span></div><div class="panel-b">${movers.slice(0, 6).map(mv).join("")}</div></section>
          <section class="panel"><div class="panel-h"><h2>Fell short</h2></div><div class="panel-b">${movers.slice(-6).reverse().map(mv).join("")}</div></section>
          <div class="go-list">${go("whatif", "Change any result above", "and see the rankings that would follow", "#/whatif")}${go("library", "How the rating to date works", "", `${SITE}menu.html#/methods`, true)}</div>
        </aside>
      </div>`, "week");
  },
};

// ── Season › Standings ───────────────────────────────────────────────────
HUB_SCREENS.standings = {
  app: "season", title: c => `${c || "Standings"}`,
  draw(conf) {
    const confs = [...new Set(H.teams.map(t => t.conference))].filter(c => c !== "FBS Independents").sort();
    const c = confs.includes(conf) ? conf : "SEC";
    const rows = H.teams.filter(t => t.conference === c).map(t => ({ t, st: H.standings[t.id] || { w: 0, l: 0, cw: 0, cl: 0 } }))
      .sort((a, b) => (b.st.cw - b.st.cl) - (a.st.cw - a.st.cl) || (b.st.w - b.st.l) - (a.st.w - a.st.l) || (H.rankById[a.t.id] || 999) - (H.rankById[b.t.id] || 999));
    const row = ({ t, st }, i) => `<a class="row row--stand" href="#/team/${t.id}"><span class="rk">${i + 1}</span><span class="stripe" style="${t.color ? `background:${_esc(t.color)}` : ""}"></span>${mark(t)}
      <span class="nm"><b>${_esc(t.school)}</b></span><span class="r num" style="font-size:18px">${st.cw}-${st.cl}</span><span class="r muted">${recCell(t)}</span><span class="r">${H.rankById[t.id] ? `#${H.rankById[t.id]}` : "—"}</span></a>`;
    return chrome("season", [["Season", "#/week"], ["Standings", "#/standings"]], `
      <div class="section-h" style="margin-top:4px"><h2 style="font-size:40px">Standings</h2><span class="muted">Regular season; the postseason on a second line</span></div>
      <div class="filters" style="padding:0 0 14px">${confs.map(x => `<a class="chip${x === c ? " is-on" : ""}" href="#/standings/${encodeURIComponent(x)}">${_esc(x)}</a>`).join("")}</div>
      <section class="panel"><div class="rowhead rowhead--stand label" style="padding-top:14px"><span style="text-align:right">#</span><span></span><span></span><span>Team</span><span>Conf</span><span>Overall</span><span>Rank</span></div>
        <div class="list">${rows.map(row).join("")}</div></section>`, "standings");
  },
};

// ── Season › Conferences ─────────────────────────────────────────────────
HUB_SCREENS.conferences = {
  app: "season", title: () => "Conferences",
  draw() {
    const list = H.conf?.current?.conferences || [];
    const wl = x => x ? `${x[0]}-${x[1]}` : "—";
    const row = c => `<a class="row row--conf" href="#/standings/${encodeURIComponent(c.conference)}"><span class="rk">${c.rank}</span><span class="nm"><b>${_esc(c.conference)}</b><small>${c.teams} teams${c.power ? " · power" : ""}</small></span>
      <span class="r num" style="font-size:18px">${signed(c.strength)}</span><span class="r muted">${signed(c.p10)} to ${signed(c.p90)}</span><span class="r">${wl(c.vs_p4)}</span><span class="r">${wl(c.post)}</span></a>`;
    return chrome("season", [["Season", "#/week"], ["Conferences", "#/conferences"]], `
      <div class="section-h" style="margin-top:4px"><h2 style="font-size:40px">Conferences</h2><span class="muted">${H.conf ? `${H.conf.current.games.toLocaleString()} games` : ""}</span></div>
      <div class="split"><section class="panel"><div class="rowhead rowhead--conf label" style="padding-top:14px"><span style="text-align:right">#</span><span>Conference</span><span>Strength</span><span>80% range</span><span>vs P4</span><span>Bowls</span></div>
        <div class="list">${list.map(row).join("")}</div></section>
        <aside class="stack"><div class="note"><b>Strength</b> is the average of the members' points a game better than an average FBS team, from results only. It describes the members; it did not pick bowls (the stronger conference won 50.6% of 393, 2016–2025).</div>
          <div class="go-list">${go("library", "How conference strength is made", "", `${SITE}menu.html#/methods`, true)}</div></aside></div>`, "conferences");
  },
};

// ── Season › Players ─────────────────────────────────────────────────────
HUB_SCREENS.players = {
  app: "season", title: () => "Players",
  draw(pos) {
    const groups = ["ALL", "QB", "RB", "WR", "TE", "DL", "EDGE", "LB", "CB", "S", "DB", "K", "P"];
    const g = groups.includes(pos) ? pos : "ALL";
    const list = (H.live?.players || []).filter(p => p.overall_rating != null && (g === "ALL" || p.position_group === g)).sort((a, b) => b.overall_rating - a.overall_rating).slice(0, 60);
    const row = (p, i) => { const t = H.byId[p.team_id] || { school: p.team };
      return `<a class="row row--player" href="${SITE}season.html#/player/${p.player_id}"><span class="rk">${i + 1}</span><span class="stripe" style="${t.color ? `background:${_esc(t.color)}` : ""}"></span>${mark(t)}
        <span class="nm"><b>${_esc(p.name)}</b><small>${_esc(p.team)} · ${p.games_played} games</small></span><span class="r label">${_esc(p.position_group)}</span><span class="r">${badge(p.overall_rating)}</span><span class="r muted">${signed(p.change)}</span></a>`; };
    return chrome("season", [["Season", "#/week"], ["Players", "#/players"]], `
      <div class="section-h" style="margin-top:4px"><h2 style="font-size:40px">Players</h2><span class="muted">Rated to date · the top 60</span></div>
      <div class="filters" style="padding:0 0 14px">${groups.map(x => `<a class="chip${x === g ? " is-on" : ""}" href="#/players/${x}">${x === "ALL" ? "All" : x}</a>`).join("")}</div>
      <section class="panel"><div class="rowhead rowhead--player label" style="padding-top:14px"><span style="text-align:right">#</span><span></span><span></span><span>Player</span><span>Pos</span><span>Rating</span><span>vs pre</span></div>
        <div class="list">${list.map(row).join("")}</div></section>
      <p class="muted" style="font-size:13px">A player opens in the current site ↗. This list reads the season file the hub already loads (live_${S}.json, 1.7 MB), not the 17.6 MB players file the current Players screen parses.</p>`, "players");
  },
};

// ── Dynasty › a team's Roster ────────────────────────────────────────────
const ROSTER_ORDER = ["QB", "RB", "WR", "TE", "OL", "DL", "EDGE", "LB", "CB", "S", "DB", "K", "P", "ATH"];
HUB_SCREENS["team:roster"] = {
  app: "dynasty", title: a => `${H.byId[a]?.school || "Team"} roster`,
  need: a => fetchTeamRoster(Number(a), S).then(r => { H.roster = { id: Number(a), rows: r }; }),
  draw(a) {
    const t = H.byId[a]; if (!t) return screenTeams();
    const by = {};
    for (const p of H.roster.rows) (by[p.position_group || "ATH"] ||= []).push(p);
    const val = p => p.live_status === "rated" ? p.live_rating : null;
    const group = g => { const ps = (by[g] || []).sort((x, y) => (val(y) ?? -1) - (val(x) ?? -1)); if (!ps.length) return "";
      return `<section class="panel"><div class="panel-h"><h2>${g}</h2><span class="muted">${ps.length}</span></div><div class="panel-b">${ps.map(p => `<a class="prow" href="${SITE}dynasty.html#/player/${p.player_id}">
        <span class="nm"><b>${_esc(p.name)}</b><small>${p.class_year ? `Year ${p.class_year}` : ""}${p.stars ? ` · ${"★".repeat(p.stars)}` : ""}${H.offOut?.has(p.player_id) ? ` · <span class="tag-out">In the ${NEXT} portal</span>` : ""}</small></span>
        ${g === "OL" ? `<span class="muted" style="font-size:13px">not rated</span>` : badge(val(p))}</a>`).join("")}</div></section>`; };
    H.offOut = new Set((H.off?.pool || []).filter(x => x.from_team_id === t.id && x.player_id).map(x => x.player_id));
    return chrome("dynasty", [["Dynasty", "#/teams"], [_esc(t.school), `#/team/${t.id}`], ["Roster", ""]], `${teamBand(t)}${teamTabs(t, "roster")}
      <p class="muted" style="margin:0 0 14px">${H.roster.rows.length} players · rating to date in ${S} · offensive linemen are not rated (Methods ↗)</p>
      <div class="roster-grid">${ROSTER_ORDER.map(group).join("")}</div>
      <p class="muted" style="font-size:13px">To draw this one roster the page parses rosters_${S}.json, every team's roster (10.9 MB). Phase 4 of the plan splits it per team.</p>`);
  },
};

// ── Dynasty › a team's History ───────────────────────────────────────────
HUB_SCREENS["team:history"] = {
  app: "dynasty", title: a => `${H.byId[a]?.school || "Team"} history`,
  need: a => fetchTeamHistory(Number(a)).then(h => { H.hist = h; }),
  draw(a) {
    const t = H.byId[a]; if (!t) return screenTeams();
    const rows = [...H.hist].sort((x, y) => y.season - x.season);
    const best = Math.max(...rows.map(r => r.overall_rating || 0));
    const row = r => { const v = r.overall_rating == null ? null : Math.round(r.overall_rating);
      return `<div class="hrow"><span class="num" style="font-size:18px">${r.season}</span><span class="muted">${r.wins ?? "—"}-${r.losses ?? "—"}</span><span class="muted hconf">${_esc(r.conference || "")}</span>
        <span class="bar-track"><i style="width:${v ?? 0}%;background:${v == null ? "transparent" : ratingColor(v)}"></i></span><span class="num" style="font-size:18px;text-align:right">${v ?? "—"}${r.overall_rating === best ? " ★" : ""}</span></div>`; };
    return chrome("dynasty", [["Dynasty", "#/teams"], [_esc(t.school), `#/team/${t.id}`], ["History", ""]], `${teamBand(t)}${teamTabs(t, "history")}
      <section class="panel"><div class="panel-h"><h2>Every season since ${CONFIG.FIRST_SEASON}</h2><span class="label">Team rating · ★ best</span></div><div class="panel-b">${rows.map(row).join("")}</div></section>`);
  },
};

// ── Dynasty › a team's 2027 outlook ──────────────────────────────────────
HUB_SCREENS["team:2027"] = {
  app: "dynasty", title: a => `${H.byId[a]?.school || "Team"} ${NEXT}`,
  draw(a) {
    const t = H.byId[a]; if (!t) return screenTeams();
    const O = H.off; if (!O) return chrome("dynasty", [], `<div class="empty">No ${NEXT} offseason file.</div>`);
    const tm = O.teams[String(t.id)] || {};
    const out = O.pool.filter(x => x.from_team_id === t.id).sort((x, y) => (y.rating_2026 ?? -1) - (x.rating_2026 ?? -1));
    const inn = O.pool.filter(x => x.to_team_id === t.id);
    const cls = O.class.teams.find(c => c.team_id === t.id);
    const prow = x => `<div class="prow"><span class="nm"><b>${_esc(x.name)}</b><small>${posLabel(x.position)} · entered ${dateText(x.portal_date)}${x.to_school ? ` · committed to ${_esc(x.to_school)}` : " · uncommitted"}</small></span>${badge(x.rating_2026)}</div>`;
    const inrow = x => `<div class="prow"><span class="nm"><b>${_esc(x.name)}</b><small>${posLabel(x.position)} · from ${_esc(x.from_school || "?")}</small></span>${badge(x.rating_2026)}</div>`;
    const rr = O.return_rates || {};
    return chrome("dynasty", [["Dynasty", "#/teams"], [_esc(t.school), `#/team/${t.id}`], [`${NEXT} outlook`, ""]], `${teamBand(t)}${teamTabs(t, "2027")}
      <div class="facts panel" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:16px">
        <div class="fact"><span class="label">${S} roster</span><b>${tm.roster_2026 ?? "—"}</b></div>
        <div class="fact"><span class="label">In the portal</span><b>${tm.out ?? 0}</b><small class="muted">${tm.out_rated ? `${tm.out_rated} rated in ${S}, avg ${tm.out_rated_mean}` : ""}</small></div>
        <div class="fact"><span class="label">Committed in</span><b>${tm.in ?? 0}</b></div>
        <div class="fact"><span class="label">${NEXT} class</span><b>${tm.class_commits ?? 0}</b><small class="muted">${tm.class_rank ? `rank #${tm.class_rank}` : "unranked (under 15)"}</small></div></div>
      <div class="grid g3">
        <section class="panel"><div class="panel-h"><h2>Left for the portal</h2><span class="label">${S} rating to date</span></div><div class="panel-b">${out.map(prow).join("") || `<div class="empty">Nobody yet.</div>`}</div></section>
        <section class="panel"><div class="panel-h"><h2>Committed in</h2></div><div class="panel-b">${inn.map(inrow).join("") || `<div class="empty">No transfer has committed here yet.</div>`}</div></section>
        <section class="panel app-recruiting"><div class="panel-h"><h2>${NEXT} class</h2><a class="label" href="#/class27/${t.id}">All →</a></div><div class="panel-b">${(cls?.players || []).slice(0, 12).map(p => `<div class="prow"><span class="nm"><b>${_esc(p.name)}</b><small>${posLabel(p.position)} · ${_esc(p.state || "")}${p.national_rank ? ` · #${p.national_rank} nationally` : ""}</small></span><span class="muted">${p.stars ? "★".repeat(p.stars) : ""}</span></div>`).join("") || `<div class="empty">No commits on file.</div>`}</div></section>
      </div>
      <div class="note" style="margin-top:16px"><b>No ${NEXT} projection yet.</b> That runs on final ${S} ratings after the title game, with a transfer term that must pass its backtest first. Nor can the class year say who is leaving: on rosters 2023–26, ${rr["5"] ? `${Math.round(rr["5"].returned * 100)}%` : "a share"} of fifth-year and ${rr["4"] ? `${Math.round(rr["4"].returned * 100)}%` : "a share"} of fourth-year players were back the next season. So this page counts only who has entered the portal.</div>
      <div class="go-list" style="margin-top:16px">${go("recruiting", `The whole ${NEXT} portal`, `${O.portal.entries.toLocaleString()} entries so far`, "#/portal")}${go("season", `${t.school} in ${S}`, `#${H.rankById[t.id] ?? "—"} in the rankings`, `#/season/${t.id}`)}</div>`);
  },
};

// ── Recruiting › 2027 Portal ─────────────────────────────────────────────
const POOL_GROUPS = { ALL: null, QB: ["QB"], RB: ["RB"], WR: ["WR"], TE: ["TE"], OL: ["OL", "IOL", "OT", "OG", "C"], DL: ["DL", "DT", "DE"], EDGE: ["EDGE"], LB: ["LB"], DB: ["CB", "S", "DB"], "K/P": ["K", "P", "LS"] };
let poolQuery = "";
function poolRows(group, status) {
  const want = POOL_GROUPS[group];
  return H.off.pool.filter(x => (!want || want.includes(x.position)) && (status === "all" || (status === "open" ? !x.to_school : !!x.to_school))
      && (!poolQuery || x.name.toLowerCase().includes(poolQuery) || (x.from_school || "").toLowerCase().includes(poolQuery)))
    .sort((a, b) => (b.rating_2026 ?? -1) - (a.rating_2026 ?? -1) || String(b.portal_date).localeCompare(String(a.portal_date)));
}
function poolList(group, status) {
  const rows = poolRows(group, status);
  const row = x => { const f = H.byId[x.from_team_id] || { school: x.from_school }, to = H.byId[x.to_team_id];
    return `<a class="row row--pool" href="${x.from_team_id ? `#/team/${x.from_team_id}/2027` : "#/portal"}"><span class="stripe" style="${f.color ? `background:${_esc(f.color)}` : ""}"></span>${mark(f)}
      <span class="nm"><b>${_esc(x.name)}</b><small>${_esc(x.from_school || "?")}${x.from_team_id ? "" : " · FCS"}</small></span><span class="r label">${posLabel(x.position)}</span>
      <span class="r">${to ? `<span class="to">→ ${mark(to)}</span>` : x.to_school ? `<span class="muted">→ ${_esc(x.to_school)}</span>` : `<span class="muted">open</span>`}</span>
      <span class="r">${badge(x.rating_2026)}</span><span class="r muted">${dateText(x.portal_date)}</span></a>`; };
  return `<div class="muted" style="padding:0 18px 10px;font-size:13px">${rows.length.toLocaleString()} players${rows.length > 250 ? " · the first 250" : ""}</div>${rows.slice(0, 250).map(row).join("")}`;
}
function hubFilter(input) {
  poolQuery = input.value.trim().toLowerCase();
  const [, g, st] = location.hash.replace(/^#\/?/, "").split("/");
  document.getElementById("pool").innerHTML = poolList(g || "ALL", st || "all");
}
HUB_SCREENS.portal = {
  app: "recruiting", title: () => `${NEXT} Portal`,
  draw(g = "ALL", st = "all") {
    const O = H.off; if (!O) return chrome("recruiting", [], `<div class="empty">No ${NEXT} offseason file.</div>`, "portal");
    const P = O.portal, group = POOL_GROUPS[g] !== undefined ? g : "ALL", status = ["all", "open", "committed"].includes(st) ? st : "all";
    const chip = (gg, ss, label, on) => `<a class="chip${on ? " is-on" : ""}" href="#/portal/${gg}/${ss}">${label}</a>`;
    const months = Object.entries(P.by_month).filter(([m]) => m !== "undated");
    return chrome("recruiting", [["Recruiting", "#/portal"], [`${NEXT} Portal`, "#/portal"]], `
      <div class="section-h" style="margin-top:4px"><h2 style="font-size:40px">The ${NEXT} transfer portal</h2><span class="muted">CFBD, as of ${dateText(P.latest_entry)}</span></div>
      <div class="facts panel" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:16px">
        <div class="fact"><span class="label">Entries</span><b>${P.entries.toLocaleString()}</b><small class="muted">${months.map(([m, n]) => `${new Date(m + "-15").toLocaleDateString("en-US", { month: "short" })} ${n.toLocaleString()}`).join(" · ")}</small></div>
        <div class="fact"><span class="label">From FBS schools</span><b>${P.from_fbs.toLocaleString()}</b><small class="muted">${(P.linked / P.from_fbs * 100).toFixed(1)}% matched to a ${S} roster</small></div>
        <div class="fact"><span class="label">Rated in ${S}</span><b>${P.rated_2026.toLocaleString()}</b><small class="muted">the rest: too little playing time, or offensive line (not rated)</small></div>
        <div class="fact"><span class="label">Committed</span><b>${P.committed.toLocaleString()}</b><small class="muted">the window has not opened</small></div></div>
      <div class="split"><section class="panel">
        <div class="filters" style="padding-top:14px">${Object.keys(POOL_GROUPS).map(x => chip(x, status, x === "ALL" ? "All" : x, x === group)).join("")}</div>
        <div class="filters">${chip(group, "all", "Everyone", status === "all")}${chip(group, "open", "Uncommitted", status === "open")}${chip(group, "committed", "Committed", status === "committed")}
          <input class="search" data-filter="pool" type="search" placeholder="Search a name or school" value="${_esc(poolQuery)}" style="height:30px;max-width:240px;margin-left:auto"></div>
        <div class="rowhead rowhead--pool label"><span></span><span></span><span>Player</span><span>Pos</span><span>To</span><span>${S}</span><span>Entered</span></div>
        <div class="list" id="pool">${poolList(group, status)}</div></section>
        <aside class="stack"><div class="note"><b>The rating is ${S}'s, to date.</b> Nobody here has a ${NEXT} number yet. A transfer's projection is the least certain kind the site will make: new team, new role, and only one measured adjustment so far (moving from G5 to P4 costs about 4.5 points in year one, ${S} research).</div>
          <div class="go-list">${go("dynasty", "A team's 2027 outlook", "Who left, who came, the class", followed() ? `#/team/${followed().id}/2027` : "#/teams")}${go("library", "What a portal move does to a rating", "Research", `${SITE}menu.html#/research`, true)}</div></aside></div>`, "portal");
  },
};

// ── Recruiting › 2027 Class ──────────────────────────────────────────────
HUB_SCREENS.class27 = {
  app: "recruiting", title: () => `${NEXT} Class`,
  draw(a) {
    const O = H.off; if (!O) return chrome("recruiting", [], `<div class="empty">No ${NEXT} offseason file.</div>`, "class27");
    const classes = O.class.teams.filter(c => c.class_rank != null);
    const sel = classes.find(c => c.team_id === Number(a)) || classes[0];
    const row = c => { const t = H.byId[c.team_id] || { school: "?" };
      return `<a class="row${sel && c.team_id === sel.team_id ? " is-sel" : ""}" href="#/class27/${c.team_id}"><span class="rk">${c.class_rank}</span><span class="stripe" style="${t.color ? `background:${_esc(t.color)}` : ""}"></span>${mark(t)}
        <span class="nm"><b>${_esc(t.school)}</b><small>${_esc(t.conference || "")}</small></span><span class="r muted">${c.commits}</span><span class="r">${c.five_stars}</span><span class="r">${c.four_stars}</span></a>`; };
    const t = sel ? H.byId[sel.team_id] : null;
    return chrome("recruiting", [["Recruiting", "#/portal"], [`${NEXT} Class`, "#/class27"]], `
      <div class="section-h" style="margin-top:4px"><h2 style="font-size:40px">The ${NEXT} class</h2><span class="muted">${O.class.committed_fbs.toLocaleString()} committed to FBS schools · ranked on the best ${O.class.top_n}</span></div>
      <div class="split"><section class="panel"><div class="rowhead label" style="padding-top:14px"><span style="text-align:right">#</span><span></span><span></span><span>School</span><span>Commits</span><span>5★</span><span>4★</span></div><div class="list">${classes.map(row).join("")}</div></section>
        ${sel ? `<aside class="panel side"><div class="side-team">${mark(t || {}, "mark--md")}<div><div class="label">Class #${sel.class_rank} · average ${sel.top_avg}</div><h2>${_esc(t?.school || "")}</h2></div></div>
          <div class="panel-b" style="padding-top:12px">${sel.players.slice(0, 10).map(p => `<div class="prow"><span class="nm"><b>${_esc(p.name)}</b><small>${posLabel(p.position)} · ${_esc(p.state || "")}${p.national_rank ? ` · #${p.national_rank}` : ""}</small></span><span class="muted">${p.stars ? "★".repeat(p.stars) : ""}</span></div>`).join("")}</div>
          <div class="panel-b go-list">${t ? go("dynasty", `${_esc(t.school)}'s ${NEXT} outlook`, "With who has left for the portal", `#/team/${t.id}/2027`) : ""}</div></aside>` : ""}</div>`, "class27");
  },
};

// ── The landing page's offseason strip ───────────────────────────────────
function offseasonStrip(mine) {
  const O = H.off; if (!O) return "";
  const top = O.pool.filter(x => x.rating_2026 != null).sort((a, b) => b.rating_2026 - a.rating_2026).slice(0, 5);
  const tm = mine ? O.teams[String(mine.id)] : null;
  return `<section class="panel app-recruiting" style="margin-top:16px"><div class="panel-h"><div><div class="label">${NEXT} offseason · started</div><h2>${O.portal.entries.toLocaleString()} players in the transfer portal</h2></div><a class="btn btn--primary" href="#/portal">The portal →</a></div>
    <div class="panel-b grid g2">
      <div>${top.map(x => { const f = H.byId[x.from_team_id] || {}; return `<a class="now-row" href="#/team/${x.from_team_id}/2027">${mark(f)}<span class="nm">${_esc(x.name)} <span class="muted" style="font-weight:500">· ${posLabel(x.position)} · ${_esc(x.from_school)}</span></span>${badge(x.rating_2026)}</a>`; }).join("")}
        <div class="muted" style="font-size:13px;margin-top:6px">Highest ${S} ratings to date in the pool</div></div>
      <div class="go-list">${mine && tm ? go("dynasty", `${_esc(mine.school)}: ${tm.out} in the portal`, `${tm.in} committed in · ${tm.class_commits} in the ${NEXT} class`, `#/team/${mine.id}/2027`) : go("dynasty", "Your team's 2027 outlook", "Pick a team to follow", "#/teams")}
        ${go("recruiting", `The ${NEXT} high school class`, `${O.class.committed_fbs.toLocaleString()} committed to FBS schools`, "#/class27")}</div></div></section>`;
}

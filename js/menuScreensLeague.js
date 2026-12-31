// menuScreensLeague.js — the league-wide screens of the menu: schedule, standings,
// rankings and the transfer portal.
//
// Standings and the portal are built by the SAME functions as the site's League page
// (leagueData.js computeStandings / standingsOrder / leagueTransferRows), so a record
// or a move is identical wherever it is drawn. Rankings are our own team ratings:
// earned to date and preseason. v4.46: the Polls tab shows the AP, Coaches and committee
// polls as published (team_extras/{season}.json), beside our own order, never as one of our numbers.
//
// Must never contain: fetch calls or routing logic.
//
// Load order: after menuScreensTeam.js.

// A team's rating as the pill the rest of the site uses: earned to date when the
// season has that (drawn with the live pill), else the plain or projected overall.
function menuTeamPill(t, d, season) {
  const lv = d.liveById[t.id];
  if (lv?.overall_rating != null) {
    return livePill({ live_rating: lv.overall_rating, live_through_week: d.live.through_week });
  }
  return ovrPill(t.overall_rating, { label: `Team rating, ${season}`, season });
}

// Looks a team up by id in the viewed season's list.
function menuTeamById(d, id) {
  return d.teams.find(t => String(t.id) === String(id)) || null;
}

// ── Schedule ──────────────────────────────────────────────────────────────

// The band above a schedule: the team's mark and name, record and conference, and its three ratings in boxes.
function menuScheduleBand(d, team) {
  const st = d.standings[team.id], lv = d.liveById[team.id];
  const box = (label, v) => `<div class="m-sbox"><b>${v == null ? "—" : Math.round(v)}</b><span>${label}</span></div>`;
  const rank = menuTeamRank(team, d);
  return `<div class="m-sband" style="--m-team:${_esc(team.color || "")}">
      ${teamMark(team, "m-preview-mark")}
      <div class="m-sband-name"><b>${_esc(team.school)}</b><span title="${_esc(recordTitle(st))}">${st ? recordText(st) : "No results yet"}${st && st.cw + st.cl ? ` · ${st.cw}-${st.cl} in conference` : ""} · ${_esc(team.conference || "")}${rank != null ? ` · #${rank}` : ""}</span></div>
      ${box("OVR", menuTeamOvr(team, d))}${box("OFF", menuSide(team, lv, "offense_rating"))}${box("DEF", menuSide(team, lv, "defense_rating"))}
    </div>`;
}

menuRouter.register("schedule", {
  title: ctx => (ctx.team ? ctx.team.school : "Schedule"),
  crumb: () => "TEAM › SCHEDULE",
  async render(ctx) {
    const d = await menuTeams(MENU.season);
    const team = menuViewTeam(ctx, d);
    ctx.team = team; ctx.d = d;
    ctx.X = await fetchTeamExtras(MENU.season);       // v4.46: the line and weather in the side panel
    const games = [...(team ? d.schedules[String(team.id)] || [] : [])]
      .sort((a, b) => String(a.game_date || "9").localeCompare(String(b.game_date || "9")));
    ctx.games = games;
    const next = menuNextGame(games);
    // A week with no game between a team's first and last regular-season week is a bye, shown as
    // its own row so the schedule reads week by week.
    const regWeeks = games.filter(g => g.season_type === "regular" && g.week).map(g => g.week);
    const firstWk = Math.min(...regWeeks), lastWk = Math.max(...regWeeks);
    const haveWk = new Set(regWeeks);
    const byeRow = wk => `<div class="m-row m-row--sched is-bye"><span class="m-rank">W${wk}</span><span class="m-pname">BYE WEEK</span><span></span><span class="m-pmeta"></span><span></span><span></span><span class="m-result">—</span></div>`;
    let nextWk = firstWk;
    let postShown = false;
    const rows = games.map(g => {
      let byes = "";
      // Bowls and the playoff come after the regular season under their own heading: their "week" is an
      // index within the postseason, not a week of the season, so it is not shown as one.
      if (g.season_type === "postseason" && !postShown) { postShown = true; byes += '<div class="m-sched-div">POSTSEASON</div>'; }
      if (g.season_type === "regular" && g.week && Number.isFinite(firstWk)) {
        for (; nextWk < g.week; nextWk++) if (!haveWk.has(nextWk)) byes += byeRow(nextWk);
        nextWk = g.week + 1;
      }
      const oppId = String(g.home_team_id) === String(team.id) ? g.away_team_id : g.home_team_id;
      const opp = menuTeamById(d, oppId);
      const played = g.result === "W" || g.result === "L";
      const rankNow = opp ? menuTeamRank(opp, d) : null;      // where the opponent stands today, not the week of the game
      return byes + `<button class="m-row m-row--sched${g === next ? " is-next" : ""}" type="button" data-nav data-gid="${g.game_id}" data-to="#/game/${g.game_id}/${team.id}">
        <span class="m-rank"${g.is_title ? ` title="Conference championship, week ${g.week}"` : ""}>${g.season_type === "postseason" ? "POST" : g.is_title ? "TITLE" : g.week ? `W${g.week}` : "—"}</span>
        <span class="m-pname">${g.is_home ? "vs" : "@"} ${_esc(g.opponent || "TBD")}${g.neutral_site ? " (N)" : ""}${g.is_title ? " · Championship" : ""}</span>
        <span class="m-num">${rankNow != null ? `#${rankNow}` : `<span class="trio-na" title="${opp ? "No ranked number on file" : "Not ranked: not in our team list (non-FBS)"}">—</span>`}</span>
        <span class="m-pmeta">${_esc(String(g.game_date || "").slice(0, 10))}</span>
        <span class="m-rating">${opp ? menuTeamPill(opp, d, MENU.season) : '<span class="trio-na" title="Not in our team list (non-FBS)">—</span>'}</span>
        <span class="m-num" title="${_esc(recordTitle(opp && d.standings[opp.id]))}">${opp && d.standings[opp.id] ? recordText(d.standings[opp.id]) : "—"}</span>
        <span class="m-result ${played ? (g.result === "W" ? "is-win" : "is-loss") : ""}">${played ? `${g.result} ${g.team_score}–${g.opp_score ?? 0}` : g === next ? "NEXT" : "—"}</span>
      </button>`;
    }).join("");
    return `<div class="m-split m-split--roster">
      <section class="m-panel m-list" aria-label="Schedule">
        ${team ? menuScheduleBand(d, team) : ""}
        <div class="m-rowhead m-row--sched"><span>WK</span><span>OPPONENT</span><span title="Where the opponent is ranked now (the order Rankings opens on), not where it stood the week of the game">RANK NOW</span><span>DATE</span><span>OPP OVR</span><span>OPP W-L</span><span>RESULT</span></div>
        ${rows || '<p class="m-empty">No schedule for this season.</p>'}
      </section>
      <aside class="m-panel m-detail" id="m-detail" aria-live="polite"></aside>
    </div>`;
  },
  mount(stage, ctx) {
    const d = ctx.d, team = ctx.team;
    const detail = stage.querySelector("#m-detail");
    const byId = new Map(ctx.games.map(g => [String(g.game_id), g]));
    stage.addEventListener("menu:select", e => {
      const g = byId.get(e.target.closest?.("[data-gid]")?.dataset.gid);
      if (!g || !team) return;
      const oppId = String(g.home_team_id) === String(team.id) ? g.away_team_id : g.home_team_id;
      const opp = menuTeamById(d, oppId);
      const side = (t, name) => t ? `<button class="m-vs-side" type="button" data-nav data-to="${menuTeamPath(t.id)}">${teamMark(t, "m-preview-mark")}<b>${_esc(t.school)}</b></button>`
                                  : `<div class="m-vs-side"><b>${_esc(name || "TBD")}</b><span class="m-sub">not in our team list</span></div>`;
      detail.innerHTML = `
        <div class="m-vs">${side(team)}<span class="m-vs-at">${g.is_home ? "vs" : "@"}</span>${side(opp, g.opponent)}</div>
        ${menuBar(team.school, menuTeamOvr(team, d))}
        ${opp ? menuBar(opp.school, menuTeamOvr(opp, d)) : ""}
        ${menuGameExtras(ctx.X, g, team)}
        <p class="m-note">${g.season_type === "postseason" ? "Postseason game · " : ""}${g.result ? `Final: ${g.result} ${g.team_score}–${g.opp_score ?? 0}` : "Not played yet"} · ${_esc(String(g.game_date || "").slice(0, 10))}${g.venue ? ` · ${_esc(g.venue)}` : ""}</p>`;
    });
  },
  prefer: () => ".m-row--sched.is-next",
});

// ── Standings ─────────────────────────────────────────────────────────────

menuRouter.register("standings", {
  title: "Standings",
  crumb: () => "LEAGUE › STANDINGS",
  tabs: ctx => {
    const d = ctx.d;
    if (!d) return null;
    const confs = [...new Set(d.teams.map(t => t.conference).filter(Boolean))].sort();
    const active = ctx.conf;
    return { items: confs.map(c => ({ id: c, label: c === "FBS Independents" ? "Indep." : c })), active,
             go: id => menuRouter.go(`#/standings/${encodeURIComponent(id)}`) };
  },
  async render(ctx) {
    const d = await menuTeams(MENU.season);
    const mine = menuMyTeam(d);
    ctx.d = d; ctx.team = mine;
    ctx.conf = decodeURIComponent(ctx.params[0] || mine?.conference || "ACC");
    const rows = Object.values(d.standings).filter(r => r.team.conference === ctx.conf).sort(standingsOrder);
    const played = Object.values(d.standings).reduce((n, r) => n + r.w + r.l, 0);
    if (!played) return `<div class="m-panel"><p class="m-empty">No results for ${MENU.season} yet — standings appear once games are played.</p></div>`;
    const indep = ctx.conf === "FBS Independents";
    const body = rows.map((r, i) => `
      <button class="m-row m-row--stand${r.team.id === MENU.teamId ? " is-mine" : ""}" type="button" data-nav data-to="${menuTeamPath(r.team.id)}">
        <span class="m-rank">${i + 1}</span>
        <span class="m-pname">${teamMark(r.team, "m-row-mark")} ${_esc(r.team.school)}</span>
        <span class="m-num">${indep ? "—" : `${r.cw}-${r.cl}`}</span><span class="m-num" title="${_esc(recordTitle(r))}">${recordText(r)}</span>
        <span class="m-num">${r.pf}</span><span class="m-num">${r.pa}</span>
        <span class="m-rating">${menuTeamPill(r.team, d, MENU.season)}</span>
      </button>`).join("");
    return `<section class="m-panel m-list" aria-label="${_esc(ctx.conf)} standings">
        <div class="m-rowhead m-row--stand"><span>#</span><span>TEAM</span><span>CONF</span><span>ALL</span><span>PF</span><span>PA</span><span>OVR</span></div>
        ${body}
      </section>
      <p class="m-foot">Regular season only. A conference game is one the league counts in its standings (the data's conference-game flag, 2016 on); a conference championship or a second meeting outside the league schedule is not. Before 2016, any game against an FBS team in the same conference.
        A game with no score for the opponent (almost always a non-FBS team) is not counted, so a few records can be a game short.</p>`;
  },
});

// ── Conferences ───────────────────────────────────────────────────────────
//
// Strength of conference (script 27, conference_strength_{season}.json): each conference's strength in points per game against an
// average FBS team, its members' mean team rating, its record against power and Group of Six teams and its bowls, as it stood after
// any completed week or today. Selecting a conference opens its head-to-head record against every other one, game by game.

// "W-L", or "—" for no games.
function menuConfRec(r) { return r && r[0] + r[1] ? `${r[0]}-${r[1]}` : "—"; }

// A strength in points per game, signed to one decimal.
function menuConfPts(v) { return v == null ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}`; }

// The cross-conference games through a point: a past week counts its regular-season games through that week, today counts every game.
function menuConfGames(cs, week) {
  return cs.games.filter(g => week == null || (!g[1] && g[0] <= week));
}

// One conference's record against every other, from the games: [{ conf, w, l, games }], most games first.
function menuConfPairs(conf, games) {
  const by = new Map();
  for (const g of games) {
    const [wk, post, home, hc, hs, away, ac, as_, neutral] = g;
    if (hc !== conf && ac !== conf) continue;
    const meHome = hc === conf, opp = meHome ? ac : hc;
    const won = meHome ? hs > as_ : as_ > hs;
    const e = by.get(opp) || { conf: opp, w: 0, l: 0, games: [] };
    if (hs !== as_) won ? e.w++ : e.l++;
    e.games.push({ wk, post, won, me: meHome ? home : away, them: meHome ? away : home, ms: meHome ? hs : as_, ts: meHome ? as_ : hs, at: neutral ? "vs" : meHome ? "vs" : "at" });
    by.set(opp, e);
  }
  return [...by.values()].sort((a, b) => b.games.length - a.games.length || (b.w - b.l) - (a.w - a.l));
}

// The detail panel for one conference: its numbers then and now, and its head-to-head record against each conference with the games.
function menuConfPanel(r, now, cs, week, prevWeek) {
  const pairs = menuConfPairs(r.conference, menuConfGames(cs, week));
  const range = r.p10 != null ? ` <small>(80% range ${menuConfPts(r.p10)} to ${menuConfPts(r.p90)})</small>` : "";
  const nowLine = week != null && now ? `<tr><th scope="row">Today</th><td>#${now.rank} · ${menuConfPts(now.strength)} a game${now.p10 != null ? ` (80% range ${menuConfPts(now.p10)} to ${menuConfPts(now.p90)})` : ""}</td></tr>` : "";
  const pairRows = pairs.map(p => `<tr><th scope="row">${_esc(p.conf)}</th><td>${p.w}-${p.l}</td><td>${p.games.map(g =>
    `<span class="m-conf-g${g.won ? "" : " is-loss"}" title="${g.post ? "Postseason" : `Week ${g.wk}`}">${g.post ? "Bowl" : `W${g.wk}`} ${_esc(g.me)} ${g.ms}-${g.ts} ${g.at} ${_esc(g.them)}</span>`).join("<br>")}</td></tr>`).join("");
  return `<h2 class="m-detail-name">${_esc(r.conference)} · #${r.rank} <small>${week != null ? `after week ${week}` : "today"}</small></h2>
    <div class="m-facts"><span>${r.teams} FBS team${r.teams === 1 ? "" : "s"}</span>
      <button class="m-chip" type="button" data-nav data-to="#/standings/${encodeURIComponent(r.conference)}">Standings →</button></div>
    <table class="m-ptable m-cmp-table"><tbody>
      <tr><th scope="row">Strength</th><td>${menuConfPts(r.strength)} a game${range}</td></tr>
      <tr><th scope="row">Offense / defense</th><td>${menuConfPts(r.off)} / ${menuConfPts(r.dfn)}</td></tr>
      ${nowLine}
      <tr><th scope="row">Mean team rating</th><td>${r.rating ?? "—"}</td></tr>
      <tr><th scope="row">Vs power teams</th><td>${menuConfRec(r.vs_p4)}</td></tr>
      <tr><th scope="row">Vs Group of Six</th><td>${menuConfRec(r.vs_g6)}</td></tr>
      <tr><th scope="row">Vs FCS</th><td>${menuConfRec(r.vs_fcs)}</td></tr>
      <tr><th scope="row">Bowls and playoff</th><td>${menuConfRec(r.post)}</td></tr></tbody></table>
    <h3 class="m-h3">Head to head</h3>
    ${pairRows ? `<table class="m-ptable m-conf-h2h"><thead><tr><th>AGAINST</th><th>W-L</th><th>GAMES</th></tr></thead><tbody>${pairRows}</tbody></table>` : '<p class="m-empty">No games against another conference yet.</p>'}
    <p class="m-note">Every FBS game between this conference and another, ${week != null ? `through week ${week}` : "bowls included"}. Strength comes from all of them at once, by margin and against how good each opponent was, so one result moves it only as far as the game was a surprise.</p>`;
}

// ── v4.57: Conferences › Teams and › By year ─────────────────────────────────────────────────────────────────────────────────
// Owner, 2026-12-30: "some conferences have lots of top 30, but no top 10. Others are extremely top and bottom heavy", and "can we
// compare year by year". Teams plots every member at its national rank (the Rankings order, menuTeamRank) on one strip per
// conference, in the conference order; By year is the final order of every season 2008-2026 and one conference's strength over time.

const MENU_CONF_VIEWS = [{ id: "ranking", label: "Ranking" }, { id: "teams", label: "Teams" }, { id: "years", label: "By year" }];
const MENU_CONF_BANDS = [10, 25, 50];                        // the shaded bands of the Teams strip, and its count columns

// The view a Conferences address asks for: #/conferences (ranking, with its week params), #/conferences/teams, #/conferences/years/{name}.
function menuConfView(ctx) {
  return ["teams", "years"].includes(ctx.params[0]) ? ctx.params[0] : "ranking";
}

// Teams: one strip per conference, its members as dots at their national rank, with the counts in the top 10, 25 and 50 and the
// median rank beside it. Conferences in the season's strength order; Independents are not a conference and are not drawn.
async function menuConfTeams(ctx, cs) {
  const d = await menuTeams(MENU.season);
  const ranked = d.teams.map(t => ({ t, rank: menuTeamRank(t, d) })).filter(x => x.rank != null);
  const n = ranked.length;
  const mine = menuMyTeam(d)?.id;
  const byConf = new Map();
  for (const x of ranked) {
    if (!x.t.conference || x.t.conference === "FBS Independents") continue;
    (byConf.get(x.t.conference) || byConf.set(x.t.conference, []).get(x.t.conference)).push(x);
  }
  const order = cs ? cs.current.conferences.map(r => r.conference).filter(c => byConf.has(c)) : [...byConf.keys()];
  const strength = new Map((cs?.current.conferences || []).map(r => [r.conference, r]));
  const pos = r => `${((r - 0.5) / n * 100).toFixed(2)}%`;
  const bands = MENU_CONF_BANDS.map((b, i) => `<i class="m-cband m-cband--${i}" style="left:${i ? (MENU_CONF_BANDS[i - 1] / n * 100).toFixed(2) : 0}%;width:${((b - (i ? MENU_CONF_BANDS[i - 1] : 0)) / n * 100).toFixed(2)}%"></i>`).join("");
  const rows = order.map(c => {
    const xs = byConf.get(c).sort((a, b) => a.rank - b.rank);
    const ranks = xs.map(x => x.rank);
    const med = ranks.length % 2 ? ranks[(ranks.length - 1) / 2] : Math.round((ranks[ranks.length / 2 - 1] + ranks[ranks.length / 2]) / 2);
    const cnt = b => ranks.filter(r => r <= b).length;
    const sr = strength.get(c);
    // Members ranked within 3 places of each other would sit on one another: each takes the next of three lanes instead.
    let lane = 0;
    const dots = xs.map((x, i) => {
      lane = i && x.rank - xs[i - 1].rank < 4 ? (lane + 1) % 3 : 0;
      return `<span class="m-cdot m-cdot--l${lane}${x.t.id === mine ? " is-mine" : ""}" style="left:${pos(x.rank)}" title="#${x.rank} ${_esc(x.t.school)}"></span>`;
    }).join("");
    return `<div class="m-cspread-row" role="row" aria-label="${_esc(c)}: ${cnt(10)} in the top 10, ${cnt(25)} in the top 25, ${cnt(50)} in the top 50, median rank ${med}">
        <span class="m-pname" role="cell">${sr ? `<small class="m-rank">${sr.rank}</small> ` : ""}${_esc(c)}</span>
        <span class="m-cstrip" role="cell" aria-hidden="true">${bands}${dots}</span>
        ${MENU_CONF_BANDS.map(b => `<span class="m-num" role="cell">${cnt(b)}</span>`).join("")}<span class="m-num" role="cell">${med}</span></div>`;
  }).join("");
  const tick = r => `<span class="${[10, 50].includes(r) ? "m-ctick-minor" : ""}" style="left:${pos(r)}">${r}</span>`;   // a phone drops 10 and 50
  return `<section class="m-panel m-cspread" role="table" aria-label="Every team's national rank, by conference">
      <div class="m-cspread-row m-cspread-head" role="row"><span role="columnheader">CONFERENCE</span>
        <span class="m-cstrip-axis" role="columnheader">${[1, 10, 25, 50, 100, n].map(tick).join("")}</span>
        ${MENU_CONF_BANDS.map(b => `<span class="m-num" role="columnheader" title="Members ranked in the top ${b}">TOP ${b}</span>`).join("")}<span class="m-num" role="columnheader" title="The middle member's national rank">MEDIAN</span></div>
      ${rows || '<p class="m-empty">No ranked teams in this season.</p>'}</section>
    <p class="m-foot">Each dot is a team at its national rank in ${MENU.season}, the order Rankings shows (best on the left; point at a dot for the team). The shaded
      bands are the top 10, 25 and 50 of ${n} ranked teams${mine ? "; your team is the larger dot" : ""}. Conferences are in their strength order. Independents
      are not a conference and are not drawn.</p>`;
}

// By year: the rank grid (every conference, every season) and the selected conference's strength over time against the others.
async function menuConfYears(ctx) {
  const h = await fetchConferenceHistory();
  if (!h) return '<section class="m-panel"><p class="m-empty">The conference history file did not load. Use Retry.</p></section>';
  const S = h.seasons, F = Object.fromEntries(h.fields.map((f, i) => [f, i]));
  const last = S[S.length - 1];
  const at = (rows, s) => rows.find(r => r[F.season] === s);
  const names = Object.keys(h.conferences).sort((a, b) => {
    const ra = at(h.conferences[a], last), rb = at(h.conferences[b], last);
    return (ra ? ra[F.rank] : 99) - (rb ? rb[F.rank] : 99) || a.localeCompare(b);
  });
  const d = await menuTeams(CONFIG.CURRENT_SEASON);
  const myConf = menuMyTeam(d)?.conference;
  const want = ctx.params[1] ? decodeURIComponent(ctx.params[1]) : null;
  const sel = names.includes(want) ? want : names.includes(myConf) ? myConf : names[0];
  const pts = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`);
  const grid = names.map(c => {
    const rows = h.conferences[c];
    const cells = S.map(s => {
      const r = at(rows, s);
      if (!r) return '<td class="is-none" title="Not an FBS conference this season">·</td>';
      const tip = `${s}${r[F.name] !== c ? ` (${r[F.name]})` : ""}: #${r[F.rank]}, ${pts(r[F.strength])} a game${r[F.p10] != null ? `, 80% range ${pts(r[F.p10])} to ${pts(r[F.p90])}` : ""}, ${r[F.teams]} teams`;
      return `<td class="${r[F.rank] === 1 ? "is-first" : ""}" title="${_esc(tip)}">${r[F.rank]}</td>`;
    }).join("");
    return `<tr class="${c === sel ? "is-sel" : ""}"><th scope="row"><button class="m-linkbtn" type="button" data-nav data-to="#/conferences/years/${encodeURIComponent(c)}"${c === sel ? ' aria-current="true"' : ""}>${_esc(c)}</button></th>${cells}</tr>`;
  }).join("");
  return `<section class="m-panel m-cyears-wrap"><table class="m-ptable m-cyears"><caption class="m-viewlabel">Rank by season (point at a cell for strength and its range)</caption>
      <thead><tr><th scope="col">CONFERENCE</th>${S.map(s => `<th scope="col">'${String(s).slice(2)}</th>`).join("")}</tr></thead>
      <tbody>${grid}</tbody></table></section>
    <section class="m-panel m-cyears-chart" aria-label="${_esc(sel)}: strength by season">
      <h3 class="m-h3">${_esc(sel)} <small>points a game against an average FBS team, by season</small></h3>
      ${menuConfLine(h, F, sel)}</section>
    <p class="m-foot">Each season is its own final order, bowls included. Strength is measured against <b>that season's</b> average FBS team, so a +10 in
      2010 and a +10 in 2026 both mean ten points better than the average team of the day, not the same team quality. The shaded band is the 80%
      range, which is wide when few games link a conference to the rest (2020: most leagues played conference games only). A renamed league
      continues its row (Pac-10 into Pac-12, Big East into American Athletic); a cell's tooltip gives that season's name. Independents are not ranked.</p>`;
}

// The strength-by-season chart: every conference as a thin grey line for context, the selected one in the accent with its 80% band
// and a marker per season (point at one for the season, rank and range). A season the conference did not exist breaks its line.
function menuConfLine(h, F, sel) {
  const S = h.seasons, W = 720, H = 260, L = 40, R = 26, T = 12, B = 28;
  const all = Object.values(h.conferences).flat();
  const lo = Math.floor(Math.min(...all.map(r => r[F.p10] ?? r[F.strength])) / 5) * 5;
  const hi = Math.ceil(Math.max(...all.map(r => r[F.p90] ?? r[F.strength])) / 5) * 5;
  const x = s => L + (S.indexOf(s) / (S.length - 1)) * (W - L - R);
  const y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const runs = rows => {                                    // consecutive seasons, so a gap breaks the line
    const out = []; let cur = [];
    for (const s of S) { const r = rows.find(z => z[F.season] === s); if (r) cur.push(r); else if (cur.length) { out.push(cur); cur = []; } }
    if (cur.length) out.push(cur);
    return out;
  };
  const path = rs => rs.map((r, i) => `${i ? "L" : "M"}${x(r[F.season]).toFixed(1)},${y(r[F.strength]).toFixed(1)}`).join("");
  const ctxLines = Object.entries(h.conferences).filter(([c]) => c !== sel)
    .flatMap(([, rows]) => runs(rows).map(rs => `<path class="m-cline" d="${path(rs)}"/>`)).join("");
  const mine = h.conferences[sel] || [];
  const band = runs(mine).filter(rs => rs.every(r => r[F.p10] != null)).map(rs =>
    `<path class="m-cband-area" d="${rs.map((r, i) => `${i ? "L" : "M"}${x(r[F.season]).toFixed(1)},${y(r[F.p90]).toFixed(1)}`).join("")}${rs.slice().reverse().map(r => `L${x(r[F.season]).toFixed(1)},${y(r[F.p10]).toFixed(1)}`).join("")}Z"/>`).join("");
  const line = runs(mine).map(rs => `<path class="m-cline m-cline--sel" d="${path(rs)}"/>`).join("");
  const pts = v => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`;
  const marks = mine.map(r => `<g><circle class="m-cmark" cx="${x(r[F.season]).toFixed(1)}" cy="${y(r[F.strength]).toFixed(1)}" r="4"/><circle class="m-chit" cx="${x(r[F.season]).toFixed(1)}" cy="${y(r[F.strength]).toFixed(1)}" r="11"><title>${r[F.season]}${r[F.name] !== sel ? ` (${_esc(r[F.name])})` : ""}: #${r[F.rank]}, ${pts(r[F.strength])}${r[F.p10] != null ? `, 80% range ${pts(r[F.p10])} to ${pts(r[F.p90])}` : ""}</title></circle></g>`).join("");
  const yt = []; for (let v = lo; v <= hi; v += 10) yt.push(v);
  const yAxis = yt.map(v => `<line class="m-cgrid${v === 0 ? " is-zero" : ""}" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text class="m-caxis" x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${v > 0 ? "+" : ""}${v}</text>`).join("");
  const xAxis = S.filter((s, i) => i % 3 === 0 || i === S.length - 1).map(s => `<text class="m-caxis" x="${x(s).toFixed(1)}" y="${H - 8}" text-anchor="middle">${s}</text>`).join("");
  return `<div class="m-cchart-wrap"><svg class="m-cchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${_esc(sel)} strength by season, with every other conference in grey">
      ${yAxis}${ctxLines}${band}${line}${marks}${xAxis}</svg></div>`;
}

menuRouter.register("conferences", {
  title: "Conferences",
  crumb: () => "LEAGUE › CONFERENCES",
  prefer: () => "button.m-row--conf",
  tabs: ctx => ({ items: MENU_CONF_VIEWS, active: menuConfView(ctx),
                  go: id => menuRouter.go(id === "ranking" ? "#/conferences" : `#/conferences/${id}`) }),
  async render(ctx) {
    const view = menuConfView(ctx);
    if (view === "years") return menuConfYears(ctx);          // every season at once: not tied to the stepper's season
    const cs = await fetchConferenceStrength(MENU.season);
    if (view === "teams") return menuConfTeams(ctx, cs);
    if (!cs) {
      return `<section class="m-panel"><p class="m-empty">${CONFIG.CONFERENCE_SEASONS.includes(MENU.season) ? "The conference file did not load. Use Retry."
        : `Conference strength is computed for ${CONFIG.CONFERENCE_SEASONS.join(", ")} (script 27). Change the season to see it.`}</p></section>`;
    }
    ctx.cs = cs;
    const d = await menuTeams(MENU.season);
    ctx.team = menuMyTeam(d); ctx.mine = ctx.team?.conference || null;
    const weeks = cs.weeks.map(s => s.week);
    const p0 = ctx.params[0] || "";
    ctx.week = /^w(\d+)$/.test(p0) && weeks.includes(parseInt(p0.slice(1))) ? parseInt(p0.slice(1)) : null;
    ctx.cmp = ctx.params[1] === "now" && ctx.week != null ? "now" : "prev";
    const shown = ctx.week != null ? cs.weeks.find(s => s.week === ctx.week) : cs.current;
    const now = new Map(cs.current.conferences.map(r => [r.conference, r]));
    // The arrows: movement since the week before (the default), or, for a past week, how far each conference has moved since then.
    const prevSnap = ctx.cmp === "now" ? cs.current : ctx.week != null ? cs.weeks.find(s => s.week === ctx.week - 1) : cs.weeks[cs.weeks.length - 1];
    const prev = prevSnap ? new Map(prevSnap.conferences.map(r => [r.conference, r.rank])) : null;
    const move = r => {
      const o = prev ? prev.get(r.conference) : null;
      if (o == null) return "";
      const m = ctx.cmp === "now" ? r.rank - o : o - r.rank;
      const said = ctx.cmp === "now" ? (m > 0 ? `Up ${m} since then: #${o} today` : `Down ${-m} since then: #${o} today`) : (m > 0 ? `Up ${m} since the week before` : `Down ${-m} since the week before`);
      return m ? `<small class="m-mv" title="${said}">${m > 0 ? "▲" : "▼"}${Math.abs(m)}</small>` : "";
    };
    ctx.rows = shown.conferences;
    const asOf = ctx.week ?? cs.through_week;
    const rows = shown.conferences.map(r => {
      const n = now.get(r.conference);
      const strTitle = ctx.week != null && n ? `${menuConfPts(r.strength)} after week ${ctx.week}; ${menuConfPts(n.strength)} today` : r.p10 != null ? `80% range ${menuConfPts(r.p10)} to ${menuConfPts(r.p90)}` : "";
      return `<button class="m-row m-row--conf${r.conference === ctx.mine ? " is-mine" : ""}" type="button" data-nav data-conf="${_esc(r.conference)}" data-to="#/standings/${encodeURIComponent(r.conference)}">
        <span class="m-rank">${r.rank}${move(r)}</span>
        <span class="m-pname" title="${r.teams} FBS teams">${_esc(r.conference)}</span>
        <span class="m-num" title="${_esc(strTitle)}">${menuConfPts(r.strength)}</span>
        <span class="m-rating">${r.rating != null ? livePill({ live_rating: r.rating, live_through_week: asOf }) : "—"}</span>
        <span class="m-num">${menuConfRec(r.vs_p4)}</span>
        <span class="m-num">${menuConfRec(r.vs_g6)}</span>
        <span class="m-num">${ctx.week != null ? "—" : menuConfRec(r.post)}</span>
      </button>`;
    }).join("");
    const chip = (to, text, on, title = "") => `<button class="m-chip${on ? " is-view" : ""}" type="button" data-nav data-to="${to}"${on ? ' aria-current="true"' : ""}${title ? ` title="${_esc(title)}"` : ""}>${text}</button>`;
    const weekChips = weeks.filter(w => w >= 3).map(w => chip(`#/conferences/w${w}/${ctx.cmp}`, `W${w}`, ctx.week === w, `As it stood after week ${w}`)).join("")
      + chip("#/conferences", "CURRENT", ctx.week == null, `Today: every game played, ${cs.postseason_games} postseason games included`);
    const cmpChips = ctx.week != null ? `<div class="m-facts m-viewbar" role="group" aria-label="Arrows show"><span class="m-viewlabel">ARROWS</span>
        ${chip(`#/conferences/w${ctx.week}/prev`, "Since the week before", ctx.cmp === "prev")}${chip(`#/conferences/w${ctx.week}/now`, "From then to today", ctx.cmp === "now")}</div>` : "";
    const bt = cs.backtest || {};
    const btLine = bt.games ? ` Across ${bt.games} bowls between two conferences, ${bt.seasons[0]}–${bt.seasons[1]}, the conference stronger by this measure at the end of the regular season won ${Math.round(bt.stronger_conference_won * 100)}%, and adding the gap to the two teams' own strengths barely moves the forecast (Brier ${bt.team_gap_alone.brier} to ${bt.team_and_conference_gap.brier}; a coin is ${bt.coin}). A conference's strength describes its members; it does not pick a bowl.` : "";
    return `<div class="m-facts m-viewbar" role="group" aria-label="Week"><span class="m-viewlabel">WEEK</span>${weekChips}</div>
      ${cmpChips}
      <div class="m-split m-split--roster">
        <section class="m-panel m-list" aria-label="Conferences by strength">
          <div class="m-rowhead m-row--conf"><span>#</span><span>CONFERENCE</span><span title="Points per game better than an average FBS team">STRENGTH</span><span title="The mean team rating of its members">RATING</span><span title="Against SEC, Big Ten, Big 12, ACC and Notre Dame">VS P4</span><span title="Against every other FBS team">VS G6</span><span title="Bowls and the playoff">BOWLS</span></div>
          ${rows}
        </section>
        <aside class="m-panel m-detail" id="m-detail" aria-live="polite"><p class="m-empty">Select a conference for its head-to-head record against each of the others.</p></aside>
      </div>
      <p class="m-foot"><b>Strength</b> is the average of its members' strengths in points per game against an average FBS team, solved from every game ${ctx.week != null ? `through week ${ctx.week}` : "played, bowls included"}, by margin and opponent: the same solve the results half of the team rating uses. Conferences are tied to each other only by the games between them, so it is least certain where those are few; today's list carries an 80% range for each.
        Power means the SEC, Big Ten, Big 12, ACC and Notre Dame. A record counts games against teams outside the conference, both FBS.
        Independents play in the solve but are not a conference, so they are not ranked.${btLine}</p>`;
  },
  mount(stage, ctx) {
    const detail = stage.querySelector("#m-detail");
    if (!detail || !ctx.cs) return;
    const byConf = new Map(ctx.rows.map(r => [r.conference, r]));
    const now = new Map(ctx.cs.current.conferences.map(r => [r.conference, r]));
    stage.addEventListener("menu:select", e => {
      const c = e.target.closest?.("[data-conf]")?.dataset.conf;
      const r = c != null ? byConf.get(c) : null;
      if (r) detail.innerHTML = menuConfPanel(r, now.get(c), ctx.cs, ctx.week);
    });
  },
});

// ── Rankings ──────────────────────────────────────────────────────────────

menuRouter.register("rankings", {
  title: "Rankings",
  crumb: () => "LEAGUE › RANKINGS",
  tabs: ctx => {
    const d = ctx.d;
    if (!d) return null;
    const items = [];
    if (d.live && menuRankingsOpen(d)) items.push({ id: "live", label: `To date · wk ${d.live.through_week}` });
    items.push({ id: "pre", label: isProjectedSeason(MENU.season) ? "Preseason" : "Final" });
    if (ctx.weekly && !d.live) items.push({ id: "weeks", label: "By week" });     // a finished season replayed week by week (script 17b)
    items.push({ id: "polls", label: "Polls" });
    return { items, active: ctx.list, go: id => menuRouter.go(`#/rankings/${id}/${ctx.view || "top"}`) };
  },
  // The first team row starts selected (so its power panel is open), not the view chips above the list.
  prefer: () => "button.m-row--rank",
  chosen: ctx => (ctx.focus != null ? `button.m-row--rank[data-team="${ctx.focus}"]` : null),     // v4.45: the team a link named stays lit
  async render(ctx) {
    const d = await menuTeams(MENU.season);
    ctx.d = d; ctx.team = menuMyTeam(d);
    ctx.weekly = await fetchWeeklyRanks(MENU.season);     // null for a season with no weekly file (v4.61: the slim cut, 64 KB not 0.73 MB)
    // The address names a list (#/rankings/live/...), and it survives a change of season: stepping from 2026 to 2024 keeps "live",
    // which a finished season does not have. A list the season does not offer falls back to its default instead of failing.
    const hasLive = d.live && menuRankingsOpen(d);
    const fallback = hasLive ? "live" : "pre";
    ctx.list = ctx.params[0] || fallback;
    if (!["live", "pre", "weeks", "polls"].includes(ctx.list)) ctx.list = fallback;
    if (ctx.list === "live" && !hasLive) ctx.list = "pre";
    if (ctx.list === "weeks" && (!ctx.weekly || d.live)) ctx.list = fallback;
    ctx.view = ctx.params[1] === "all" ? "all" : "top";
    if (ctx.list === "polls") return menuPollsView(ctx, d, await fetchTeamExtras(MENU.season));
    // The list, by one of the methods the chips offer (menuRankMethods): earned (the default), power from the games alone, power with a rating part added, or the rating.
    // A season being played can also be read as it stood after any completed week. The rating is shown beside the ranking either way, and the
    // detail panel explains the number.
    // "live" is the season being played (the current numbers are the live file's); "weeks" is a finished season replayed week by week,
    // where every week, the last included, comes from the weekly file. Both rank by the three methods and share the rest of the screen.
    const live = ctx.list === "live";
    const weekly = live || ctx.list === "weeks";
    const wk = weekly ? ctx.weekly : null;
    const lastWeek = wk ? wk.weeks[wk.weeks.length - 1] : null;
    ctx.method = menuRankMethod(ctx.list, ctx.params[2]);
    ctx.week = live ? menuRankWeek(ctx.params[3], wk, menuLiveCurrentWeek(d))
      : weekly ? (/^w(\d+)$/.test(ctx.params[3] || "") && wk.weeks.includes(parseInt(ctx.params[3].slice(1))) && parseInt(ctx.params[3].slice(1)) >= CONFIG.RANKINGS_FIRST_WEEK ? parseInt(ctx.params[3].slice(1)) : lastWeek) : null;
    const snap = weekly ? menuRankSnapshot(d, wk, ctx.week) : null;
    // A past week's arrows can read either way: movement since the week before (the default), or how far each team has moved from then
    // to today (v4.37, "/now" at the end of the address).
    ctx.cmp = live && ctx.week != null && ctx.params[4] === "now" ? "now" : "prev";
    const prev = ctx.cmp === "now" ? new Map(menuRankOrder(menuRankSnapshot(d, wk, null), ctx.method).map((id, i) => [id, i + 1]))
      : weekly ? menuRankPrev(d, wk, ctx.week, ctx.method) : null;
    ctx.snap = snap;
    const val = t => weekly ? snap.get(t.id)?.head : t.overall_rating;
    const earned = ctx.method === "earned";
    const sortKey = t => weekly ? menuRankKey(ctx.method, snap.get(t.id)) : ctx.method === "rating" ? t.overall_rating : earned ? t.earned_rating : t.power_rating;
    const pw = t => weekly ? (earned ? snap.get(t.id)?.earned : ctx.method === "blend" ? snap.get(t.id)?.blend : snap.get(t.id)?.games) : earned ? t.earned_rating : t.power_rating;
    const ranked = d.teams.filter(t => sortKey(t) != null).sort((a, b) => sortKey(b) - sortKey(a));
    ctx.ranked = ranked; ctx.pw = pw; ctx.val = val;
    const mineIdx = ranked.findIndex(t => t.id === MENU.teamId);
    // v4.40: a link that names a team's place ("#95 in the rankings") selects that team; below the top 25 its row is added under the gap.
    ctx.focus = MENU.focus != null && ranked.some(t => t.id === MENU.focus) ? MENU.focus : null;
    MENU.focus = null;
    const focusIdx = ctx.focus != null ? ranked.findIndex(t => t.id === ctx.focus) : -1;
    const recordOf = t => {
      const e = weekly && ctx.week != null ? snap.get(t.id) : null;
      return e && e.w != null ? `${e.w}-${e.l}` : recordText(d.standings[t.id]);     // v4.46: the overall record, bowls included
    };
    const lastHead = earned ? "EARNED" : weekly && ctx.method === "blend" ? "BLEND" : "POWER";
    const lastTitle = earned ? "Points per game above an average team, with wins and losses counted first" : ctx.method === "blend" && weekly ? "Points per game above an average team: the rating part plus the results part" : "Points per game above an average team";
    const row = (t, i) => `
      <button class="m-row m-row--rank${t.id === MENU.teamId ? " is-mine" : ""}" type="button" data-nav data-team="${t.id}" data-to="${menuTeamPath(t.id)}">
        <span class="m-rank">${i + 1}${!weekly ? "" : ctx.cmp === "now" ? menuRankToNow(i + 1, prev.get(t.id) ?? null) : menuRankMove(i + 1, prev ? prev.get(t.id) ?? null : null)}</span>
        <span class="m-pname">${teamMark(t, "m-row-mark")} ${_esc(t.school)}</span>
        <span class="m-pmeta">${_esc(t.conference || "")}</span>
        <span class="m-num">${recordOf(t)}</span>
        <span class="m-rating">${weekly ? livePill({ live_rating: val(t), live_through_week: ctx.week ?? d.live.through_week }) : ovrPill(val(t), { season: MENU.season, label: "Team rating" })}</span>
        <span class="m-num" title="${lastTitle}">${menuPowerText(pw(t))}</span>
      </button>`;
    // Two views of the same list: the top 25 (with your team's row below it when it is lower) or every ranked team.
    const all = ctx.view === "all";
    const top = (all ? ranked : ranked.slice(0, 25)).map(row).join("");
    const below = [...new Set([mineIdx, focusIdx])].filter(i => i >= 25).sort((a, b) => a - b);
    const mineRow = !all && below.length ? `<div class="m-gap">· · ·</div>${below.map(i => row(ranked[i], i)).join("")}` : "";
    const href = (view, method, week, cmp = ctx.cmp) => `#/rankings/${ctx.list}/${view}/${method}${week != null ? `/w${week}${cmp === "now" ? "/now" : ""}` : ""}`;
    const chip = (to, text, on, title = "") => `<button class="m-chip${on ? " is-view" : ""}" type="button" data-nav data-to="${to}"${on ? ' aria-current="true"' : ""}${title ? ` title="${_esc(title)}"` : ""}>${text}</button>`;
    const methods = menuRankMethods(ctx.list);
    const latest = live ? menuLiveCurrentWeek(d) : null;
    // The current week of a season in play is "no week" in the address (its numbers are the live file's); a replayed week always names itself.
    const weekChips = weekly && wk ? wk.weeks.filter(w => w >= CONFIG.RANKINGS_FIRST_WEEK).map(w => chip(href(ctx.view, ctx.method, live && w === latest ? null : w), live && w === latest ? "CURRENT" : !live && w === lastWeek ? "FINAL" : `W${w}`,
      live ? ctx.week === w || (ctx.week == null && w === latest) : (ctx.week ?? latest) === w, live && w === latest ? "The current numbers, through the latest completed week" : live && latest == null && w === lastWeek ? `The regular season's end: after week ${w}, before the bowls` : `As it stood after week ${w}`)).join("")
      + (live && latest == null ? chip(href(ctx.view, ctx.method, null), "CURRENT", ctx.week == null, `Today: every game played, ${d.live.postseason_completed} postseason games included`) : "") : "";
    const how = methods.find(m => m[0] === ctx.method);
    const status = ctx.list === "weeks"
      ? `This is ${MENU.season} as it stood after week ${ctx.week}, replayed from the games through it with the current method (v4.24); the arrows are movement since week ${ctx.week - 1}. The Final list is the season's own numbers, which also count the line and the postseason.`
      : live
      ? (ctx.week != null ? `This is the ranking as it stood after week ${ctx.week}, from the games through it; ${ctx.cmp === "now" ? "the arrows are how far each team has moved from then to today (hover one for today's rank)" : `the arrows are movement since week ${ctx.week - 1}`}.`
        : "To date is built from this season's games so far; provisional. The arrows are movement since the week before.")
      : d.live && !hasLive ? `This is the preseason order. The games rank teams from week ${CONFIG.RANKINGS_FIRST_WEEK} on: fewer is too small a sample.`
      : isProjectedSeason(MENU.season) ? "Preseason has no results yet, so power is the projection alone." : "Final for a played season.";
    return `<div class="m-facts m-viewbar">${chip(href("top", ctx.method, ctx.week), "Top 25", ctx.view === "top")}${chip(href("all", ctx.method, ctx.week), `All FBS · ${ranked.length}`, ctx.view === "all")}
        <button class="m-chip" type="button" data-nav data-to="#/compare/earned/${ctx.list === "weeks" ? "pre" : ctx.list}">Compare the readings →</button>
</div>
      <div class="m-facts m-viewbar" role="group" aria-label="Rank by"><span class="m-viewlabel">RANK BY</span>${methods.map(([id, label, what]) => chip(href(ctx.view, id, ctx.week), label, ctx.method === id, what)).join("")}</div>
      ${weekChips ? `<div class="m-facts m-viewbar" role="group" aria-label="Week"><span class="m-viewlabel">WEEK</span>${weekChips}</div>` : ""}
      ${live && ctx.week != null ? `<div class="m-facts m-viewbar" role="group" aria-label="Arrows show"><span class="m-viewlabel">ARROWS</span>${chip(href(ctx.view, ctx.method, ctx.week, "prev"), "Since the week before", ctx.cmp === "prev")}${chip(href(ctx.view, ctx.method, ctx.week, "now"), "From then to today", ctx.cmp === "now", `How far each team has moved from week ${ctx.week} to today`)}</div>` : ""}
    <div class="m-split m-split--roster">
      <section class="m-panel m-list" aria-label="${all ? `All ${ranked.length} ranked teams` : "Top 25"}">
        <div class="m-rowhead m-row--rank"><span>#</span><span>TEAM</span><span>CONF</span><span title="Regular season; the postseason is on the team's panel">REC</span><span>RATING</span><span>${lastHead}</span></div>
        ${top}${mineRow}
      </section>
      <aside class="m-panel m-detail" id="m-detail" aria-live="polite"><p class="m-empty">Select a team to see how its number is made.</p></aside>
    </div>
    <p class="m-foot">Ranked by <b>${_esc(how[1])}</b>: ${_esc(how[2])} Our own numbers, not a poll, and nothing external: no SP+, strength of schedule or strength of record. ${status}</p>`;
  },
  mount(stage, ctx) {
    const detail = stage.querySelector("#m-detail");
    if (!detail) return;
    if (ctx.focus != null) requestAnimationFrame(() => stage.querySelector(`button.m-row--rank[data-team="${ctx.focus}"]`)?.scrollIntoView({ block: "center" }));
    const byId = new Map((ctx.ranked || []).map((t, i) => [String(t.id), { t, rank: i + 1 }]));
    let token = 0;
    // The panel follows the selection: the team's power in its two parts and the games behind the results part.
    stage.addEventListener("menu:select", async e => {
      const hit = byId.get(e.target.closest?.("[data-team]")?.dataset.team);
      if (!hit) return;
      const mine = ++token;
      try {
        // Another week has no per-game table (it is built from today's games), and the rating method has none by design.
        if (ctx.week != null) { detail.innerHTML = menuWeekRankPanel(hit.t, hit.rank, ctx.snap.get(hit.t.id), ctx.week, ctx); return; }
        if (ctx.method === "rating") { detail.innerHTML = menuRatingPanel(hit.t, hit.rank, ctx); return; }
        const games = await fetchTeamPowerGames(hit.t.id, MENU.season);     // v4.61: one team's file, not every team's
        if (mine !== token) return;
        detail.innerHTML = ctx.method === "earned" ? menuEarnedPanel(hit.t, hit.rank, ctx, games, byId) : menuPowerPanel(hit.t, hit.rank, ctx, games);
        // The games behind the results part come from their own file; if it failed, say so rather
        // than let an empty table read as "no games".
        if (dataFailed(`power_games/${MENU.season}/${hit.t.id}.json`)) detail.insertAdjacentHTML("beforeend", '<p class="m-foot m-foot--warn" role="alert">The games behind this number did not load. Select the team again to retry.</p>');
      } catch (err) {
        if (mine === token) detail.innerHTML = `<p class="m-empty" role="alert">This explanation could not be drawn: ${_esc(err && err.message ? err.message : err)}</p>`;
      }
    });
  },
});

// The explanation of one team's power for the Rankings screen: the two parts that add up to it
// (rating, results), each with where it comes from, then every game that fed the results part with
// what it was worth, what the ratings expected, and the difference.
function menuPowerPanel(t, rank, ctx, games) {
  const d = ctx.d, live = ctx.list === "live";
  const lv = d.liveById[t.id];
  const power = ctx.pw(t), rating = ctx.val(t);
  const blend = live && ctx.method === "blend";
  const ratingPart = live ? (blend ? lv?.rating_part_blend : lv?.rating_part) : t.rating_part;
  const resultsPart = live ? (blend ? lv?.results_blend : lv?.results_rating) : t.results_rating;
  const n = live ? lv?.results_games : t.results_games;
  const expectedOf = g => (blend && g.expected_blend != null ? g.expected_blend : g.expected);
  const overOf = g => (blend && g.over_blend != null ? g.over_blend : g.over);
  const st = d.standings[t.id];
  const gameRow = g => `<tr class="${g.margin > 0 ? "is-win" : g.margin < 0 ? "is-loss" : ""}">
      <td>${g.post ? "POST" : `W${g.week ?? "—"}`}</td><td>${g.home ? "vs" : g.neutral ? "n" : "@"} ${g.opp_id != null && d.teams.some(x => x.id === g.opp_id) ? `<button class="m-chip m-chip--tiny" type="button" data-nav data-to="${menuTeamPath(g.opp_id)}">${_esc(g.opp || "—")}</button>` : _esc(g.opp || "—")}</td>
      <td>${g.margin > 0 ? "W" : g.margin < 0 ? "L" : "T"} ${g.score}–${g.opp_score}</td>
      <td>${menuPowerText(g.value)}</td><td>${menuPowerText(expectedOf(g))}</td><td><b>${menuPowerText(overOf(g))}</b></td></tr>`;
  const rows = games.filter(g => !g.post).map(gameRow).join("");
  // Bowls and the playoff are listed apart: power does not count them yet, so they must not sit in the
  // table that adds up to the results part.
  const postRows = games.filter(g => g.post).map(gameRow).join("");
  return `<h2 class="m-detail-name">${_esc(t.school)} · #${rank}</h2>
    <div class="m-facts"><span title="${_esc(recordTitle(st))}">${recordText(st)}</span><span>${_esc(t.conference || "")}</span>
      ${menuGo("dynasty", "Team page", menuTeamPath(t.id), { compact: true })}</div>
    <div class="m-pparts">
      <div><span>RATING PART</span><b>${menuPowerText(ratingPart)}</b><small>${blend ? (lv?.play_rating == null ? "" : `play rating ${lv.play_rating.toFixed(1)} (roster and stats), against the league average`) : live ? "not used by this method: power is the games alone" : rating == null ? "" : `team rating ${rating.toFixed(1)}, against the league average`}</small></div>
      <i>+</i>
      <div><span>RESULTS PART</span><b>${menuPowerText(resultsPart)}</b><small>${n ? `from ${n} game${n === 1 ? "" : "s"}, below` : "no games yet"}</small></div>
      <i>=</i>
      <div class="is-total"><span>POWER</span><b>${menuPowerText(power)}</b><small>points a game above an average team</small></div>
    </div>
    ${rows ? `<table class="m-ptable"><thead><tr><th>WK</th><th>OPPONENT</th><th>RESULT</th><th title="Margin (capped at 28) plus 8 for a win or minus 8 for a loss">VALUE</th><th title="What the two teams' ratings expected the game to be worth">EXPECTED</th><th title="Value minus expected: the game's contribution to the results part">OVER</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="m-note">Value is the margin (capped at 28) plus 8 for a win or minus 8 for a loss. Expected comes from the two ratings and the home edge. The results part is about the average of OVER, pulled toward 0 for a team with few games. A loss costs its 8 and its margin; a win over a team the ratings call weak earns little.</p>`
      : '<p class="m-note">No game-by-game table for this list.</p>'}
    ${postRows ? `<h3 class="m-h3">Postseason: shown, not counted</h3>
      <table class="m-ptable"><tbody>${postRows}</tbody></table>
      <p class="m-note">Bowls and the playoff are not in the results part above. How much they should weigh is still being measured, so they are listed with the same value and expected columns and left out of the sum.</p>` : ""}`;
}

// The explanation of one team's earned number: every game with what it was worth and where the opponent stands in this same order, because
// a win is worth what the team it beat has done. `byId` is the ranked list from the screen.
function menuEarnedPanel(t, rank, ctx, games, byId) {
  const d = ctx.d, st = d.standings[t.id];
  const tier = (ctx.list === "live" ? d.liveById[t.id]?.earned_tier : t.earned_tier) ?? null;
  const gameRow = g => {
    const opp = g.opp_id != null ? byId.get(String(g.opp_id)) : null;
    return `<tr class="${g.margin > 0 ? "is-win" : g.margin < 0 ? "is-loss" : ""}">
      <td>${g.post ? "POST" : g.title ? "TITLE" : `W${g.week ?? "—"}`}</td><td>${g.home ? "vs" : g.neutral ? "n" : "@"} ${opp ? `<button class="m-chip m-chip--tiny" type="button" data-nav data-to="${menuTeamPath(g.opp_id)}">${_esc(g.opp || "—")}</button>` : _esc(g.opp || "—")}</td>
      <td>${opp ? `#${opp.rank}` : "—"}</td><td>${g.margin > 0 ? "W" : g.margin < 0 ? "L" : "T"} ${g.score}–${g.opp_score}</td><td><b>${menuPowerText(g.earned_value)}</b>${g.earned_weight ? ` <small title="Counts as ${g.earned_weight} games">×${g.earned_weight}</small>` : ""}</td></tr>`;
  };
  const rows = games.map(gameRow).join("");      // the bowls and the playoff count here (v4.29), so they share the table
  return `<h2 class="m-detail-name">${_esc(t.school)} · #${rank}</h2>
    <div class="m-facts"><span title="${_esc(recordTitle(st))}">${recordText(st)}</span><span>${_esc(t.conference || "")}</span>
</div>
    <div class="m-pparts"><div class="is-total"><span>EARNED</span><b>${menuPowerText(ctx.pw(t))}</b><small>points a game above an average team</small></div></div>
    ${rows ? `<table class="m-ptable"><thead><tr><th>WK</th><th>OPPONENT</th><th title="Where the opponent stands in this order">OPP</th><th>RESULT</th><th title="12 for a win or minus 12 for a loss, plus the margin up to 7">VALUE</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="m-note">Each game is worth 12 for a win or minus 12 for a loss, plus the margin up to 7. A conference championship, bowl or playoff game counts as one and a half games. Every game is solved at once, so beating a team that has also won counts for more. ${tier ? `This number includes ${menuPowerText(tier)} for being ${tier > 0 ? "a" : "outside the"} power-conference team${tier > 0 ? "" : "s"}: the gap between those teams and the rest, measured from this season's games.` : ""} Nothing about a team's players or last season goes in. Power, one chip over, is the better predictor of the next game; this is what the team has done.</p>`
      : '<p class="m-note">No games on file for this list.</p>'}
    <div class="m-linkrow">${menuGo("dynasty", `${t.school}'s team page`, menuTeamPath(t.id), { compact: true })}</div>
`;
}

// v4.46: Rankings › Polls. The AP Top 25, the Coaches Poll and the Playoff Committee Rankings as published, any week of the season
// (pipeline script 29; 2008-2026, the committee from 2014). The address is #/rankings/polls/{ap|coaches|cfp}/{week index}; the last
// week is the default. Each row names our own rank beside the poll's, so the two can be read together; a team row opens its page.
const MENU_POLLS = [["ap", "AP Top 25", "AP"], ["coaches", "Coaches Poll", "Coaches"], ["cfp", "Playoff Committee Rankings", "Committee"]];

// The Polls tab's body: the poll and week chips, then one row per ranked team, from the season's team_extras file X.
function menuPollsView(ctx, d, X) {
  const offered = MENU_POLLS.filter(([, name]) => X && X.polls && X.polls[name] && X.polls[name].length);
  if (!offered.length) return `<section class="m-panel"><p class="m-empty">No poll is on file for ${MENU.season}.</p></section>`;
  const kind = offered.find(p => p[0] === ctx.params[1]) || offered[0];
  const weeks = X.polls[kind[1]];
  const wi = Number.isInteger(Number(ctx.params[2])) && ctx.params[2] !== undefined && weeks[Number(ctx.params[2])] ? Number(ctx.params[2]) : weeks.length - 1;
  const wk = weeks[wi];
  const ours = new Map(d.teams.filter(t => menuTeamRankValue(t, d) != null).sort((a, b) => menuTeamRankValue(b, d) - menuTeamRankValue(a, d)).map((t, i) => [t.id, i + 1]));
  const label = w => (w.type === "postseason" ? "Final" : w.week === 1 && weeks[0] === w ? "Pre" : `W${w.week}`);
  const chip = (to, text, on) => `<button class="m-chip${on ? " is-view" : ""}" type="button" data-nav data-to="${to}"${on ? ' aria-current="true"' : ""}>${_esc(text)}</button>`;
  const rows = wk.ranks.map(([rank, tid, school, points, fpv]) => {
    const t = tid != null ? menuTeamById(d, tid) : null;
    const st = t ? d.standings[t.id] : null;
    return `<button class="m-row m-row--poll${t && t.id === MENU.teamId ? " is-mine" : ""}" type="button" data-nav${t ? ` data-to="${menuTeamPath(t.id)}" data-team="${t.id}"` : ""}>
      <span class="m-rank">${rank ?? "—"}</span><span class="m-pname">${t ? teamMark(t, "m-row-mark") : ""} ${_esc(t ? t.school : school || "?")}${fpv ? ` <small>(${fpv})</small>` : ""}</span>
      <span class="m-num" title="${_esc(recordTitle(st))}">${st ? recordText(st) : "—"}</span><span class="m-num">${points ?? "—"}</span>
      <span class="m-num" title="Where our own ranking has this team now">${t && ours.has(t.id) ? `#${ours.get(t.id)}` : "—"}</span></button>`;
  }).join("");
  return `<div class="m-facts m-viewbar" role="group" aria-label="Poll">${offered.map(([id, , short]) => chip(`#/rankings/polls/${id}`, short, id === kind[0])).join("")}</div>
    <div class="m-facts m-viewbar" role="group" aria-label="Week"><span class="m-viewlabel">WEEK</span>${weeks.map((w, i) => chip(`#/rankings/polls/${kind[0]}/${i}`, label(w), i === wi)).join("")}</div>
    <section class="m-panel m-list" aria-label="${_esc(kind[1])}">
      <div class="m-rowhead m-row--poll"><span>#</span><span>TEAM</span><span>REC</span><span>PTS</span><span title="Our own ranking, now">OURS</span></div>${rows}</section>
    <p class="m-foot">The ${_esc(kind[1])} as published${wk.type === "postseason" ? " after the postseason" : `, week ${wk.week}`} (first-place votes in brackets). It is a vote, not
      one of our numbers: it is here to read beside our own order (OURS), the season's order as Rankings opens on it (final for a finished
      season, to date for one being played), not as it stood that week.
      The record is the team's whole season so far, postseason included.</p>`;
}

// The detail panel when the rankings are by the rating itself: the three readings it is made of, their shares and the numbers.
function menuRatingPanel(t, rank, ctx) {
  const d = ctx.d, live = ctx.list === "live";
  const lv = d.liveById[t.id], sr = t.sub_ratings || {};
  const w = CONFIG.HEADLINE_WEIGHTS || {};
  const read = key => (live ? lv?.[`${key}_half`] : sr[`${key}_half`]);
  const rows = [["roster", "Roster", "its players' ratings, by starters and depth in every position group"], ["stats", "Stats", "yards, third downs, sacks and tackles for loss, adjusted for the schedule"],
                ["results", "Results", "points scored and allowed against the opponents played, adjusted for their strength"]]
    .map(([k, label, what]) => `<tr><th scope="row">${label}</th><td>${read(k) == null ? "—" : read(k).toFixed(1)}</td><td>${w[k] == null ? "" : `${Math.round(w[k] * 100)}%`}</td><td>${_esc(what)}</td></tr>`).join("");
  const st = d.standings[t.id];
  return `<h2 class="m-detail-name">${_esc(t.school)} · #${rank}</h2>
    <div class="m-facts"><span title="${_esc(recordTitle(st))}">${recordText(st)}</span><span>${_esc(t.conference || "")}</span>
      ${menuGo("dynasty", "Team page", menuTeamPath(t.id), { compact: true })}</div>
    <div class="m-pparts"><div class="is-total"><span>RATING</span><b>${ctx.val(t) == null ? "—" : Math.round(ctx.val(t))}</b><small>${live ? "earned to date" : "team rating"}</small></div></div>
    <table class="m-ptable m-cmp-table"><thead><tr><th>READING</th><th>VALUE</th><th>SHARE</th><th>WHAT IT IS</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="m-note">The rating is these three readings blended at the shares shown. The results reading looks at the scoreboard, so the rating is not blind to results; power is what adds margin and the win bonus on top. ${isProjectedSeason(MENU.season) && !live ? "A preseason list has no stats or results reading of its own." : ""}</p>`;
}

// ── Compare the readings ──────────────────────────────────────────────────

// The columns of the Compare screen: key, label, what it is. Earned, the site's rank, is what a reading's distance is measured from (power for a
// season with no results, which has no earned number: menuCmpAnchor); then power, the number the team is rated at and the three readings it is made of.
const MENU_CMP = [
  ["earned", "Earned", "The site's rank: wins and losses counted first, against the opponents played, in points per game above an average team."],
  ["power", "Power", "How the team has played, margin and result against the opponents it met, in points per game above an average team. A finished season adds the team rating; a season being played uses the games alone. Rankings opens on the earned order; power is one chip over."],
  ["head", "Headline", "The team rating: roster, stats and results blended (the shares are below)."],
  ["results", "Results", "The points the team has scored and allowed against the opponents it played, adjusted for their strength."],
  ["roster", "Roster", "Its players' ratings, scored by starters and depth in every position group."],
  ["stats", "Stats", "Yards, third downs, sacks and tackles for loss, adjusted for the schedule. The same games as the roster's player stats."],
];

// How many places a reading's rank may sit from the anchor's rank before its cell says so.
const MENU_CMP_GAP = 20;

// One team's six numbers for a list: "live" is to date (the live file), anything else the season's own
// team ratings. A reading that is not on file is null, never a default.
function menuCmpValues(t, d, list) {
  const n = v => (v == null ? null : v);
  if (list === "live") {
    const lv = d.liveById[t.id] || {};
    return { earned: n(lv.earned_rating), power: n(lv.power_rating), head: n(lv.overall_rating), roster: n(lv.roster_half), stats: n(lv.stats_half), results: n(lv.results_half) };
  }
  const sr = t.sub_ratings || {};
  // A preseason list of a season not yet played has no stats or results of its own: only the rating and power, as on the Rankings screen.
  const none = isProjectedSeason(MENU.season);
  return { earned: n(t.earned_rating), power: n(t.power_rating), head: n(t.overall_rating), roster: none ? null : n(sr.roster_half), stats: none ? null : n(sr.stats_half), results: none ? null : n(sr.results_half) };
}

// The column every other reading is measured from: earned, the site's rank, when the list has it; power otherwise (a season with no results).
function menuCmpAnchor(rows) {
  return rows.some(r => r.v.earned != null) ? "earned" : "power";
}

// Every team that has an anchor number, each with its six values and its rank on each (1 is best; a missing value has no rank).
// Each row carries the anchor key so a cell and the panel measure from the same column.
function menuCmpRows(d, list) {
  const all = d.teams.map(t => ({ t, v: menuCmpValues(t, d, list), rank: {} }));
  const anchor = menuCmpAnchor(all);
  const rows = all.filter(r => r.v[anchor] != null);
  for (const [key] of MENU_CMP) {
    const vals = rows.map(r => r.v[key]).filter(x => x != null);
    for (const r of rows) { r.rank[key] = r.v[key] == null ? null : 1 + vals.filter(x => x > r.v[key]).length; r.anchor = anchor; }
  }
  return rows;
}

// Why a reading is blank, for the tooltip: a dash is never unexplained.
function menuCmpWhy(key, list) {
  if (list !== "live" && isProjectedSeason(MENU.season)) return "A preseason list has no stats, results or roster reading of its own: only the rating and power";
  return `No ${key} reading on file for this team`;
}

// A reading as a rating pill: the to-date pill for a live list, the plain pill for a played season, the projected pill for a
// preseason list (ovrPill derives that from the season).
function menuCmpPill(v, d, list, label) {
  if (list === "live") return livePill({ live_rating: v, live_through_week: d.live.through_week });
  return ovrPill(v, { label, season: MENU.season });
}

// One cell of a row: the value and, under it, its rank. A reading ranked MENU_CMP_GAP or more places away from the anchor's
// (earned, or power without results) is marked with an arrow (up: the reading likes the team more) and says how far in its tooltip.
function menuCmpCell(r, key, d, list) {
  const v = r.v[key];
  if (v == null) return `<span class="m-cmp"><span class="trio-na" title="${_esc(menuCmpWhy(key, list))}">—</span></span>`;
  const anchorLabel = MENU_CMP.find(c => c[0] === r.anchor)[1].toLowerCase();
  const gap = key === r.anchor ? 0 : r.rank[r.anchor] - r.rank[key];
  const flagged = Math.abs(gap) >= MENU_CMP_GAP;
  const mark = flagged ? (gap > 0 ? " ▲" : " ▼") : "";
  const title = flagged ? ` title="${_esc(`Ranks ${Math.abs(gap)} places ${gap > 0 ? "higher" : "lower"} than ${anchorLabel}`)}"` : "";
  const label = MENU_CMP.find(c => c[0] === key)[1];
  const body = key === "power" || key === "earned" ? `<b class="m-cmp-pw">${menuPowerText(v)}</b>` : menuCmpPill(v, d, list, `${label} reading`);
  return `<span class="m-cmp">${body}<small class="m-cmp-rank${flagged ? " is-gap" : ""}"${title}>#${r.rank[key]}${mark}</small></span>`;
}

// The detail panel for the selected team: its five numbers with ranks, what each is, the headline's shares, and the
// readings that disagree with the anchor (earned, or power without results) by MENU_CMP_GAP places or more.
function menuCmpPanel(r, ctx) {
  const w = CONFIG.HEADLINE_WEIGHTS || {};
  const pct = x => (x == null ? "" : `${Math.round(x * 100)}% of the headline`);
  const share = { roster: pct(w.roster), stats: pct(w.stats), results: pct(w.results) };
  const a = r.anchor, aLabel = MENU_CMP.find(c => c[0] === a)[1].toLowerCase();
  const rows = MENU_CMP.map(([key, label, what]) => `<tr><th scope="row">${label}</th>
      <td>${r.v[key] == null ? "—" : key === "power" || key === "earned" ? menuPowerText(r.v[key]) : r.v[key].toFixed(1)}</td>
      <td>${r.rank[key] == null ? "—" : `#${r.rank[key]}`}</td>
      <td>${_esc(what)}${share[key] ? ` <b>${share[key]}.</b>` : ""}</td></tr>`).join("");
  const off = MENU_CMP.filter(([key]) => key !== a && r.rank[key] != null && Math.abs(r.rank[a] - r.rank[key]) >= MENU_CMP_GAP)
    .map(([key, label]) => { const g = r.rank[a] - r.rank[key]; return `${label} ranks ${Math.abs(g)} places ${g > 0 ? "higher" : "lower"}`; });
  const st = ctx.d.standings[r.t.id];
  return `<h2 class="m-detail-name">${_esc(r.t.school)} · #${r.rank[a] ?? "—"}</h2>
    <div class="m-facts"><span title="${_esc(recordTitle(st))}">${recordText(st)}</span><span>${_esc(r.t.conference || "")}</span>
      ${menuGo("dynasty", "Team page", menuTeamPath(r.t.id), { compact: true })}</div>
    <table class="m-ptable m-cmp-table"><thead><tr><th>READING</th><th>VALUE</th><th>RANK</th><th>WHAT IT IS</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="m-note">${off.length ? `Against ${aLabel} (#${r.rank[a]}): ${off.join("; ")}.` : `No reading is ${MENU_CMP_GAP} or more places from ${aLabel}.`}</p>`;
}

menuRouter.register("compare", {
  title: "Compare",
  crumb: () => "LEAGUE › RANKINGS › COMPARE",
  tabs: ctx => ({ items: MENU_CMP.map(([id, label]) => ({ id, label })), active: ctx.key,
                  go: id => menuRouter.go(`#/compare/${id}/${ctx.list}`) }),
  prefer: () => "button.m-row--cmp",
  async render(ctx) {
    const d = await menuTeams(MENU.season);
    ctx.d = d; ctx.team = menuMyTeam(d);
    ctx.list = ctx.params[1] === "pre" || !d.live ? "pre" : "live";
    const rows = menuCmpRows(d, ctx.list);
    const anchor = rows[0]?.anchor || "power";
    ctx.key = MENU_CMP.some(c => c[0] === ctx.params[0]) ? ctx.params[0] : anchor;   // opens sorted by the site's rank
    if (!rows.some(r => r.v[ctx.key] != null)) ctx.key = anchor;   // a key with no values on this list (earned before any results)
    rows.sort((a, b) => (b.v[ctx.key] ?? -1e9) - (a.v[ctx.key] ?? -1e9));
    ctx.rows = rows;
    const lead = ctx.key === "power" ? "power" : anchor;   // the first reading column: the anchor, or power when power is the sort
    const anchorLabel = MENU_CMP.find(c => c[0] === anchor)[1];
    const leadLabel = MENU_CMP.find(c => c[0] === lead)[1];
    const body = rows.map((r, i) => `
      <button class="m-row m-row--cmp${r.t.id === MENU.teamId ? " is-mine" : ""}" type="button" data-nav data-team="${r.t.id}" data-to="${menuTeamPath(r.t.id)}">
        <span class="m-rank">${r.v[ctx.key] == null ? "—" : i + 1}</span>
        <span class="m-pname">${teamMark(r.t, "m-row-mark")} ${_esc(r.t.school)}</span>
        ${[lead, "head", "results", "roster", "stats"].map(k => menuCmpCell(r, k, d, ctx.list)).join("")}
      </button>`).join("");
    const srcChip = (id, text) => `<button class="m-chip${ctx.list === id ? " is-view" : ""}" type="button" data-nav data-to="#/compare/${ctx.key}/${id}"${ctx.list === id ? ' aria-current="true"' : ""}>${text}</button>`;
    const w = CONFIG.HEADLINE_WEIGHTS || {};
    const preNote = ctx.list !== "live" && isProjectedSeason(MENU.season)
      ? '<p class="m-note">A preseason list has only the rating and power: the roster, stats and results readings are blank because the games have not been played.</p>' : "";
    return `<div class="m-facts m-viewbar">${d.live && menuRankingsOpen(d) ? srcChip("live", `To date · wk ${d.live.through_week}`) : ""}${srcChip("pre", isProjectedSeason(MENU.season) ? "Preseason" : "Final")}
        <button class="m-chip" type="button" data-nav data-to="#/rankings/${ctx.list}/all">All FBS ranking →</button></div>
      ${preNote}
      <div class="m-split m-split--roster">
        <section class="m-panel m-list" aria-label="All ${rows.length} teams, five readings">
          <div class="m-rowhead m-row--cmp"><span>#</span><span>TEAM</span><span title="${lead === anchor ? "The site's rank: what each reading is measured against" : `Power, the sort; arrows still measure from ${anchorLabel.toLowerCase()}`}">${leadLabel.toUpperCase()}</span><span>HEADLINE</span><span>RESULTS</span><span>ROSTER</span><span>STATS</span></div>
          ${body}
        </section>
        <aside class="m-panel m-detail" id="m-detail" aria-live="polite"><p class="m-empty">Select a team to see its five numbers side by side.</p></aside>
      </div>
      <p class="m-foot">Sorted by <b>${MENU_CMP.find(c => c[0] === ctx.key)[1]}</b>; the small number under each is that reading's own rank among the ${rows.length} teams. An arrow marks a reading that
        sits ${MENU_CMP_GAP} or more places from ${anchorLabel.toLowerCase()}: ▲ the reading likes the team more, ▼ less. The headline is ${w.roster != null ? `${Math.round(w.roster * 100)}% roster, ${Math.round(w.stats * 100)}% stats and ${Math.round(w.results * 100)}% results` : "the three readings blended"}.
        Roster and stats are built from the same box scores, so they usually agree; results are the scoreboard. ${ctx.list === "live" ? "To date is provisional." : ""}</p>`;
  },
  mount(stage, ctx) {
    const detail = stage.querySelector("#m-detail");
    if (!detail) return;
    const byId = new Map((ctx.rows || []).map(r => [String(r.t.id), r]));
    stage.addEventListener("menu:select", e => {
      const hit = byId.get(e.target.closest?.("[data-team]")?.dataset.team);
      if (hit) detail.innerHTML = menuCmpPanel(hit, ctx);
    });
  },
});

// ── Transfer portal ───────────────────────────────────────────────────────

// What was typed in the portal's search box (v4.25, from the classic League page): kept while you change position or season.
let _menuPortalQuery = "";
const MENU_PORTAL_SHOWN = 150;

// v4.60: a mover's number at the new school: the earned rating, or in a season still being played the to-date one (ovr_live).
function menuPortalNow(r) {
  return r.ovr_current ?? r.ovr_live ?? null;
}

// The portal rows, count and footnote for the position tab and the search now: best rating first, matched on the player's name and
// both schools. Drawn by render() and again on every keystroke, which replaces only the rows so the box keeps its focus.
function menuPortalView(ctx) {
  const q = _menuPortalQuery.trim().toLowerCase();
  const all = q ? ctx.moves.filter(r => `${r.name || ""} ${r.from_school || ""} ${r.to_school || ""}`.toLowerCase().includes(q)) : ctx.moves;
  const shown = all.slice(0, MENU_PORTAL_SHOWN);
  const season = ctx.season;
  const rows = shown.map((r, i) => `
      <button class="m-row m-row--portal" type="button" data-nav${r.player_id ? ` data-to="${menuPlayerPath(r.player_id)}"` : ""}>
        <span class="m-rank">${i + 1}</span>
        <span class="m-pname">${_esc(r.name)}</span>
        <span class="m-pos">${posBadge(r.position_group)}</span>
        <span class="m-pmeta" title="${_esc(r.portal_date ? `Entered the portal ${r.portal_date}` : "")}">${_esc(r.from_school || "—")} → ${_esc(r.to_school || "—")}</span>
        <span class="m-rating">${r.ovr_previous == null ? "—" : ovrPill(r.ovr_previous, { label: "Rating before the move" })}</span>
        <span class="m-rating">${r.ovr_current != null ? ovrPill(r.ovr_current, { label: `Rating, ${season}`, season })
          : r.ovr_live != null ? livePill({ live_rating: r.ovr_live, live_through_week: r.live_through_week, live_games: null }) : "—"}</span>
        <span class="m-rating">${menuPortalNow(r) != null && r.ovr_previous != null ? deltaChip(menuPortalNow(r) - r.ovr_previous) : ""}</span>
      </button>`).join("");
  return {
    rows: rows || `<p class="m-empty">No moves match${q ? ` "${_esc(_menuPortalQuery.trim())}"` : ""}.</p>`,
    count: `${shown.length.toLocaleString()} of ${all.length.toLocaleString()}`,
    foot: `${shown.length.toLocaleString()} of ${all.length.toLocaleString()} moves, best rating first. Before is the rating the season before he moved (blank if he had none); Now is his earned rating at the new school${shown.some(r => r.ovr_live != null)
      ? `, or for a season still being played his rating to date (marked as such), the same number his team's roster shows` : isProjectedSeason(season)
      ? `, which does not exist yet for ${season}: see his team's roster for the projection` : ""}. Entries with no landing school are not listed. Hover a row for the day he entered the portal.`,
  };
}

menuRouter.register("portal", {
  offseason: "portal27",            // v4.45: the portal as it is now
  title: "Transfer Portal",
  crumb: () => "LEAGUE › TRANSFER PORTAL",
  tabs: ctx => ({ items: ["ALL", ...CONFIG.FILTER_POSITIONS].map(p => ({ id: p, label: p })),
                  active: ctx.params[0] || "ALL", go: id => menuRouter.go(`#/portal/${id}`) }),
  async render(ctx) {
    ctx.team = menuMyTeam((await menuTeams(MENU.season)));
    const season = ctx.season = MENU.season;
    if (!CONFIG.TRANSFER_SEASONS.includes(season)) {
      return `<section class="m-panel"><p class="m-empty">No transfer-portal data for ${season}. It covers ${CONFIG.TRANSFER_SEASONS[0]}–${CONFIG.TRANSFER_SEASONS[CONFIG.TRANSFER_SEASONS.length - 1]}; use the season arrows at the top to change it.</p></section>`;
    }
    const pos = ctx.params[0] || "ALL";
    ctx.moves = leagueTransferRows(await fetchLeagueTransfers(season))
      .filter(r => pos === "ALL" || matchesPosition(r.position_group, pos))
      .sort((a, b) => ((menuPortalNow(b) ?? b.ovr_previous ?? -1) - (menuPortalNow(a) ?? a.ovr_previous ?? -1)));
    const view = menuPortalView(ctx);
    return `<section class="m-panel m-list" aria-label="Transfer portal">
        <div class="m-filterbar">
          <input class="m-input" id="m-tq" type="search" placeholder="Search a player or a school" aria-label="Search the transfer portal" autocomplete="off" value="${_esc(_menuPortalQuery)}" data-nav>
          <span class="m-count" id="m-tcount" aria-live="polite">${view.count}</span>
        </div>
        <div class="m-rowhead m-row--portal"><span>#</span><span>PLAYER</span><span>POS</span><span>FROM → TO</span><span>BEFORE</span><span>NOW</span><span>CHANGE</span></div>
        <div id="m-trows">${view.rows}</div>
      </section>
      <p class="m-foot" id="m-tfoot">${view.foot}</p>`;
  },
  mount(stage, ctx) {
    const q = stage.querySelector("#m-tq");
    if (!q) return;
    let timer;
    q.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        _menuPortalQuery = q.value;
        const view = menuPortalView(ctx);
        stage.querySelector("#m-trows").innerHTML = view.rows;
        stage.querySelector("#m-tcount").textContent = view.count;
        stage.querySelector("#m-tfoot").textContent = view.foot;
      }, 120);
    });
    q.addEventListener("keydown", e => { if (e.key === "Enter") q.blur(); });
    ctx.cleanups.push(menuInput.on("back", () => { if (document.activeElement === q) { q.blur(); return true; } return false; }));
  },
  prefer: () => ".m-row--portal",
});

// ── Recruiting ────────────────────────────────────────────────────────────

// v4.46: Recruiting › Portal Results. Each portal class, 2021 on, judged one season later (owner, 2026-12-29: "who panned out and who
// did not, especially based on previous years output or expectations"). A mover's expectation is his rating the season before plus
// the mean change of matched players who stayed (same season, level, position group and 5-point band); his result is his rating at the
// new school minus that. The same residual script 24 averages for the move-type finding: nothing here is fitted for this page. The
// players who left no rating at the new school are listed too, because that is where the misses hide.
const MENU_RESULT_VIEWS = [["beat", "Beat expectations"], ["short", "Fell short"], ["lost", "No rating after"]];
menuRouter.register("portal-results", {
  title: "Portal Results",
  crumb: () => "RECRUITING › PORTAL RESULTS",
  tabs: ctx => ({ items: ["ALL", "G5→P4", "P4→P4", "P4→G5", "G5→G5"].map(m => ({ id: m, label: m === "ALL" ? "All moves" : m })),
                  active: ctx.move || "ALL", go: id => menuRouter.go(`#/portal-results/${ctx.view || "beat"}/${encodeURIComponent(id)}`) }),
  async render(ctx) {
    const [R, d] = [await fetchPortalOutcomes(), await menuTeams(MENU.season)];
    ctx.d = d; ctx.team = menuMyTeam(d);
    ctx.view = MENU_RESULT_VIEWS.some(v => v[0] === ctx.params[0]) ? ctx.params[0] : "beat";
    ctx.move = ["G5→P4", "P4→P4", "P4→G5", "G5→G5"].includes(decodeURIComponent(ctx.params[1] || "")) ? decodeURIComponent(ctx.params[1]) : "ALL";
    if (!R) return `<section class="m-panel"><p class="m-empty">The portal results file is not on disk (pipeline script 24 writes it).</p></section>`;
    const years = Object.keys(R.years).map(Number);
    const Y = R.years[String(MENU.season)];
    if (!Y) return `<section class="m-panel"><p class="m-empty">Portal classes are judged from ${Math.min(...years)} to ${Math.max(...years)}: a class needs a full season
      at the new school before it can be judged${MENU.season > Math.max(...years) ? `, so ${MENU.season}'s waits for its season to finish` : ""}. Step the season to one of those years.</p></section>`;
    const keep = r => ctx.move === "ALL" || r[5] === ctx.move;
    const team = id => menuTeamById(d, id);
    const side = id => { const t = team(id); return t ? `${teamMark(t, "m-row-mark")}<span>${_esc(t.school)}</span>` : `<span class="m-note">#${id}</span>`; };
    const sign = v => (v == null ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(1)}`);
    const scored = Y.scored.filter(keep), lost = Y.lost.filter(keep);
    const list = ctx.view === "short" ? [...scored].reverse() : ctx.view === "lost" ? lost : scored;
    const rows = list.slice(0, 100).map((r, i) => {
      if (ctx.view === "lost") {
        const [pid, name, group, from, to, move, before] = r;
        return `<button class="m-row m-row--presult" type="button" data-nav data-to="${menuPlayerPath(pid, from)}"><span class="m-rank">${i + 1}</span>
          <span class="m-pname">${_esc(name || "?")}</span><span class="m-pos">${posBadge(group)}</span><span class="m-pool-move">${side(from)}<i>→</i>${side(to)}</span>
          <span class="m-num">${before.toFixed(0)}</span><span class="m-num">—</span><span class="m-num">—</span><span class="m-num">no rating</span></button>`;
      }
      const [pid, name, group, from, to, move, before, after, expected, residual] = r;
      return `<button class="m-row m-row--presult" type="button" data-nav data-to="${menuPlayerPath(pid, to)}"><span class="m-rank">${i + 1}</span>
        <span class="m-pname">${_esc(name || "?")}</span><span class="m-pos">${posBadge(group)}</span><span class="m-pool-move">${side(from)}<i>→</i>${side(to)}</span>
        <span class="m-num">${before.toFixed(0)}</span><span class="m-num" title="His rating before plus the mean change of matched players who stayed">${expected.toFixed(0)}</span>
        <span class="m-num">${after.toFixed(0)}</span><span class="m-num m-resid ${residual >= 0 ? "is-up" : "is-down"}">${sign(residual)}</span></button>`;
    }).join("");
    const chip = ([id, label]) => `<button class="m-chip${id === ctx.view ? " is-view" : ""}" type="button" data-nav data-to="#/portal-results/${id}/${encodeURIComponent(ctx.move)}"${id === ctx.view ? ' aria-current="true"' : ""}>${label}</button>`;
    const mean = scored.length ? scored.reduce((a, r) => a + r[9], 0) / scored.length : null;
    return `<div class="m-facts m-viewbar"><span><b>${scored.length}</b> movers judged</span><span><b>${lost.length}</b> left no rating at the new school</span>
        ${mean != null ? `<span>mean result ${sign(mean)}</span>` : ""}<span class="m-note">${MENU.season} portal class, judged on ${MENU.season} ratings</span></div>
      <div class="m-facts m-viewbar" role="group" aria-label="View">${MENU_RESULT_VIEWS.map(chip).join("")}</div>
      <section class="m-panel m-list" aria-label="Portal results">
        <div class="m-rowhead m-row--presult"><span>#</span><span>PLAYER</span><span>POS</span><span>FROM → TO</span><span title="Rating the season before the move">BEFORE</span>
          <span title="Before, plus the mean change of matched players who stayed">EXPECTED</span><span title="Rating at the new school">AFTER</span><span title="After minus expected">RESULT</span></div>
        ${rows || '<p class="m-empty">No mover in this view.</p>'}</section>
      <p class="m-foot"><b>Expected</b> is a mover's rating the season before plus how much players who stayed changed: same season, same level (power or
        not), same position group, same ${R.band}-point rating band. <b>Result</b> is his rating at the new school minus that. One player's result is
        mostly noise: results spread with a standard deviation of ${R.residual_sd} points, so a +${Math.round(R.residual_sd)} is a one-in-six season, not a
        verdict. ${R.checks ? `Expected misses a mover by ${R.checks.mae_expected} points on average, against ${R.checks.mae_carry_forward} for carrying his old
        rating forward. And a big result partly reverses: the ${R.checks.beat_12.n} who beat expectations by 12 or more went on to change ${R.checks.beat_12.next > 0 ? "+" : ""}${R.checks.beat_12.next}
        against stayers the next season, the ${R.checks.short_12.n} who fell 12 or more short ${R.checks.short_12.next > 0 ? "+" : ""}${R.checks.short_12.next}. Only players with a rating on both sides are judged;` : "Only players with a rating on both sides are judged;"} <b>No rating after</b> lists the ${lost.length} who did not earn one at the new school
        (did not play or barely played), which is where most misses are. The first 100 of each view are shown.</p>`;
  },
  prefer: () => "button.m-row--presult",
});

menuRouter.register("recruiting", {
  offseason: "class27",             // v4.45: the incoming class as it stands
  title: "Recruiting",
  crumb: () => "LEAGUE › RECRUITING",
  tabs: ctx => ({ items: [{ id: "classes", label: "Class rankings" }, { id: "prospects", label: "Prospect board" }],
                  active: ctx.params[0] || "classes", go: id => menuRouter.go(`#/recruiting/${id}`) }),
  async render(ctx) {
    ctx.team = menuMyTeam(await menuTeams(MENU.season));
    const year = MENU.season, view = ctx.params[0] || "classes";
    const c = await fetchRecruiting(year);
    if (!c) {
      const ys = CONFIG.RECRUITING_SEASONS;
      return `<section class="m-panel"><p class="m-empty">No recruiting class on file for ${year}. Classes ${ys[0]}–${ys[ys.length - 1]} are available; use the season arrows at the top to change the year. The class after the latest season is not in the data.</p></section>`;
    }
    const note = `<p class="m-foot">Only recruits matched to a player record are listed (${c.matched_recruits.toLocaleString()} for ${year}); the rest are absent, not zero.
      <b>Class rank</b> is the average composite of a team's best ${c.top_n} recruits; a team with fewer than ${c.top_n} matched commits is unranked.
      It is a summary of the data we hold, not a published recruiting ranking.</p>`;
    if (view === "prospects") {
      const rows = c.prospects.slice(0, 150).map(p => `
        <button class="m-row m-row--prospect" type="button" data-nav${p.player_id ? ` data-to="${menuPlayerPath(p.player_id)}"` : ""}>
          <span class="m-rank">${p.national_rank ?? "—"}</span>
          <span class="m-pname">${_esc(p.name)}</span>
          <span class="m-pos">${p.position ? posBadge(p.position) : "—"}</span>
          <span class="m-num">${p.stars ? "★".repeat(p.stars) : "—"}</span>
          <span class="m-num">${p.composite == null ? "—" : p.composite.toFixed(4)}</span>
          <span class="m-pmeta">${_esc(p.state || "—")}</span>
          <span class="m-pmeta">${_esc(p.team || "Uncommitted")}</span>
        </button>`).join("");
      return `<section class="m-panel m-list" aria-label="Prospect board">
          <div class="m-rowhead m-row--prospect"><span>NAT</span><span>PLAYER</span><span>POS</span><span>STARS</span><span>COMP</span><span>ST</span><span>COMMITTED TO</span></div>
          ${rows}
        </section>${note}`;
    }
    const ranked = c.teams.filter(t => t.class_rank != null);
    const mine = c.teams.find(t => t.team_id === MENU.teamId);
    const row = t => `
      <button class="m-row m-row--class${t.team_id === MENU.teamId ? " is-mine" : ""}" type="button" data-nav data-to="${menuTeamPath(t.team_id, "recruiting")}">
        <span class="m-rank">${t.class_rank ?? "—"}</span>
        <span class="m-pname">${_esc(t.team || "—")}</span>
        <span class="m-num">${t.commits}</span>
        <span class="m-num">${t.five_stars}/${t.four_stars}</span>
        <span class="m-num">${t.avg_composite == null ? "—" : t.avg_composite.toFixed(4)}</span>
        <span class="m-num">${t.top_avg == null ? "—" : t.top_avg.toFixed(4)}</span>
      </button>`;
    const mineRow = mine && (mine.class_rank == null || mine.class_rank > 25)
      ? `<div class="m-gap">· · ·</div>${row(mine)}` : "";
    return `<section class="m-panel m-list" aria-label="Class rankings">
        <div class="m-rowhead m-row--class"><span>#</span><span>TEAM</span><span>COMMITS</span><span>5★/4★</span><span>AVG</span><span>TOP ${c.top_n}</span></div>
        ${ranked.slice(0, 25).map(row).join("")}${mineRow}
      </section>${note}`;
  },
});

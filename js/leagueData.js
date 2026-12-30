// leagueData.js — the league rules both the League page and the menu app read.
//
// Pure functions and constants over data the loader already fetched: how a standings
// row is built from schedule results, how a season's transfer files become one row per
// move, and the order a depth chart lists players in. They live here, once, so the
// two front-ends cannot drift apart: a record or a depth order must be the same
// wherever it is drawn.
//
// Must never contain: a fetch, DOM access, or markup.
//
// Load order: config.js → dataLoader.js → ui.js, then this file, before leaguePage.js,
// teamsPage.js or the menu.

// Copies the league and title marks (script 12, v4.30.1) onto each schedule game: is_league (the game counts in the league
// standings) and is_title (a conference championship). Since v4.47 they come from game_marks_{season}.json, { team: [[opp_id,
// week, post, league, title]] }, the flagged rows of power_games_{season}.json written beside it, instead of the whole file.
// Power games carry no game id, so a game is matched on opponent, week and postseason. A team absent from the marks (no power
// games: non-FBS, or a season before 2016) is left unmarked and keeps the derived rule; a team listed with [] is marked, all false.
function markScheduleGames(schedules, marks) {
  for (const [tid, games] of Object.entries(schedules || {})) {
    const pg = (marks || {})[tid];
    if (!pg) continue;
    const key = (opp, week, post) => `${opp}|${week}|${post ? 1 : 0}`;
    const byKey = new Map(pg.map(([opp, week, post, conf, title]) => [key(opp, week, post), { conf, title }]));
    for (const g of games) {
      const oppId = String(g.home_team_id) === String(tid) ? g.away_team_id : g.home_team_id;
      const m = byKey.get(key(oppId, g.week, g.season_type === "postseason"));
      g.is_league = !!(m && m.conf);
      g.is_title = !!(m && m.title);
    }
  }
}

// Builds one standings row per team from its schedule. A game counts once it has
// a result and is not postseason. It is a CONFERENCE game when markScheduleGames marked
// it a league game; an unmarked game (no power games for the team) is one when the opponent
// is an FBS team in the same conference that season. That derived rule counted conference
// championships and second meetings such as Boise State at Colorado State in 2026 week 13
// (v4.33.1). Independents get no conference record.
// Returns { team, w, l, cw, cl, pf, pa, pw, pl } keyed by team id. w and l are the REGULAR
// season (what a conference standing is); pw and pl are the postseason (bowls and the
// playoff), kept apart so a record can be shown both ways and never mixed up.
function computeStandings(schedules, teams) {
  const byId = {};
  for (const t of teams) byId[t.id] = t;
  const out = {};
  for (const [tid, games] of Object.entries(schedules || {})) {
    const team = byId[tid];
    if (!team) continue;
    const r = out[tid] = { team, w: 0, l: 0, cw: 0, cl: 0, pf: 0, pa: 0, pw: 0, pl: 0 };
    for (const g of games) {
      if (g.season_type === "postseason" && (g.result === "W" || g.result === "L")) {
        r.pw += g.result === "W" ? 1 : 0;  r.pl += g.result === "W" ? 0 : 1;
      }
      if (g.season_type === "postseason" || (g.result !== "W" && g.result !== "L")) continue;
      const win = g.result === "W";
      r.w += win ? 1 : 0;  r.l += win ? 0 : 1;
      r.pf += g.team_score || 0;  r.pa += g.opp_score || 0;
      const oppId = String(g.home_team_id) === String(tid) ? g.away_team_id : g.home_team_id;
      const opp = byId[oppId];
      const league = g.is_league !== undefined ? g.is_league
        : !!(g.opp_is_fbs && opp && opp.conference && opp.conference === team.conference);
      if (league && team.conference !== "FBS Independents") {
        r.cw += win ? 1 : 0;  r.cl += win ? 0 : 1;
      }
    }
  }
  return out;
}

// Win percentage, 0 for a team with no games, so sorting never sees a NaN.
function _winPct(w, l) { return w + l ? w / (w + l) : 0; }

// A standing's record as text. v4.46 (owner, 2026-12-29: "post season games should be added to the teams overall record"): the
// overall record, every game counted, bowls and the playoff included ("13-1"). The split is recordTitle's. A dash for no standing.
function recordText(st) {
  if (!st) return "—";
  return `${st.w + st.pw}-${st.l + st.pl}`;
}

// The record's parts, for a tooltip: "12-0 regular season, 1-1 postseason", or the regular season alone when there was no
// postseason game.
function recordTitle(st) {
  if (!st) return "";
  return `${st.w}-${st.l} regular season${st.pw + st.pl ? `, ${st.pw}-${st.pl} postseason` : ""}`;
}

// Flattens a season's per-team transfer lists to one row per transfer. Every
// move appears once as "in" for its destination and once as "out" for its origin,
// so keeping only "in" counts each exactly once. Players leaving for no listed
// school (to_school null) appear on the out side only and are dropped here.
function leagueTransferRows(byTeam) {
  const rows = [];
  for (const list of Object.values(byTeam || {})) {
    for (const t of list) if (t.direction === "in") rows.push(t);
  }
  return rows;
}

// Slots shown per position group, in the order a game-day depth chart lists
// them: the starters plus the first reserves. A count, not a roster rule.
const DEPTH_SLOTS = {
  Offense:        [["QB", 3], ["RB", 4], ["WR", 7], ["TE", 4], ["OL", 10]],
  Defense:        [["EDGE", 4], ["DL", 6], ["LB", 6], ["CB", 7], ["S", 6], ["DB", 6]],
  "Special teams": [["K", 2], ["P", 2]],
};

// The menu's depth chart, which goes deeper than the classic one above: three defensive groups, ten deep, each taking
// every player whose position group is listed ([label, how many, position groups in it]). A tag beside each name keeps his
// own position (DE, DT, CB, FS ...), so a defensive line is one list and a secondary is one list. Offense and special
// teams are as in DEPTH_SLOTS (a group with no third entry holds just itself).
const DEPTH_SLOTS_MENU = {
  ...DEPTH_SLOTS,
  Defense: [["DL", 10, ["DL", "EDGE"]], ["LB", 10, ["LB"]], ["DB", 10, ["CB", "S", "DB"]]],
};

// The players of a depth group in depth order: everyone whose position group is one of its members.
function depthGroupPlayers(players, [label, , members]) {
  const set = new Set(members || [label]);
  return players.filter(p => set.has(p.position_group || p.position)).sort(_depthOrder);
}

// The order players are listed in within a group. Rated players go by rating;
// a position we do not rate (OL) goes by recruiting grade, which is all there is,
// and the group says so. Unrated players always come last.
function _depthOrder(a, b) {
  // A season in progress orders by what has been earned so far (live_rating), then the
  // projection, then last season: a starter is whoever is playing best now.
  const la = a.live_rating, lb = b.live_rating;
  if (la != null || lb != null) return (lb ?? -1) - (la ?? -1);
  const ra = a.overall_rating, rb = b.overall_rating;
  if (ra != null || rb != null) return (rb ?? -1) - (ra ?? -1);
  if (a.rating_prev != null || b.rating_prev != null) return (b.rating_prev ?? -1) - (a.rating_prev ?? -1);
  return (b.stars || 0) - (a.stars || 0) || (b.composite_score || 0) - (a.composite_score || 0);
}

// The order a conference's standings are listed in: conference record, then overall
// record, then team rating. One comparator, so the League page and the menu agree.
function standingsOrder(a, b) {
  return _winPct(b.cw, b.cl) - _winPct(a.cw, a.cl) || _winPct(b.w, b.l) - _winPct(a.w, a.l)
    || (b.team.overall_rating || 0) - (a.team.overall_rating || 0);
}
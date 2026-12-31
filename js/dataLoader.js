// Static JSON data loader — all data served from pre-built JSON files in data/.
// GitHub Pages serves these files directly; no backend or Supabase client required.

const _cache = {};
const _inflight = {};
const _failures = {};
const LOAD_TRIES = 3;
const LOAD_BACKOFF_MS = 400;

// The only fetch in the app. Loads data/<file> once and caches the parsed JSON in memory for
// the life of the page — every later call, including theme repaints, is served from the cache,
// and two callers asking for the same file at once share one request. Callers test for null.
//
// Null means one of two different things, and the loader keeps them apart:
//   - the file does not exist (HTTP 404): that is an answer, so it is cached;
//   - the load FAILED (network error, server error, truncated or invalid JSON): it is retried
//     (LOAD_TRIES attempts, growing pauses), recorded in _failures so a screen can say so
//     (dataFailures), and NOT cached, so the next call tries again instead of showing an empty
//     page for the rest of the visit.
async function _load(file) {
  if (_cache[file] !== undefined) return _cache[file];
  if (!_inflight[file]) _inflight[file] = _fetchJson(file).finally(() => { delete _inflight[file]; });
  return _inflight[file];
}

// One file, up to LOAD_TRIES attempts. Resolves to the parsed JSON, or null (see _load).
async function _fetchJson(file) {
  let why = "";
  for (let attempt = 0; attempt < LOAD_TRIES; attempt++) {
    if (attempt) await new Promise(r => setTimeout(r, LOAD_BACKOFF_MS * attempt * attempt));
    try {
      // v4.64: menu.html may have started this request already (CFB_EARLY); used once, on the first try only.
      const early = attempt === 0 && typeof CFB_EARLY !== "undefined" ? CFB_EARLY[file] : null;
      if (early) delete CFB_EARLY[file];
      const res = await (early || fetch(CONFIG.DATA_BASE + file));
      if (res.status === 404) { delete _failures[file]; return (_cache[file] = null); }
      if (!res.ok) { why = `HTTP ${res.status}`; continue; }
      const data = await res.json();
      delete _failures[file];
      return (_cache[file] = data);
    } catch (e) {
      why = e && e.message ? e.message : String(e);
    }
  }
  _failures[file] = { file, message: why, at: Date.now() };
  return null;
}

// The files whose most recent load failed, as [{ file, message, at }], optionally only those that
// failed at or after `since` (a Date.now() value). A missing file is not a failure.
function dataFailures(since = 0) {
  return Object.values(_failures).filter(f => f.at >= since);
}

// Whether the last load of one data file failed (as opposed to the file being absent).
function dataFailed(file) {
  return Boolean(_failures[file]);
}

// ---------------------------------------------------------------------------
// Projections (Engine D)
//
// trajectory.json is {_meta, predictions}: _meta carries the model's own
// accuracy (naive_mae vs model_mae, interval coverage) so the UI can state the
// error rather than imply precision it doesn't have.
//
// The per-player explanation, drivers and comparables live in a SEPARATE file
// (~5.5 MB) fetched only when the modal opens. The list file stays under 2 MB
// so the home page isn't paying for prose nobody is reading yet.
// ---------------------------------------------------------------------------
async function fetchTrajectory() {
  const d = await _load("trajectory.json");
  if (!d) return { meta: {}, rows: [] };
  // Tolerates the pre-v3.2 bare-array shape.
  if (Array.isArray(d)) return { meta: {}, rows: d };
  return { meta: d._meta || {}, rows: d.predictions || [] };
}

// v4.47: the rows This Week's storylines choose from (pipeline script 29): { trajectory: { meta, rows }, roi: [row],
// team_performance: { season: row } }, cut from trajectory.json, recruiting_roi.json and team_performance.json, which the page used
// to read whole (5.5 MB) for one row each. 173 KB. Same shapes as the full files' rows, so a story's own filter still applies.
async function fetchStorySources() {
  return (await _load("story_sources.json")) || { trajectory: { meta: {}, rows: [] }, roi: [], team_performance: {} };
}

// v4.63: the file under {folder}/ that holds one player's rows, NN = key % CONFIG.PLAYER_SHARDS (utils.store.write_app_player_shards
// writes them beside each full file). A card reads one of these instead of the league-wide file: 640 KB gzipped before it drew.
function playerShardFile(folder, key) {
  return `${folder}/${String(Number(key) % CONFIG.PLAYER_SHARDS).padStart(2, "0")}.json`;
}

// One player's projection and the model's accuracy, { meta, row }: row is null when he has none; null when the file failed to load.
async function fetchTrajectoryFor(playerId) {
  const d = await _load(playerShardFile("trajectory_by_player", playerId));
  if (!d) return null;
  return { meta: d._meta || {}, row: (d.players || {})[String(playerId)] || null };
}

// One player-season's projection reasoning: {explanation, drivers, comparables, edge_pct_path}, or null.
async function fetchTrajectoryDetail(playerSeasonId) {
  const d = await _load(playerShardFile("trajectory_detail_by_ps", playerSeasonId));
  return d ? (d.players || {})[String(playerSeasonId)] || null : null;
}

// The cross-era comparable players of one season, { player_season_id: [{ id, ps_id, name, season, team, ovr, similarity }] }
// (script 12), or {} for a season with none. A season not yet played has no production to match, so it is not asked for.
async function fetchSimilarPlayers(season) {
  if (isProjectedSeason(season)) return {};
  return (await _load(`similar_players_${season}.json`)) || {};
}

// teams.json as { id: team }, for a finding that names teams by id.
async function fetchTeamsById() {
  const map = {};
  for (const t of (await _load("teams.json")) || []) map[t.id] = t;
  return map;
}

// Every team's season-by-season history at once, { team_id: [{ season, wins, losses, conference, overall_rating, ... }] }, or {}.
async function fetchTeamHistories() {
  return (await _load("team_history.json")) || {};
}

// Script 13's team performance rows (SP+ against what recruiting talent predicts), or [].
async function fetchTeamPerformance() {
  return (await _load("team_performance.json")) || [];
}

// The API survey the Methods reader's availability table is drawn from (explore_api.py): { endpoints, verified_absent }, or null.
async function fetchApiAvailability() {
  return _load("api_availability.json");
}

// Script 14's recruiting-class return on investment rows, or [].
async function fetchRecruitingRoi() {
  return (await _load("recruiting_roi.json")) || [];
}

// ---------------------------------------------------------------------------
// Teams
// ---------------------------------------------------------------------------
// v4.44 (hub plan phase 4): the team ratings are one file per season, team_ratings/{season}.json (0.1-0.2 MB), where every
// screen used to fetch every season's rows (team_ratings.json, 3.5 MB) to use one season's.
async function fetchTeams(season = CONFIG.CURRENT_SEASON) {
  const [teams, teamRatings, conferences] = await Promise.all([
    _load("teams.json"),
    _load(`team_ratings/${season}.json`),
    _load("conferences.json"),     // v4.47: { season: { team_id: conference } }, 42 KB, where team_history.json is 0.42 MB
  ]);
  if (!teams) return [];

  // teams.json carries only the CURRENT conference, so viewing an older season
  // would label every team with its 2025 home — Texas in the SEC in 2013, a
  // 12-team Pac-12 that no longer exists. conferences.json (written beside team_history.json) has the per-season value.
  const confBySeason = (conferences && conferences[String(season)]) || {};

  const teamRatingsMap = {};
  if (teamRatings) {
    const rows = Array.isArray(teamRatings) ? teamRatings : Object.values(teamRatings);
    for (const teamRating of rows) {
      if (!season || teamRating.season == season) {
        const subRatings = typeof teamRating.sub_ratings === "string"
          ? JSON.parse(teamRating.sub_ratings)
          : (teamRating.sub_ratings || {});
        teamRatingsMap[teamRating.team_id] = { sp: teamRating.sp_overall, recruit: teamRating.recruiting_score, live: teamRating.live_overall_rating, liveWeek: teamRating.live_through_week, ratingPart: teamRating.rating_part, resultsGames: teamRating.results_games, power: teamRating.power_rating, livePower: teamRating.live_power_rating, earned: teamRating.earned_rating, earnedPre: teamRating.earned_pre, earnedTier: teamRating.earned_tier, results: teamRating.results_rating, ovr: teamRating.overall_rating, off: teamRating.offense_rating, def: teamRating.defense_rating, sub: subRatings };
      }
    }
  }

  // A team colour is used as a CSS value (--m-team, banners, monograms). The harvest wrote "#null" for a team the
  // API gave no colour (Idaho), which is invalid CSS; anything that is not a hex colour is no colour (null), and
  // every screen already falls back to its neutral token for that.
  const hexOrNull = c => (/^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(c || "") ? c : null);

  return teams.map(t => {
    const teamRating = teamRatingsMap[t.id] || {};
    return {
      ...t,
      color:          hexOrNull(t.color),
      alt_color:      hexOrNull(t.alt_color),
      conference:     confBySeason[String(t.id)] || t.conference,
      overall_rating: teamRating.ovr || null,
      live_overall_rating: teamRating.live ?? null,   // earned so far, in a season being played
      live_through_week:   teamRating.liveWeek ?? null,
      sp_overall:          teamRating.sp ?? null,          // the SP+ margin, a reference column only (never an input to a rating's shape)
      recruiting_score:    teamRating.recruit ?? null,
      power_rating:        teamRating.power ?? null,       // ranks teams: quality plus results, points per game above average
      live_power_rating:   teamRating.livePower ?? null,
      earned_rating:       teamRating.earned ?? null,      // the earned order: wins and losses first, against the opponents played (null without results)
      earned_pre:          teamRating.earnedPre ?? null,   // the same before the bowls and the playoff: what the playoff picture seeds by
      earned_tier:         teamRating.earnedTier ?? null,  // the power-conference gap inside earned_rating
      results_rating:      teamRating.results ?? null,
      rating_part:         teamRating.ratingPart ?? null,
      results_games:       teamRating.resultsGames ?? null,
      offense_rating: teamRating.off || null,
      defense_rating: teamRating.def || null,
      sub_ratings:    teamRating.sub || {},
      avg_rating:     teamRating.ovr || null,
      player_count:   0,
    };
  });
}

// ---------------------------------------------------------------------------
// Team roster
// ---------------------------------------------------------------------------
// v4.44 (hub plan phase 4): one file per team, rosters/{season}/{team_id}.json (about 80 KB), where a team page used to fetch
// the league's (rosters_{season}.json, 11.1 MB for 2026) to draw one team. [] for a team or season with no file.
function rosterFile(teamId, season = CONFIG.CURRENT_SEASON) {
  return `rosters/${season}/${teamId}.json`;
}
async function fetchTeamRoster(teamId, season = CONFIG.CURRENT_SEASON) {
  if (teamId == null) return [];
  return (await _load(rosterFile(teamId, season))) || [];
}

// v4.56: one team's next-season projections (pipeline script 28, from script 15): { player_id: [predicted, low, high, from_rating,
// label, confidence] } for the players on its current roster that are projected. {} when the file is absent.
async function fetchTeamProjections(teamId, cycle = CONFIG.CURRENT_SEASON + 1) {
  if (teamId == null) return {};
  return (await _load(`projections_${cycle}/${teamId}.json`)) || {};
}

// ---------------------------------------------------------------------------
// Team schedule
// ---------------------------------------------------------------------------
async function fetchTeamSchedule(teamId, season = CONFIG.CURRENT_SEASON) {
  const schedules = await fetchSeasonSchedules(season);      // v4.49: the same decoded object every screen shares
  return schedules[String(teamId)] || [];
}

// v4.47: the league and title marks for a season's games (script 12, beside power_games_{season}.json): { team_id: [[opp_id,
// week, post, league, title]] }, 17 KB where the power games are 0.35 MB. {} for a season with no power games, without a request.
async function fetchGameMarks(season) {
  if (!CONFIG.POWER_GAME_SEASONS.includes(Number(season))) return {};
  return (await _load(`game_marks_${season}.json`)) || {};
}

// The games behind every team's power rating for a season: { team_id: [{ week, opp, home, score,
// opp_score, margin, value, expected, over }] }, or {} for a season with no file, without a request.
async function fetchPowerGames(season) {
  if (!CONFIG.POWER_GAME_SEASONS.includes(Number(season))) return {};
  return (await _load(`power_games_${season}.json`)) || {};
}

// v4.61: one team's power games (script 12 writes power_games/{season}/{team_id}.json beside the season file): a list, [] for a team
// with none. Rankings' side panel read every team's (0.35 MB for 2026) to show one.
async function fetchTeamPowerGames(teamId, season) {
  if (!CONFIG.POWER_GAME_SEASONS.includes(Number(season))) return [];
  return (await _load(`power_games/${season}/${teamId}.json`)) || [];
}

// One recruiting class: { year, prospects: [...], teams: [...] } from script 18, or
// null for a class year with no file (CONFIG.RECRUITING_SEASONS), without a request.
async function fetchRecruiting(year) {
  if (!CONFIG.RECRUITING_SEASONS.includes(Number(year))) return null;
  return _load(`recruiting_${year}.json`);
}

// The season-in-progress file written by script 17: teams and players rated on the
// games played so far, beside their preseason projections. null for a season with
// no live file (CONFIG.LIVE_SEASONS), without a request.
// v4.44 (hub plan phase 4): without its player list (0.1 MB), which every screen fetched for the teams (1.8 MB with it); the
// players are fetchLivePlayers'.
async function fetchLive(season = CONFIG.CURRENT_SEASON) {
  if (!CONFIG.LIVE_SEASONS.includes(Number(season))) return null;
  return _load(`live_${season}.json`);
}

// v4.63: one player's row of the live file, as a one-row list in its shape ([] when he has none or the season has no live file).
async function fetchLivePlayersOf(season, playerId) {
  if (!CONFIG.LIVE_SEASONS.includes(Number(season))) return [];
  const d = await _load(playerShardFile(`live_players/${season}`, playerId));
  const row = d ? (d.players || {})[String(playerId)] : null;
  return row ? [row] : [];
}

// The players of the season-in-progress file (live_players_{season}.json): [{ player_id, name, team, team_id,
// position_group, overall_rating, ... }], or [] for a season with no live file.
async function fetchLivePlayers(season = CONFIG.CURRENT_SEASON) {
  if (!CONFIG.LIVE_SEASONS.includes(Number(season))) return [];
  return ((await _load(`live_players_${season}.json`)) || {}).players || [];
}

// The week-by-week files written by script 17b for a season being played: weekly_teams_{season}.json
// ({ weeks, teams: { team_id: { school, weeks: [...] } } }) and weekly_players_{season}.json
// ({ weeks, fields, players: { player_id: [[week, rating, games, basis, game_id, grade], ...] } }).
// null for a season with no file (CONFIG.WEEKLY_SEASONS), without a request.
async function fetchWeeklyTeams(season = CONFIG.CURRENT_SEASON) {
  if (!CONFIG.WEEKLY_SEASONS.includes(Number(season))) return null;
  return _load(`weekly_teams_${season}.json`);
}

// v4.61: the seven fields of the weekly file Rankings ranks by (weekly_ranks_{season}.json, written beside it by the same call, 64 KB
// where the full file is 0.73 MB for 2026), returned in the full file's shape { season, weeks, teams: { id: { weeks: [{...}] } } } so
// menuRankSnapshot reads either. null for a season with no weekly file.
async function fetchWeeklyRanks(season = CONFIG.CURRENT_SEASON) {
  if (!CONFIG.WEEKLY_SEASONS.includes(Number(season))) return null;
  const doc = await _load(`weekly_ranks_${season}.json`);
  if (!doc) return null;
  const teams = {};
  for (const [tid, rows] of Object.entries(doc.teams || {})) {
    teams[tid] = { weeks: rows.map(r => Object.fromEntries(doc.fields.map((f, i) => [f, r[i]]))) };
  }
  return { season: doc.season, weeks: doc.weeks, generated_at: doc.generated_at, teams };
}

// v4.48: one team's weeks (scripts 17b and refresh_earned write weekly_teams/{season}/{team_id}.json beside the season file):
// { season, weeks, generated_at, n_teams, team: { school, weeks } }, about 5 KB, where the season file is 0.73 MB for 2026. null when
// the team has no file (no rating after any week) or the season has none, so the caller says which.
async function fetchWeeklyTeam(teamId, season) {
  if (!CONFIG.WEEKLY_SEASONS.includes(Number(season))) return null;
  return _load(`weekly_teams/${season}/${teamId}.json`);
}
// v4.63: one player's weeks in the weekly file's shape ({ season, weeks, fields, players: { id: rows } }, his rows only), or null.
async function fetchWeeklyPlayersOf(season, playerId) {
  if (!CONFIG.WEEKLY_SEASONS.includes(Number(season))) return null;
  return _load(playerShardFile(`weekly_players/${season}`, playerId));
}
async function fetchWeeklyPlayers(season = CONFIG.CURRENT_SEASON) {
  if (!CONFIG.WEEKLY_SEASONS.includes(Number(season))) return null;
  return _load(`weekly_players_${season}.json`);
}

// Strength of conference for a season (script 27): { weeks: [{ week, label, conferences: [...] }], current, backtest, games_fields, games }.
// null for a season with no file (CONFIG.CONFERENCE_SEASONS), without a request.
async function fetchConferenceStrength(season = CONFIG.CURRENT_SEASON) {
  if (!CONFIG.CONFERENCE_SEASONS.includes(Number(season))) return null;
  return _load(`conference_strength_${season}.json`);
}

// v4.57: every season's final conference order, for the year-by-year view (script 27 rebuilds it from the season files):
// { seasons, fields, lineage, conferences: { row name: [[season, rank, strength, p10, p90, rating, teams, name that season], ...] } }.
async function fetchConferenceHistory() {
  return _load("conference_history.json");
}

// The offseason file for a cycle (script 28, v4.38): the transfer portal pool linked to the previous season's rosters, the high
// school class, and per-team counts: { cycle, portal, return_rates, pool, class, teams }. null when the cycle has no file.
async function fetchOffseason(cycle = CONFIG.CURRENT_SEASON + 1) {
  return _load(`offseason_${cycle}.json`);
}

// v4.52: pipeline script 30's reading of each linked entrant: { meta (the model, its out-of-sample test, its misses),
// players: { player_id: [P(Power), P(Group of Five), P(no FBS school), driver] } }. null when the file is absent (the model failed its gate).
async function fetchPortalDemand(cycle = CONFIG.CURRENT_SEASON + 1) {
  return _load(`portal_demand_${cycle}.json`);
}

// v4.54: pipeline script 31's pay reference, the College Sports Commission's football percentiles by position and level (A4, G5,
// FCS) for revenue-share payments and cleared NIL deals: { _meta, revenue_share, nil_go }. Anonymised cohorts, never a player's price.
async function fetchNilReference() {
  return _load("nil_reference.json");
}

// v4.47: the same file's counts without the pool and the class lists (script 28 writes it beside): { cycle, generated_at, portal,
// class: { committed_fbs }, teams }. 18 KB, for the landing page, which read the 1.2 MB file for two counts and a team's line.
async function fetchOffseasonHead(cycle = CONFIG.CURRENT_SEASON + 1) {
  return _load(`offseason_${cycle}_head.json`);
}

// v4.46: the harvested tables no screen showed (pipeline script 29). A season's polls (AP, Coaches, the committee), per-team marks
// (expected wins, the head coach, returning production, results against the spread, poll ranks) and per-game cells (the betting
// line, the weather): { season, polls, teams, games }. null for a season with no file.
async function fetchTeamExtras(season) {
  if (season < CONFIG.FIRST_SEASON || season > CONFIG.CURRENT_SEASON) return null;
  return _load(`team_extras/${season}.json`);
}

// One line per team-season of the marks a History page draws: { fields, teams: { team_id: { season: [ap_final, cfp_final, coach,
// coach_season_n, expected_wins] } } } (script 29, v4.46).
async function fetchTeamMarksByTeam() {
  return _load("team_extras/by_team.json");
}

// v4.46: a season's league map by home state (script 29, from the roster files): { season, states: { ST: { players, rated, mean,
// elite, blue, top } }, teams_by_state, unknown }.
async function fetchMap(season) {
  if (season < CONFIG.FIRST_SEASON || season > CONFIG.CURRENT_SEASON) return null;
  return _load(`maps/${season}.json`);
}

// v4.46: every scored portal move, 2021 on, and every mover with no rating after (pipeline script 24): { generated, band, residual_sd,
// years: { year: { scored: [[pid, name, group, from, to, move, before, after, expected, residual, y2_residual]], lost: [[pid, name,
// group, from, to, move, before]] } } }.
async function fetchPortalOutcomes() {
  return _load("portal_outcomes.json");
}

// The NFL draft, 2008 on: { players: { player_id: [year, round, pick, overall, nfl_team, position] }, teams: { team_id: [[year, round,
// overall, name, player_id|null, position]] }, linked, picks }. One file for every screen that names a pick.
async function fetchDraft() {
  return _load("draft.json");
}

// v4.63: one player's pick [year, round, pick, overall, nfl_team, position], or null.
async function fetchDraftPick(playerId) {
  const d = await _load(playerShardFile("draft_players", playerId));
  return d ? (d.players || {})[String(playerId)] || null : null;
}

// A season's WEPA and success rates per player, 2014-2025: { player_id: { wepa: { kind: [wepa, plays] }, success: { kind: [rate,
// plays] } } }. null outside those seasons, without a request.
async function fetchPlayerExtras(season) {
  if (season < 2014 || season > 2025) return null;
  return _load(`player_extras/${season}.json`);
}

// One team's per-game box scores for a season being played (script 12): { season, players: { player_id: [[game_id, { stat: value }], ...] } }.
// null for a season with no game logs (CONFIG.GAMELOG_SEASONS) or no team, without a request.
async function fetchGameLog(teamId, season = CONFIG.CURRENT_SEASON) {
  if (teamId == null || !CONFIG.GAMELOG_SEASONS.includes(Number(season))) return null;
  return _load(`gamelog_${season}_${teamId}.json`);
}

// Every team's schedule for one season, keyed by team id — the League
// standings are computed from these results. {} when the season has no file.
const _scheduleCache = {};          // v4.49: one decoded schedule object per season (fetchSeasonSchedules)
// v4.49: read from schedules_slim_{season}.json (script 12 writes it beside the whole file: { fields, teams: { team_id: [[value
// per field]] } }, "~" for a field the game did not have), 0.18 MB where the objects are 0.47 MB for 2026, and decoded back to the
// same objects once per season, so a mark one screen adds (markScheduleGames) is there for the next, as it was. The whole file is
// read only when the slim one is absent.
async function fetchSeasonSchedules(season = CONFIG.CURRENT_SEASON) {
  if (!_scheduleCache[season]) {
    _scheduleCache[season] = (async () => {
      const slim = await _load(`schedules_slim_${season}.json`);
      if (!slim) return (await _load(`schedules_${season}.json`)) || {};
      const out = {};
      for (const [team, rows] of Object.entries(slim.teams || {})) {
        out[team] = rows.map(row => {
          const g = {};
          slim.fields.forEach((f, i) => { if (row[i] !== "~") g[f] = row[i]; });
          return g;
        });
      }
      return out;
    })();
  }
  const got = await _scheduleCache[season];
  if (!Object.keys(got).length) delete _scheduleCache[season];     // a failed or absent load is retried next time, as _load does
  return got;
}

// One season's transfers for every team, keyed by team id, each list holding
// both the moves in and the moves out. {} for a season with no file.
async function fetchLeagueTransfers(season = CONFIG.CURRENT_SEASON) {
  return (await _load(`transfers_${season}.json`)) || {};
}

// ---------------------------------------------------------------------------
// Team transfers (in + out)
// ---------------------------------------------------------------------------
async function fetchTeamTransfers(teamId, season = CONFIG.CURRENT_SEASON) {
  const transfers = await _load(`transfers_${season}.json`);
  if (!transfers) return [];
  return transfers[String(teamId)] || [];
}

// The data file that holds one player's career card: cards/NNNN.json, NNNN = player_id % CARD_SHARDS.
function playerCardFile(playerId) {
  return `cards/${String(Number(playerId) % CONFIG.CARD_SHARDS).padStart(4, "0")}.json`;
}

// One player's card data: a row per season he has a ratings row in, oldest first, read from his
// ~150 KB shard instead of every season's file (opening a card used to download 82-93 MB). [] when
// he has no ratings row in any season; null when the shard failed to load (dataFailed(playerCardFile)
// says so), so a caller can tell "no data" from "did not load".
async function fetchPlayerCard(playerId) {
  const shard = await _load(playerCardFile(playerId));
  if (!shard) return dataFailed(playerCardFile(playerId)) ? null : [];
  return shard[String(playerId)] || [];
}

// One season's per-game team statistics, {team_id: {yards_pg, rush_yards_pg, ...}} from team_stats_{season}.json, or {}
// for a season with none (an unplayed one).
async function fetchTeamStats(season = CONFIG.CURRENT_SEASON) {
  return (await _load(`team_stats_${season}.json`)) || {};
}

// The best-rated players of a season, for the home page: a season being played from the to-date file, any other
// season from its ratings_by_position file (the top 50 of each position group). Rows are { id, name, team, team_id,
// position_group, rating, live }; team_id is null for a played season (that file names the school only). [] when
// the season has neither file.
async function fetchTopPlayers(season = CONFIG.CURRENT_SEASON) {
  // v4.48: a live season's head carries its best 25 (top_players, utils.store.write_app_live), so This Week no longer reads the whole
  // player list (1.66 MB for 2026) for ten rows. A head without it (written before v4.48) falls back to the list.
  const head = await fetchLive(season);
  const livePlayers = head?.top_players || await fetchLivePlayers(season);
  if (livePlayers.length) {
    return livePlayers.filter(p => p.overall_rating != null).map(p => ({
      id: p.player_id, name: p.name, team: p.team, team_id: p.team_id, position_group: p.position_group, rating: p.overall_rating, live: true }));
  }
  const byPos = await _load(`ratings_by_position_${season}.json`);
  if (!byPos) return [];
  const out = [];
  for (const [pos, list] of Object.entries(byPos)) {
    for (const p of list) out.push({ id: p.id, name: p.name, team: p.team, team_id: null, position_group: pos, rating: p.overall, live: false });
  }
  return out;
}

// The photo mapping from script 19: { source, season, image: url pattern with {id}, players: { our player id:
// ESPN athlete id } }, or null when the file is absent or CONFIG.HEADSHOTS_ENABLED is off (no request then).
// v4.49: with a team and a season in CONFIG.HEADSHOT_TEAM_SEASONS, that team's cut of the mapping (headshots/{season}/{team_id}.json,
// about 2 KB, same shape), which holds every player on that season's roster; else the whole mapping.
async function fetchHeadshots(teamId = null, season = null) {
  if (!CONFIG.HEADSHOTS_ENABLED) return null;
  if (teamId != null && CONFIG.HEADSHOT_TEAM_SEASONS.includes(Number(season))) {
    const one = await _load(`headshots/${season}/${teamId}.json`);
    if (one) return one;
  }
  return _load("headshots.json");
}

// Every player's transfer history, {player_id: [move, ...]}, or {} when the file is absent. The one
// file is cached, so only the first card to ask pays for it.
async function fetchPlayerTransfers() {
  return (await _load("player_transfers.json")) || {};
}

// v4.63: one player's moves, oldest first ([] when he has none or the file failed; dataFailed(playerShardFile(...)) tells which).
async function fetchPlayerTransfersOf(playerId) {
  const d = await _load(playerShardFile("player_transfers_by", playerId));
  return d ? (d.players || {})[String(playerId)] || [] : [];
}

// Every player row of one season's ratings file, or [] when that season has none.
async function fetchSeasonPlayers(season = CONFIG.CURRENT_SEASON) {
  return (await _load(`players_${season}.json`)) || [];
}

const _slimPlayers = {};   // season -> the rebuilt rows, so the columns are turned back into objects once

// v4.46: the same rows cut to the fields the list screens read (utils.store.PLAYERS_SLIM_FIELDS in the pipeline), stored by column
// as { fields, rows } and rebuilt here into one object per player. A cell of "~" marks a field the row did not have at all, and is left
// off the object, so hasTrio() reads a finished season exactly as it reads the full file. 2026: 18.0 MB full, 3.0 MB slim.
async function fetchSeasonPlayersSlim(season = CONFIG.CURRENT_SEASON) {
  if (_slimPlayers[season]) return _slimPlayers[season];
  const doc = await _load(`players_slim_${season}.json`);
  if (!doc || !doc.fields) return (_slimPlayers[season] = []);
  const f = doc.fields;
  return (_slimPlayers[season] = doc.rows.map(r => {
    const o = {};
    for (let i = 0; i < f.length; i++) if (r[i] !== "~") o[f[i]] = r[i];
    return o;
  }));
}

// v4.63: the head of that list (utils.store.write_app_players_slim_head): every player who can appear in Players' default view, the
// top 300 of each position group by best available, same fields and order. null when the season has none.
async function fetchSeasonPlayersSlimHead(season = CONFIG.CURRENT_SEASON) {
  const doc = await _load(`players_slim_head_${season}.json`);
  if (!doc || !doc.fields) return null;
  const f = doc.fields;
  return doc.rows.map(r => { const o = {}; for (let i = 0; i < f.length; i++) if (r[i] !== "~") o[f[i]] = r[i]; return o; });
}

// Whether the full slim list of a season is already in memory (so Players need not draw from the head first).
function seasonPlayersSlimLoaded(season) {
  return !!_slimPlayers[season];
}

// v4.64: every player's rating after one week, in the full weekly file's shape ({ players: { id: [[week, rating, games]] } }) so
// menuPlayersAsOf reads it unchanged, from weekly_players/{season}/w{week}.json (utils.store.write_app_weekly_by_week). null when
// the season or week has no file.
async function fetchWeeklyPlayersWeek(season, week) {
  const doc = await _load(`weekly_players/${season}/w${week}.json`);
  if (!doc || !doc.players) return null;
  const players = {};
  for (const [id, r] of Object.entries(doc.players)) players[id] = [[week, r[0], r[1]]];
  return { season, week, players };
}

// One team's season-by-season history (newest first): record, conference and ratings, or [].
async function fetchTeamHistory(teamId) {
  const all = await _load("team_history.json");
  return (all && all[String(teamId)]) || [];
}

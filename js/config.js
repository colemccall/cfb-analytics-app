// Central configuration — imported by all other JS files.

const CONFIG = {
  DATA_BASE:      "./data/",
  // The release shown in the quick menu and at the foot of the home page: always the newest Build Log entry's version
  // (js/changes.js). cfb-analytics-pipeline/tests/test_frontend_config.py fails if they differ.
  VERSION:        "v4.64",

  // ── Seasons ───────────────────────────────────────────────────────────────
  // Three constants, because "the current season" means two different things:
  //   CURRENT_SEASON     the season the app defaults to — 2026, in progress. Its
  //                      player ratings are still preseason projections; ratings
  //                      earned on the games so far are in live_2026.json
  //   LAST_PLAYED_SEASON the newest season with EARNED ratings. Anything
  //                      retrospective (hidden gems, research, "best of last
  //                      year") must use this or it will narrate model output
  //                      as fact.
  //   PROJECTED_SEASONS  seasons whose ratings come from the projection engine
  //
  // These mirror data/manifest.json, which the pipeline writes. config.js is
  // loaded synchronously before any fetch, so it cannot read the manifest at
  // runtime; a pipeline contract test asserts the two agree
  // (tests/test_export_contract.py::test_frontend_season_constants_agree).
  FIRST_SEASON:       2008,
  LAST_PLAYED_SEASON: 2025,
  CURRENT_SEASON:     2026,
  PROJECTED_SEASONS:  [2026],

  // Seasons with a power_games_{season}.json (script 12): every game behind each team's power
  // rating, for the Rankings screen's explanation. Guarded against the files on disk by
  // tests/test_frontend_config.py.
  POWER_GAME_SEASONS: [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],

  // The shares of the headline team rating (roster, stats, results), for the Compare screen's explanation. Mirrors
  // W_ROSTER_BLEND / W_STATS_BLEND / W_RESULTS_BLEND in scripts/10_compute_team_ratings.py; guarded by
  // tests/test_frontend_config.py.
  HEADLINE_WEIGHTS: { roster: 1 / 6, stats: 1 / 6, results: 2 / 3 },

  // Player cards are served as cards/NNNN.json shards (script 12 export_player_cards): the file for a
  // player is player_id % CARD_SHARDS, zero-padded to four digits. Guarded against the script's
  // constant by tests/test_frontend_config.py.
  CARD_SHARDS: 1024,
  // v4.63: the files a player card reads split by player (utils.store.PLAYER_SHARDS): {folder}/NN.json, NN = key % 64. A test
  // reads this line against the pipeline's constant, so the two cannot drift.
  PLAYER_SHARDS: 64,

  // Headshots on the player card: linked from ESPN's image host (never copied into the repo) for the
  // players script 19 matched to an ESPN athlete (data/headshots.json). false hides every photo and
  // the card keeps the monogram. The match rate that justified showing them is guarded by
  // tests/test_headshots.py.
  HEADSHOTS_ENABLED: true,
  // v4.49: the season whose rosters headshots.json was matched on, which has headshots/{season}/{team_id}.json beside it.
  // Guarded against the file by tests/test_export_contract.py.
  HEADSHOT_TEAM_SEASONS: [2026],

  // Class years with a recruiting_{year}.json (script 18; the menu's Recruiting screen).
  // Guarded against the files on disk by tests/test_frontend_config.py.
  RECRUITING_SEASONS: [2020, 2021, 2022, 2023, 2024, 2025, 2026],

  // Seasons with a live_{season}.json (script 17: ratings earned so far in a season
  // being played). Guarded against the files on disk by tests/test_frontend_config.py.
  LIVE_SEASONS:       [2026],

  // v4.45: the season after the current one, while it is only an offseason (offseason_{season}.json, script 28: the portal,
  // the incoming class, who has left). The season stepper reaches it on the screens that have an offseason view (a team's
  // Overview and Roster, Recruiting's Classes, Prospects and Portal); every other screen stops at CURRENT_SEASON. No rating
  // of this season exists: its screens show CURRENT_SEASON ratings to date.
  OFFSEASON_SEASONS:  [2027],

  // Seasons with weekly_teams_{season}.json and weekly_players_{season}.json (script 17b: the ratings as they stood after
  // each completed week). Guarded against the files on disk by tests/test_frontend_config.py.
  WEEKLY_SEASONS:     [2024, 2025, 2026],

  // Seasons with a conference_strength_{season}.json (script 27: each conference's strength, records against power and Group of Six
  // teams and its bowls, after every completed week and today; the Conferences page). Guarded by tests/test_frontend_config.py.
  CONFERENCE_SEASONS: [2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],   // v4.57: every season (script 27); a literal, read by tests/test_frontend_config.py

  // The first week with a ranking (the owner's rule, v4.29: fewer games than that is too small a sample). Before it a season being
  // played has ratings to date and no rank from its games: Rankings shows the preseason list, and the weekly rank and its chart are blank.
  RANKINGS_FIRST_WEEK: 8,

  // Seasons with a gamelog_{season}_{team_id}.json per team (script 12: every player's box score for every game; the player card's
  // Games tab). Guarded against the files on disk by tests/test_frontend_config.py.
  GAMELOG_SEASONS:    [2026],

  // Seasons with a transfers_{season}.json (the league-wide portal tab reads them).
  // Guarded against the files on disk by tests/test_frontend_config.py.
  TRANSFER_SEASONS:   [2021, 2022, 2023, 2024, 2025, 2026],

  // 12-group position system
  POSITIONS: ["QB", "RB", "WR", "TE", "OL", "EDGE", "DL", "LB", "CB", "S", "K", "P"],

  // What a position FILTER selects, which is not always one group.
  //
  // The API labels 1,397 of 2,889 secondary players with a bare "DB" — 48%, and
  // that is upstream of us, not a parsing failure. CONFIG.POSITIONS above omits
  // DB entirely, so every one of those players was invisible to every position
  // filter on the site. That was a live bug, not a grouping preference.
  //
  // One "DB" filter option now selects CB ∪ S ∪ DB. Each row still shows its own
  // badge, because a corner and a safety are different jobs and the archetype
  // weights treat them differently (SECONDARY_ARCHETYPE_WEIGHTS in script 06).
  // Grouping the filter and keeping the badge is the honest combination: it
  // admits the source data is coarse without pretending we resolved it.
  POSITION_FILTER_GROUPS: {
    DB: ["CB", "S", "DB"],
  },

  // The order filters are offered in. DB replaces the separate CB/S entries;
  // "ATH" and other stragglers fall through to exact matching.
  FILTER_POSITIONS: ["QB", "RB", "WR", "TE", "OL", "EDGE", "DL", "LB", "DB", "K", "P"],

  // ── Themes — the skin contract ──────────────────────────────────────────────
  // The ONE list of themes. shell.js builds its swatches and validates saved
  // choices from it, _activeTheme() resolves against it, and tools/theme-check.mjs
  // fails the build if any entry lacks a CSS token block or a palette key below.
  // The first entry is the default. Adding a skin (e.g. a retro NCAA 11/12 look)
  // is: one row here, one [data-theme="id"] token block in styles.css, one key in
  // POS_COLORS and RATING_RAMP — no page code. `swatch`/`edge` paint the picker
  // button; they live here because colour literals are only allowed in palettes.
  THEMES: [
    { id: "dark",  label: "Dusk",     swatch: "#1a1f27", edge: "#a80f17" },
    { id: "light", label: "Daylight", swatch: "#ffffff", edge: "#a80f17" },
  ],

  // ── Domain palettes — the SINGLE source of position/tier/rating color.
  // Theme-keyed: light mode uses deepened variants so fills and text stay
  // readable on paper. There is deliberately no CSS copy of these values.
  POS_COLORS: {
    dark: {
      QB: "#FFB300", RB: "#43A047", WR: "#1E88E5", TE: "#26C6DA",
      OL: "#757575", EDGE: "#FF5722", DL: "#E53935", LB: "#FB8C00",
      CB: "#8E24AA", S: "#5C6BC0",   K: "#039BE5",  P: "#0288D1",
      DB: "#5C6BC0", ATH: "#546E7A",
    },
    light: {
      QB: "#8a6400", RB: "#2e7d32", WR: "#1565c0", TE: "#00838f",
      OL: "#546e7a", EDGE: "#bf360c", DL: "#b71c1c", LB: "#e65100",
      CB: "#6a1b9a", S: "#3949ab",   K: "#0277bd",  P: "#01579b",
      DB: "#3949ab", ATH: "#455a64",
    },
  },

  // Rating ramp: [threshold, fill] pairs, walked top-down. Fill text color is
  // chosen by ratingTextColor()'s contrast guard (black or white, whichever is higher). Two things were wrong here
  // and both are fixed:
  //
  //  · the ELITE gold was #FFD700 — a pure, maximally light yellow. It cleared
  //    the contrast floor as a pill fill, but ratingColor() is also used as a
  //    TEXT color (teamsPage.js conference averages), and small text in a
  //    near-white yellow is hard to read whatever the ratio says. It is now a
  //    deeper gold that still reads as gold.
  //
  //  · the 80-90 band (#FFA000) and the 40-55 band (#FF9800) differed by 8 in a
  //    single channel — an 82-rated player and a 45-rated one were the same
  //    color. The low band is now clay, so no two bands are confusable.
  RATING_RAMP: {
    dark:  [[90, "#F2C230"], [80, "#E8973C"], [70, "#90A4AE"], [55, "#A1887F"], [40, "#D9705F"], [0, "#F0574A"]],
    light: [[90, "#7d6300"], [80, "#8f5300"], [70, "#546e7a"], [55, "#6d4c41"], [40, "#a13d2d"], [0, "#b91c1c"]],
  },

  // Tier labels (colors come from RATING_RAMP at the tier threshold)
  RATING_TIERS: {
    ELITE:  { min: 90, label: "ELITE" },
    GOLD:   { min: 80, label: "GOLD" },
    SILVER: { min: 70, label: "SILVER" },
    BRONZE: { min: 55, label: "BRONZE" },
    NORMAL: { min: 0,  label: "" },
  },
};

// Does a row's position group satisfy a position filter?
//
// The single place the DB grouping is applied. Every filter call site routes
// through it, so adding a future group (merging DL and EDGE, say) is one edit
// here rather than a hunt through five page scripts.
function matchesPosition(rowPos, filterPos) {
  if (!filterPos) return true;
  const group = CONFIG.POSITION_FILTER_GROUPS[filterPos];
  return group ? group.includes(rowPos) : rowPos === filterPos;
}

// Is this season's rating model output rather than earned production?
// Every rating render path routes through this, so provenance is a property of
// the season rather than something each call site has to remember to pass.
function isProjectedSeason(season) {
  return CONFIG.PROJECTED_SEASONS.includes(Number(season));
}

// Active theme id. Anything not in CONFIG.THEMES degrades to the default (the
// first entry) — safe, because every theme has palette keys (theme-check.mjs).
function _activeTheme() {
  const t = document.documentElement.getAttribute("data-theme");
  return CONFIG.THEMES.some(x => x.id === t) ? t : CONFIG.THEMES[0].id;
}

// Rating fill color — walks the active theme's ramp.
function ratingColor(rating) {
  const ramp = CONFIG.RATING_RAMP[_activeTheme()];
  for (const [min, color] of ramp) {
    if (rating >= min) return color;
  }
  return ramp[ramp.length - 1][1];
}

// The text colour for a coloured badge, pill or monogram: whichever of black and white has the higher
// WCAG contrast with the fill. v4.26.1, the owner's decision (2026-11-06): the old rule (perceived
// luminance above 140 means dark text #111) picked white on mid-tone fills where white failed AA for
// the badges' 12-14px bold text (K 3.08:1, EDGE 3.16, RB 3.30, the low-rating red 3.41, WR 3.68,
// LB 3.79, P 3.86, DL 4.23) and on 9 team colours (down to 2.94). The better of black and white is
// at least 4.58:1 on any colour, so every badge passes AA; #111 in place of black would only
// guarantee 4.35:1 (the DL red would stay at 4.46).
function ratingTextColor(hexOrRating) {
  const hex = typeof hexOrRating === "number" ? ratingColor(hexOrRating) : hexOrRating;
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return "#000";
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(parseInt(hex.slice(1, 3), 16)) + 0.7152 * lin(parseInt(hex.slice(3, 5), 16)) + 0.0722 * lin(parseInt(hex.slice(5, 7), 16));
  return (L + 0.05) / 0.05 >= 1.05 / (L + 0.05) ? "#000" : "#fff";
}

// Position color helper — theme-aware
function posColor(pg) {
  const palette = CONFIG.POS_COLORS[_activeTheme()];
  return palette[pg] || palette.ATH;
}

// Stars display helper
function starsHtml(n) {
  const filled = "★".repeat(Math.max(0, Math.min(5, n || 0)));
  const empty  = "☆".repeat(Math.max(0, 5 - (n || 0)));
  return `<span class="stars">${filled}${empty}</span>`;
}

// ---------------------------------------------------------------------------
// Season pickers
// ---------------------------------------------------------------------------

// All exported seasons, newest first.
function seasonList() {
  const out = [];
  for (let y = CONFIG.CURRENT_SEASON; y >= CONFIG.FIRST_SEASON; y--) out.push(y);
  return out;
}

// ---------------------------------------------------------------------------
// Entity links — every team and player reference in the app routes through
// these, so a team name means the same thing (and is clickable) everywhere it
// appears: grids, modals, research tables, schedules, transfers, rosters.
// ---------------------------------------------------------------------------

function _esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function teamHref(school, season) {
  const q = new URLSearchParams({ team: school ?? "" });
  if (season) q.set("season", season);
  return `teams.html?${q}`;
}

// Renders a team as a link. Pass logo:<url> to prefix the team mark (logo, or a
// monogram if it fails to load — see teamMark in ui.js).
function teamLink(school, { season, logo, cls = "" } = {}) {
  if (!school) return '<span class="muted">—</span>';
  const img = logo && typeof teamMark === "function" ? teamMark({ school, logo_url: logo }) : "";
  return `<a class="entity-link entity-link--team ${cls}" href="${teamHref(school, season)}"
             title="View ${_esc(school)}">${img}${_esc(school)}</a>`;
}

function playerHref(playerId, season) {
  const q = new URLSearchParams({ player: playerId });
  if (season) q.set("season", season);
  return `players.html?${q}`;
}

// Renders a player as a link to his card (the menu turns players.html?player=ID into #/player/ID).
function playerLink(playerId, name, { season, cls = "" } = {}) {
  if (!playerId) return _esc(name || "—");
  return `<a class="entity-link entity-link--player ${cls}" href="${playerHref(playerId, season)}"
             data-player-id="${_esc(playerId)}" data-player-season="${_esc(season ?? "")}"
             >${_esc(name || "Player")}</a>`;
}

// One skin for every page: the console-menu look. Themes are only its two palettes (dusk and
// daylight); the layout (a top tab strip above ~900px) is keyed on this attribute.
document.documentElement.setAttribute("data-skin", "console");

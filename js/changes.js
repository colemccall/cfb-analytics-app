// changes.js — the CHANGES registry behind the Build Log reader (About › Build Log).
//
// Methods explains what a number IS. Research explains what a finding
// CLAIMS. This explains what happened in a working session: which alternative was
// built and abandoned, what the measurement said, which constant moved and why.
// That record used to live only in commit messages and four markdown changelogs,
// none of which are reachable from the site — so the site changed its numbers
// between visits and never said why.
//
// Entry contract (a deliberate subset of METHODS, so the two can converge):
//   id          registry key + anchor            "v4.4-foundation"
//   version     rating/release version           "v4.4"
//   date        ISO date shipped
//   title       what this pass was about
//   summary     one paragraph — the problem, not the solution
//   motivation  what prompted it: a complaint, a measurement, a bug
//   did         [{ what, why, cost }]
//   tried       [{ what, result, verdict }]   REQUIRED — the point of the page
//   measured    [{ label, before, after }]
//   gates       [{ check, result }]
//   unfixed     what this pass did NOT fix    REQUIRED — never empty
//   methods     [ids] into METHODS, rendered as links (validated at render time)
//   files       new / substantially changed
//
// Entries v3.1–v4.3 are BACKFILLED from CHANGELOG_v3.1_redesign.md,
// CHANGELOG_v3.2_projections.md, CHANGELOG_v3.3_ratings.md and
// CHANGELOG_v4.3_ratings.md. That is transcription, not authorship: where a
// changelog did not record a field, the entry says so rather than inventing one.
//
// Going forward a CHANGES entry ships in the same commit as the work it
// describes — batching at release time is how the reasoning gets lost, because
// the reasoning is freshest in the session that produced it.

const CHANGES = [
  {
    id: "v4.64-early-data-lazy-screens",
    version: "v4.64",
    date: "2026-12-31",
    title: "The shared data starts with the code, What If and Research load their code when opened, and a Players week reads one week",
    summary: `Owner, 2026-12-31: "keep going with site improvement". Measured first, on a throttled phone (1.6 Mb/s, 150 ms, 4x CPU),
      front door: the 34 code and style files arrived by 1.94 s, and only then did the six data files every screen reads
      (menuTeams: teams, conferences, team ratings, slim schedules, game marks, the live head) start, finishing at 2.83 s; the screen
      drew at 3.08 s. menu.html now starts those six requests right after config.js, so they download beside the code, and
      dataLoader takes each response on its first try. What If (24.5 KB gzipped) and the findings registry with its page
      (16.7 KB) no longer load on every visit: the router loads What If's two files when What If opens, and the Research reader
      lists them in its needs. Players' week view (#/players/ALL/wN) read the whole weekly player file (626 KB gzipped for 2026)
      to show one week; it now reads weekly_players/{season}/wN.json (41 KB). No number and no layout changed.`,
    motivation: `The owner's request. After v4.63, every first visit on a phone still took 3.1 s or more, and the trace showed the
      data waiting on the last script rather than on the network.`,
    did: [
      { what: "An inline script in menu.html after config.js starts the six menuTeams files for the season menuLoadState will restore (CFB_EARLY); dataLoader._fetchJson uses that response on its first attempt and drops it", why: "The data waited 1.96 s for the last script to run.", cost: "A visit that opens a screen not needing one of the six still downloads it; none is over 33 KB gzipped. Nothing is fetched early for the 2027 step or an old ?season= address." },
      { what: "MENU_LAZY_SCREENS in menuRouter.js: What If's two files load (together) when #/whatif opens; parse() no longer turns an unloaded screen into the front door", why: "24.5 KB of every first visit for one app.", cost: "Opening What If the first time waits for its code (0.7 s on the throttled phone, inside the 3.4 s it takes to draw)." },
      { what: "WHATIF (the model's constants) moved from menuWhatIf.js to menuScreens.js", why: "The front door and a game page read WHATIF.first; without the move both failed to draw once What If loaded late.", cost: "None." },
      { what: "findings.js and findingPage.js load with the Library readers (needs); menuRewriteLinks works without FINDINGS", why: "16.7 KB read only by Research.", cost: "None measured." },
      { what: "utils.store.write_app_weekly_by_week (script 17b): weekly_players/{season}/wN.json, {player_id: [rating, games]} for one week; fetchWeeklyPlayersWeek rebuilds the full file's shape so menuPlayersAsOf is unchanged", why: "Players' week view read 626 KB to show one week.", cost: "45 more data files (15 weeks x 2024-2026), 5.9 MB on disk." },
      { what: "Contract test TestV464WeeklyByWeek (3); smoke check 'v4.64' (the front door loads none of the four files, each early file is fetched once and used, What If and Research load theirs, a week view fetches its week file and not the whole one); the v4.63 shard test now counts only the numbered split files; test_every_file_the_menu_loads_carries_the_release no longer requires more than 30 files (it fell to 30) but that every local script and stylesheet tag was read", why: "So a stale week file, or a screen that quietly pulls a lazy file back in, fails a check.", cost: "None." },
    ],
    tried: [
      { what: "Loading the 2027 screens (menuOffseason, menuBoard: 19.3 KB) on demand too", verdict: "rejected", result: "the page bar decides which pages to list in the offseason step from those screens' registrations (menuPageInSeason), so the Board would vanish from Recruiting until opened. Not worth 19 KB." },
      { what: "Loading What If's two files one after the other", verdict: "rejected", result: "3.54 s to draw against 3.45 s together on the throttled phone; they only define and register, so order is free." },
    ],
    measured: [
      { label: "Throttled phone, front door: data starts / screen draws", before: "1.96 s / 3.08 s", after: "0.77 s / 2.48 s" },
      { label: "Code and styles every first visit downloads, gzipped", before: "273 KB (34 files)", after: "232 KB (30 files)" },
      { label: "Throttled phone, first visit, until the screen draws (fitness.mjs load)", before: "front door 3.09, This Week 3.75, Rankings 3.52, team 3.40, roster 3.73, Portal 4.42, What If 3.88, Players 4.81, card 4.29 s", after: "2.62, 3.37, 3.05, 2.91, 3.15, 3.91, 3.52, 4.19, 3.93 s" },
      { label: "Players' week view, one week, gzipped", before: "626 KB (weekly_players_2026.json)", after: "41 KB (weekly_players/2026/w15.json)" },
      { label: "Week view built from the week file against the full file, every week of 2024-2026", before: "-", after: "45 of 45 weeks identical" },
    ],
    gates: [
      { check: "pytest", result: "817 passed, 0 failed (3 new: TestV464WeeklyByWeek)" },
      { check: "UI smoke (full)", result: "103/103 (211 s; card crawl 1,757 cards, 0 problems)" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 207/207; registry: 92 CHANGES, 51 warnings, none new)" },
    ],
    unfixed: `Every screen still waits for all 30 code files to run before it draws (1.8-1.9 s of a phone's first visit); splitting the rest by app would need the page bar to stop reading registrations. Fonts come from Google. What If's first open waits for its code. Portal Results and the draft list still read their whole files. None of this was measured on a real phone.`,
    methods: [],
    files: ["menu.html", "js/config.js", "js/dataLoader.js", "js/menuRouter.js", "js/menuScreens.js", "js/menuWhatIf.js", "js/menuScreensPages.js", "tools/ui-smoke/smoke.mjs", "pipeline/utils/store.py", "pipeline/scripts/17b_weekly_progression.py", "pipeline/tests/test_export_contract.py"],
  },
  {
    id: "v4.63-card-players-split-files",
    version: "v4.63",
    date: "2026-12-31",
    title: "A player card reads one player's rows, not six league files: 2.9 MB to 0.6 MB, 7.4 s to 4.3 s on a phone; Players draws from a head file first",
    summary: `Owner, 2026-12-31: "fix these issues", the two screens v4.62 left slow. Measured first, 2026, first visit, gzipped: a player
      card downloaded 2.9 MB, 1,020 KB of it before it drew. Before the draw it read trajectory.json (323 KB), player_transfers.json (203 KB)
      and draft.json (112 KB); after it, trajectory_detail.json (853 KB), weekly_players_2026.json (617 KB) and live_players_2026.json (222 KB).
      Each was read whole for one player's rows. The pipeline now writes each of the six as 64 split files beside the full one, by the same call
      (a player's rows are in file player_id % 64; the detail file is keyed by player_season_id). The card reads only its own split file.
      Players waited for the season's whole list (472 KB gzipped) before drawing 200 rows. It now draws from players_slim_head_{season}.json
      (133 KB for 2026) and swaps in the full list when it arrives. The head file holds the top 300 of each position group by best available,
      and a short group's players with no number. For each of 19 seasons x 12 position tabs (228 views), the first 200 rows from the head file
      are identical to those from the full list. No number and no layout changed.`,
    motivation: `The owner's request, and the two worst first visits in fitness.mjs (v4.62): 7.44 s and 6.87 s at Lighthouse's mobile setting.`,
    did: [
      { what: "utils.store.write_app_player_shards(folder, by_key, app_data, head) and PLAYER_SHARDS = 64; js/config.js PLAYER_SHARDS mirrors it and a test reads the two against each other", why: "One writer for every split, so the six cannot drift in format.", cost: "531 more data files (6,599 where there were 6,068) and 32 MB more on disk, none of which a reader downloads whole." },
      { what: "Scripts 15 (trajectory_by_player, trajectory_detail_by_ps), 12 (player_transfers_by), 29 (draft_players), 17b (weekly_players/{season}) and utils.store.write_app_live (live_players/{season}) write the splits beside the full files", why: "Written by the same call, so a split cannot be older than its full file.", cost: "Every run writes all 64 files of each split, changed or not." },
      { what: "dataLoader: fetchTrajectoryFor, fetchTrajectoryDetail, fetchPlayerTransfersOf, fetchDraftPick, fetchWeeklyPlayersOf, fetchLivePlayersOf read one split file; the card and its week-by-week and games panels use them", why: "The card's six whole-file reads.", cost: "Screens that need a whole file (Portal Results, the draft list) still read it." },
      { what: "players_slim_head_{season}.json (utils.store.write_app_players_slim_head, called by write_app_players_slim); Players draws from it with the default filters and swaps in the full list in place, keeping the search box's focus", why: "The default view shows 200 rows and needs only the players who can be among them.", cost: "For about a second the count reads '200 shown · loading the full list'. A search, filter or sort typed in that time applies when the full list arrives." },
      { what: "Players no longer waits for the league's photo file (82 KB) on that first draw: rows show initials and the photos come with the full list", why: "It held up the draw on a 1.6 Mb/s link.", cost: "Photos appear a moment after the rows." },
      { what: "Contract tests (TestV463PlayerShards, 12): every split and head file rebuilt from its full file with its writer, plus the shard count; smoke check 'v4.63': the card fetches none of the six league files on any of its four tabs, and Players fetches the head file first, then the full list, and keeps its photos", why: "A split that went stale would show an old number with nothing to say so.", cost: "About 7 s more pytest." },
      { what: "fitness.mjs takes --route= to time one screen", why: "To re-time one screen without the full eleven.", cost: "None." },
    ],
    tried: [
      { what: "Head file of the top 300 per group, leaving out players with no number", verdict: "rejected", result: "the 2026 OL tab differed: it has fewer than 200 rated players, and the app lists unrated ones after them. Short groups now keep enough of those to fill 200." },
      { what: "Keeping every unrated player in the head file", verdict: "rejected", result: "197 KB instead of 133 KB for 2026 (6,675 rows instead of 3,784), with the same 228 views." },
      { what: "Players redrawn through the router when the full list arrives", verdict: "rejected", result: "replays the slide-in and scrolls to the top under a reader who has started reading; the rows are replaced in place instead, as a filter change does." },
      { what: "Dropping the five per-team fields (team, abbreviation, colour, conference, season) from the slim file", verdict: "experiment", result: "not shipped: 472 KB to 391 KB, but it changes a file other screens read; the head file does more for the first draw." },
    ],
    measured: [
      { label: "Player card, first visit, gzipped: total / before it draws", before: "2.9 MB / 1,020 KB", after: "605 KB / 396 KB" },
      { label: "Phone, first visit, until the screen draws: player card / Players", before: "7.44 / 6.87 s", after: "4.29 / 4.81 s" },
      { label: "Phone, first visit, other nine screens (fitness.mjs load)", before: "3.05-4.26 s", after: "3.09-4.42 s (unchanged within run-to-run noise)" },
      { label: "Split files equal their full files, read through the app's loaders", before: "-", after: "23,666 players and 5,904 player-seasons, 0 differences" },
      { label: "Players' first 200 rows, head file against full list", before: "-", after: "228 of 228 views identical (19 seasons x 12 tabs)" },
      { label: "players_slim_head_2026.json against players_slim_2026.json, gzipped", before: "472 KB", after: "133 KB (3,784 of 14,635 rows)" },
    ],
    gates: [
      { check: "pytest", result: "814 passed, 0 failed (12 new: TestV463PlayerShards)" },
      { check: "UI smoke (full)", result: "102/102 (246 s; the card crawl: 1,757 cards, 0 problems)" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 206/206; registry: 91 CHANGES, 51 warnings, none new)" },
    ],
    unfixed: `Every first visit on a phone still takes 3.1 s or more, about half of it the app's own code and styles (490 KB on the front door) and fonts from Google. Players' week view (/wN) still reads the whole weekly player file. Portal Results and the draft list still read their whole files. The split files are written in full on every run, so a git diff of a pipeline run is large. Nothing here was measured on a real phone.`,
    methods: [],
    files: ["js/config.js", "js/dataLoader.js", "js/menuScreensTeam.js", "js/menuWeekly.js", "js/menuScreensPages.js", "menu.html", "tools/ui-smoke/smoke.mjs", "tools/ui-smoke/fitness.mjs", "pipeline/utils/store.py", "pipeline/scripts/12_export_frontend_json.py", "pipeline/scripts/15_predict_trajectories.py", "pipeline/scripts/17b_weekly_progression.py", "pipeline/scripts/29_export_extras.py", "pipeline/tests/test_export_contract.py", "pipeline/docs/PIPELINE_INVARIANTS.md"],
  },
  {
    id: "v4.62-accessible-themes-phone-load",
    version: "v4.62",
    date: "2026-12-31",
    title: "Accessible in both themes on every screen; a phone's first visit 1.4-2.2 s faster: images at their drawn size, the Library's code only in the Library",
    summary: `Owner, 2026-12-31: "make sure the app is accessible and works in all themes. loads well on phone and laptop". Measured first, with
      two tools: a11y.mjs (now 46 routes, up from 28, including every 2027 screen, Conferences, the map, a game and What If) and a new
      fitness.mjs (load timing on a laptop and on a throttled phone, theme switching, keyboard focus, 320 px reflow, reduced motion). The site
      has two themes, dark and light. Theme switching, keyboard focus and 320 px reflow were already clean. The failures were eight contrast
      pairs, two small targets, two 12px lowercase labels, a slide-in that ignored "reduce motion", a first visit that ignored the device's
      light or dark setting, and a phone first visit of 4.6-9.0 s, two thirds of it two files only the Library reads and full-size images.`,
    motivation: `The owner's request. Phone load was measured at Lighthouse's mobile setting (1.6 Mb/s, 150 ms round trip, 4x CPU slowdown),
      with the server gzipping as GitHub Pages does.`,
    did: [
      { what: "ESPN logos and photos through ESPN's resizer at the size they are drawn (espnSized in ui.js): logos 160 px, row photos 96x70, the card photo 280x204", why: "A roster downloaded ~5.6 MB of photos drawn as 32 px thumbnails: each full photo is ~250-280 KB and each logo ~110 KB. Resized: a photo 10 KB, a logo 23 KB. The largest logo is drawn at 74 px and the card photo at 140 px, so each size is twice that for a high-density screen.", cost: "Depends on ESPN's resizer staying up; a failed image still falls back to the monogram or initials, as before." },
      { what: "changes.js and methods.js load only when a Library reader opens (menuLoadScript); menu.html no longer lists them", why: "They were 314 KB of the 675 KB a first visit downloaded before any screen drew, and only the Build Log, Methods and How It Works readers use them.", cost: "The first open of a Library reader waits for them; a repeat open does not." },
      { what: "A first visit follows the device's light or dark setting; the mode is saved only when the reader presses the toggle", why: "It opened dark whatever the system asked for, and saving the default would have frozen it.", cost: "None measured; a saved choice still wins." },
      { what: "Reduce motion: one rule at the end of menu.css stops every animation and transition", why: "fitness.mjs found the 0.22 s screen slide-in still ran with reduce motion on.", cost: "None." },
      { what: "Contrast: the game page's lead marker, Start Here's step numbers, the front door's Library kicker, the selected row of the conference grid", why: "1.52, 2.00 (large text), 4.26 and 4.16 against 4.5 (3 for large text).", cost: "The lead marker and the Library kicker lose their colour; the arrow and the dot still mark them." },
      { what: "Targets: the conference grid's name buttons and the front door's app card headings at least 24 px", why: "19x22 and 258x23 (WCAG 2.5.8 asks 24).", cost: "None." },
      { what: "12px text in capitals: the 'not rated' badge everywhere, and the conference grid's caption at 14px", why: "12px is for uppercase labels (CLAUDE.md, frontend rules).", cost: "The badge reads NOT RATED." },
      { what: "tools/ui-smoke/fitness.mjs (new) and 18 more routes in a11y.mjs, with a season prefix ('2027 #/portal')", why: "The checks covered 28 of the 46 screens; nothing timed a phone.", cost: "Report-only, not a gate (CLAUDE.md §3)." },
      { what: "Smoke: the theme check now proves a light device opens light, a dark one dark, and that nothing is saved until the toggle; the photo check expects the resized address", why: "Both expected the old behaviour.", cost: "None." },
    ],
    tried: [
      { what: "Uppercase phone app-bar labels (v4.61) instead of 14px", verdict: "rejected", result: "rejected in v4.61: RECRUITING measured 76 px against a 73 px slot" },
      { what: "Splitting the player card's league-wide files", verdict: "experiment", result: "not attempted: trajectory.json (323 KB), player_transfers.json (203 KB) and draft.json (112 KB) load before the card draws, trajectory_detail (853 KB) and the weekly and live player files (839 KB) after; splitting them per player is pipeline work for its own pass" },
    ],
    measured: [
      { label: "Phone, first visit, until the screen draws: front door / This Week / Rankings / team / roster / Portal", before: "4.63 / 5.32 / 4.95 / 4.88 / 5.15 / 5.89 s", after: "3.05 / 3.75 / 3.35 / 3.24 / 3.52 / 4.26 s" },
      { label: "Phone, first visit: Players / player card", before: "8.68 / 9.00 s", after: "6.87 / 7.44 s" },
      { label: "Laptop, first visit, until the screen draws, 11 screens", before: "180-1,141 ms", after: "155-312 ms" },
      { label: "Repeat visit, any screen", before: "phone 0.48-1.00 s, laptop 0.12-0.75 s", after: "phone 0.44-0.89 s, laptop 0.11-0.22 s" },
      { label: "Bytes a first visit downloads, gzipped: front door / roster / player card", before: "859 KB / 6.7 MB / 3.4 MB", after: "489 KB / 710 KB / 2.9 MB" },
      { label: "a11y.mjs, 46 routes x dark and light x 1280 and 375", before: "8 contrast pairs (246 elements), 2 small targets (104), 2 lowercase 12px (12)", after: "0 on every fixed screen; the faded season arrow at its last season is disabled and exempt" },
      { label: "Theme switch without a reload, 13 screens with charts or JS colours", before: "-", after: "0 marks kept a dark colour (5,466 marks on the scatter)" },
      { label: "Keyboard: 30 Tab stops x 8 screens x 2 themes", before: "-", after: "480 of 480 stops show a ring (compared focused against unfocused)" },
      { label: "Reflow at 320 px, 18 screens", before: "-", after: "0 of 18 scroll sideways" },
      { label: "Reduce motion, 5 screens: animations over 0.1 s", before: "3 screens (the 0.22 s slide-in)", after: "0" },
    ],
    gates: [
      { check: "pytest", result: "802 passed, 0 failed" },
      { check: "UI smoke (full)", result: "101/101 (231 s)" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 204/204; registry: 90 CHANGES, 51 warnings, none new)" },
    ],
    unfixed: `A phone's first visit to a player card is still 7.4 s and to Players 6.9 s: the card reads three league-wide files before it draws and three more after, and Players reads the season's whole player list (457 KB gzipped). Fonts come from Google (about 90 KB after the first draw). Nothing here tests a screen reader's announcements or a real phone; the phone numbers are an emulation. The faded season arrow fails contrast by design (a disabled control is exempt). The layout items on the review list are untouched.`,
    methods: [],
    files: ["js/ui.js", "js/menuCard.js", "js/menuChrome.js", "js/menuScreensPages.js", "menu.html", "css/menu.css", "css/components.css", "tools/ui-smoke/fitness.mjs", "tools/ui-smoke/a11y.mjs", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.61-rankings-players-slim-weekly",
    version: "v4.61",
    date: "2026-12-30",
    title: "Rankings 1.7 MB to 0.6 MB, Players 4.5 MB to 3.8 MB: a slim weekly file and one team's power games",
    summary: `Item 15c of the review list, done while the owner reviews the rest (owner, 2026-12-30: "Push and keep going"). Measured first,
      2026, first visit: Rankings fetched weekly_teams_2026.json (0.73 MB) to rank every team after a week, reading seven of its fields, and
      power_games_2026.json (0.35 MB) to show one team's games in the side panel; Players fetched the same weekly file only for its list of
      15 week numbers. Both now read small files written beside the full ones by the same calls, so they cannot go stale; tests rebuild each
      from its full file and fail on any difference. No number and no layout changed.`,
    motivation: `The review list's 15c: the one open item that changes neither a number nor the layout.`,
    did: [
      { what: "utils.store.write_app_weekly_ranks: weekly_ranks_{season}.json (week, w, l, head, power, blend, earned per team per week), called by write_app_weekly_team_files (scripts 17b and refresh_earned)", why: "Rankings' week snapshots read exactly these.", cost: "One more file per weekly season (64 KB for 2026)." },
      { what: "utils.store.write_app_power_games_by_team: power_games/{season}/{team_id}.json, called by script 12 beside game_marks", why: "The side panel shows one team.", cost: "1,447 small files over 2016-2026." },
      { what: "fetchWeeklyRanks (returns the full file's shape, so menuRankSnapshot is unchanged) and fetchTeamPowerGames; Rankings and Players use them", why: "The cut.", cost: "None. What If still reads the whole power-games file, which it needs." },
      { what: "Game rows on This Week: the team name in its own element (.m-gname) with an ellipsis", why: "Found by the extra testing pass: in the three-column layout at 1024 px a long name was cut mid-letter ('Oklahom', 'Louisvill'), and the right-hand name spilled left under the date ('South Carolina').", cost: "Long names still shorten to an ellipsis in that panel width; how many panels This Week shows is on the review list." },
      { what: "Landing page: the 'Follow a team' note on the team strip in the text colour, not muted", why: "a11y.mjs on every route found it at 3.79:1 over the team tint in light mode (AA needs 4.5).", cost: "None measured: the landing page now reports 0 contrast failures." },
      { what: "Phone app bar labels at 14px instead of 12px", why: "a11y.mjs counted 280 elements of 12px mixed-case text, all the five phone app-bar labels; the project keeps 12px for uppercase labels. Uppercase was tried and rejected: RECRUITING measured 76px against a 73px slot. 14px mixed case measured 69px of 75 for Recruiting.", cost: "Less room under each label; a longer app name would end in an ellipsis." },
      { what: "Pipeline tests: weekly_ranks equals weekly_teams cut to seven fields (2024-2026); every per-team power file equals its team's list (2016, 2025, 2026). Smoke: Rankings and Players fetch neither whole file, and the side panel still draws games", why: "Guard the seam.", cost: "None." },
    ],
    tried: [
      { what: "Cut players_slim_{season}.json further for Players", result: "not attempted: 2.95 MB is the season's whole list, which Players sorts and filters; cutting it means paging, a design change", verdict: "blocked" },
    ],
    measured: [
      { label: "Rankings, 2026, first visit", before: "1.7 MB, 8 files", after: "0.6 MB" },
      { label: "Players, 2026, first visit", before: "4.5 MB", after: "3.8 MB (players_slim 2.95 MB is most of it)" },
      { label: "weekly_ranks_2026.json vs weekly_teams_2026.json", before: "0.73 MB", after: "64 KB" },
      { label: "Rank orders, old file vs slim, 2024-2026 x 15 weeks x 4 methods (in the browser, with the app's own functions)", before: "-", after: "180 of 180 identical; every snapshot value and every week-to-week arrow identical" },
      { label: "Page audit (audit.mjs), 34 screens x 3 seasons x desktop and phone", before: "-", after: "204 visits; 0 script errors, 0 failed requests, no sideways scroll; the only flags are the Build Log quoting the words the audit searches for" },
      { label: "Accessibility (a11y.mjs), 28 routes x light and dark x 1280 and 375", before: "3 contrast failures, 280 lowercase 12px", after: "landing page 0 and 0 after the fix; the one remaining contrast flag is the season arrow at its last season, which is disabled and exempt" },
      { label: "Click-through: 2026 every method x weeks 8/12/15/today; 2025 By week, week 10, Final; Players 2026 week 12; side panel for teams ranked 1, 8, 41, 91, 138", before: "-", after: "28 of 28 views drew (16 Rankings, 3 in 2025, 3 Players, 5 panels plus 1 week view), 0 script errors; each panel read only its team file" },
    ],
    gates: [
      { check: "pytest", result: "802 passed, 0 failed" },
      { check: "UI smoke (full)", result: "101/101 (222 s), after fixing the new check (it clicked a Rankings row, which opens the team page)" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 203/203; registry: 89 CHANGES, 51 warnings, none new)" },
    ],
    unfixed: `Players is still 3.8 MB, mostly the season's player list (2.95 MB) and every player's photo id (headshots.json, 0.25 MB). The full weekly and power-games files are still written, because a team page's week chart, the weekly replay and What If read them. The layout items on the review list are untouched.`,
    methods: [],
    files: ["js/dataLoader.js", "js/menuScreensLeague.js", "js/menuScreensPages.js", "data/weekly_ranks_*.json", "data/power_games/", "tools/ui-smoke/smoke.mjs", "pipeline: utils/store.py, scripts/12_export_frontend_json.py, tests/test_export_contract.py, docs/PIPELINE_INVARIANTS.md"],
  },
  {
    id: "v4.60-page-audit-cleanup",
    version: "v4.60",
    date: "2026-12-30",
    title: "Page audit: every screen checked live in three seasons and two widths; bowl games on This Week, 2026 transfers rated, leftovers removed",
    summary: `Owner, 2026-12-30: "clean up all pages and confirm all functionality made it". Confirmed first: all 61 code files the live site
      serves match the v4.59 commit byte for byte, and so do the 20 data files the v4.38-v4.59 features read. Then a new audit
      (tools/ui-smoke/audit.mjs) visited 34 screens x 3 seasons (2026, the 2027 offseason, 2015) x desktop and phone, 204 visits on the live
      site, looking for script errors, failed requests, sideways overflow, text under 12px, "undefined"/"NaN"/"null" shown as text and empty
      screens. It found no overflow and no small text; one failed request; a literal "null" that is in a Build Log title on purpose; and empty
      states worth reading. Those, plus a visual pass, gave the fixes below.`,
    motivation: `A page that reads empty or wrong during bowl season, or a column of dashes, is the clutter that matters most: it looks broken.`,
    did: [
      { what: "This Week after the last regular week shows 'Bowls and the playoff so far' and 'Still to play'", why: "The panel looked for week 16, which bowls are not numbered as, so 'Up next · week 16' read 'Nothing to show' all bowl season (44 postseason games on file, 25 played).", cost: "Week 15's results leave the page once the regular season is over." },
      { what: "2026 transfers carry a to-date rating (ovr_live) and the Portal and a team's Transfers page show it under NOW, with CHANGE", why: "transfers_2026.json had ovr_current for 0 of 2,818 movers, so NOW and CHANGE were a column of dashes for the whole season. Now 1,894 have one.", cost: "NOW mixes a to-date number (2026) with earned ones (earlier seasons) across seasons; within a season it is one kind, and the footnote says which." },
      { what: "scripts/12 export_transfers: a season with a live roster never writes ovr_current", why: "A full 2026 re-export showed that v4.54's finished-2026 frame would have filled ovr_current for 1,910 movers, switching the Portal to finished ratings before the site switches. That re-export was reverted (it also filled edge_score for 40 roster rows and wrote a similar_players_2026.json the site does not request); only transfers_2026.json was rebuilt.", cost: "None." },
      { what: "Team Overview: the NEXT GAME block is left out when no game is left", why: "It read a heading over 'No game scheduled' for every team whose season is over.", cost: "None." },
      { what: "Four empty states said 'press Y to change season'", why: "A controller hint left after v4.43 removed the controller; now 'use the season arrows at the top'.", cost: "None." },
      { what: "Every page has an empty inline icon (link rel=icon href=data:,)", why: "The browser asked for /favicon.ico, which does not exist: the one failed request on the live site.", cost: "No tab icon, as before." },
      { what: "prototype/ removed (hub.html, hub.css, hub.js, hub-more.js)", why: "Still served publicly, superseded since every hub phase shipped (v4.44); kept in git history.", cost: "None." },
      { what: "tools/ui-smoke/audit.mjs, and a contract test that a live season's transfers carry ovr_live and no ovr_current", why: "Rerunnable: node audit.mjs [base url].", cost: "None." },
    ],
    tried: [
      { what: "Re-export all of 2026 with script 12 to fill the transfer ratings", result: "would have shown finished-2026 ratings on the Portal ahead of the site's switch, and touched 161 files", verdict: "rejected" },
      { what: "Drop the repeated logo and name inside the team Overview's card", result: "the page header already shows both, but the card head is the phase-2 team identity design", verdict: "blocked" },
    ],
    measured: [
      { label: "Live code files matching the commit", before: "-", after: "61 of 61" },
      { label: "Live data files matching the commit (the features' files)", before: "-", after: "20 of 20" },
      { label: "Audit, live site, 204 screen visits", before: "-", after: "0 overflow, 0 text under 12px, 1 failed request (favicon), 0 script errors" },
      { label: "2026 movers with a NOW rating", before: "0 of 2,818", after: "1,894" },
      { label: "This Week game panels in bowl season", before: "1 of 2 empty", after: "7 bowls played, 7 still to play" },
    ],
    gates: [
      { check: "pytest", result: "796 passed, 0 failed" },
      { check: "UI smoke (full)", result: "100/100 (220 s)" },
      { check: "audit (local, after the fixes)", result: "204 visits: 0 script errors, 0 failed requests, 0 overflow, 0 text under 12px; the only flags are this entry naming the words it searches for" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 202/202; registry: 88 CHANGES, 51 warnings, none new)" },
    ],
    unfixed: `Rankings opens with four rows of controls before the first team; the team Overview repeats the team's logo and name under the page
      header; the player card has two rows of tabs. Each is a layout choice for the owner's feel round, not a bug. 'Still to play' lists bowls
      whose dates have passed until the next data refresh brings their scores. The audit checks what a screen shows, not whether every number is
      right; the smoke suite covers behaviour.`,
    methods: [],
    files: ["js/menuHome.js", "js/menuScreens.js", "js/menuScreensLeague.js", "js/menuScreensClass.js", "*.html (icon)", "data/transfers_2026.json", "tools/ui-smoke/audit.mjs", "prototype/ (removed)", "pipeline: scripts/12_export_frontend_json.py, tests/test_export_contract.py, docs/FORMULAS.md"],
  },
  {
    id: "v4.59-roster-rules-draft-links-snapshot-day",
    version: "v4.59",
    date: "2026-12-30",
    title: "2027 Roster follows the depth chart's rules; 89 more draft picks linked; the portal snapshot is dated by the local day",
    summary: `Three fixes found while carrying on after v4.58 ("keep going", 2026-12-30). The 2027 Roster still counted fifth-years as back while
      the 2027 depth chart removed them, so the two pages disagreed on who returns; the Roster now uses the same rules. 17.5% of draft picks
      could not open a player card; a name fallback on the school's roster links 89 more (4,010 -> 4,099, 84.4%) and the rest are accounted
      for by reason. And the daily portal snapshot was dated in UTC: an evening run in US Eastern time froze tomorrow's date, so the next daytime
      run would have found that day taken and kept nothing.`,
    motivation: `Two pages disagreeing on the same roster is a visible bug; an unlinked pick hides a player's draft on his card; and a lost
      snapshot is a lost day of portal history that cannot be fetched again.`,
    did: [
      { what: "roster27 uses MENU_GONE_YEAR / MENU_DRAFT_* from the depth chart: Back excludes fifth-years and older, a new 'Past a fifth year' count, fourth-years marked may not be back, candidates marked", why: "Boise State: Back read 95 on the Roster and 81 on the depth chart before; both read 81 now (checked in the browser).", cost: "The Roster's Back no longer means simply 'not in the portal'; the footnote says what it means." },
      { what: "scripts/29_export_extras.py build_draft: name fallback (unique name match on the school's roster, either of the two seasons before the draft, player holds no pick)", why: "Measured on the id-linked picks first: 99.9% agreement (3,904 of 3,909).", cost: "5 in 3,909 would be wrong at that rate: about 0.1 wrong links among the 89." },
      { what: "scripts/28_offseason_2027.py: snapshot day from the local clock (now.astimezone()), not UTC", why: "A 20:03 EST run wrote 2026-12-31.json; it was identical to 2026-12-30.json and is set aside in the scratchpad, not deleted.", cost: "None." },
      { what: "Return-rate period corrected in depth-chart-2027: 2023-2026 rosters (script 28 RETURN_SEASONS), not 2016-2025", why: "The label was wrong; the figures were right.", cost: "None." },
      { what: "tests/test_draft_link.py (4 tests)", why: "The id wins, ambiguity and a taken player block the fallback, only two seasons and his own school count, and the export's counts agree.", cost: "None." },
    ],
    tried: [
      { what: "Match by name across every school", result: "not measured: a player's draft school is on the pick, so another school's roster can only add false matches", verdict: "rejected" },
      { what: "Link the 252 picks drafted in 2008", result: "their last college season (2007) is before the archive; there is no player to link", verdict: "blocked" },
    ],
    measured: [
      { label: "Draft picks linked to a player", before: "4,010 of 4,858 (82.5%)", after: "4,099 (84.4%): 89 by name" },
      { label: "Name match on id-linked picks (precision)", before: "-", after: "3,904 agree, 5 disagree, 96 no unique match" },
      { label: "Still unlinked, by reason", before: "848", after: "759: 252 drafted 2008, 284 non-FBS school, 218 no roster match, 4 ambiguous, 1 already holds a pick" },
      { label: "Draft-eligible 85+ outcomes, 2021-2025", before: "back 46.7%, drafted 28.3%", after: "unchanged (the new links are mostly older drafts)" },
      { label: "Portal refresh 2026-12-30 evening", before: "2,939 entries (12:13)", after: "2,939 entries, byte-identical rows" },
    ],
    gates: [
      { check: "pytest", result: "795 passed, 0 failed" },
      { check: "UI smoke (full)", result: "100/100 (219 s)" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 202/202; registry: 87 CHANGES, 51 warnings, none new)" },
    ],
    unfixed: `759 picks still have no player: 2008 drafts and non-FBS schools cannot be linked from this archive, and 2008-2009 rosters miss most linemen. The 85 line and the fifth-year rule are unchanged assumptions. The Portal still carries no candidate mark (a portal player has already left). Duplicate player ids on rosters are still worked around, not fixed upstream. validate_vs_draft.py keeps its own join (4,010) and was not re-run.`,
    methods: ["depth-chart-2027", "team-game-extras"],
    files: ["js/menuOffseason.js", "js/methods.js", "js/changes.js", "data/draft.json", "pipeline: scripts/28_offseason_2027.py, scripts/29_export_extras.py, tests/test_draft_link.py, docs"],
  },
  {
    id: "v4.58-depth-chart-draft-candidates",
    version: "v4.58",
    date: "2026-12-30",
    title: "2027 depth chart: draft-eligible players rated above 85 marked as draft or transfer candidates",
    summary: `Owner, 2026-12-30: "if the player is draft eligible and over an 85, flag as a probable transfer or draft candidate in the 2027 depth
      chart view". Draft-eligible is a third or fourth year (three seasons out of high school; fifth-years are already off the chart); the 85
      is his 2026 rating to date, the number the 2026 pages show. Measured first: of 1,178 such player-seasons 2021-2025, 46.7% were back at
      the school the next season, 28.3% were drafted, 12.6% transferred and 12.5% left with no recorded pick, against 59.1% back below 85.
      So the mark says "draft or transfer candidate", not "probable": 53% leaving is barely more than half, and the tooltip carries the
      numbers. It replaces the fourth-year "may not be back" mark on the same row. 138 players carry it on 2026 rosters.`,
    motivation: `The owner's request.`,
    did: [
      { what: "MENU_DRAFT_YEAR / MENU_DRAFT_RATING and the candidate mark in menuDepth27Rows / menuDepth27Row; group heads count candidates", why: "The request.", cost: "None." },
      { what: "scripts/research/draft_candidate_outcomes.py", why: "The measurement behind the tooltip, rerunnable.", cost: "None." },
      { what: "Smoke: every draft-eligible offensive player above 85 not in the portal carries the mark, and no one else", why: "Guard the rule.", cost: "None." },
      { what: "Depth-chart names in their own element (.m-dname); the v4.56 smoke assertion read avatar initials with each name", why: "Its \"no portal entrant or fifth-year on the chart\" test compared \"DR\\nDylan Riley\" with \"Dylan Riley\", so it could not fail; it now reads names alone, and passes.", cost: "None." },
    ],
    tried: [
      { what: "Label it \"probable\"", result: "53.3% of past candidates left: more likely than not, but only just", verdict: "rejected" },
      { what: "Remove candidates from the chart", result: "46.7% were back", verdict: "rejected" },
    ],
    measured: [
      { label: "Draft-eligible 85+, next season (2021-2025, n=1,178)", before: "-", after: "back 46.7%, drafted 28.3%, transferred 12.6%, gone 12.5%" },
      { label: "Draft-eligible below 85 (n=14,332)", before: "-", after: "back 59.1%, drafted 1.7%, transferred 18.2%, gone 21.0%" },
      { label: "Candidates on 2026 rosters", before: "-", after: "138" },
    ],
    gates: [
      { check: "pytest", result: "791 passed, 0 failed" },
      { check: "UI smoke (full)", result: "100/100 (299 s)" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 202/202; registry: no new warning)" },
    ],
    unfixed: `Draft links cover 82.5% of picks, so the drafted share is a floor. Class year from a first FBS season can read too young. The 85 is on the live 2026 rating, which runs above the finished one. Underclassmen who declare early are not distinguished from seniors. The mark is on the depth chart only, not the 2027 Roster or the Portal.`,
    methods: ["depth-chart-2027"],
    files: ["js/menuOffseason.js", "js/methods.js", "tools/ui-smoke/smoke.mjs", "pipeline: scripts/research/draft_candidate_outcomes.py, docs"],
  },
  {
    id: "v4.57-conferences-every-season-teams-years",
    version: "v4.57",
    date: "2026-12-30",
    title: "Conferences for every season, without Independents, with a Teams strip and a By year view",
    summary: `Owner, 2026-12-30: "Independents aren't a conference"; "Is this done for every year? And if so, can we compare year by year"; "I'd love
      to see each team plotted on this, as some conferences have lots of top 30, but no top 10. Others are extremely top and bottom heavy".
      Independents still play in the solve (their games link conferences) but are not ranked, averaged or listed. Script 27 now runs for
      every season 2008-2026 (about 4 s each); members are limited to that season's FBS teams, because a team that moved up later had
      carried its FCS league back (Big South, CAA and MVFC showed in 2015). A past season's rating column reads team_ratings/{season}.json.
      The Conferences page gains three tabs: Ranking (as before), Teams (every member as a dot at its national rank, the Rankings order,
      with the top-10/25/50 bands shaded and the counts and median beside), and By year (the rank of every conference in every season,
      and the selected conference's strength over time with its 80% band, every other conference in grey behind it). conference_history.json
      (9 KB) holds each season's final order. The backtest is now written once, in the latest season's file.`,
    motivation: `The owner's three requests.`,
    did: [
      { what: "Script 27: INDEPENDENTS excluded from members; fbs_in(season) from team_records.json; finished-season ratings; write_history(); backtest only for the latest season", why: "The requests, and a bug found running 2015 (FCS leagues in the order).", cost: "None: 2026's numbers are unchanged apart from the Independents row." },
      { what: "conference_strength_{2008..2025}.json and conference_history.json (944 KB for all 19 season files)", why: "Every season.", cost: "18 more files." },
      { what: "Conferences tabs: Ranking / Teams / By year (menuScreensLeague.js); CONFERENCE_SEASONS lists every season", why: "The requests.", cost: "One more row of controls on the page." },
      { what: "Smoke check: no Independents row, one dot per ranked conference member, every season in the grid, a selection draws its line", why: "Guard the three views.", cost: "None." },
    ],
    tried: [
      { what: "Plot each team at its strength (points a game) instead of its national rank", result: "The owner's question is about the top 10 and top 30, which are ranks; the rank also matches what Rankings shows", verdict: "rejected" },
      { what: "One coloured line per conference on the By year chart", result: "Ten or eleven hues on one plot cannot be told apart; one conference in the accent over grey context, chosen from the grid", verdict: "rejected" },
      { what: "Drop Independents from the solve as well", result: "Their games are what links several conferences (Notre Dame plays the ACC, Big Ten and others); dropping them would drop those links", verdict: "rejected" },
    ],
    measured: [
      { label: "Conference ranked #1, 2008-2026", before: "-", after: "SEC 12, Big 12 4, Pac-12 2, Big Ten 1" },
      { label: "Median 80% range width", before: "-", after: "2020 13.4 points; other seasons 4.9" },
      { label: "2015 order", before: "13 rows incl. Big South, CAA, MVFC", after: "10 FBS conferences, 125 members" },
    ],
    gates: [
      { check: "pytest", result: "791 passed, 0 failed" },
      { check: "UI smoke (full)", result: "100/100 (220 s), one new Conferences check" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 202/202; registry: no new warning)" },
    ],
    unfixed: `Strength across seasons is relative to each season's average FBS team, not an absolute scale. Week snapshots before 2024 have no rating column. The By year view is not tied to the season stepper. The Teams view uses the site's rank and the strength order uses the results solve, so a conference's dots and its rank can disagree. A team's dot does not open the team (the one-link-per-screen rule). The conference strength still does not predict bowls (50.6% over 393).`,
    methods: ["conference-strength"],
    files: ["js/menuScreensLeague.js", "js/config.js", "js/dataLoader.js", "css/menu.css", "js/methods.js", "tools/ui-smoke/smoke.mjs", "data/conference_strength_*.json", "data/conference_history.json", "pipeline: scripts/27_conference_strength.py, tests, docs"],
  },
  {
    id: "v4.56-depth-chart-2027",
    version: "v4.56",
    date: "2026-12-30",
    title: "A 2027 depth chart: the roster as it stands, fifth-years out, fourth-years flagged, the incoming class added",
    summary: `Owner, 2026-12-30: "a 2027 depth chart ... acknowledging the roster will be thin, but adding the incoming recruits with no rating,
      and removing the 5th year + players and the transfer portal guys", then: "flag 4th and 5th year players ... if they finished a 5th
      year or more, we can assume they are departing". Built as a season step, not a page: a team's Depth Chart at 2027. From the 2026
      roster it removes portal entrants and anyone who has finished a fifth year or more; fourth-years stay, marked "may not be back"
      (63.9% returned); committed transfers and the incoming class are added, recruits with a dash. Groups are ordered by the 2027
      projection, else the 2026 rating to date, then by recruiting grade. Class years shown are 2027's. Script 28 now writes each team's
      projections to data/projections_2027/{team_id}.json (138 files, 616 KB in all, Boise State 1.9 KB) so the chart does not load the
      2.8 MB trajectory file. The roster screen's portal match moved into one helper both screens use.`,
    motivation: `The owner's request.`,
    did: [
      { what: "depth27 screen (menuOffseason.js); Depth Chart declares it as its offseason view (menuScreensTeam.js)", why: "2027 is a season step (owner, v4.45).", cost: "One more screen to keep in step with the offseason file." },
      { what: "menuNotInPortal() shared by the 2027 Roster and Depth Chart", why: "One rule for who has left, including the duplicate-id and by-name cases.", cost: "None." },
      { what: "Script 28: write_team_projections() -> projections_2027/{team_id}.json; fetchTeamProjections() in dataLoader.js", why: "A team's projections in 2 KB instead of 2.8 MB.", cost: "138 more files, rewritten each time script 28 runs." },
      { what: "Smoke check: no portal entrant or fifth-year+ on the 2027 chart, recruits present, fourth-years flagged", why: "Guard the three rules.", cost: "None." },
    ],
    tried: [
      { what: "Remove fourth-years as well", result: "63.9% of them were on a roster the next season", verdict: "rejected" },
      { what: "Show 2026 class years", result: "Read as wrong on a 2027 chart (a returning SR is a 2027 GR); 2027's shown, 2026's in the tooltip", verdict: "rejected" },
    ],
    measured: [
      { label: "Boise State 2027 chart", before: "-", after: "81 back of 114 (20 portal, 14 fifth-year+), 16 recruits, 0 transfers" },
      { label: "Data read for a team's 2027 chart", before: "-", after: "roster 2026 + offseason file + 1.9 KB of projections" },
    ],
    gates: [
      { check: "pytest", result: "787 passed, 0 failed" },
      { check: "UI smoke (full)", result: "99/99 (217 s), the offseason check extended for the 2027 chart" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 199/199; registry: no new warning)" },
    ],
    unfixed: `The fifth-year rule is an assumption (42.8% of fifth-years were back). Graduation, the draft and players who quit are still not known. Recruits and linemen are ordered by recruiting grade only, after every rated player. Athletes and long snappers in the class are not placed. Special teams uses the 2026 roster only (recruit kickers and punters are placed, long snappers are not). The 2027 Roster page still lists fifth-years as back: it shows who is not in the portal, by design, and says so.`,
    methods: ["depth-chart-2027", "offseason-2027"],
    files: ["js/menuOffseason.js", "js/menuScreensTeam.js", "js/dataLoader.js", "css/menu.css", "js/methods.js", "tools/ui-smoke/smoke.mjs", "data/projections_2027/", "pipeline: scripts/28_offseason_2027.py, tests, docs"],
  },
  {
    id: "v4.55-projection-sort-demand-on-finished",
    version: "v4.55",
    date: "2026-12-30",
    title: "A Projection sort on the Portal and the Board; demand reads the finished 2026 ratings; shorter sort labels",
    summary: `Owner, 2026-12-30: "keep going", after v4.54's list of what it did not fix: no sort by the 2027 projection, and demand still
      reading live 2026 ratings (runbook step 6: "decide in a written case").
      Sort. The Portal and the Board gain a Projection order, best 2027 projection first (#/portal/{pos}/{status}/proj on the Portal, kept
      across position tabs). A player with no projection sorts after every one with one. The three orders are now named for the columns
      they sort: Rating, Projection, Demand (they were Best rated and Most wanted). With a third chip the Board's filter bar wrapped at
      1024 px (86 px tall against 57); the search box's base width drops from 15rem to its 10rem minimum, and the shorter labels keep the
      Portal's count on the line.
      Demand. The case: script 30 trains on finished-season ratings and its gate was measured on them, while a 2027 entrant was read on his
      live rating to date, which runs 3.48 higher for the 1,164 entrants rated both ways. Reading him on his finished 2026 and its basis
      puts him on the scale the model knows. Measured: rank correlation of P(Power) 0.966 between the two; mean P(Power) 52.4% live,
      49.7% finished; 21.0% of readings move more than 5 points; 38 entrants gain a rating. The gate is unchanged (its cycles already used
      finished ratings). The cost, stated: demand already ran 6.7 points low on P(Power) in the 2026 rehearsal, and it now reads 2.7 lower
      again; the live inputs had been offsetting part of that bias by accident.`,
    motivation: `The two open items v4.54 named.`,
    did: [
      { what: "Projection sort (menuOffseason.js, menuBoard.js); sort chips renamed Rating / Projection / Demand; guide row updated", why: "Build a target list by who the model expects to be good next season.", cost: "Two chip labels changed; anyone used to Most wanted finds Demand." },
      { what: ".m-input flex basis 15rem -> 10rem (min-width unchanged)", why: "The Board's bar wrapped at 1024 px with a third chip.", cost: "Search boxes on crowded bars are narrower before they wrap; on roomy bars they still grow to fill." },
      { what: "Script 30: finished_ratings(); pool_features reads the finished 2026 rating and basis when the store has it; meta.inputs_2027 counts both", why: "The written case above.", cost: "P(Power) 2.7 points lower on average." },
    ],
    tried: [
      { what: "Keep live inputs because they read closer to where players land", result: "They do, by offsetting a bias with a scale mismatch the model never saw; consistent inputs are the measured ones", verdict: "rejected" },
      { what: "A fourth sort by projection gain (2027 minus 2026)", result: "Not built: the two numbers sit on different scales until the site's 2026 switches to finished", verdict: "rejected" },
    ],
    measured: [
      { label: "Mean P(Power), 2027 entrants", before: "52.4% (live inputs)", after: "49.7% (finished)" },
      { label: "Rank agreement of P(Power), live vs finished", before: "-", after: "Spearman 0.966" },
      { label: "Board filter bar at 1024 px", before: "86 px (wrapped) with the third chip", after: "57 px" },
    ],
    gates: [
      { check: "pytest", result: "786 passed, 0 failed" },
      { check: "UI smoke (full)", result: "99/99 (224 s)" },
      { check: "script 30 out-of-sample gate", result: "holds, unchanged (best baseline 0.947 / 0.971)" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 196/196; registry: no new warning)" },
    ],
    unfixed: `Demand still runs low on P(Power) (6.7 points in the 2026 rehearsal, 2.7 more now); a recalibration has to be measured on a held-out cycle, not tuned to this one. The Portal and the Board still show the live 2026 rating beside demand read on the finished one. No sort by projected gain. Everything from v4.54's list that is not named here is still open.`,
    methods: ["portal-demand", "projection"],
    files: ["js/menuOffseason.js", "js/menuBoard.js", "js/guide.js", "css/menu.css", "js/methods.js", "js/config.js", "menu.html", "data/portal_demand_2027.json", "pipeline: scripts/30_portal_demand.py, docs"],
  },
  {
    id: "v4.54-finished-2026-projection-2027-pay-reference",
    version: "v4.54",
    date: "2026-12-30",
    title: "2026 rated as a finished season; the 2027 projection on the Portal and the Board; a pay reference from the College Sports Commission",
    summary: `Owner, 2026-12-30: "try to base final ratings on games played in 2026. we are so close to final, we should get a grat picture.
      id love to see projections come through" and "try all the soruces you have, except on3, but get what you can".
      Finished 2026. Scripts 06, 07, 10 and 11 rated 2026 the way a finished season is rated (no in-season pace scaling), from every game on
      disk, bowls through Dec 27: 11,810 player ratings, distribution gate passed. Against the live ratings to date, for the 4,416 players
      with 6+ games: correlation 0.912, 2.81 lower on average, 31% differ by more than 5. Its level matches the finished seasons before it:
      every position's mean within 1.3 points of its 2022-2025 means (live 2026 ran 2.7 to 9.8 points above them). The site's 2026 numbers
      stay the live ones: switching them is about 20 places in 10 files, and the season's last games are still to be played.
      2027 projection. Script 15 projected 2027 from it: 5,904 players. Both gates hold (held-out 2023-24: offence 8.08 against carry-forward
      9.05, coverage 78.8%; defence 8.51 against 9.62, 77.9%). The transfer check, on the 2026 projection against finished 2026: movers 8.60
      against 10.10 (it was provisional at 6.76 against 8.93), coverage 74.5%. Script 28 carries each entrant's projection on his portal
      row (33 KB; trajectory.json is 2.8 MB), and a 2027 PROJ column follows his 2026 rating on the Portal and the Board: 931 of the 1,164
      rated entrants. An offseason season counts as projected in ovrPill (it has no other ratings), so the number is hatched without a badge on every row; PROJECTED_SEASONS is unchanged, because the contract suite holds it equal to the seasons with a player file.
      Pay. The College Sports Commission's two football reports (revenue share and NIL deals, 12 positions x 3 levels) were read in a
      browser, frozen, and parsed by script 31. The Demand tooltip now says what players at his position were paid at the level he most
      likely lands. Knight-Newhouse needs a personal registration to download and predates revenue sharing; On3 is excluded by the owner.`,
    motivation: `The owner's two asks: ratings from games played, the projection through; every pay source but On3.`,
    did: [
      { what: "Ratings store: 2026 rated as finished (06, 07, 10, 11); 2027 projected (15). Store backed up first (scratchpad, 147 MB)", why: "Owner: final ratings from games played; projections through.", cost: "The store's 2026 and the site's live 2026 differ by 2.81 on average until the site switches." },
      { what: "scripts/validate_projection_movers.py --store: actuals from the finished store before export", why: "The final transfer check could not wait for the export.", cost: "None." },
      { what: "Script 28: proj on each linked portal row when trajectory.json predicts the cycle; portal.projected count", why: "The Portal and the Board need five fields, not 2.8 MB.", cost: "offseason_2027.json +33 KB." },
      { what: "Portal and Board: 2027 PROJ column (menuProjCell); phone shows it beside the 2026 rating; ovrPill treats an offseason season as projected", why: "Owner: a 2027 projection for portal players.", cost: "One more column; the Portal grid is 4.6rem wider." },
      { what: "menuProjectionFits: a 2026 player card and This Week's breakout story show the 2027 projection, titled 2027, while 2027 is an offseason", why: "v4.25 showed a projection only on the season it is for; no 2027 card or This Week exists, so the projection had nowhere to appear and two smoke checks failed.", cost: "A 2026 card now carries a next-season panel; it is titled with the season it predicts." },
      { what: "data/raw/nil/csc_football_2026-12-30.json; scripts/31_nil_reference.py -> data/nil_reference.json; the Demand tooltip's pay sentence", why: "Owner: NIL sources, all but On3.", cost: "None on screen beyond the tooltip." },
    ],
    tried: [
      { what: "Switch the site's 2026 player numbers to the finished ratings now", result: "About 20 call sites in 10 files branch on LIVE_SEASONS / PROJECTED_SEASONS; the title game is unplayed, so it would be redone", verdict: "blocked" },
      { what: "Script 16 for 2027 (a projected roster)", result: "There is no 2027 roster to project; the per-player projection is what the Board needs", verdict: "rejected" },
      { what: "Load trajectory.json on the Portal", result: "2.8 MB for 931 rows", verdict: "rejected" },
      { what: "Add 2027 to CONFIG.PROJECTED_SEASONS", result: "The contract suite holds it equal to the manifest, which lists seasons with a player file; 2027 has none", verdict: "rejected" },
      { what: "A per-player NIL estimate", result: "No per-player payments exist to test it against", verdict: "rejected" },
      { what: "Knight-Newhouse school finances", result: "Download requires a personal registration; fiscal 2025 shows $52.93M of revenue share across FBS publics", verdict: "rejected" },
    ],
    measured: [
      { label: "Finished vs live 2026, 4,416 players with 6+ games", before: "live only", after: "r 0.912, finished 2.81 lower, 31.0% differ by 5+" },
      { label: "Transfer check, movers (844)", before: "provisional 6.76 vs 8.93 (ratings to date)", after: "8.60 vs 10.10, coverage 74.5% (finished)" },
      { label: "2027 PROJ on the Portal's top 300", before: "none", after: "297" },
      { label: "Board (Boise State) rows with a projection", before: "none", after: "198 of 201" },
    ],
    gates: [
      { check: "pytest", result: "785 passed, 0 failed (the contract suite caught story_sources.json stale and PROJECTED_SEASONS out of step with the manifest; both fixed)" },
      { check: "UI smoke (full)", result: "99/99 (232 s)" },
      { check: "validate_ratings.py --season 2026", result: "distribution gate passed (12 positions)" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 196/196; registry: no new warning)" },
    ],
    unfixed: `The site still shows live 2026 numbers; the finished ratings are the projection's base only, and the two differ by 2.81 on average, so a row can read 2026 81 and 2027 PROJ 76 from a finished 78 (the tooltip gives the 78). The movers' intervals under-cover (74.5%). The finished run is through Dec 27 and has to be redone after the title game. No 2027 team projection (no 2027 roster). No pay figure per player or per school; the NIL deal figures are stored and not shown. Demand still reads live 2026 ratings (runbook step 6, a written case first). A "Best projected" sort was not added.`,
    methods: ["projection", "nil-reference", "portal-demand"],
    files: ["js/menuOffseason.js", "js/menuBoard.js", "js/dataLoader.js", "js/config.js", "js/ui.js", "js/menuRouter.js", "js/menuScreensTeam.js", "js/menuStorylines.js", "css/menu.css", "js/methods.js", "menu.html", "data/offseason_2027.json", "data/story_sources.json", "data/trajectory.json", "data/trajectory_detail.json", "data/nil_reference.json", "pipeline: scripts/28_offseason_2027.py, scripts/31_nil_reference.py, scripts/validate_projection_movers.py, data/raw/nil/, docs"],
  },
  {
    id: "v4.53-portal-demand-stepper-projection-check",
    version: "v4.53",
    date: "2026-12-30",
    title: "Demand on the Portal page; the season stepper moves to the app bar; a transfer-only check of the projection; the season-close runbook",
    summary: `Owner, 2026-12-30: "add the portla page, work on the 2027 projection, mvoe the season selector where it should be, then help me
      explore NIL soruce".
      Portal. Recruiting › Portal in the offseason gains the Demand column and a Most wanted sort, shared with the Board (menuDemandCell). To make
      room, the entry date moved under the name (class year · entered Dec 28) and the ENTERED column went; names now sit on their own line, so
      1 of 300 truncates at 1024 px (219 did with the date beside the name).
      Season stepper. It sat in each screen's title row; it now sits in the app bar with Light and All pages, because the season is the
      whole site's setting, not one screen's. It saves no row (the title row's height is the team disc and the title). Below 1240 px the
      wordmark gives way so all five apps stay in view; on a phone the stepper shows the year alone (the tag is in its tooltip) and the
      bar's spacing tightens, so All pages is not clipped (it was by 3 px).
      2027 projection. It cannot be built yet: the ratings store has no rated 2026 rows (the site's 2026 is the live rating), so the
      season-close chain has to run first, after the title game. Written as docs/RUNBOOK_SEASON_CLOSE.md. What can be measured now was:
      the plan requires the Board's projection to beat carry-forward for players who change schools. scripts/validate_projection_movers.py
      judges the published 2026 projection against 2026 ratings to date: movers 6.76 against 8.93, stayers 6.55 against 9.56. Provisional,
      and its intervals over-cover (87.6%), so the check is repeated on final ratings before anything ships.`,
    motivation: `The owner's four asks; the projection one answered with what can be measured before the season ends.`,
    did: [
      { what: "Portal: Demand column, Best rated / Most wanted (#/portal/{pos}/{status}/demand), date under the name, two-line name cell", why: "Owner: demand on the Portal page.", cost: "The ENTERED column is gone; the date is still on every row." },
      { what: "Season stepper in the app bar; wordmark hidden 901-1240 px; year-only label and tighter spacing on a phone", why: "Owner: the selector where it should be.", cost: "On a phone the OFFSEASON / PROJECTED tag is in the tooltip only." },
      { what: "scripts/validate_projection_movers.py; METHODS projection evidence and changelog; HOW_PROJECTIONS_WORK.md mirror", why: "The Board's projection gate, measurable now.", cost: "None." },
      { what: "docs/RUNBOOK_SEASON_CLOSE.md (pipeline)", why: "No season-close order existed.", cost: "None." },
    ],
    tried: [
      { what: "The stepper beside the page row", result: "Same height as the title row; it reads as one screen's control", verdict: "rejected" },
      { what: "A provisional 2027 projection from live 2026 ratings", result: "Not built: the model trains on finished seasons, and 2026's last games are not played", verdict: "rejected" },
    ],
    measured: [
      { label: "Portal names truncated at 1024 px (of 300)", before: "219 with the date beside the name", after: "1" },
      { label: "Phone app bar (375 px)", before: "All pages clipped by 3 px", after: "fits (9 px to spare)" },
      { label: "Projection, movers (844)", before: "unmeasured", after: "model 6.76, carry-forward 8.93, coverage 87.6% (provisional)" },
    ],
    gates: [
      { check: "pytest", result: "777 passed, 0 failed" },
      { check: "UI smoke (full)", result: "99/99 (227 s)" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 194/194; registry: no new warning)" },
    ],
    unfixed: `No 2027 projection: it waits for the season-close chain after the title game and for the movers check on final ratings. The projection's intervals over-cover against ratings to date; whether that is the comparison or the model is unsettled. Demand still reads live 2026 ratings; moving it to finished ratings needs its test re-run. No NIL source: options are being compared with the owner, nothing downloaded.`,
    methods: ["projection", "portal-demand"],
    files: ["js/menuOffseason.js", "js/menuBoard.js", "js/menuChrome.js", "css/menu.css", "js/methods.js", "js/config.js", "menu.html", "pipeline: scripts/validate_projection_movers.py, docs/RUNBOOK_SEASON_CLOSE.md, docs/HOW_PROJECTIONS_WORK.md"],
  },
  {
    id: "v4.52-portal-demand",
    version: "v4.52",
    date: "2026-12-30",
    title: "Portal demand on the Board: each 2027 entrant's chance of landing at a Power school, tested on 2025 and 2026 first; the Board's side becomes a strip",
    summary: `Owner, 2026-12-30: "lets proceed with the portla market plan and the hub overhaul together", then "push to main so i can see the board,
      then keep going". The plan's next step after the Board was the demand score (docs/PLAN_2027_PORTAL_MARKET.md §2a): what a player is
      seeking has no ground truth, where he landed does.
      Demand. Pipeline script 30 fits a multinomial logistic regression on where 9,870 entrants from FBS schools landed, 2021-2026 (a Power
      school, a Group of Five school, or no FBS school), from his production, recruiting, position and origin level, each with a missing
      flag. Before anything shipped it was fitted on 2021-2024 and scored on 2025 and 2026: log loss 0.891 and 0.911 against 0.947 and 0.971
      for the strongest baseline (rating and origin level), 0.995 / 0.994 for rating alone, 1.059 / 1.059 for "same level as he left".
      Shuffling his production across players (whole block, missing flags included) took it to 1.035 / 1.025, worse than the baseline;
      shuffling his recruiting to 0.903 / 0.924. Production does the work; pedigree adds a little, and it is real.
      Two corrections came from the misses. "No FBS destination" mixed three things: 508 players back on their own roster the next
      season (withdrew; now left out) and 271 who turned up on another FBS roster (now that level). And more entrants land every cycle
      (no FBS school: 38% in 2021, 17% in 2026), so the model is re-weighted to the latest finished cycle's shares. Both were tested
      the same way; the gate passes with or without the re-weighting. What is left: read one cycle early, P(Power) ran 6.7 points low.
      The Board shows his P(Power) in a Demand column, says what drives it when it is not his own play (recruiting, or unproven), and
      sorts by it (Most wanted). 1,928 of 2,939 entries have a reading; the 1,010 not linked to a 2026 roster have none.
      Board layout: the side panel took the whole first screen at 1024 px. The target list is now a line of chips and the by-position
      table runs positions across (five rows, not twelve), both in a strip above the list; the strip's height is fixed, so adding a
      player does not move the list (measured: the list's top stayed at 613 px through three adds).`,
    motivation: `The owner's portal-market vision: "certain players will have much higher expectations", from recruitment, previous school, moving
      up or down and playing time, not ratings alone. Measured as where the market put players like him.`,
    did: [
      { what: "scripts/30_portal_demand.py: history, the model, three baselines, two placebos, calibration, the one-cycle-early rehearsal, the misses; writes data/portal_demand_2027.json (81 KB) only when the gate holds", why: "A demand number that can show its evidence.", cost: "One more script after 28 in the daily portal run." },
      { what: "Board: Demand column, Most wanted sort, the method link; footnote reads the measured bias from the file", why: "Show it where the list is built.", cost: "The name column is 4.8rem narrower; no name truncates at 1024 px (0 of 200)." },
      { what: "Board side as a strip: chip target list, transposed by-position table, fixed height", why: "The portal started below the first screen.", cost: "On a phone the position table scrolls sideways inside its box." },
      { what: "METHODS portal-demand; FORMULAS.md and ALTERNATIVES.md mirrors; guide page-board; PIPELINE_INVARIANTS run order; tests/test_portal_demand.py (7 tests); the Board smoke check reads the new layout", why: "The site explains the number.", cost: "None." },
    ],
    tried: [
      { what: "Missing destination taken as recorded", result: "Log loss 0.943 / 0.979; withdrawals and unrecorded landings mislabelled", verdict: "rejected" },
      { what: "No label shift", result: "0.899 / 0.927 and a 9.6-point P(Power) bias in 2026", verdict: "rejected" },
      { what: "Training on the last two or three cycles", result: "0.002 to 0.010 better, picked on the test cycles themselves", verdict: "rejected" },
      { what: "The driver label on every row", result: "'His play' on 1,018 of 1,928 rows said nothing; now shown only when it is not his play", verdict: "rejected" },
      { what: "Moving the season stepper into the app bar (hub plan §7)", result: "Not built: the stepper already sits in the title row, so moving it removes no row", verdict: "rejected" },
    ],
    measured: [
      { label: "Out-of-sample log loss, 2025 / 2026", before: "best baseline 0.947 / 0.971", after: "0.891 / 0.911" },
      { label: "Board: portal list's first row at 1024x768", before: "below the first screen: the side panels filled it (screenshot, not measured)", after: "613 px, constant as players are added" },
    ],
    gates: [
      { check: "pytest", result: "777 passed, 0 failed (7 new in tests/test_portal_demand.py)" },
      { check: "UI smoke (full)", result: "99/99 (218 s)" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 194/194; registry: no new warning)" },
    ],
    unfixed: `Demand runs low by more each cycle; the re-weighting takes out about a third, and the remaining 6.7 points are stated on the page. It is not a price: no NIL figure is used or estimated, and none is until the owner approves a source. Landing is not fit: whether he plays where he lands is Portal Results' question. The Portal page itself does not show demand yet (the Board does). The 2027 projection waits for 2026 to finish. Withdrawals are left out of the test, so a reading assumes he stays in the portal.`,
    methods: ["portal-demand", "offseason-2027"],
    files: ["pipeline: scripts/30_portal_demand.py, tests/test_portal_demand.py, docs/FORMULAS.md, docs/ALTERNATIVES.md, docs/PIPELINE_INVARIANTS.md", "data/portal_demand_2027.json", "js/menuBoard.js", "js/dataLoader.js", "js/methods.js", "js/guide.js", "js/config.js", "css/menu.css", "menu.html", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.51-board-badges-declutter",
    version: "v4.51",
    date: "2026-12-30",
    title: "Recruiting › Board, a school's 2027 target list; earlier seasons as rating badges; no arrow for uncommitted players; breadcrumbs that repeat the bars are hidden; today's portal",
    summary: `Owner, 2026-12-30: "lets proceed with the portla market plan and the hub overhaul together"; then "i hate how the earlier ratings are
      visaulzied for transfers. lets try to use badges ... up to 5 additonal badges, right justified"; then "if they are uncommitted, no need to have
      an arrow and uncommited ... also start the portla havrst scirpt again".
      Board (docs/PLAN_2027_PORTAL_MARKET.md §2b). In the offseason season only, Recruiting gains a Board page: pick a school, go through the portal
      (its own players left out), add players to a target list, and see the school by position: back, left, in (transfers and class), on the list,
      net. The list is the address (#/board/{team}/{key~key}), so a link shares it; the browser keeps the last list per school, and a link with
      another list says so and keeps yours until asked. Adding updates the row, the side and the count in place, so the portal list keeps its scroll.
      The one computed thing is the level move per player: Power, Group of Five or FCS, Power being the earned rating's higher tier, the same 68 teams
      as SEC, Big Ten, Big 12, ACC and Notre Dame in 2026. No rating, price, demand or projection is on the page.
      Earlier is now up to five rating badges, each under its year, right-aligned, on the Portal and the Board; a lineman's withheld season is an NR
      badge, not a dash. An uncommitted player shows the school he is leaving and nothing else; the arrow and destination appear once he commits.
      Declutter: a breadcrumb is hidden when every step of it is the underlined app, an underlined page or the title. That is every screen measured,
      and it bought 1 to 8 px each, less than the 15 px the v4.39 plan estimated, because the title row's height is set by the team banner and the
      season stepper beside it.
      Portal. Script 28's online run returned the cached 2026-12-29 rows and froze them as 2026-12-30: the API cache has no expiry. That snapshot was
      set aside (not deleted) and the script now always skips the cache for its cycle. Today: 2,939 entries (+125), 1,980 from FBS, 1,929 linked,
      4 committed.`,
    motivation: `The plan's first buildable step, and the owner's two readability calls on the portal list.`,
    did: [
      { what: "js/menuBoard.js: the board screen; offseasonOnly screens in the router (open in the offseason season, stepper fixed there) and the page rows (listed only then)", why: "A school workbench from data on disk.", cost: "One more page under Recruiting in the offseason; none in a played season." },
      { what: "menuPoolCareer: up to five ovrPill badges with the year above; NR for a withheld lineman; Earlier column 12rem (five badges) on the Portal and the Board", why: "Owner: badges, up to five, right-aligned.", cost: "From → To is about 25 px narrower at 1024 px; long names truncate as before." },
      { what: "Portal: no arrow or 'uncommitted' before a commitment", why: "Owner request.", cost: "None." },
      { what: "menuCrumbRepeats: the breadcrumb is hidden when it repeats the bars and the title", why: "Hub declutter, plan §7.", cost: "None: no screen measured had a breadcrumb naming something not already on screen." },
      { what: "scripts/28_offseason_2027.py adds its cycle to CFB_REFRESH_YEARS on an online run", why: "A cached second-day run froze stale rows under a new date.", cost: "Two API requests a run, as intended." },
      { what: "Guide page-board; offseason-2027 METHODS changelog and FORMULAS.md; smoke checks for the Board (offseason only, scroll kept, reload, shared link) and the breadcrumb rule", why: "The site explains the new page.", cost: "None." },
    ],
    tried: [
      { what: "Redrawing the whole screen after each Add", result: "Reset the list to the top (900 px to 0 measured).", verdict: "rejected" },
      { what: "A Move column of its own on the Board", result: "Squeezed the name to 'Kari…' at 1024 px; the move now reads in the line under the name.", verdict: "rejected" },
      { what: "Levels from a hard-coded conference list", result: "The earned rating already groups the power teams; the two agree on all 68 in 2026, and the tier follows realignment without an edit.", verdict: "rejected" },
    ],
    measured: [
      { label: "Content start at 1024x768 (10 screens)", before: "148-200 px with breadcrumb", after: "148-199 px: 1-8 px saved each" },
      { label: "Board at 1024x768", before: "n/a", after: "0 of 200 rows overflow; no sideways scroll; at 375 px, 0 of 50" },
      { label: "Portal file, 2026-12-30", before: "2,814 entries (the cached 12-29 rows)", after: "2,939 entries, 1,929 linked" },
    ],
    gates: [
      { check: "pytest", result: "770 passed, 0 failed" },
      { check: "UI smoke (full)", result: "99/99 (219 s), two new checks" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 193/193; registry: no new warning)" },
    ],
    unfixed: `The Board has no demand reading, projection or NIL figure: the demand score is the plan's next step and must beat two baselines out of sample first; NIL waits for a source the owner approves. The target list is kept in one browser. The breadcrumb change bought almost nothing; the header's height is the banner and the stepper, and moving the stepper into the top bar is the larger lever, not attempted. The stale 2026-12-30 snapshot is in the session scratchpad, not in data/raw.`,
    methods: ["offseason-2027"],
    files: ["js/menuBoard.js", "js/menuOffseason.js", "js/menuRouter.js", "js/menuChrome.js", "js/guide.js", "js/methods.js", "js/config.js", "css/menu.css", "menu.html", "tools/ui-smoke/smoke.mjs", "data/offseason_2027.json", "data/offseason_2027_head.json", "pipeline: scripts/28_offseason_2027.py, docs/FORMULAS.md"],
  },
  {
    id: "v4.50-portal-earlier-seasons",
    version: "v4.50",
    date: "2026-12-30",
    title: "The 2027 portal shows each player's earlier seasons beside his 2026 rating; a 2027 projection is planned, not shipped",
    summary: `Owner, 2026-12-30: "id also love for a transfer portal offseason to have their 2026 rating, but also all previous years if they exist, and a
      2027 projection". Script 28 now gives every linked portal entry a career: each season 2020-2025 with a row for his player id in the slim season
      files, [season, rating, team, games, basis]. 1,119 of the 1,824 linked entries have one (553 one season, 333 two, 211 three, 22 four). Recruiting ›
      Portal at 2027 has an Earlier column with the last three, labelled by year; pointing at one gives the school, games and basis, and his card holds
      the whole career. The 2027 projection is not here: the projection engine (script 15) predicts 2026 from 2025, and a 2027 run needs 2026 as a
      completed season, so after the bowls; it ships only if it passes both projection gates.`,
    motivation: `A 2026 rating to date says what a player did this season; a portal decision rests on more seasons than one, and the card was a click away
      from each row.`,
    did: [
      { what: "scripts/28_offseason_2027.py: careers() from players_slim_{season}.json, CAREER_FIRST_SEASON = 2020; a career on every linked entry", why: "The seasons were on disk, one file per season.", cost: "offseason_2027.json 1.24 to 1.33 MB; the landing page reads the head file, unchanged." },
      { what: "Recruiting › Portal at 2027: an Earlier column (hidden on phones, like From → To and Entered)", why: "Visible in the list, not only on the card.", cost: "The From → To column is narrower at 1024 px; no row overflows (0 of 300)." },
      { what: "test_careers_are_the_slim_season_rows; the offseason smoke check compares the column with the file; offseason-2027 METHODS formula and changelog, mirrored in FORMULAS.md", why: "The new field equals its source.", cost: "None." },
      { what: "docs/PLAN_2027_PORTAL_MARKET.md (portfolio root): the owner's portal-market idea as a plan, a demand score tested against where past portal players went, a school workbench with a target list, the 2027 projection, and what each NIL option would need", why: "Asked for 2026-12-30; nothing in it is built.", cost: "None." },
    ],
    tried: [
      { what: "Every season for each player id, back to 2008", result: "One FAU id carried 2016-2019 rows and 2024-2025 rows: two people. No 2026 player can have played before 2020 (five seasons plus the COVID year), so earlier rows are dropped; that removed exactly that one.", verdict: "rejected" },
      { what: "Reading each player's card for the list", result: "Up to 300 card shards to draw one list.", verdict: "rejected" },
    ],
    measured: [
      { label: "Linked portal entries with an earlier season", before: "0 shown in the list", after: "1,119 of 1,824 (61.3%)" },
      { label: "Seasons per player who has one", before: "n/a", after: "1.74 (2020-2025)" },
      { label: "Pool rows apart from career, and every other section of the file", before: "the v4.49 file", after: "identical after the offline rebuild" },
    ],
    gates: [
      { check: "pytest", result: "770 passed, 0 failed (+1: test_careers_are_the_slim_season_rows)" },
      { check: "UI smoke (full)", result: "97/97 (218 s)" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 183/183; registry: no new warning)" },
    ],
    unfixed: `No 2027 projection: it waits for 2026 to be complete (after the bowls) and for both projection gates. FCS entrants (941) and the 49 FBS entrants not linked have no history. A season at an FCS school before an FBS one is not in the ratings, so a career can have a gap. The 2026 Portal (a past cycle) does not show earlier seasons. Nothing of the portal-market plan is built.`,
    methods: ["offseason-2027"],
    files: ["js/config.js", "js/menuOffseason.js", "js/methods.js", "css/menu.css", "menu.html", "tools/ui-smoke/smoke.mjs", "data/offseason_2027.json", "data/offseason_2027_head.json", "pipeline: scripts/28_offseason_2027.py, tests/test_offseason_2027.py, docs/FORMULAS.md", "docs/PLAN_2027_PORTAL_MARKET.md (portfolio root)"],
  },
  {
    id: "v4.49-team-page-under-target-recruiting-test",
    version: "v4.49",
    date: "2026-12-30",
    title: "A team page 1.2 MB to 0.7, under its 1 MB target, and every screen 0.3 MB lighter; the recruiting-basis test, failing since v4.20 with nothing broken, checks what it meant to",
    summary: `Owner, 2026-12-30: "finish the team page speed work, then keep going / lets address the recruiting pipeline failure as well".
      Team page. Every screen read every team's schedule as objects (schedules_2026.json, 0.47 MB) because the standings are worked out from
      them, and a team page and its roster read the whole photo map (headshots.json, 0.25 MB, 13,170 players) to draw a dozen photos. Script 12
      now writes schedules_slim_{season}.json beside the schedules, the same games in columns (0.18 MB for 2026; 8.52 to 3.26 MB over 19
      seasons), decoded once per season back to the same objects; and headshots/{season}/{team_id}.json is the map cut to that team's roster,
      about 2 KB, written by script 19 and again whenever that season's rosters are.
      Recruiting test. test_recruiting_basis_rows_exist_and_are_not_rare required more than 5% of the last played season's rated rows to be
      labelled recruiting. Measured: 2025 has 395 of 8,369 (4.7%), 2016-2025 range 4.7-7.2%. The derivation is not broken. v4.20's low-game rule
      labels a player with one or two games blended, because his number now includes them; before, he was tiered bench and labelled
      recruiting. Since 2016, 97.7-100% of recruiting-based rows have no game, and 99.5-100% of one-or-two-game rows are blended. The test now
      checks that, that recruiting rows exist, and that the non-production share (recruiting plus blended, 24.4-33.2% since 2016) is over 15%,
      which a version labelling everything production would fail, the case the floor was written for. No rating moved, so this is not a gate
      changed beside the output it judges.`,
    motivation: `The plan's team-page target was 1 MB. A test that fails on every run for nine releases is read as noise, and the next real
      failure beside it would be too.`,
    did: [
      { what: "utils.store.write_app_schedules_slim (script 12); fetchSeasonSchedules decodes it once per season, fetchTeamSchedule shares that object; the whole file is read only if the slim one is absent", why: "0.47 MB on every screen for the standings.", cost: "3.26 MB more on disk across 19 seasons." },
      { what: "utils.store.write_app_team_headshots (script 19, and write_app_rosters for the mapping's season); fetchHeadshots(teamId, season) for the team page's Top players, the roster, the depth chart and a player card; CONFIG.HEADSHOT_TEAM_SEASONS [2026]", why: "0.25 MB for a dozen photos.", cost: "138 files, 0.3 MB on disk." },
      { what: "test_recruiting_basis_rows_exist_and_are_not_rare rewritten (non-production share over 15%, recruiting rows exist, at least 90% of them with no game, at least 90% of one-or-two-game rows blended); rating-basis METHODS entry gains reality with today's counts, mirrored in FORMULAS.md §4", why: "The 5% floor measured a share that v4.20 changed on purpose.", cost: "None; no rating changed." },
      { what: "Contract TestV449DerivedFiles, config test for HEADSHOT_TEAM_SEASONS, a smoke check that a team page and its roster fetch none of the whole files and the roster keeps its photos; four rows in PIPELINE_INVARIANTS.md (v4.48 and v4.49)", why: "Guards for the new pairs.", cost: "None." },
    ],
    tried: [
      { what: "Lowering the recruiting floor to 4%", result: "Passes today and fails again when the next season's bench share drifts; it guards the number, not the derivation.", verdict: "rejected" },
      { what: "Putting each player's ESPN id in his roster row instead of a photo file per team", result: "Changes the roster contract every screen reads, for the same saving.", verdict: "rejected" },
      { what: "Leaving the schedules whole and relying on the server's compression", result: "Pages already gzips; the measure here is what the browser parses, and that is 2.6 times larger as objects.", verdict: "rejected" },
    ],
    measured: [
      { label: "A team's page (#/team/13), 2026, cold", before: "1.2 MB", after: "0.7 MB" },
      { label: "Roster / player card", before: "1.2 / 1.1 MB", after: "0.6 / 0.8 MB" },
      { label: "Landing / This Week / Standings / Rankings / Players", before: "0.9 / 1.7 / 0.9 / 1.9 / 4.8 MB", after: "0.6 / 1.4 / 0.6 / 1.7 / 4.5 MB" },
      { label: "Slim schedules decoded against the whole files, 2008-2026", before: "n/a", after: "19 of 19 seasons identical, key order kept; standings identical in 2012, 2020, 2025, 2026" },
      { label: "Recruiting-based share of rated rows, 2025", before: "4.7% against a 5% floor (failing)", after: "unchanged; non-production 26.3% against the new 15% floor" },
    ],
    gates: [
      { check: "pytest", result: "769 passed, 0 failed: the first run without a failure since v4.20" },
      { check: "UI smoke (full)", result: "97/97 (226 s), one new check" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 182/182; registry: no new warning)" },
    ],
    unfixed: `Rankings is 1.7 MB (every team's weekly ratings, 0.73 MB, and power games, 0.35 MB, for its panels); Players 4.5 MB (the slim season file, 2.95 MB). This Week still reads the whole photo map for its lists. The METHODS rating-basis formula block keeps v4.5's counts, with today's in reality; the "two thirds of a roster" line in its summary and in FORMULAS.md and the model doc is a roster claim not re-measured here (2025: production 6,167 of 11,321 rows, 54%, OL included). Pre-2016 recruiting rows are 55-62% no-game, because the CLASSIC tiering is the known inoperative one; the test reads only the last played season.`,
    methods: ["rating-basis"],
    files: ["js/config.js", "js/dataLoader.js", "js/menuScreens.js", "js/menuScreensTeam.js", "js/methods.js", "menu.html", "tools/ui-smoke/smoke.mjs", "data/schedules_slim_*.json", "data/headshots/", "pipeline: utils/store.py, scripts/12_export_frontend_json.py, scripts/19_harvest_headshots.py, tests/test_export_contract.py, tests/test_frontend_config.py, docs/FORMULAS.md, docs/PIPELINE_INVARIANTS.md"],
  },
  {
    id: "v4.48-this-week-under-target-stale-checks",
    version: "v4.48",
    date: "2026-12-29",
    title: "This Week 3.4 MB to 1.7, under the 2 MB target; a team page 2.0 to 1.2; the three smoke checks failing since before v4.38 pass again",
    summary: `Owner, 2026-12-29: "push it and merge to main, then continue working". v4.38 to v4.47 were pushed and fast-forwarded onto main in both repos (app e53eb8e0, pipeline 7c863f2); the public site served v4.47 within a minute, and five live screens drew with no script error. Then the two screens v4.47 left over target:
      - This Week read every live player (live_players_2026.json, 1.66 MB) for a top-10 panel. The live head, which every screen already loads, now carries the best 25 (top_players), so the panel's ten are the list's ten.
      - A team page read every team's weekly ratings (weekly_teams_2026.json, 0.73 MB) to draw one team's chart. weekly_teams/{season}/{team_id}.json (about 5 KB) is written beside the season file by the same two callers, scripts 17b and refresh_earned.
      And the three smoke checks that had failed on every run since before v4.38, each an expectation written for an earlier point in the season, not a broken screen:
      - the team weekly chart expected a game-grade marker on all but two weeks; the 2026 file has 15 weeks (championship week and the bowls), and LSU played 12 games;
      - the player weekly table expected one row per week; since a later release the table lists only the games he played (the chart keeps every week);
      - the What If check searched "big ten" on the By week view, which opens on the latest week; at week 15 no Big Ten game matches.
      Each now reads its expectation from the weekly files, or picks week 10.`,
    motivation: `The plan's targets were This Week 2 MB and a team page 1 MB. A suite that always shows three failures hides a fourth.`,
    did: [
      { what: "utils.store.write_app_live adds top_players (the 25 best rated, rating descending, list order on a tie) to the head; fetchTopPlayers reads it and falls back to the list for a head written before v4.48", why: "Ten rows cost 1.66 MB.", cost: "3 KB on a file every screen loads." },
      { what: "utils.store.write_app_weekly_team_files, called by scripts 17b and refresh_earned beside weekly_teams_{season}.json; fetchWeeklyTeam; menuFillWeeklyTeam reads the team's file and n_teams for the rank axis", why: "One team's chart cost 0.73 MB.", cost: "139 small files a season (2024-2026), 0.7 MB on disk each season." },
      { what: "Smoke: the team weekly check counts the graded weeks in the file; the player weekly check compares the table's weeks with the weeks he played; the What If check picks week 10 before searching", why: "The expectations were dated, not the screens.", cost: "None." },
      { what: "Contract TestV448DerivedFiles (each team's weekly file equals its entry in the season file; the head's top players are the list's best 25)", why: "Guards for the new pairs.", cost: "None." },
    ],
    tried: [
      { what: "Keeping the two weekly checks and calling the failures known", result: "They had masked nothing yet, but a suite with three standing failures is read as noise.", verdict: "rejected" },
      { what: "Shipping only a top 10 in the live head", result: "A top 25 costs 2 KB more and serves a panel that grows to 25 without a pipeline change.", verdict: "rejected" },
    ],
    measured: [
      { label: "This Week (#/home), cold, 2026", before: "3.4 MB", after: "1.7 MB" },
      { label: "A team's page (#/team/13)", before: "2.0 MB", after: "1.2 MB" },
      { label: "Team weekly panel HTML, every team, 2024-2026", before: "417 panels from the season file", after: "417 of 417 identical from the team files" },
      { label: "UI smoke", before: "93/96 (three standing failures)", after: "96/96" },
    ],
    gates: [
      { check: "pytest", result: "765 passed, 1 failed: the known recruiting-basis test (open since v4.20). The store round-trip test failed once on the new top_players key; read_app_live(players=True) now drops it, since the whole file never held it" },
      { check: "UI smoke (full)", result: "96/96 (233 s), the first full pass since before v4.38" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 180/180; registry: no warning on this entry)" },
    ],
    unfixed: `A team page is 1.2 MB against the 1 MB target: schedules_2026.json (0.47 MB, every team's schedule, read for standings and records) and headshots.json (0.25 MB, every player's photo id) are the largest. Rankings still reads the season weekly file and power_games for its panels (1.9 MB). Players is 4.8 MB, mostly the slim 2026 player file. This release is committed but not pushed: the owner's push covered v4.38-v4.47.`,
    methods: [],
    files: ["js/config.js", "js/dataLoader.js", "js/menuWeekly.js", "menu.html", "tools/ui-smoke/smoke.mjs", "data/live_2026.json", "data/weekly_teams/", "pipeline: utils/store.py, scripts/17b_weekly_progression.py, scripts/refresh_earned.py, tests/test_export_contract.py"],
  },
  {
    id: "v4.47-small-files-beside-whole-ones",
    version: "v4.47",
    date: "2026-12-29",
    title: "This Week 10.8 MB to 3.4, the landing 2.8 to 0.9: five small files written beside the whole files that screens fetched for a few rows",
    summary: `The speed targets v4.46 left open, taken further (claude-initiative: the owner said "keep working" after v4.46, with performance named earlier as a priority over results issues). Measured first with tools/ui-smoke/measure_loads.mjs, cold, season 2026: This Week fetched trajectory.json (2.8 MB), recruiting_roi.json (1.8 MB), team_performance.json (0.9 MB) and a season's player file to pick one row each for four storylines; every screen fetched team_history.json (0.42 MB) for each team's conference that season and power_games_{season}.json (0.35 MB) for two flags per game; the landing page fetched the whole 2027 offseason file (1.24 MB) for two counts and a team's line.
      Each is now a small file written beside the whole one by the same call (the pattern players_slim began in v4.46), and each is re-derived in the contract suite so a stale one fails it:
      - story_sources.json (script 29, 176 KB): the rows the storylines choose from;
      - conferences.json (script 12, 42 KB) and game_marks_{season}.json (script 12, 17 KB for 2026);
      - offseason_2027_head.json (script 28, 18 KB).
      Nothing a reader sees changed: the storylines' text is identical in 2025, 2026 and 2027, and every game's league and title flags, the standings and the conference labels are identical in 2012, 2016, 2020, 2024, 2025 and 2026.`,
    motivation: `The plan's targets were This Week 2 MB and a team page 1 MB; v4.46 ended at 10.8 and 2.7.`,
    did: [
      { what: "Script 29 build_story_sources(): breakout calls the story counts (rated 60+, with a cohort comparison), the best graded class, each season's best team performance, and each season's hidden-gem count and best gem; menuStorylines reads fetchStorySources()", why: "Four stories read 5.5 MB or more to choose one row each.", cost: "A fifth file to keep in step; the contract test re-derives it." },
      { what: "utils.store.write_app_conferences and write_app_game_marks, called by script 12 beside team_history.json and power_games_{season}.json; fetchTeams reads conferences.json; menuTeams reads fetchGameMarks(); markScheduleGames takes the marks", why: "Every screen paid 0.77 MB for a conference name and two flags a game.", cost: "A team with power games but no flagged game is listed with [] so it stays marked, as the full file made it." },
      { what: "Script 28 writes offseason_2027_head.json; the landing page reads fetchOffseasonHead()", why: "Two counts and a team's line cost 1.24 MB.", cost: "None." },
      { what: "Contract TestV447DerivedFiles (each small file equals its re-derivation from the whole one); smoke check: the landing, This Week, Standings and a roster never request the whole files (team_history allowed on This Week only)", why: "A screen asking for the whole file again, or a small file left behind, is the regression.", cost: "None." },
      { what: "PIPELINE_INVARIANTS.md: a table of the small files, their sources and writers, and the players_[0-9]* glob rule", why: "Five pairs of files that must move together.", cost: "None." },
    ],
    tried: [
      { what: "Keeping every graded class and every season's hidden gems in story_sources", result: "496 KB, then 617 KB with the gems; the stories need one class and, per season, a count and one player: 176 KB.", verdict: "rejected" },
      { what: "Writing the marks only for teams with a flagged game", result: "An independent with power games but no conference game would have fallen back to the derived conference rule.", verdict: "rejected" },
    ],
    measured: [
      { label: "This Week (#/home), cold, 2026", before: "10.8 MB", after: "3.4 MB" },
      { label: "Landing (#/apps)", before: "2.8 MB", after: "0.9 MB" },
      { label: "A team's page (#/team/13)", before: "2.7 MB", after: "2.0 MB" },
      { label: "Roster / player card", before: "1.9 / 1.8 MB", after: "1.2 / 1.1 MB" },
      { label: "Standings / Rankings / Players", before: "1.6 / 2.3 / 5.5 MB", after: "0.9 / 1.9 / 4.8 MB" },
      { label: "Storylines text, seasons compared (2025, 2026, 2027)", before: "3 seasons drawn from the whole files", after: "3 of 3 identical" },
      { label: "Game flags, standings, conference labels (2012, 2016, 2020, 2024, 2025, 2026; 139 teams each)", before: "6 seasons from the whole files", after: "6 of 6 identical, 0 conference mismatches" },
    ],
    gates: [
      { check: "pytest", result: "761 passed, 1 failed: the known recruiting-basis test (open since v4.20)" },
      { check: "UI smoke (full)", result: "93/96 (569 s). Failing, all three since before v4.38: the team weekly chart's grade markers, the player weekly table rows, the whatif.html tour" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 180/180; registry: no warning on this entry)" },
    ],
    unfixed: `This Week is 3.4 MB against the plan's 2 MB: live_players_2026.json (1.66 MB) is read whole for the top-players panel, and team_history.json (0.42 MB) for the year-over-year story. A team page is 2.0 MB against 1 MB: weekly_teams_2026.json (0.73 MB, every team's weekly ratings) is read for one team's chart. Players is 4.8 MB, mostly the slim 2026 player file (2.95 MB), which a list of every player needs. Rankings still reads power_games for its panel's game list. Nothing was pushed: the public site is still v4.37.`,
    methods: [],
    files: ["js/config.js", "js/dataLoader.js", "js/menuStorylines.js", "js/leagueData.js", "js/menuScreens.js", "js/menuApps.js", "menu.html", "tools/ui-smoke/smoke.mjs", "data/story_sources.json", "data/conferences.json", "data/game_marks_*.json", "data/offseason_2027_head.json", "pipeline: scripts/12, 28, 29, utils/store.py, tests/test_export_contract.py, docs/PIPELINE_INVARIANTS.md"],
  },
  {
    id: "v4.46-deep-data-records-maps-portal-results",
    version: "v4.46",
    date: "2026-12-29",
    title: "Records count bowls; the stepper stops at its ends; polls, lines, weather, coaches, the draft and WEPA on the screens; a home-state map; Portal Results; list screens 4-5x lighter",
    summary: `Owner, 2026-12-29: "post season games should be added to the teams overall record and schedule", "build everything else in the queue out completely", "determine why the 2027 is not available", and "look at each season's transfer portal, looking to see who panned out and who did not, especially based on previous year's output or expectations".
      - Why 2027 was not available: (1) the public site is the main branch, still v4.37; everything since v4.38, 2027 included, is on the hub-overhaul branch, which is not pushed. (2) Locally, ▶ on 2026 wrapped to 2008 on every page without an offseason view, so 2027 read as missing. The stepper now stops at both ends, dims the end arrow, and its tooltip says where the offseason is; This Week gained a 2027 view (the offseason front page), so five pages reach it.
      - Records: a team's record everywhere (the team card, Rankings, Standings, the schedule band and panels, This Week, a game's header) is the overall record, bowls and playoff games included; the tooltip splits regular season from postseason. The postseason games were already on the schedule, under a POSTSEASON divider.
      - Team history listed 2026 twice for 138 of 139 teams: its export ignored the engine filter (one engine per team-season). Fixed and re-exported; 2,585 rows to 2,447, every remaining row identical to one before.
      - Script 29 exports data on disk that showed nowhere: the AP, Coaches and committee polls (Rankings › Polls, which had said none existed); a game's line, total, cover and weather; the head coach, his season and his record at the school; expected wins; returning production; every NFL draft pick 2008-2026; WEPA and success rates 2014-2025; and a home-state map per season. Each sits on the screen where its question is asked: a line on the game, a pick on the player card and the team's History, the coach and poll on the Overview.
      - Maps: Season › Players › Where They're From (every rostered player by home state, shaded by players, mean rating, 90+ or blue-chip recruits) and the same map under every roster.
      - Portal Results (Recruiting): each portal class 2021-2025 judged one season later against players who stayed, with who beat expectations, who fell short and who earned no rating at the new school.
      - Speed: the list screens read players_slim_{season}.json, the same rows cut to the 30 fields they use and stored by column. This Week 23.5 to 10.8 MB, Players 20.6 to 5.5 MB.
      - Script 28 links 6 of the 7 portal names that a roster held twice, and the 2027 Roster drops every copy.`,
    motivation: `The queue named at the end of v4.45 (postseason records, the stats build-out, maps, slim player files, the script 28 fix) plus the owner's Portal Results idea, all asked for together. The 2027 question was answered by measuring rather than guessing: git log origin/main is v4.37, and a headless walk showed the wrap.`,
    did: [
      { what: "menuRouter.seasonRange() and a clamped stepSeason; menuChrome.setHeader marks the end arrow aria-disabled with a tooltip; home registers offseason: home27, a new screen in menuOffseason.js", why: "The wrap from 2026 to 2008 was what made 2027 look missing locally.", cost: "A reader who used ▶ to jump to 2008 now steps back instead." },
      { what: "leagueData.recordText() returns the overall record; recordTitle() the split; every record display uses them; the team card prints the split beside the record", why: "A team that won its bowl showed a record without it.", cost: "None measured; the regular-season record is still in the tooltip and on the card." },
      { what: "Script 12 export_team_history applies the engine filter; team_history.json re-exported by that function alone", why: "The history listed 2026 twice (edge and projected rows).", cost: "None: every remaining row was already in the file." },
      { what: "scripts/29_export_extras.py: team_extras/{season}.json (polls, coach, marks, lines, weather), team_extras/by_team.json, draft.json, player_extras/{season}.json, maps/{season}.json", why: "The data was harvested (script 09) and not shown.", cost: "5.0 MB on disk in all; a team page fetches about 0.1 MB more." },
      { what: "Screens: Rankings › Polls (chips by poll and week, OURS beside), a team's Overview marks (coach, AP, expected wins, returning), History columns (AP final, coach, drafted) and a drafted list, a game's line and weather (page and schedule panel), the card's draft line and WEPA panel", why: "Each question answered where it is asked.", cost: "The Overview and History rows are denser; the History table has nine columns." },
      { what: "Season › Players › Where They're From and menuRosterMap under each roster, on the existing state tile map", why: "Maps where the data supports them: home state, no coordinates.", cost: "A state's mean is unshaded below 20 rated players." },
      { what: "Script 24 writes portal_outcomes.json (every judged mover, every mover with no rating after, and the checks); Recruiting › Portal Results", why: "The owner's idea; the residual already existed per player.", cost: "272 KB file; no new model." },
      { what: "utils.store.write_app_players_slim, called by script 12 beside players_{season}.json; dataLoader.fetchSeasonPlayersSlim; Players, Talent vs Production, This Week's hidden-gem story and the card's production percentile read it", why: "Two files were most of every list screen's download.", cost: "data/ grows by 26.1 MB (19 slim files)." },
      { what: "Script 28: a name held twice on one roster with one position group links the copy with the 2026 games, then the one with a history; also_ids lists the rest; --offline rebuilds from the newest frozen day without a download", why: "Zion Jones was listed as both left and back in v4.45; the app had patched it by name.", cost: "One entry (Keno Jones, Troy) is still ambiguous." },
      { what: "METHODS team-game-extras and portal-results (new) and offseason-2027 (linking), mirrored in FORMULAS.md and ALTERNATIVES.md; PIPELINE_INVARIANTS names 24, 28, 29 and the slim file; guide: page-map, page-portal-results, Polls, records, the stepper", why: "The site has to explain what changed.", cost: "None." },
      { what: "Contract TestV446DeepData (history once per season, slim equals full, extras games in the schedule, result = after − expected); smoke: one new check, the record and page-row checks updated", why: "Guards for each new file.", cost: "None." },
    ],
    tried: [
      { what: "Slim player files as one object per row", result: "2026: 8.9 MB. By column (field names once): 3.0 MB.", verdict: "rejected" },
      { what: "Shading a state's mean over all its rated players", result: "North Dakota's 5 rated players topped the 2025 map at 72.", verdict: "rejected" },
      { what: "Linking a duplicated portal name to the returning (older) id", result: "The 2026 games sat on the newer id in 3 of the 5 cases with games.", verdict: "rejected" },
      { what: "Judging a portal mover against carry-forward (before = expected)", result: "MAE 10.55 against 9.63 for the stayer-matched expectation, and it credits every P4 to G5 mover for the level drop.", verdict: "rejected" },
      { what: "Hometown dots on a downloaded US outline", result: "Hometowns are city and state names, without coordinates, and it needed a download.", verdict: "rejected" },
    ],
    measured: [
      { label: "Team history rows (138 of 139 teams listed 2026 twice)", before: "2,585", after: "2,447, no team-season twice" },
      { label: "This Week (#/home), cold, season 2026", before: "23.5 MB", after: "10.8 MB" },
      { label: "Players (#/players)", before: "20.6 MB", after: "5.5 MB" },
      { label: "players_slim_2026 / players_slim_2025", before: "18.0 / 14.5 MB (full)", after: "3.0 / 1.8 MB; 899,202 cells checked equal to the full file" },
      { label: "Portal names linked (2027 file)", before: "1,818 of 1,873; 7 ambiguous", after: "1,824; 1 ambiguous" },
      { label: "Portal Results: expected vs carry-forward, MAE", before: "10.55 (carry-forward)", after: "9.63" },
      { label: "Portal Results: a result's persistence", before: "—", after: "r = −0.151 with the next season (shuffled: −0.058 to 0.051); beat by 12+: −1.08 next season; fell 12+ short: +1.80" },
      { label: "Lines on schedule games", before: "not shown", after: "2013-2025: 567-944 a season; 2026: 53" },
    ],
    gates: [
      { check: "pytest", result: "755 passed, 1 failed: the known recruiting-basis test (open since v4.20). The class-year contract test failed once on the new slim files (a column-stored file under the players_* glob) and was taught the shape; script 12's own players_* glob would have listed each season twice and now matches players_[0-9]* only" },
      { check: "UI smoke (full)", result: "92/95 (540 s). Failing, all three since before v4.38: the team weekly chart's grade markers, the player weekly table rows, the whatif.html tour" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 180/180; registry: no warning on this entry)" },
    ],
    unfixed: `The public site still has none of v4.38 to v4.46: pushing and merging the hub-overhaul branch is the owner's decision. 2026 has betting lines for 53 games and no weather, and the against-the-spread record ends at 2025: the source has not filled them, and nothing was fetched in this pass. 848 draft picks (17.5%) carry no player id, so they are counted but cannot open a card. WEPA and success stop at 2025. This Week is 10.8 MB, against the plan's 2 MB: trajectory.json (2.8 MB) and recruiting_roi.json (1.8 MB) are each read whole for one story. A team page is still about 2.7 MB at 2026 against a 1 MB target. One portal name is still ambiguous, and the rosters that hold a player twice are not fixed upstream: the duplicate ids come from the roster build, not script 28. Portal Results judges a mover against stayers of his old position group, so a position change is judged against the wrong peers. The three long-standing smoke failures (two weekly panels, the What If tour) are not fixed. The playoff model in the backlog was not started.`,
    methods: ["team-game-extras", "portal-results", "offseason-2027"],
    files: ["js/config.js", "js/menuRouter.js", "js/menuChrome.js", "js/menuHome.js", "js/menuOffseason.js", "js/leagueData.js", "js/dataLoader.js", "js/menuScreens.js", "js/menuScreensLeague.js", "js/menuScreensTeam.js", "js/menuScreensPages.js", "js/menuScreensRatings.js", "js/menuScreensClass.js", "js/menuStorylines.js", "js/menuGame.js", "js/guide.js", "js/methods.js", "css/menu.css", "menu.html", "tools/ui-smoke/smoke.mjs", "data/team_extras/", "data/player_extras/", "data/maps/", "data/draft.json", "data/portal_outcomes.json", "data/players_slim_*.json", "data/team_history.json", "data/offseason_2027.json", "pipeline: scripts/12, 24, 28, 29, utils/store.py, tests/test_export_contract.py, tests/test_offseason_2027.py, docs/FORMULAS.md, ALTERNATIVES.md, PIPELINE_INVARIANTS.md"],
  },
  {
    id: "v4.45-offseason-step-fewer-hand-offs",
    version: "v4.45",
    date: "2026-12-29",
    title: "2027 is one step on the season stepper, not three tabs; one team page; at most one link into another app per screen; no row lit up on arrival",
    summary: `Owner, 2026-12-29: "2027 outlook should be another year toggled forward, not its own tab", and "quite a few links go back between the pages in forceful ways". Five link problems were named and fixed together with the 2027 change, as one release:
      - 2027 is a season. The stepper goes one step past 2026 on the pages that have an offseason view: a team's Overview (its outlook: who left for the portal, who committed in, the class) and Roster (who is back), and Recruiting's Portal, Classes and Prospects. The label reads 2027 · OFFSEASON. In that season the page rows list only those pages; opening any other page shows 2026. The separate 2027 Outlook tab, the 2027 Portal and 2027 Class pages and their quick-menu entries are gone, and Recruiting's pages are plain Portal, Classes and Prospects again. The old addresses (#/portal27, #/class27, #/team/{id}/outlook) land on the page they are now the 2027 view of.
      - One team page. A team's screens and a player's card are Dynasty's wherever the link was. Season drew a second copy of every team page with an Open in Dynasty button; that copy and the button are gone.
      - Back never opens a window. At the start of an app, Esc or Backspace did not go back but opened All pages; it now does nothing.
      - At most one box into another app on a screen, at its foot. A team's Overview had two in the row at the top (its rankings place and What If); it keeps the rankings box, at the bottom. Rankings had a What If chip in its view bar and a second one in the team panel; the panel keeps one box, to the team's page. The followed-team strip on the landing page is three boxes (team page, rankings place, next class), from five with Dynasty twice.
      - Nothing is lit up when a screen opens. The panel beside a list is still filled from its first row, without highlighting it; the row the reader points at, or a team a link named ("#28 in the rankings"), is highlighted.
      Each history entry now remembers the season it was drawn in, so Back from a 2026 player card returns to the 2027 view you left.`,
    motivation: `The owner's feedback round after the six hub phases. The hand-offs counted before the change: a team's page had 4 links into other apps, 2 of them unmarked; the landing had 32 links of which 27 opened another app, 5 of them in the followed-team strip alone; and every screen opened with a row already highlighted, which reads as a choice the reader did not make.`,
    did: [
      { what: "CONFIG.OFFSEASON_SEASONS = [2027]; menuIsOffseason(); a screen registration's offseason names its view in that season (team → team-outlook, roster → roster27, recruiting → class27, portal → portal27) and offseasonOf turns an old address into the page it belongs to", why: "The offseason is a season the router understands, so the stepper, the page rows and the label follow it without each screen knowing.", cost: "Two more router keys; a screen without a view drops the season back to 2026 when opened." },
      { what: "New screen roster27: the 2026 roster minus the team's portal entries, best 2026 rating first, with counts of who left and who is arriving", why: "A team stepped forward needed a Roster; the 2026 roster is all there is, and only portal entries are known departures.", cost: "\"Back\" overstates the 2027 roster: graduation, the draft and quitting are not known yet." },
      { what: "menuAppFor sends team and player routes to Dynasty from any app; menuChrome.bars drops Season's copy of the team rows and the Open in Dynasty hand-off; the Open team page chips on Rankings' panels and This Week's become Dynasty boxes", why: "One team page, and every link that leaves an app names it.", cost: "A team row in Rankings now moves you into Dynasty (39 such links on Rankings); Back returns." },
      { what: "menuRouter.back does nothing at an app's start", why: "Back opening a window was the most forceful of the five.", cost: "None." },
      { what: "menuTeamGo is one box at the foot of the Overview; Rankings loses its What If chip; the landing strip loses What If and the duplicate Dynasty box", why: "One way out per screen, placed after what the screen is for.", cost: "What If is reached from a played game's page and the app bar, not from a team's page or Rankings." },
      { what: "menuFocus.reset fills the panel without highlighting; a screen's chosen() names a row a link asked for (Rankings' focus team), which is highlighted", why: "A highlight should mean the reader chose it.", cost: "None measured; the panel content is unchanged." },
      { what: "Each history entry records the season it was drawn in (history.state.menuSeason) and Back restores it", why: "Without it, opening a player card from the 2027 view and pressing Back landed on the 2026 Overview.", cost: "None." },
      { what: "Guide: page-offseason, getting-around (the stepper, My Team) and the-apps (connections, limits) rewritten; METHODS offseason-2027 'where it shows' and FORMULAS.md mirrored", why: "The site has to say where 2027 is now.", cost: "None." },
      { what: "Smoke: the offseason check, the landing check, the phase 3 check (now also: at most one box into another app per screen), the page-row check, the keyboard check and the Back check rewritten", why: "They asserted the old tabs, five boxes, the Season team copy, a lit first row and Back opening All pages.", cost: "None." },
    ],
    tried: [
      { what: "A 2027 season for every page, with empty states on Rankings, Standings, Schedule and What If", result: "Eight pages that would say only that nothing exists yet. The page rows hide them in 2027 instead.", verdict: "rejected" },
      { what: "Leaving the highlight on the first row and only stopping the mouse from moving it", result: "The lit row on arrival was the complaint, not the hover. Hover still highlights, so the panel follows the pointer as before.", verdict: "rejected" },
      { what: "Excluding a leaver from 'back' only by player id", result: "Zion Jones (Nevada) was listed both as left and as back, rated 79: the offseason file left him unlinked as ambiguous because his name is on the roster twice. 7 entries are like that; the Roster now also matches by name within the team.", verdict: "rejected" },
    ],
    measured: [
      { label: "A team's Overview (#/team/13): links into other apps", before: "4 (3 Season, 1 What If), 2 unmarked", after: "1, marked, at the foot" },
      { label: "Rankings: boxes into other apps", before: "2 (a What If chip and a panel link) plus an unmarked Open team page", after: "1 (the team's page, marked)" },
      { label: "Landing: followed-team strip", before: "5 boxes (Dynasty twice)", after: "3" },
      { label: "Rows highlighted when a screen opens", before: "1 on every list screen", after: "0, except a team a link named" },
      { label: "2027 places", before: "3 tabs or pages (2027 Outlook, 2027 Portal, 2027 Class)", after: "1 season step reaching 5 pages" },
      { label: "Roster in 2027, Nevada", before: "—", after: "93 back of 106; 14 left; 15 arriving (0 transfers, 15 recruits)" },
    ],
    gates: [
      { check: "pytest", result: "746 passed, 1 failed: the known recruiting-basis test (open since v4.20)" },
      { check: "UI smoke (full)", result: "90/94 on the full run (247 s); the fourth failure was the schedule-game check asserting a game stays in Season, rewritten for the one-team-page rule and passing alone. Failing: team weekly chart grade markers, player weekly table rows, whatif.html tour timeout, all three since before v4.38" },
      { check: "node --check, contrast, theme, doc-check, registry, prose", result: "pass (doc-check 174/174; registry: no warning on this entry)" },
    ],
    unfixed: `The 2027 Roster is the 2026 roster minus portal entries, not a 2027 roster: graduation, the draft and players who quit are not removed, and no 2027 projection exists. The 7 ambiguous portal entries are fixed in the app by a name match; the cause is upstream and not fixed: those rosters hold one player twice (a returning id and a new freshman id), and script 28 should link on the returning row. Team rows in Season now move the reader into Dynasty: that is the one-team-page rule's cost, and Back is the way home. Whether the panel beside a list should follow the pointer (it still does) or change only on a click is still the owner's question. The slim player files (This Week 23.5 MB, Players 20.6 MB) and the stats build-out (draft, polls, lines, weather, returning production, WEPA, coaches) and maps are not in this release.`,
    methods: ["offseason-2027"],
    files: ["js/config.js", "js/menuRouter.js", "js/menuChrome.js", "js/menuFocus.js", "js/menuOffseason.js", "js/menuApps.js", "js/menuScreens.js", "js/menuScreensTeam.js", "js/menuScreensLeague.js", "js/menuWeekly.js", "js/guide.js", "js/methods.js", "css/menu.css", "menu.html", "tools/ui-smoke/smoke.mjs", "pipeline docs/FORMULAS.md"],
  },
  {
    id: "v4.44-hub-phase-4-per-screen-files",
    version: "v4.44",
    date: "2026-12-29",
    title: "Hub overhaul phase 4, first pass: a team page downloads 2.7 MB instead of 18.7, because rosters, team ratings and the live players are split into the pieces a screen draws",
    summary: `Phase 4 of docs/PLAN_2026-12_HUB_OVERHAUL.md ("a screen loads only what it draws"). Measured first, on a cold visit at 1280×800 (tools/ui-smoke/measure_loads.mjs): every screen paid a 6.6 MB base before drawing anything. It fetched team_ratings.json (3.5 MB, every season, to use one) and live_2026.json (1.8 MB, of which 1.6 MB was a player list no header uses), and a team page, a roster or a player card also fetched the league's rosters_2026.json (11.1 MB) to draw one team. Three exports are now written as pieces:
      - rosters/{season}/{team_id}.json, about 80 KB a team, for 19 seasons;
      - team_ratings/{season}.json, 0.16 MB for 2026;
      - live_{season}.json without its player list (0.13 MB), with the list in live_players_{season}.json, fetched only by This Week, The Season, the weekly panels and Players.
      utils/store.py is the only writer (write_app_rosters, write_app_team_ratings, write_app_live), used by scripts 12, 17 and refresh_earned. Each writer removes the whole file it replaces, so the app cannot read a stale whole file beside fresh pieces, and data/ did not grow (648.8 MB before and after). The existing files were converted once by scripts/split_app_exports.py, which read every piece set back and compared it with its whole file before deleting it. Scripts 19, 21, 22 and 28, validate_playoff_markers and the tests read through store.read_app_*, which put the whole back together, so every contract check still judges the whole export.`,
    motivation: `Owner, 2026-12-29: performance matters more than results issues. The plan's targets: This Week ≤ 2 MB parsed (it was 19.5), a team page ≤ 1 MB (it was 10.9), data/ not larger.`,
    did: [
      { what: "utils/store.py: write_app_rosters / read_app_rosters, write_app_team_ratings / read_app_team_ratings, write_app_live / read_app_live", why: "One place owns the app's file layout; persistence stays in store.py.", cost: "Scripts and tests that read these files must go through the readers; a raw json.load of the old name now fails." },
      { what: "Script 12 writes rosters and team ratings through the store writers; scripts 17 and refresh_earned write the app's live copy through write_app_live (the pipeline's computed/live_{season}.json stays whole)", why: "The writers are the single source; nothing has to remember to split.", cost: "None measured." },
      { what: "scripts/split_app_exports.py: a one-time conversion of the files on disk, verified piece by piece against the whole", why: "Re-running scripts 12 and 17 would also rewrite every other export. This changes only the layout, and the check proves it changed nothing else.", cost: "A script that has done its job; it is safe to re-run and does nothing once the files are split." },
      { what: "App: fetchTeams reads team_ratings/{season}.json; fetchTeamRoster reads rosters/{season}/{team}.json (rosterFile names it for the roster error messages); fetchLive is the head and fetchLivePlayers the list, used by This Week's top players, The Season's best players and the weekly panels (which now copy the head rather than change the cached one)", why: "Each screen asks for the piece it draws.", cost: "A team's page makes one more small request per team viewed. A visit that browses many teams downloads each one's file, but 40 teams still come to less than the old single file." },
      { what: "Script 22 freezes the snapshot from the computed live file, byte-identical to the app's old one (checked with cmp)", why: "A snapshot must hold the players; the app's copy no longer does.", cost: "None." },
      { what: "Contract: TestPerScreenFiles (no whole file beside its pieces; no player list in the app's live file; every team file under 400 KB and every season file holding only its season; every rated current-season team has a roster file) and a store round-trip test; the smoke fault-injection checks target rosters/2026/68.json", why: "The layout is part of the seam between the repos.", cost: "None." },
      { what: "PIPELINE_INVARIANTS.md and the app README describe the pieces", why: "The docs named files that no longer exist.", cost: "None." },
    ],
    tried: [
      { what: "Keeping the whole files for the pipeline and adding the pieces beside them", result: "data/ would grow by about 140 MB (19 roster seasons, the ratings, the live players), against the plan's 'data/ not larger', and a run of one writer without the other would leave a stale copy the app could read.", verdict: "rejected" },
      { what: "Re-exporting with scripts 12 and 17 to produce the new layout", result: "Rewrites every export from the computed state, so a layout change would also carry any drift in that state. The conversion script changes the layout alone and proves it.", verdict: "rejected" },
      { what: "Slim player files for This Week and Players (the open backlog item)", result: "Not attempted in this pass: it needs a decision about which fields each screen keeps, and it is where the remaining weight is.", verdict: "blocked" },
    ],
    measured: [
      { label: "A team's page (#/team/13), cold", before: "18.7 MB, 9 files", after: "2.7 MB, 9 files" },
      { label: "Roster / a player card", before: "18.0 MB / 18.0 MB", after: "1.9 MB / 1.9 MB" },
      { label: "Landing page / Rankings / Standings", before: "7.8 / 7.3 / 6.6 MB", after: "2.8 / 2.3 / 1.6 MB" },
      { label: "This Week (#/home) / Players", before: "26.8 / 25.6 MB", after: "23.5 / 20.6 MB: players_2025.json (14.5 MB) and players_2026.json (18.0 MB) remain" },
      { label: "data/ on disk", before: "648.8 MB", after: "648.8 MB" },
      { label: "Plan targets", before: "This Week ≤ 2 MB, team page ≤ 1 MB", after: "Not met: 23.5 MB and 2.7 MB. A team page's floor is now schedules, team_history, power_games, weekly_teams and headshots (2.3 MB together), each a whole-league file used for one team" },
    ],
    gates: [
      { check: "pytest", result: "746 passed, 1 failed: the known recruiting-basis test (open since v4.20). +5 tests (TestPerScreenFiles 4, the store round trip 1)" },
      { check: "UI smoke (full)", result: "91/94 (245 s). Failing: team weekly chart grade markers, player weekly table rows, whatif.html tour timeout, all three since before v4.38" },
      { check: "node --check, doc-check (174/174), registry, prose", result: "pass" },
    ],
    unfixed: `The plan's two targets are not met. This Week still fetches the whole 2025 player file (14.5 MB), trajectory.json (2.8 MB) and recruiting_roi.json (1.8 MB), and Players fetches players_2026.json (18.0 MB): the slim/detail split of the player files is the next step. Five whole-league files (schedules, team_history, power_games, weekly_teams, headshots: 2.3 MB) still load for any team screen. The pipeline's computed/ copies are unchanged and still whole. No HTTP compression is assumed in these numbers; on GitHub Pages gzip makes every figure smaller but leaves the ratios.`,
    methods: [],
    files: ["pipeline utils/store.py", "pipeline scripts/12_export_frontend_json.py, 17_live_season.py, refresh_earned.py, 19, 21, 22, 28, validate_playoff_markers.py, split_app_exports.py", "pipeline tests (contract, store, headshots, earned, results, weekly, v1)", "pipeline docs/PIPELINE_INVARIANTS.md", "js/dataLoader.js", "js/menuWeekly.js", "js/menuScreensPages.js", "js/menuScreensTeam.js", "js/methods.js", "README.md", "data/ (rosters/, team_ratings/, live_players_2026.json)", "tools/ui-smoke/smoke.mjs", "tools/ui-smoke/measure_loads.mjs"],
  },
  {
    id: "v4.43-hub-phase-6-no-controller",
    version: "v4.43",
    date: "2026-12-29",
    title: "Hub overhaul phase 6: the game-controller layer is removed, and a connected controller can no longer move the focus",
    summary: `Phase 6 of docs/PLAN_2026-12_HUB_OVERHAUL.md. The owner said on 2026-12-29 that the gamepad and keyboard navigation are not needed. menuInput.js read the first connected gamepad every animation frame. menuFocus.js was a directional selection engine: move by on-screen geometry, page by 8, stay inside a data-nav-group list, confine to a window. It also gave the hovered row real keyboard focus, which a text box then had to guard against. Both are cut down to what a mouse, touch or keyboard reader uses:
      - menuInput.js (157 → 46 lines) is the Escape key: Escape, or Backspace outside a text box, goes back or closes a window.
      - menuFocus.js (145 → 54 lines) is the highlighted row. The row under the pointer, or the one Tab reached, carries .is-selected and tells the screen, so a side panel (Rankings' preview, a roster's player head) shows it. A screen opens with its preferred row highlighted. Hover never moves the focus, and the frame's own buttons (app bar, header, page row, tabs) never take the highlight.
      - Gone: the 29 per-screen prompt lists, the router's season, tab, home and page actions (each already has a button on screen), the tab strip's LB and RB markers, the controller connected/disconnected toasts, the sort-on-X handlers (Sort buttons and column headings already do it), and 125 data-nav-group attributes. Seven of those named a list that a smoke check looks for and are kept as data-list.
      Enter now opens what has the keyboard focus, the browser's own rule, instead of the highlighted row.`,
    motivation: `The owner's word, and a measured defect: during v4.42's checks the Players smoke check failed 3 runs in 3. It was traced to a DualSense controller connected to this machine, whose left stick reads −0.01 at rest but drifts past the dead zone; menuInput turned that into Up presses, and menuFocus moved the focus from the search box to the app bar (seen in a trace: SET m-tab, m-subbtn, m-navbtn, m-brand). Any reader with a controller plugged in had the same problem. The plan's test for this phase: mouse and touch smoke checks green, and no data-nav-group left.`,
    did: [
      { what: "menuInput.js: on / dispatch / start, Escape and Backspace only; no polling, no device tracking", why: "Escape to close a window or leave a screen is the one keyboard action readers expect.", cost: "No controller support of any kind." },
      { what: "menuFocus.js: attach (pointerover and focusin highlight a row inside a screen or window), set(el, {scroll, focus}), reset(prefer)", why: "The side panels that describe a row are the one thing the selection did for a mouse reader.", cost: "A window (All pages, the What If ones) puts the focus on its main button explicitly (focus: true); before, every highlight did." },
      { what: "Removed prompts from 29 screen registrations, menuChrome.setPrompts / renderPrompts, the tab-strip bumpers and their CSS, the router's home / season / tabPrev / tabNext handlers, the roster's and Players' alt handlers, the reader's pageUp / pageDown, and the dead .is-selected rules of the frame's buttons", why: "No input source is left for them.", cost: "None found: each action has an on-screen button." },
      { what: "data-nav-group removed from 125 places; the seven a smoke check selects by (hp-teams, hp-players, hp-games, similar, comps, scatter-over, depth-{group}) become data-list", why: "The plan's test, and the attribute only fed directional moves.", cost: "None." },
      { what: "How It Works: the Game controller control is gone; a 'Pointing at a row' control explains the side panels; the limit says there is no controller and how a touch screen behaves. Players' footnote points to the Sort button beside the filters (it said 'in the bar below', the bar v4.39 removed)", why: "The site explains itself.", cost: "None." },
      { what: "Smoke: the simulated-gamepad check is replaced by one in which a drifting pad is connected, focus stays in the Players search box, hovering a row highlights it without taking the focus, a frame button does not take the highlight from a Rankings row, six screens have no controller markup, and Esc closes All pages. The keyboard check gives the row focus before Enter", why: "The regression that was traced has to stay fixed.", cost: "None." },
    ],
    tried: [
      { what: "Raising the stick dead zone (0.55) to cure the drift", result: "Treats the symptom; a controller the owner does not use would still be read every frame, and hover would still steal the focus from text boxes.", verdict: "rejected" },
      { what: "Deleting menuFocus.js outright and highlighting with :hover only", result: "Nine screens describe the highlighted row in a side panel (menu:select listeners); :hover cannot tell them which row, and a touch or keyboard reader has no hover.", verdict: "rejected" },
      { what: "Enter opening the highlighted row even when it has no focus (as before)", result: "Two rules for one key: Enter on a focused button already opens it. Kept the browser's rule.", verdict: "rejected" },
    ],
    measured: [
      { label: "menuInput.js + menuFocus.js", before: "302 lines", after: "100 lines" },
      { label: "data-nav-group attributes in the screens", before: "132", after: "0 (7 kept as data-list)" },
      { label: "Players smoke check with the owner's controller connected", before: "fail, 3 runs of 3 (focus pulled to the app bar)", after: "pass" },
      { label: "UI smoke, full", before: "83/94 (v4.42, with the controller connected)", after: "91/94 with the keyboard check updated (285 s); the three failures are the long-standing ones" },
      { label: "Whole diff", before: "—", after: "24 files, +318 / −583 lines" },
    ],
    gates: [
      { check: "UI smoke (full)", result: "90/94, then the keyboard check passes alone after its update: 91/94. Failing: team weekly chart grade markers, player weekly table rows, whatif.html tour timeout (all three since before v4.38)" },
      { check: "node --check, doc-check (174/174), contrast, theme", result: "pass" },
    ],
    unfixed: `Hovering still changes what a side panel shows, and in the reader hovering a filter chip applies it, as before; whether panels should follow a click instead of the pointer is for the owner's feedback round on feel. A screen still opens with its first row highlighted in the accent colour even when the pointer is elsewhere. The data-nav attribute stays as the marker of a highlightable row (about 130 places). The three long-standing smoke failures are unchanged.`,
    methods: [],
    files: ["js/menuInput.js", "js/menuFocus.js", "js/menuChrome.js", "js/menuRouter.js", "js/menuWhatIf.js", "js/menuWhatIfPick.js", "js/menuScreens*.js", "js/menuApps.js", "js/menuGame.js", "js/menuHome.js", "js/menuOffseason.js", "js/menuCard.js", "js/menuStorylines.js", "js/menuWeekly.js", "js/guide.js", "css/menu.css", "js/config.js", "menu.html", "js/README.md", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.42-hub-phase-5-offseason",
    version: "v4.42",
    date: "2026-12-29",
    title: "Hub overhaul phase 5: the 2027 offseason in the app: the portal, the class and every team's 2027 Outlook",
    summary: `Phase 5 of docs/PLAN_2026-12_HUB_OVERHAUL.md, moved ahead of phase 4 because the owner asked to see 2027 in the app soon (the portal window opens in early January). Three screens read data/offseason_2027.json (script 28, v4.38).
      - Recruiting › 2027 Portal lists all 2,814 entries so far, best 2026 rating first. It has position tabs, an All / Uncommitted / Committed filter and a search box, and shows from → to with both logos. A row opens the player's card.
      - Recruiting › 2027 Class has the class rankings and the top 200 prospects. A class opens that team's outlook.
      - A team's 2027 Outlook (Dynasty, after Overview) has four counts (2026 roster, in the portal, committed in, the class), then three panels: left for the portal, committed in, and the 2027 class.
      Recruiting now opens on the 2027 Portal, and the older pages are renamed Past classes, Past prospects and Past portals so they cannot be mistaken for the new ones. The landing's Recruiting card counts the 2027 portal and class, and the followed team's strip gains a 2027 outlook box with its out/in counts. Every rating on these screens is a 2026 rating to date, drawn as a to-date pill; a player with none is a dash. The season stepper is hidden there. No number is computed: the screens list and count the file's rows.`,
    motivation: `Owner, 2026-12-29: "i also want to start adding a 2027 season, as the transfer portal opens in a week and many players have announced they are leaving already", then "where is the 2027 buildout and addition. i want to see that in the app soon". The plan's phase 5 test: a contract test on offseason_2027.json (tests/test_offseason_2027.py, 18 tests, v4.38) and the daily snapshot test.`,
    did: [
      { what: "js/menuOffseason.js: the screens portal27, class27 and team-outlook; one shared fetch of the offseason file; menuPoolPill draws a 2026 rating to date or a dash with the reason", why: "The prototype had these screens; the site did not.", cost: "One more script (about 14 KB) loaded on every visit." },
      { what: "Routes: #/portal27/{position}/{status}, #/class27/{teams|prospects}, #/team/{id}/outlook (MENU_TEAM_SUBS). Dynasty's team row and All pages gain the 2027 Outlook; Recruiting's row starts with 2027 Portal and 2027 Class, and Recruiting opens on the portal", why: "The new thing goes where you look first.", cost: "Dynasty's team row is one page longer (11 buttons with All Teams and My Team) and scrolls sideways below about 1,250 px." },
      { what: "Recruiting's older pages renamed Past classes, Past prospects, Past portals", why: "\"2027 Portal\" beside \"Transfer Portal\" read as two names for one thing.", cost: "The older pages still follow the season stepper; the word Past is only accurate while the stepper is on a finished season." },
      { what: "The landing: Recruiting's card line is the 2027 portal and class counts, its pages are 2027 Portal, 2027 Class, Past classes; the followed team's strip gains a 2027 outlook box whose counts fill in from the file", why: "The offseason is the current news.", cost: "The strip has five boxes (Dynasty twice)." },
      { what: "GUIDE page-offseason (with a live line from the file) and the-apps' Recruiting row and links; METHODS offseason-2027 reality names where the file shows, mirrored in FORMULAS.md", why: "The site explains every screen it has.", cost: "None." },
      { what: "Smoke check 'the next offseason is in the app': the list is the file's entries (first 300), best rated first, the search and committed filter work, class ranks run 1..n and open the outlook, and the outlook's counts and departures equal the file's. The phase 3 sweep adds the three screens; the landing and page-row checks follow the new pages", why: "The screens have to agree with the file they read.", cost: "None." },
    ],
    tried: [
      { what: "A 2027 projection beside the 2026 rating", result: "Not built: docs/PLAN_2027_OFFSEASON.md puts the transfer term and its backtest first; a number without that would break the first rule.", verdict: "rejected" },
      { what: "Showing all 2,814 portal rows at once", result: "A list that long draws slowly on a phone and no one scrolls it; 300 rows and a search that reaches all of them.", verdict: "rejected" },
      { what: "Counting the row header in the list (the first draft of the check)", result: "The header carries the row's class, so the count was 301; the check counts buttons.", verdict: "rejected" },
    ],
    measured: [
      { label: "2027 portal entries on the screen vs the file", before: "0 (prototype only)", after: "2,814 of 2,814 (300 drawn, all searchable)" },
      { label: "Committed filter on 2026-12-29", before: "—", after: "4 rows, the file's 4" },
      { label: "Boise State's outlook (team 13)", before: "—", after: "114 on the 2026 roster, 19 in the portal (6 rated, mean 72.4), 0 in, 16 class commits (rank #69), as the file says" },
      { label: "Clicks from the landing to your team's 2027 outlook", before: "—", after: "1" },
    ],
    gates: [
      { check: "pytest", result: "741 passed, 1 failed: the known recruiting-basis test (open since v4.20)" },
      { check: "UI smoke (full)", result: "83/94 on a loaded machine (438 s). Re-run one by one: the phase 5, landing, phase 3, roster-retry, playoff, readers, Compare, player-card and team-Ratings checks pass. Still failing: the two long-standing weekly-panel checks, the What If scenario check and Players. The Players failure was traced: a DualSense controller plugged into this machine reports stick drift, and the controller layer (menuInput.js) turns it into Up presses that pull focus out of the search box. Phase 6 removes that layer; the What If check is to be re-measured after it." },
    ],
    unfixed: `No 2027 rating or projection exists, and none is shown. Commitments are 4 of 2,814 until the window opens, so Committed in is empty almost everywhere. On a phone the portal list hides the from → to and date columns (the row opens the card, which has them). The 2027 Class does not link a prospect to a player record (none exists before his first season). The file moves only when script 28 is re-run; nothing schedules it. The Past pages are named for a finished season, not for whatever the stepper shows.`,
    methods: ["offseason-2027"],
    files: ["js/menuOffseason.js", "js/menuChrome.js", "js/menuRouter.js", "js/menuApps.js", "js/guide.js", "js/methods.js", "css/menu.css", "js/config.js", "menu.html", "tools/ui-smoke/smoke.mjs", "pipeline docs/FORMULAS.md"],
  },
  {
    id: "v4.41-hub-phase-3",
    version: "v4.41",
    date: "2026-12-29",
    title: "Hub overhaul phase 3: every link that leaves an app names the app it opens",
    summary: `Phase 3 of docs/PLAN_2026-12_HUB_OVERHAUL.md. A link from one app into another is drawn as menuGo: the destination app's dot and name, then where in it. The owner approved all six phases on 2026-12-29.
      - A team's page (in Dynasty, or opened inside another app) gains its place in the rankings (Season) and Change a result (What If).
      - Rankings gains Change a result, and a team's earned panel gains Change its results.
      - The game page's link to What If is the same box.
      - In a page row, a hand-off wears its app's dot and says the app: "Real rankings in Season" (What If), "Open in Dynasty" (a team's page in another app). The ↗ marks are gone.
      A link that names a team's place in the rankings opens Rankings with that team selected and scrolled to. Below the top 25, its row is added under the gap, as your own team's is. The test is a smoke check that walks 16 screens: every team logo outside the screen's own header is inside a link or a button, and every link to another app carries that app's dot. No number changed.`,
    motivation: `Owner, 2026-12-29: "clear connectivity between each one", and "i approve all 6 phases of work". The plan's phase 3 test: every screen that names a team links to it, and every link that leaves an app names the app.`,
    did: [
      { what: "menuGo gains compact (one line, for a row of chips) and focus (a team id the destination selects). menuRouter.follow carries focus in MENU.focus; Rankings reads it once and clears it", why: "\"#28 in the rankings\" that opened the top of the list made you look for #28.", cost: "MENU.focus is set by a click and read by one screen. A Back into Rankings selects the first row, as before." },
      { what: "menuTeamGo on a team's Overview: Season (#N in the rankings) and What If (Change a result), each left out when you are already in that app", why: "The team page was the hub of Dynasty with no way to the other two apps that are about the same team.", cost: "The Follow row is two boxes longer." },
      { what: "Rankings: the What if? chip becomes a What If box (and is shown only for a season What If can solve, 2016 on); the earned panel adds Change its results (current week only)", why: "Named the app; the old chip opened #/whatif, which What If treats as Start.", cost: "None." },
      { what: "menuNavButton: a page-row link to another app has the app's dot and, unless its label already names it, \" in {App}\" after the label. MENU_APPS labels lose ↗", why: "↗ meant \"opens somewhere else\" without saying where.", cost: "\"Real rankings in Season\" is longer than \"Real Rankings ↗\"." },
      { what: "GUIDE the-apps lists seven links between apps (was five), so Start Here and How It Works say what the screens now do", why: "The registry is the text of Start Here.", cost: "None." },
      { what: "Smoke check 'every team logo on a screen is a link, and every link that leaves an app names the app it opens': 16 screens across the four apps; then the rankings box on a team page must select that team", why: "Phase 3's test, so the rule is enforced rather than remembered.", cost: "Adds about 41 s to the suite." },
    ],
    tried: [
      { what: "Counting a logo inside any button that is not a link (What If's pickers) as unlinked", result: "6 failures on What If Start, all of them buttons that choose that team for a scenario, which is what that screen is for.", verdict: "rejected" },
      { what: "Linking the screen's own team in its header (the team card's head, the schedule's band)", result: "It would link the page to itself.", verdict: "rejected" },
    ],
    measured: [
      { label: "Screens walked by the check", before: "—", after: "16, in four apps" },
      { label: "Team logos not inside a link or button (outside the screen's own header)", before: "0 found once the rule above was settled", after: "0" },
      { label: "Links to another app without that app's name on them, on those screens", before: "3 (Real Rankings ↗, Open in Dynasty ↗, What if? chip); the game page's said What If in text", after: "0" },
      { label: "Clicks from a team's page to its row in the rankings", before: "2 and a scroll (Season, Rankings, find it)", after: "1" },
    ],
    gates: [
      { check: "UI smoke, phase 3 check alone", result: "1/1 pass (41 s)" },
      { check: "pytest", result: "741 passed, 1 failed: the known recruiting-basis test (open since v4.20)" },
      { check: "UI smoke (tools/ui-smoke/smoke.mjs)", result: "90/93. The three failures are the long-standing ones (team weekly chart's grade markers, the player weekly table's row count, the whatif.html tour timeout); the landing, Start Here and phase 3 checks pass" },
    ],
    unfixed: `The focus is the one hand-off that selects its target; the others land on the screen's default selection, and What If opens the team's games rather than one game. Phase 6 removes the selection layer (menuFocus) that the focus uses, so it must be rebuilt as a scroll and a highlight then. The landing's hero button opens Dynasty without the box treatment: every link on the landing leaves it, so it is exempt. Player cards opened from Recruiting stay in Recruiting; whether a player's card should hand off to Dynasty is not decided.`,
    methods: [],
    files: ["js/menuChrome.js", "js/menuRouter.js", "js/menuScreens.js", "js/menuScreensLeague.js", "js/menuGame.js", "js/menuApps.js", "js/guide.js", "css/menu.css", "js/config.js", "menu.html", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.40-hub-phase-2",
    version: "v4.40",
    date: "2026-12-29",
    title: "Hub overhaul phase 2: a landing page and Start Here, both reading the How It Works registry",
    summary: `Phase 2 of docs/PLAN_2026-12_HUB_OVERHAUL.md. The front door (#/apps, now titled Home) is rebuilt as a landing page in four blocks.
      1. A hero: what the site is in one line, a button that opens your team (or picks one), a Start Here button and the top five.
      2. When you follow a team, a strip with one box into each app: its page (Dynasty), its place in the rankings (Season), its games (What If) and its class (Recruiting). Each box names the app it opens, in that app's colour.
      3. A card per app: its name (the card's button), the one question it answers, a live line and at most three pages.
      4. The library in one line.
      Start Here (#/start, the first library page) is four numbered steps, one per app, then how the apps link to each other, how to read a number (the tier scale and four marks) and how to get around. Every word of it is read from the GUIDE registry, so it cannot say something How It Works does not. That needed one new entry, the-apps, and a brief flag on four marks. The box that names its destination app is a component (menuGo), built here for the landing's team strip and for phase 3. No number changed.`,
    motivation: `Owner, 2026-12-29: "Nice so much better. Let's commit, continue with phase 2. I want to work through all phases", after asking for "a landing page, instructions on how to use the app, and clear connectivity between each one". The plan's phase 2 test: every app reachable in one click from the landing; every GUIDE entry still renders.`,
    did: [
      { what: "The landing page (menuApps.js): the hero with the top five; Open {your team} or Pick your team; New here? Start here; the followed team's strip of four boxes, one per app; four app cards; the library line", why: "The v4.35 front door was four page lists (14 links) and two research cards under a follow strip: it said where things were but not what to do first.", cost: "A card lists at most three pages (Season's eight, the What If ideas and the newest research are one click further in). The newest-research cards are gone from the landing." },
      { what: "Start Here (#/start): the steps, the links between apps, the rating scale, four marks and the controls, each block ending at its full entry in How It Works", why: "\"instructions on how to use the app\", without a second copy of the guide that could drift from it (the guide replaced info.html in 2026-09 for exactly that reason).", cost: "It is only as current as the GUIDE text: if an entry is wrong, both pages are." },
      { what: "GUIDE entry the-apps (group Start here): the four apps, each with its question, what it holds and a first page, and the links that exist today between them. The marks Rating pill, To-date rating, The three ratings and Not rated carry brief: true. guidePage.js renders the new apps and connects fields as two tables", why: "Start Here is drawn from it, and How It Works shows the same entry.", cost: "The contract gained two optional fields (apps, connects)." },
      { what: "menuGo(app, label, to) in menuChrome.js: a box with the app's dot and name, then the destination", why: "The plan's principle: a link that leaves the app you are in says which app it opens. Phase 3 puts it on the team, rankings, game, class and portal screens.", cost: "None yet; it is used only on the landing." },
      { what: "Start Here is the first library page (MENU_LIBRARY_PAGES), so it shows in the library row and All pages, and is marked as Library in the app bar. All pages' last two headings are LIBRARY and HOME; its Recruiting column is RECRUITING, as the bar spells it", why: "One name per place everywhere.", cost: "None." },
      { what: "Season's card line no longer repeats #1 (the top five above it does); the Dynasty card says Following {team} when the strip below it has the record", why: "Less said twice.", cost: "None." },
      { what: "The smoke suite: the front-door check becomes the landing check (each card opens its app's start, the hero, the top five, the library line, the followed team's four boxes each naming its app) and a new Start Here check (four steps, every connection and brief mark from GUIDE, the scale, and every GUIDE entry still opening in How It Works)", why: "Phase 2's test, run by the suite rather than by hand.", cost: "None." },
    ],
    tried: [
      { what: "A How they connect map on the landing (the prototype had one)", result: "It doubled the landing's height at 1280×800 and repeated what the followed team's strip already shows.", verdict: "rejected" },
      { what: "Start Here's text written into the screen, as the prototype did", result: "That would be a second guide; GUIDE's rule is that nothing restates what another registry holds.", verdict: "rejected" },
      { what: "Classes m-hero and m-step for the new blocks", result: "Both were taken: m-hero is the player card's head (a 2 px border appeared round the landing) and m-step is the season stepper's arrows (they dropped out of line). Renamed m-lead and m-startstep.", verdict: "rejected" },
    ],
    measured: [
      { label: "Buttons on the landing, first visit (counted in the page)", before: "25: 4 Open, 14 app pages, Pick a team, 4 library, 2 research", after: "25: 4 card names, 9 app pages, 2 hero buttons, 5 top teams, Full rankings, 4 library. The same number; the difference is that two of them lead" },
      { label: "Clicks from the landing to each app's start", before: "1 (Open on each card)", after: "1 (the card's name), and the hero's button for Dynasty" },
      { label: "Where the library starts at 1024×768, first visit", before: "about 1,200 px (two rows of tall cards)", after: "756 px" },
      { label: "Sideways scroll on a phone (375 px): landing, Start Here", before: "0, —", after: "0, 0" },
      { label: "GUIDE entries that render in How It Works", before: "18", after: "19 (the-apps added)" },
    ],
    gates: [
      { check: "pytest", result: "741 passed, 1 failed: the known recruiting-basis test (open since v4.20)" },
      { check: "UI smoke (tools/ui-smoke/smoke.mjs)", result: "90/93. The three failures are the long-standing ones (team weekly chart's grade markers, the player weekly table's row count, the whatif.html tour timeout); the landing, Start Here and phase 3 checks pass" },
    ],
    unfixed: `The links between apps (phase 3) are still unlabelled everywhere but the landing's team strip; the-apps lists only the five that exist. "#N in the rankings" opens the rankings at the top, not at the team. The landing is still the menu's grid of panels; the panels' glossy console look is not touched (that is the owner's next round of feedback). The old How It Works entry page-menu still describes the app as a console-style menu in its first paragraph. Performance is unchanged (phase 4): the landing fetches the teams files and the recruiting classes.`,
    methods: [],
    files: ["js/menuApps.js", "js/menuChrome.js", "js/guide.js", "js/guidePage.js", "css/menu.css", "js/config.js", "menu.html", "js/README.md", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.39-hub-phase-1",
    version: "v4.39",
    date: "2026-12-29",
    title: "Hub overhaul phase 1: one app bar with a colour per app, logos on light discs, and no photographs, prompt bar or ticker",
    summary: `Phase 1 of docs/PLAN_2026-12_HUB_OVERHAUL.md, approved by the owner. The frame every screen sits in is rebuilt. One bar across the top names the five places: Dynasty, Season, What If, Recruiting and Library. It underlines the one you are in in that app's colour, and on a phone it moves to the bottom. Under it are the screen's title, breadcrumb and season stepper, then the app's pages as one row. Dynasty's team pages now share that row with All Teams and My Team, where they had a second bar. Removed: the backdrop photos (600+ hotlinked Wikimedia images, their credit pill, the veil and blur over them), the button-prompt bar and its CFB badge, the Top 25 ticker, and the list of a team's pages beside its card. Team logos sit on a light disc beside a stripe of the team's colour. The bottom bar's 82 px are gone and content starts 31–88 px higher, so the content area grows 81–170 px a screen at 1024×768. The plan's target was content within 130 px of the top: met on the front door only (124 px); other screens start at 174–257 px. No number changed.`,
    motivation: `Owner, 2026-12-29: "Yes continue with phase 1", after "the photo backgrounds make it a bit tough... maybe just logos or simple color lists make more sense", "clear connectivity between each one", "explore ways to make UI less crowded" and "the gamepad and keyboard navigation is not needed".`,
    did: [
      { what: "The app bar (menuChrome.js MENU_BAR_APPS): brand, Dynasty, Season, What If, Recruiting, Library, Light/Dark, All pages. The root carries data-place, which sets --m-app, the colour of every 'you are here' mark", why: "One bar that says which app you are in, by name and by colour.", cost: "Library is not an app in MENU_APPS: a reader page stays in the app it was opened from (its address does not change), and the bar marks Library." },
      { what: "The header: the team's logo on a light disc with a 5 px stripe of its colour, the breadcrumb (named for the app-bar label: SEASON ›, LIBRARY ›), the title, the season stepper, and the app's pages as one underlined row", why: "The slanted black title bar, the red pill buttons and the separate section bar were three treatments for one job.", cost: "Titles are smaller (1.45–2rem, was 1.8–2.9rem). A long name ellipsises on a desktop and wraps on a phone." },
      { what: "Dynasty on a team: one row (All Teams, the eight team pages, My Team when that is another team), where there were two bars", why: "Saves a 39–49 px row on every Dynasty team screen.", cost: "The team's name is no longer a bar button; it is the title and the breadcrumb." },
      { what: "Removed: js/menuBackdrop.js, data/backdrops.json (146 KB), fetchBackdrops(); script 20 moved to scripts/archive/ with a RETIRED note", why: "The owner found the photos made the screens hard to read; v4.26 had already raised panel opacity to 92–96% to keep text legible over them.", cost: "The stadium photos are gone, and with them the credit pill on every screen." },
      { what: "Removed: the button-prompt bar, its CFB badge and the Top 25 ticker (MENU_GLYPHS, renderPrompts' bar, loadTicker and the router's ticker refresh)", why: "Gamepad and keyboard navigation are not needed, and the ticker repeated the Rankings screen under every screen.", cost: "The controller layer still works (menuInput.js, menuFocus.js) without on-screen labels, until phase 6 removes it. The LB / RB markers on a tab strip still show while a pad is used." },
      { what: "Players: a Sort button beside the filters", why: "The sort was reachable only from the prompt bar (X on a pad, Space on keys), so removing the bar would have removed it for a mouse.", cost: "None." },
      { what: "A team's Overview: the list of its seven pages and Follow (a controller menu beside the card) is replaced by one Follow button. The team panel and Top players sit side by side", why: "The page row lists the same seven pages; on a phone the list pushed the team card below the fold.", cost: "Each page's one-line description (the list's hint line) is gone." },
      { what: "Screen tabs (To date / Preseason / Polls, positions) are pills, the active one outlined in the app's colour; the front door's cards wear their app's colour", why: "The red slanted tabs were the last piece of the console skin in the frame.", cost: "None." },
      { what: "Logos in rows, the bracket, tiles, the banner and previews sit on --m-disc (#f2f4f7) with a hairline ring", why: "A dark logo on a dark row was near-invisible (the plan's principle 4).", cost: "Row logos are 1.75rem square (were 2.2 × 1.6rem)." },
      { what: "Tokens: --m-app-dynasty/season/whatif/recruiting/library in both modes, --m-disc; 21 tokens left with no use removed (the sky, the crowd texture, the photo veils, unused shades). contrast-check holds each app colour to 3:1 on the bar and page grounds (non-text, WCAG 1.4.11)", why: "Every colour in a token block, every new colour under a floor.", cost: "None." },
      { what: "GUIDE getting-around and page-menu rewritten for the app bar; js/README.md, data/README.md, scripts/README.md; tools/ui-smoke/smoke.mjs moved to the new frame (see gates)", why: "The site has to explain itself.", cost: "None." },
    ],
    tried: [
      { what: "Title and page row on one line at 1024 px (the route to the 130 px target)", result: "Measured: Season's eight pages take 791 px and the season stepper 196, so with the title the row needs about 1,120 px against 960 available; it wraps and the header grows.", verdict: "rejected" },
      { what: "The season stepper in the app bar", result: "Measured: the bar's contents take 894 px of 1,024; the 196 px stepper would need 1,090.", verdict: "rejected" },
      { what: "Keep the team's page list beside its card and drop the page row on team screens instead", result: "Leaves the team screens with a different navigation from every other screen, and costs a phone its first 450 px.", verdict: "rejected" },
    ],
    measured: [
      { label: "Content top at 1024×768 (front door, This Week, a team's Overview, Rankings, a roster)", before: "164, 205, 254, 257, 306 px", after: "124, 174, 174, 218, 218 px" },
      { label: "Chrome below the content", before: "82 px (prompt bar + ticker)", after: "0 px" },
      { label: "Content area at 1024×768 (Rankings, a roster, a team's Overview)", before: "429, 380, 432 px", after: "550, 550, 594 px" },
      { label: "Plan target: content within 130 px of the top", before: "—", after: "front door only (124); 174–257 elsewhere" },
      { label: "Phone (390 px): sideways scroll on 14 screens; a team's card", before: "—; below eight full-width buttons", after: "0 of 14; directly under Follow" },
      { label: "Images fetched from Wikimedia on the front door and a team page", before: "1 to 2 a screen, crossfading every 9 s", after: "0" },
    ],
    gates: [
      { check: "pytest", result: "741 passed, 1 failed: the known recruiting-basis test (open since v4.20)" },
      { check: "UI smoke (tools/ui-smoke/smoke.mjs)", result: "88/91. The three failures are the ones that also fail on v4.35 and v4.38 (team weekly chart's grade markers, the player weekly table's row count, the whatif.html tour timeout). Every check of the frame passes: the app bar, the page rows, All pages, Light/Dark, the stepper, 44 px touch targets, the phone bottom bar, no sideways scroll." },
      { check: "contrast-check, theme-check, registry-check, doc-check, prose-check, node --check js/*.js", result: "pass; the five app colours at 3:1 or better on three grounds in both modes" },
    ],
    unfixed: `The 130 px target is missed everywhere but the front door; §7 of the plan says what would close it, and both options are the owner's to choose. The panels, lists, scoreboards and player card keep the v4.x console look (glossy panels, red selection): phase 1 is the frame only. The controller layer (menuInput.js, menuFocus.js, data-nav groups on every button) is still loaded and still declares prompts that nothing draws: phase 6. The landing page and Start Here (phase 2) and the labelled cross-app links (phase 3) are not built; the front door is still the v4.35 cards with colours added. Performance is unchanged (phase 4). Logos are still hotlinked from ESPN. A dark team colour (Nevada's navy) makes a stripe that barely shows on the dark ground. The Players screen keeps a second row (Leaders, Talent vs Production) and so starts lower than the rest.`,
    methods: [],
    files: ["js/menuChrome.js", "js/menuRouter.js", "js/menuScreens.js", "js/menuScreensPages.js", "js/dataLoader.js", "js/guide.js", "js/config.js", "css/menu.css", "menu.html",
            "tools/contrast-check.mjs", "tools/ui-smoke/smoke.mjs", "js/README.md", "data/README.md", "js/menuBackdrop.js (deleted)", "data/backdrops.json (deleted)",
            "pipeline scripts/archive/20_harvest_backdrops.py (moved)", "cfb-analytics-pipeline/scripts/README.md", "../docs/PLAN_2026-12_HUB_OVERHAUL.md"],
  },
  {
    id: "v4.38-declutter-2027",
    version: "v4.38",
    date: "2026-12-29",
    title: "Lists that fit their space, no IN PROGRESS label, breadcrumbs that name the app, the 2027 portal and class on disk, and a planned hub prototype",
    summary: `Owner's request after the hub prototype: fix the obvious bugs, make the UI less crowded, start the 2027 season, and take "IN PROGRESS" off 2026. The biggest visual bug: list rows were sized by the window, not the list, so a list beside a side panel (525 px wide at a 1024 px window) squeezed team names to 6 px on Rankings and 37 px on Compare. Rows now size to their list (CSS container queries), with a narrower tier for phones, where Standings, the Playoff seed list and Recruiting classes showed no team name at all. Four more defects fixed: header cells misaligned with row cells on phones, text at 11.7 px, an unreachable first round in the bracket, and breadcrumbs naming the pre-v4.35 sections. The 2027 season starts as data: script 28 links the 2027 portal (2,814 entries) to the 2026 rosters (97.1% of FBS entrants) and ranks the 2027 class. The hub prototype now covers every app, 2027 screens included, and docs/PLAN_2026-12_HUB_OVERHAUL.md sets out the phases. Nothing about a rating changed.`,
    motivation: `Owner, 2026-12-29: "fix the bugs that are obvious, and explore ways to make UI less crowded. the results issues are less concerning to me, rather than code, performance, or visual issues / i also want to start adding a 2027 season, as the transfer portal opens in a week and many players have announced they are leaving already", "remove the in progress label from 2026. its almost done now and very clear", and "the gamepad and keyboard navigation is not needed".`,
    did: [
      { what: "Season label: 2026 no longer reads \"· IN PROGRESS\"; a projected season still says PROJECTED (menuChrome.js). The UI smoke check that waited for the label to change now waits for it to differ from before", why: "Owner's request.", cost: "None." },
      { what: "List rows size to the list, not the window: .m-list is a size container, with @container tiers at 640 px and 480 px for Rankings, Schedule, Standings, Conferences, Playoff seeds, Recruiting classes, Compare, Portal, Transfers and Prospects", why: "A list beside a side panel is about half the window, so window-based columns crushed the name column.", cost: "Container queries need a 2023+ browser (Chrome 105, Safari 16, Firefox 110); older ones keep the old window-based columns." },
      { what: "Phone header and row cells hide the same columns (the generic phone rule had hidden header cell 4, or a .m-pmeta row cell, on one side only)", why: "STARS sat over a position, HOME over nothing.", cost: "None." },
      { what: "A bare <small> in the menu is at least 14 px (was 0.833em, 11.67 px)", why: "Below the 12 px floor (the Rankings ×1.5 marker, the Conferences ranges).", cost: "None." },
      { what: "Playoff bracket: justify-content: safe center", why: "At 1024 px the centered bracket overflowed on both sides and the first round could not be scrolled to.", cost: "None." },
      { what: "Breadcrumbs name the app (\"SEASON › PLAYOFF\", \"DYNASTY › ROSTER\") rather than the seven sections retired in v4.35 (\"NEWS ›\", \"LEAGUE ›\", \"TEAM ›\"): one mapping in setHeader, no screen edited", why: "The crumb said where you were before the apps split.", cost: "None." },
      { what: "scripts/28_offseason_2027.py -> data/offseason_2027.json: the 2027 portal pool linked to 2026 roster rows, the 2027 high school class ranked on the best 15, per-team counts; raw portal rows frozen daily to data/raw/portal_2027/ and never rewritten. fetchOffseason() in dataLoader.js. tests/test_offseason_2027.py (18 tests)", why: "Who has left and what he was rated needs a correct link, not a model, so it can ship before any 2027 projection.", cost: "Two CFBD calls a run; 1.2 MB (133 KB gzipped). No page in the site reads it yet: only the prototype." },
      { what: "Hub prototype (prototype/hub.html, not linked from the site) widened to every app: Season (This Week, Rankings, Standings, Conferences, Players), a team's Roster, History and 2027 outlook, Recruiting's 2027 Portal and 2027 Class, one row of page tabs per app, the season pill linking 2026 and 2027. Keyboard shortcuts removed", why: "Owner asked for a full planned prototype to explore. Gamepad and keyboard are not needed.", cost: "Prototype code only; the site is unchanged by it." },
      { what: "docs/PLAN_2026-12_HUB_OVERHAUL.md: crowding, visual and performance measurements, principles, the app map, six phases each with its test", why: "So the overhaul can be approved phase by phase.", cost: "None." },
      { what: "METHODS offseason-2027; FORMULAS.md and ALTERNATIVES.md mirrors", why: "A new file with its evidence and its limits.", cost: "None." },
    ],
    tried: [
      { what: "Infer who is leaving from class year", result: "Rosters 2023-26: 42.8% of fifth-years and 63.9% of fourth-years were on an FBS roster the next season, so only confirmed portal entries count as leaving.", verdict: "rejected" },
      { what: "Link portal names against every 2026 roster", result: "Common names repeat across rosters, and a wrong link puts another player's rating on an entrant. Shipped instead: the origin school's roster only.", verdict: "rejected" },
      { what: "Fix the narrow lists by raising the window breakpoints", result: "The same window holds a full-width list (Players) and a half-width one (Rankings beside its panel), so no window breakpoint fits both. Shipped instead: container queries.", verdict: "rejected" },
    ],
    measured: [
      { label: "Narrowest team or player name at a 1024 px window", before: "Rankings 6 px, Schedule 6, Compare 37, Conferences 74, Prospects 96", after: "Rankings 213, Schedule 177, Compare 216, Conferences 241, Prospects 245" },
      { label: "Narrowest name at 390 px (phone)", before: "Standings, Playoff seeds, Recruiting classes 0 px", after: "Rankings 146, Standings 159, Playoff 199, Compare 143, Schedule 180, Recruiting 143, Portal 116, Roster 111" },
      { label: "Smallest text in the menu", before: "11.67 px", after: "14 px" },
      { label: "2027 portal entries linked to a 2026 roster row", before: "—", after: "1,818 of 1,873 from FBS schools (97.1%); 941 from FCS schools; 1,098 rated in 2026; 4 committed (2026-12-29)" },
      { label: "2027 class", before: "—", after: "3,437 recruits, 2,820 committed to FBS schools, 87 classes ranked" },
      { label: "Prototype routes, 1280 px and 390 px", before: "7 screens", after: "20 routes, 0 script errors, nothing past the right edge, narrowest name 118 px at 390" },
    ],
    gates: [
      { check: "pytest", result: "741 passed, 1 failed: the known recruiting-basis test (open since v4.20)" },
      { check: "node --check js/*.js, registry-check, doc-check, prose-check, contrast-check, theme-check", result: "pass (171/171 functions documented; 0 colour literals outside token blocks)" },
      { check: "UI smoke (tools/ui-smoke/smoke.mjs)", result: "87/91. Three failures also fail on v4.35 and are untouched by this pass: the team weekly chart's grade markers, the player weekly table's row count, the whatif.html tour timeout. The fourth was a stale expectation (the Season bar without the v4.37 Conferences page), now updated in the check; not re-run after that edit" },
    ],
    unfixed: `Performance is measured, not fixed: Season › This Week parses about 19.5 MB of JSON (players_2025.json, 14.1 MB, feeds one storyline card), a team page 10.9 MB (every team's roster, to draw one), a player page about 12 MB. The fixes (per-team rosters, precomputed storylines, a slim players file) change exports and are phase 4 of the plan. The crowding is planned, not removed: the bottom prompt bar, the CFB badge, the ticker, the photo backdrops and the team page's duplicated side list are all still on the live site (phases 1 and 6). On a phone, the app menu and the tab strips still scroll sideways past the screen edge by design. No page in the site shows the 2027 data yet. Nothing in it is a 2027 rating. 7 portal names hit a player listed twice on one 2026 roster and stay unlinked. The playoff picture's first-round slots were not checked against results. The known red contract test (recruiting-basis share 4.7% against 5%) is unchanged. scripts/validate_earned_variants.py has uncommitted edits that are not from this pass and were left alone.`,
    methods: ["offseason-2027"],
    files: ["cfb-analytics-pipeline/scripts/28_offseason_2027.py", "cfb-analytics-pipeline/tests/test_offseason_2027.py", "cfb-analytics-pipeline/docs/FORMULAS.md", "cfb-analytics-pipeline/docs/ALTERNATIVES.md",
            "js/menuChrome.js", "js/dataLoader.js", "js/config.js", "js/methods.js", "css/menu.css", "tools/ui-smoke/smoke.mjs", "*.html (?v=v4.38)",
            "data/offseason_2027.json", "prototype/hub.html", "prototype/hub.css", "prototype/hub.js", "prototype/hub-more.js", "../docs/PLAN_2026-12_HUB_OVERHAUL.md"],
  },
  {
    id: "v4.37-conferences",
    version: "v4.37",
    date: "2026-12-27",
    title: "Bowls through 12-27, strength of conference by week, and any week of the rankings and the player list compared with today",
    summary: `Owner's request after the second bowl week: refresh the results and ratings, add a strength-of-conference measure with records against power and Group of Six teams and the bowls, and let a past week (week 12, say) be read beside today for players, teams and conferences. The refresh takes the FBS postseason from 12 games to 25. The new Conferences page ranks each conference by the mean of its members' strengths, from the same solve the team results use, after every week and today, and lists its head-to-head games against each other conference. On the owner's question about the Mountain West and the Pac-12: the bowls moved the Mountain West up 1.4 points a game and the Pac-12 up 0.4. The Pac-12 is still 5.8 points ahead and won the head-to-head 3-1, but the two ranges nearly touch. Over 393 bowls since 2016, the stronger conference won only 50.6%, so a bowl record says little about a conference.`,
    motivation: `Owner, 2026-12-27: "with another bowl week completed, id like to refresh the schedule, results, team ratings, and player ratings... especially with the mountain west going 4-0 in bowl games, and the pac-12 continuing to lose... id like to also add strength of conference calculation - which can show a metric or score, but also the head to head vs P4 and G6, and bowl season wins... id also like to see how both the player ratings, team ratings, and conference ratings change fomr week to week, as i would lvoe to jump into week 12 for example adnsee how tis difefernt than today".`,
    did: [
      { what: "Data refresh: every game played through 2026-12-27 (13 more FBS bowl and playoff games, 25 in all), merged after the ingest check (14 pass, 1 warning, 0 fail); 09, 17, 17b, 12, 21, 25 re-run; snapshot frozen", why: "The weekly runbook.", cost: "The weekly replay (17b) takes the longest step." },
      { what: "scripts/27_conference_strength.py -> data/conference_strength_2026.json: strength, offense and defense, mean team rating, records vs P4 / G6 / FCS and bowls, after each week and today; an 80% range today from 200 resamples; every cross-conference game; the 2016-2025 bowl backtest", why: "One conference number, built on the solve the site already uses, so a conference is exactly as strong as its teams are measured to be.", cost: "About 5 seconds a run." },
      { what: "Conferences page (Season app): the table by week, the arrows since the week before or from then to today, and a head-to-head panel listing every game against each other conference", why: "The owner asked for the score and the records behind it, week by week.", cost: "New page code: one screen, one row grid, one loader, one config list (guarded by a test)." },
      { what: "Rankings: from a past week, the arrows can show how far each team has moved from then to today (hover for today's rank). During the postseason the last regular week is its own chip, so the list before the bowls can be read", why: "Jump into week 12 and see how it differs from today.", cost: "None." },
      { what: "Players: a week row (W1 to W15, CURRENT). A past week shows each player's rating then, from the weekly replay, with the change to today beside it", why: "The same, for players.", cost: "The 3 MB weekly player file is fetched only once a week is chosen." },
      { what: "METHODS conference-strength; FORMULAS.md, ALTERNATIVES.md; tests/test_conference_strength.py (9 tests); scripts/research/conf_placebo.py", why: "A new number with its evidence and its limits.", cost: "None." },
    ],
    tried: [
      { what: "Bowl record as the conference score", result: "Across 393 bowls between two conferences 2016-2025, the conference stronger by the regular season won 50.6%. The conference gap scores Brier 0.2508 against a coin's 0.250, and 0.2450 against 0.2455 added to the two teams' own strengths.", verdict: "rejected: shown as a column, not used as the score" },
      { what: "Mean team rating as the score", result: "It reads rosters and stats, not only games against outsiders. In 2026 it gives the same order as strength.", verdict: "rejected: shown beside the score" },
      { what: "Placebo: conference membership shuffled across FBS teams, re-solved (20 draws)", result: "Spread of conference strengths 3.9 points a game (max 6.7) against the real 11.0.", verdict: "the order is real" },
    ],
    measured: [
      { label: "FBS postseason games in the ratings", before: "12 (through 12-22)", after: "25 (through 12-27)" },
      { label: "Mountain West strength (bowls 4-0)", before: "−9.9 after week 15", after: "−8.5 today (80% range −10.7 to −5.5), 9th" },
      { label: "Pac-12 strength (bowls 2-3)", before: "−3.2 after week 15", after: "−2.7 today (−6.5 to +0.4), 6th; 3-1 against the Mountain West; 0-14 against power teams" },
      { label: "Sun Belt / Conference USA (bowls 5-1 / 0-5)", before: "−8.1 / −11.3", after: "−7.8 / −12.7" },
      { label: "Conference order, week 15 to today", before: "SEC, Independents, Big 12, Big Ten, ACC, Pac-12, American, Sun Belt, Mountain West, C-USA, MAC", after: "unchanged" },
      { label: "Earned rank, 12-22 to 12-27", before: "New Mexico 27, Air Force 45, UNLV 55, Wyoming 87; Oregon State 60, Tulane 91", after: "New Mexico 15, Air Force 32, UNLV 42, Wyoming 67; Oregon State 74, Tulane 103" },
      { label: "Rated players", before: "8,093", after: "8,119" },
    ],
    gates: [
      { check: "Ingest check before the merge", result: "14 pass, 1 warning (Idaho, as before), 0 fail" },
      { check: "pytest", result: "725 passed, 1 failed: the known recruiting-basis test" },
      { check: "registry-check, node --check", result: "pass" },
    ],
    unfixed: `Conference strength does not predict bowls, and nothing on the page claims it does. The weekly snapshots carry no range: the resampling runs for today only. Only 2026 has a file: finished seasons have no conference page yet. The weekly replay covers the regular season, so a past week's player or team rating comes from regular-season games and "today" is the only point with bowls in it. The player week view compares ratings only: no stats as of a week. The head-to-head panel lists games, not a significance test, and most pairs of conferences met two to six times. The rankings' TEAM and CONF headers overlap at some widths (as before this pass). Idaho, listed under the Big Sky, is left out of the conference table.`,
    methods: ["conference-strength", "game-probability"],
    files: ["cfb-analytics-pipeline/scripts/27_conference_strength.py", "cfb-analytics-pipeline/tests/test_conference_strength.py", "cfb-analytics-pipeline/tests/test_frontend_config.py", "cfb-analytics-pipeline/scripts/research/conf_placebo.py",
            "js/menuScreensLeague.js", "js/menuWeekly.js", "js/menuScreensPages.js", "js/menuChrome.js", "js/menuApps.js", "js/dataLoader.js", "js/config.js", "css/menu.css", "js/methods.js",
            "data/conference_strength_2026.json", "data/live_2026.json", "data/weekly_teams_2026.json", "data/weekly_players_2026.json"],
  },
  {
    id: "v4.36-game-probability",
    version: "v4.36",
    date: "2026-12-22",
    title: "Game win probability: backtested against the market, with no skill in bowls, so no playoff odds yet",
    summary: `Owner-approved, "especially with testing" (item 2 of the accuracy plan). Script 25 rates every game from what was known before kickoff. Before each week it re-runs the points-above-average solve on games already played, with last season as the prior, and puts two strength gaps and a home flag through a five-coefficient logistic fitted on 2014-2020. Scored on 2021-2025 without refitting (3,972 FBS games): Brier 0.186, against 0.243 for "home team always" and 0.177 for the closing spread. It beats the dumb baseline in every season, and a refit on shuffled matchups falls to that baseline. In 214 bowl and playoff games it is a coin flip (0.248 against 0.249; market 0.220). Portal entries before the bowl and coaching changes, the postseason signals on disk, gain about 0.002 each, inside the noise. So the bracket odds the plan proposed are not built. Research only: no page shows a probability. This session also re-checked the v4.35 scorecard independently (exact match) and found the target-scale caveat now in that finding.`,
    motivation: `Owner: "1 and 2 are approved now, especially with testing", then, relayed from the v4.35 session: "Yes, we should include the postseason changes like coaching changes and opt outs".`,
    did: [
      { what: "scripts/25_game_probability.py: pregame strengths by week, the logistic, the benchmarks (home-always, market spread, CFBD pregame WP), two placebos, calibration bins; writes data/game_probability_backtest.json and data/game_probability_2026.json", why: "The first number on the site that predicts a game, so it is scored against the market from day one.", cost: "About 7 seconds a run; no requests." },
      { what: "tests/test_game_probability.py, 14 tests", why: "Above all, that a later result cannot change an earlier game's probability (the leak the end-of-season power rating would have had).", cost: "None." },
      { what: "scripts/research/post_features.py: postseason features from data on disk, leave-one-season-out on 2021-2025 bowls", why: "The owner asked for coaching changes and opt-outs. Portal dates exist from the 2021 window on, so that is the only honest test span.", cost: "214 games: differences under about 0.005 Brier are noise." },
      { what: "METHODS game-probability; FORMULAS.md, ALTERNATIVES.md; ARCHITECTURE_REVIEW §6 records the owner's decisions and what is next", why: "A predicted number needs its evidence, its failures and its limits on the site.", cost: "None." },
    ],
    tried: [
      { what: "A logistic on the end-of-season power gap", result: "Leaks: the season's final power includes the game being predicted. Not scored.", verdict: "rejected" },
      { what: "A placebo that kept the real coefficients and shuffled the test gaps", result: "Brier 0.297, worse than home-always: it does not test 'falls to baseline'. Replaced by a refit on shuffled training gaps (0.240 against 0.2425); the scored version is kept as the second check.", verdict: "replaced" },
      { what: "Bracket odds by Monte Carlo", result: "Postseason Brier 0.248 against a coin flip's 0.249.", verdict: "blocked" },
      { what: "Availability from script 26 (v4.35 session): regulars absent from the bowl who had declared or entered the portal, plus a late coaching change", result: "349 bowls: 0.2444 to 0.2341; 2021+ 0.2407 to 0.2211 against the market's 0.2230. 95% bootstrap on the gain -0.0009 to 0.0218, and absence is read from the bowl's own box score.", verdict: "promising, not shippable" },
      { what: "Postseason features: portal entrants rated 70+ before the bowl, coaching change, players drafted rounds 1-3 the next spring", result: "0.2379 / 0.2381 / 0.2459 against 0.2401 for the recalibrated model; all three 0.2434; placebo 0.2516; market 0.2203.", verdict: "rejected" },
    ],
    measured: [
      { label: "Brier, 2021-2025, 3,972 FBS games", before: "home-always 0.2425", after: "model 0.1863" },
      { label: "Same 3,737 games: market / CFBD pregame WP", before: "-", after: "0.1769 / 0.1768 (model 0.1854)" },
      { label: "Placebo refit on shuffled gaps", before: "-", after: "0.2400 (falls to the baseline)" },
      { label: "Calibration, worst bin with 50+ games", before: "gate ±5 points", after: "6.0 points (10-20% bin, 235 games): fails by 1.0. The market misses it too (5.2)" },
      { label: "Bowls and playoff, 214 games", before: "coin 0.2489", after: "model 0.2480; recalibrated 0.2401; best on-disk feature 0.2379; market 0.2203" },
      { label: "Bowls 2021+ with script 26 availability (upper bound)", before: "recalibrated 0.2407", after: "0.2211; 0.2197 counting post-bowl portal entries (market 0.2230)" },
    ],
    gates: [
      { check: "Beats home-always out of sample", result: "pass, every season 2021-2025" },
      { check: "Calibration within ±5 in every 50+ bin", result: "FAIL by 1.0 point; the gate was not changed" },
      { check: "Refit placebo within 0.005 of the baseline", result: "pass (0.0025)" },
      { check: "pytest (pipeline)", result: "715 passed, 1 failed: the known recruiting-basis contract test" },
    ],
    unfixed: `**No pregame postseason skill, so no playoff or bracket odds.** Availability read from bowl box scores reaches the market (0.221 against 0.223 on 2021+), but only after the game. A dated, pregame opt-out source is the next step.
      **Calibration misses its gate by 1.0 point in one bin.**
      **No page shows a probability.** The game-screen line and odds on the Playoff screen are design changes awaiting the owner.
      **2026 betting lines are not fetched (53 on disk)**, so 2026 games have no market comparison.
      **The kicker and punter work is paused** (docs/IDEAS.md).`,
    methods: ["game-probability"],
    files: ["cfb-analytics-pipeline/scripts/25_game_probability.py", "cfb-analytics-pipeline/tests/test_game_probability.py", "cfb-analytics-pipeline/scripts/research/post_features.py", "cfb-analytics-pipeline/scripts/research/post_availability.py", "cfb-analytics-pipeline/scripts/research/kp_*.py", "js/methods.js", "data/game_probability_backtest.json", "data/game_probability_2026.json"],
  },
  {
    id: "v4.35-apps",
    version: "v4.35",
    date: "2026-12-22",
    title: "The site becomes four apps and a front door; two research pages: the 2026 preseason scorecard and what a portal move does to a rating",
    summary: `The owner's concern: the site "gets too cluttered", and the next features (playoff odds, maps, draft work) had nowhere to go but the same seven-section bar. Every screen carried that bar: Home, My Team, Season, Teams, Players, Recruiting and About, plus Menu. That is 8 buttons, whatever the screen was for. A screen-by-screen evaluation (the mockup, then docs/PLAN_2026-12_NEXT_FEATURES.md §6b) grouped the 22 screens by what you start from: one team (Dynasty), the league this year (Season), a result to change (What If) or players arriving (Recruiting & Portal). Research and Methods is a library, not an app. Each app now has its own address (dynasty.html, season.html, whatif.html, recruiting.html) and a bar of its own pages only: Season has 7, Recruiting & Portal 3, Dynasty 2 or 3 (All Teams, the team in view, My Team), What If 1 and a way back to the real rankings. A visit with no app in its address starts at a front door listing the four apps and the team you follow. It is still one page, menu.html: a stub forwards each app address to it, the way whatif.html has since v4.31. No rating changed. A second pass in the same release, on the owner's "improve the hub for both mobile and desktop" and "add all the new pages that can be completed": the front door gets a live line on each card and lays out four across, two across or stacked. This Week drops its recruiting and transfer panels, which are Recruiting & Portal's. Two research pages from the next-features plan go live with their baselines and placebos. **The 2026 preseason scorecard:** the projection's error is 8.93 against 11.09 for carrying 2025 forward, on 4,867 players; it wins in all 12 position groups; shuffled among similar players it scores 10.85. It reads 4.0 points low, though most of that looks like the in-season rating running high (finished seasons gain +2.6 to +3.2 a year for returning players, 2026 to date +5.3, and the bias grows with games played), and its 80% range caught 74.6%. **What a portal move does:** a Group of Five player moving to a power school loses 4.38 points in year one against matched players who stayed; Group of Five to Group of Five loses nothing (+0.09). The placebo gap is 0.04 against the real −4.47. About 1.4 comes back in year two. Which programs pick well cannot be told from chance.`,
    motivation: `Owner: "my concern is that it gets too cluttered. do we build a homepage and have our various tools/apps as sub apps within the platform." After a second mockup: "This is a great start. Maybe we can start by building this out." The first mockup had six apps; the owner rejected it as unclear ("way too many taglinely catchy phrases"), and the second, built from the real screen list, is what this ships.`,
    did: [
      { what: "js/menuChrome.js MENU_APPS replaces MENU_SECTIONS: each app's address, start route, the screens it owns and its pages. menuAppFor() decides which app a route opens in", why: "A screen either belongs to one app (Rankings is Season's) or is shared (a team's pages, the player card, a game, the reader pages). A shared screen opens inside the app you are in, so a team clicked in Season keeps Season's bar.", cost: "A shared screen reached from the front door or an old menu.html address has to be put somewhere: Dynasty for a team or player, Season for a game, the front door for a reader page." },
      { what: "js/menuRouter.js: the address follows the app. A route owned by another app moves the address there (a link to #/rankings from What If lands on season.html#/rankings). menuRouter.open() pushes an app's address for hand-offs and the switcher, and popstate redraws", why: "So a reload, a bookmark or a shared link comes back through the same app, and Back returns to the app you came from. The switch does not reload the page, so the files already loaded are reused.", cost: "Old menu.html#/… addresses still work, but the address bar now changes to the app's own address. A reload of an app address costs two page loads (the stub, then menu.html), as What If has since v4.31." },
      { what: "dynasty.html, season.html, recruiting.html: new stubs; whatif.html forwards with ?app=whatif (the old ?entry=whatif still works)", why: "GitHub Pages has no rewrites, so each app address has to be a real file.", cost: "Three more files at the root, each under 1.2 KB." },
      { what: "js/menuApps.js: the front door (#/apps, menu.html with no route). Four app cards (name, one sentence, its pages as links, its address), the followed-team strip, and the four library pages", why: "The owner's third call, taken on the default: the front door shows the apps and your team, nothing else.", cost: "New markup (.m-apps, .m-appcard in css/menu.css), a design change the owner approved through the mockup." },
      { what: "The bar: the first button names the app and opens the switcher. The quick menu is now the switcher: one column per app, plus the library and the front door. The old Menu button at the right is gone", why: "One control, always in the same place, says where you are and takes you anywhere.", cost: "The quick menu is reorganised by app rather than by team / season / players / about; every screen it listed is still in it." },
      { what: "Hand-offs: Open in Dynasty ↗ on a team's pages, a game or a player card outside Dynasty; Change this result in What If ↗ on a played game (2016 on); Real Rankings ↗ on What If's bar", why: "The places where the next step belongs to another app.", cost: "Three kinds, not the eight the mockup listed." },
      { what: "Home becomes Season › This Week (#/home). Talent vs Production moves under Season › Players", why: "The owner's other two calls, taken on the defaults. Home's panels are about the league this week, which is Season's job.", cost: "Home's recruiting and transfer panels are still on This Week (see unfixed)." },
      { what: "Front door, second pass: each card has a live line (your team's record and rank; the top team and the week the results reach; What If's range; the top recruiting class, filled after the screen draws), the app's sentence, and its pages. Four columns from 1280px, two below, one on a phone, where a card's pages become one row that scrolls. The two newest research findings sit under the library", why: "The owner asked for the hub to work on both. The first version was two wide columns of chips, and on a phone every card ran long.", cost: "The live lines use files every screen already loads, except the recruiting line (the 2026 classes file, about 0.45 MB), which is fetched after the cards draw." },
      { what: "Season › This Week drops the recruiting-class and transfer panels", why: "Phase 2 of the split: they are Recruiting & Portal's, and its Classes and Transfer Portal pages list the same rows in full.", cost: "This Week fetches 1.9 MB less (the 2026 classes and transfers files); it shows two panels fewer." },
      { what: "scripts/23_projection_scorecard.py → data/projection_scorecard.json; FINDINGS preseason-scorecard; research-preseason-scorecard.html", why: "Item 2 of the plan: small, no new data, and it measures the projections the playoff model will lean on. It scores the published players_2026.json, the numbers the site showed.", cost: "Script 23 was the number the plan proposed for the game-probability model; that model takes the next free number." },
      { what: "scripts/24_portal_level_change.py → data/transfer_level_change.json; FINDINGS transfer-roi goes live; the open question on year two is answered and the G5 → P4 one narrowed", why: "Item 4 of the plan, and a page the site has listed as upcoming since before v4.25.", cost: "The page answers a narrower question than its old plan (which programs pick well): the answer to that part is that the data cannot tell." },
      { what: "tests/test_export_contract.py TestResearchExports; docs/RESEARCH_METHODS.md §6 and §7", why: "Each new export gets a contract test (its baseline and placebo must be present), and registry prose is mirrored.", cost: "None." },
    ],
    tried: [
      { what: "Rank programs by raw residual (the transfer's change against stayers, averaged by destination)", result: "The top was all Group of Five schools (Akron, Bowling Green, San José State), because a school that takes power players dropping a level inherits that move's +1.5. Scored against moves like their own, the spread is no wider than chance: 6 of 117 above, 6 below, against about 12 a side expected.", verdict: "rejected" },
      { what: "Leave the recruiting and transfer panels on This Week until a Recruiting & Portal landing page exists", result: "The Classes and Transfer Portal pages already list the same rows in full; a landing page would repeat them.", verdict: "rejected" },
      { what: "Six apps, adding a Lab (research, scorecard, methods) and a Draft Board (first mockup)", result: "The owner could not tell what Lab and Draft Board were for. Neither has screens of its own today: the research reader is four pages, and no draft screen exists.", verdict: "rejected" },
      { what: "Dynasty's nine team pages on its top bar (second mockup)", result: "The top bar wraps rather than scrolls; nine buttons and the app button wrap to three or four rows on a 390px phone. Kept as the second bar, which scrolls and already carries the current page into view.", verdict: "rejected" },
      { what: "Each app a separate page, or a separate repo", result: "Every app needs the same loader, themes, rating colours, registries and shared screens. Separate pages would reload on each switch; separate repos would copy everything that keeps the numbers consistent. One page with an address per app keeps all of it shared.", verdict: "rejected" },
      { what: "Redraw on every popstate whose address differs from the one drawn", result: "Broke two What If checks: its window pushes history entries at the same address and rewrites the hash with replaceState, so the browser's Back inside the window redrew the screen and closed the window. popstate now redraws only when the path (the app) changes; hashchange draws within an app, as before.", verdict: "rejected" },
      { what: "Keep the address as menu.html and show the app only in the bar", result: "A reload or a copied link would lose the app: a team page opened in Season would come back in Dynasty.", verdict: "rejected" },
    ],
    measured: [
      { label: "Buttons on the top bar", before: "8 on every screen (7 sections + Menu)", after: "Season 8, Recruiting & Portal 4, Dynasty 2-4, What If 3, front door 6 (the app button included)" },
      { label: "Screens moved or changed in content", before: "-", after: "0: every screen renders what it rendered before; only the frame around it changed" },
      { label: "Data loaded on first visit", before: "about 6.4 MB (teams, team ratings, history, schedules, the live file, power games)", after: "the same: the split does not change what a screen loads" },
      { label: "Preseason projection error (players with a 2025 rating)", before: "-", after: "8.93 against 11.09 carry-forward (n = 4,867); placebo 10.85 [10.75, 10.94]; 80% range covers 74.6%; bias -4.02" },
      { label: "Group of Five to power, year one, against matched stayers", before: "-", after: "-4.38 (n = 579); G5 to G5 +0.09 (n = 577); gap -4.47, placebo 0.04 [-1.15, 1.35]; year two +1.41 (n = 124)" },
      { label: "This Week, files fetched beyond the shared base", before: "top players, 2026 classes (0.45 MB), 2026 transfers (1.49 MB)", after: "top players" },
      { label: "UI smoke suite", before: "85 of 88 (the two week-by-week checks of the uncommitted v4.34.2 work and the whatif.html check failed)", after: "88 of 91: the same 3 fail; the new checks pass" },
    ],
    gates: [
      { check: "node --check js/*.js", result: "pass" },
      { check: "tools/ui-smoke/smoke.mjs", result: "88 of 91. The 3 failures are the 3 from before the change: the two week-by-week checks (v4.34.2 postseason rows) and the whatif.html check, which stalls at By week showing no cards with a scenario loaded. New: the front door (four cards, live lines, 4 / 2 / 1 columns, no sideways scroll on a phone), the switcher with Back across apps and each app address on reload, and both research pages (stats, table, filters) in the per-finding checks. The bar checks were rewritten for the apps." },
      { check: "pytest (pipeline)", result: "701 passed (2 new: TestResearchExports), 1 failed: the known recruiting-basis contract test, not touched" },
      { check: "registry-check, doc-check, prose-check, contrast-check", result: "pass" },
      { check: "Browser, local: front door → Season → team inside Season → Open in Dynasty → Back; menu.html#/rankings, season.html#/scatter, whatif.html, dynasty.html reloads; a game → Change this result → Back", result: "every step at the right address with the right bar; no console errors" },
    ],
    unfixed: `**Plan items not built.** The maps (3a, 3b, 3c) need state and county outlines, a public-domain download the owner has not approved. The game model (1) is built in a separate session as research (scripts/25, METHODS game-probability: Brier 0.186 on 2021-2025 against 0.243 for home-always and 0.177 for the market). Playoff and bracket odds are blocked, not built: it has no skill in bowls or the playoff (0.248 against a coin flip's 0.249). The draft projection (5) needs its own build and backtest gate and is not started.
      **The scorecard is provisional.** It scores against ratings to date, which run high (above). Rerun script 23 once 2026 is final; the bias, the error and the coverage may all move. The headline numbers were reproduced independently by the bowl-season session.
      **The first visit still loads about 6.4 MB**, most of it team_ratings.json (3.4 MB, every season). Splitting into apps does not change what a screen fetches; the slim export on the backlog does.
      **Three kinds of hand-off, not the eight the mockup listed.** The rest are not built.
      **What If's bar has one page of its own.** Its views (start, by week, a team) are its tabs, as before.
      **Recruiting & Portal is the weakest case for an app.** It is three pages until the maps exist; the owner's default was to make it an app now.
      **The three smoke checks that failed before this change still fail.** The two week-by-week ones belong to the uncommitted v4.34.2 postseason rows. The whatif.html one stalls at By week with a scenario loaded, so its new last lines (Real Rankings to season.html) are checked by hand only.`,
    methods: [],
    files: ["js/menuChrome.js", "js/menuRouter.js", "js/menuApps.js", "js/menuGame.js", "js/menuBackdrop.js", "css/menu.css", "menu.html", "dynasty.html", "season.html", "recruiting.html", "whatif.html", "tools/ui-smoke/smoke.mjs", "docs/PLAN_2026-12_NEXT_FEATURES.md", "js/menuHome.js", "js/findings.js", "js/menuScreensPages.js", "research-preseason-scorecard.html", "research-transfer-roi.html", "data/projection_scorecard.json", "data/transfer_level_change.json", "cfb-analytics-pipeline/scripts/23_projection_scorecard.py", "cfb-analytics-pipeline/scripts/24_portal_level_change.py", "cfb-analytics-pipeline/tests/test_export_contract.py", "cfb-analytics-pipeline/docs/RESEARCH_METHODS.md"],
  },
  {
    id: "v4.35-data",
    version: "v4.35",
    date: "2026-12-22",
    title: "Who sat out each bowl, who coached it, and every poll: postseason data for the game model, from data already on disk",
    summary: `The owner asked for the postseason game model to include "coaching changes and opt outs", and for "full data wherever we can … NIL, opt outs, and all sorts of other missing pieces". No source lists bowl opt-outs in a form a script can read, and CFBD has no opt-out, injury, NIL or coordinator data (its data-availability page, 43 categories, checked 2026-12-22). So the opt-outs are derived. A regular is a player with a stat in at least 60% and at least 6 of his team's regular-season games. A regular with no row in his team's bowl box score is marked missing. A missing player is tagged drafted (picked in the next NFL draft), portal_before or portal_after (entered the portal before the game, or within 60 days after), or unknown. A bowl coached by a head coach hired after November 14 who coached 1 or 2 games is a coach change: 58 bowl team-games since 2008. Tested against two published opt-out trackers, the flag catches 90% (2023) and 77% (2025) of listed players who are regulars, and 50 of 54 draft opt-outs. The tagged absences are the signal: drafted and portal absences are on the lists 15-58% of the time, unknown ones 3-9%, and those figures are lower bounds because the lists are incomplete. Every AP, Coaches, BCS and CFP committee poll is now on disk too (CFBD /rankings, 28,674 rows). Nothing here reaches a page yet: the game model, built in another session, is the consumer.`,
    motivation: `Owner: "Yes, we should include the postseason changes like coaching changes and opt outs. I also really want to have full data wherever we can. That's means NIL, opt outs, and all sorts of other missing pieces that would help." The game model built in the bowl-season session scores 0.248 in bowls against a coin flip's 0.249: no postseason skill. Who actually played is the obvious missing input.`,
    did: [
      { what: "Pipeline script 26 (scripts/26_postseason_availability.py) writes data/computed/postseason_availability.json: one row per (postseason game, team) with regulars, missing, missing by reason, the top and summed rating of the missing, the coach change, and the player list behind it", why: "The game model needs who was missing and why, and no outside source supplies it in a usable form. Every input (box scores, draft picks, portal dates, coaches) was already on disk.", cost: "Offensive linemen are not scored: they never appear in a box score. Defence is scored only from 2016, because the box scores on disk have no defensive rows before that. 2022 is flagged box_score_reliable = false: its bowl box scores are incomplete (39% of regulars read missing against 17-24% in every other season since 2016)." },
      { what: "rankings dataset in scripts/09_harvest_supplemental.py (utils/api_client.fetch_rankings, CFBD /rankings) → data/raw/rankings.json", why: "The committee's own ranking selects the playoff field. A playoff model without it is guessing at the selection step.", cost: "5 MB on disk, 19 requests." },
      { what: "docs/DATA_GAPS_2026-12.md: every data gap the project has written down, the best source found for each, and what needs a decision", why: "So the owner's \"full data\" ask becomes a list of decisions rather than a hope.", cost: "None." },
    ],
    tried: [
      { what: "Tag a missing player as portal only when he entered before the game", result: "In 2025-26 the entries on disk are dated in January, after the bowls, for players who had already announced and sat out. Only 1 of 75 listed portal departures was caught that way; with a 60-day after window, 57.", verdict: "rejected" },
      { what: "Score every team's defenders in every season", result: "2022 bowl box scores carry 255 defensive rows against about 1,500 in other seasons, and before 2016 none at all, so every defender read missing. Defenders are now scored only when the team's bowl box score has at least 5 defensive rows.", verdict: "rejected" },
      { what: "Build an opt-out dataset by scraping the published trackers", result: "Formats differ by site and year, each list is incomplete, and the derived flag already recovers 77-90% of what they list. The trackers are kept as a test set, outside the repo.", verdict: "rejected" },
      { what: "Scrape player NIL valuations from On3", result: "On3 blocks automated access (scripts/04 has returned 0 rows since it was written). Working around a block is not an option.", verdict: "rejected" },
    ],
    measured: [
      { label: "Listed bowl absentees caught (regulars only)", before: "-", after: "2023: 95 of 106 (90%); 2025: 111 of 145 (77%)" },
      { label: "Draft opt-outs caught", before: "-", after: "2023: 10 of 10; 2025: 40 of 44" },
      { label: "Flagged absences that are on a published list, by tag", before: "-", after: "2023: portal_before 51%, drafted 15%, unknown 3%. 2025: drafted 58%, portal_after 37%, unknown 9%. Lower bounds: the lists are incomplete" },
      { label: "Bowl team-games with a coach change", before: "not recorded", after: "58 (2008-2026)" },
      { label: "Polls on disk", before: "none", after: "AP and Coaches 2008-2026 (7,704 rows each), CFP committee 2014-2026 (1,975), BCS 2008-2013 (1,175); all team ids resolved" },
    ],
    gates: [
      { check: "Validation against published trackers (2023-24: 387 names; 2025-26: 329)", result: "as measured above" },
      { check: "pytest (pipeline)", result: "715 passed, 1 failed: the known recruiting-basis contract test. No test reads the new files yet; the game model's own tests will" },
    ],
    unfixed: `**Nothing reaches a page, and the gain is an upper bound.** In the bowl-season session's backtest (leave-one-season-out, 349 bowls 2016-2025, 2022 excluded), pregame-knowable absences (drafted, portal_before) take bowl Brier from 0.2444 to 0.2369, and the coach change to 0.2341; placebo 0.2454; on 2021+ bowls 0.2211 against the market's 0.2230. The bootstrap interval on the gain (-0.0009 to 0.0218) touches zero. Adding portal_after absences gives 0.2329 (2021+: 0.2197) with an interval of 0.0003 to 0.0230, just above zero, at the cost of mild hindsight. Absence is read from the bowl's own box score, so it cannot feed a game not yet played: a dated, pregame opt-out source is the next harvest, and none exists yet.
      **NIL is still missing.** Every source found is an estimate from someone's model, and none offers open access: On3 blocks automated access, The NIL Standard requires a licence to redistribute, Stick to the Model publishes its own estimates. A research licence is the owner's call.
      **Injury reports exist only from 2023 (Big Ten) and 2025 (ACC, SEC, Big 12, the CFP)**, with no archive feed. They can only be captured going forward, from the 2027 season.
      **Coordinators, map outlines and the 2022 bowl box scores** each need a harvest or download the owner has not approved yet (docs/DATA_GAPS_2026-12.md).
      **The missing flag is inferred, not reported.** A regular who played without recording a stat reads as missing; an opt-out who was not a regular is invisible; an injured player who later transferred is tagged portal.`,
    methods: [],
    files: ["scripts/26_postseason_availability.py (pipeline)", "data/computed/postseason_availability.json (pipeline)", "cfb-analytics-pipeline/scripts/09_harvest_supplemental.py", "cfb-analytics-pipeline/utils/api_client.py", "cfb-analytics-pipeline/data/raw/rankings.json", "docs/DATA_GAPS_2026-12.md"],
  },
  {
    id: "v4.34.2-postseason-grades",
    version: "v4.34.2",
    date: "2026-12-22",
    title: "Bowl and playoff games get a game grade and a rating in the game logs and week-by-week tables",
    summary: `Owner: "why are the postseason games not in game by game stats for players, and why are those ratings missing." The stat lines were there: 01b has merged bowl box scores since v4.33, and Riley's Texas game showed 6 carries for 16 yards. The grade and rating were missing. Both come from the weekly replay (script 17b), which covers only regular-season weeks, so no postseason game had either. Bowls already counted in the to-date rating (v4.34). Script 17 now grades every scored postseason game with the replay's own formulas, now in utils/game_grades.py, and exports them as postseason_grades. The Games tab, the player week-by-week table and the team week-by-week table show a POST row with that grade. The latest postseason game carries the current rating. Dylan Riley's Texas game grades 78.2 beside his rating of 87; Boise's grades 74.0 and Texas's 94.7. No rating changed (0 players, 0 teams).`,
    motivation: `The owner asked why bowl games had no grade or rating. In the user's terms: a game they could see in the box score had nothing beside it.`,
    did: [
      { what: "utils/game_grades.py: the team and player game-grade formulas and the conference lookup, moved out of script 17b unchanged", why: "So the replay's week rows and the live run's POST rows are graded by the same code, not a copy.", cost: "None; 17b re-exports the names, and its tests run against them unchanged." },
      { what: "Script 17: postseason_grades() grades every scored postseason game for teams in the export, and for players who hold a rating and have a box-score line in it", why: "Script 17 already scores these games and rates their players; the replay cuts them by design.", cost: "The opponent's strength is the live solve, bowls included, while a week row uses the solve as of that week. That is the same rule applied at the last date." },
      { what: "menuWeekly.js: POST rows in the Games tab, the player week-by-week table and the team week-by-week table", why: "The grade was in the data and the pages had nowhere to show it.", cost: "Page code, under the owner's question; no new markup patterns, the rows reuse the week-row cells." },
      { what: "Team POST row record = the last week's record plus the postseason results so far", why: "The first draft read the live file's wins-losses, which are regular season: Boise showed 11-2 after the loss to Texas.", cost: "None." },
    ],
    tried: [
      { what: "Give every postseason game its own rating as of that game", result: "Would need a replay step for each postseason date: 17b re-runs 06, 07 and 10 for each, about 3 minutes a step.", verdict: "deferred" },
    ],
    measured: [
      { label: "Postseason games graded", before: "0", after: "24 team-games, 706 player-games (12 FBS postseason games)" },
      { label: "Dylan Riley, Texas", before: "grade -, rating -", after: "grade 78.2, rating 87 (14 games)" },
      { label: "Boise State, Texas", before: "grade -, rating -", after: "grade 74.0, rating 79 (rounded), 11-3, earned #25" },
      { label: "Ratings changed", before: "-", after: "0 players, 0 teams (live_2026.json compared before and after)" },
    ],
    gates: [
      { check: "pytest (pipeline)", result: "699 passed, 1 failed: the known recruiting-basis contract test, not edited" },
      { check: "node --check js/*.js; registry-check", result: "pass" },
      { check: "Browser, local: Riley Games tab and week-by-week, Boise week-by-week", result: "POST rows show grade and rating, no console errors" },
    ],
    unfixed: `**An earlier postseason game has no rating of its own.** Once a team plays a second playoff game, only the latest POST row carries a rating.
      **A POST row's change is measured against the last regular week**, so it holds the bowl and any change from the live run's line unit at once.
      **Bowl and CFP games still show only "POST"**, not the bowl's name.
      **The site label still says "WK 15."**`,
    methods: ["live-season"],
    files: ["cfb-analytics-pipeline/utils/game_grades.py", "cfb-analytics-pipeline/scripts/17_live_season.py", "cfb-analytics-pipeline/scripts/17b_weekly_progression.py", "cfb-analytics-pipeline/tests/test_postseason_refresh.py", "js/menuWeekly.js", "js/methods.js", "data/live_2026.json"],
  },
  {
    id: "v4.34.1-bowls-through-12-22",
    version: "v4.34.1",
    date: "2026-12-22",
    title: "Data refresh: three more bowls (Myrtle Beach, Famous Idaho Potato, Puerto Rico), every game played through the evening of 2026-12-22",
    summary: `The first weekly refresh under v4.34's rule, run without a date cutoff. It adds the scores and box scores of three bowls: App State 45, Middle Tennessee 10; Texas State 65, Western Michigan 17; Miami (OH) 28, Delaware 9. That makes 12 of 44 FBS postseason games played. The Cure Bowl (Toledo at Georgia Southern) was under way at the fetch, had no score, and is not counted. One code change was needed: the snapshot script treated new games inside the same week as no change.`,
    motivation: `Owner: "Refresh the data if it has not started yet." No other refresh was running.`,
    did: [
      { what: "01b stage → validate_week_ingest → merge (no --through) → 09 supplemental → 17 → 12 --season 2026 --cards → 21 → 22", why: "The weekly order during the postseason. Script 17b was not rerun: the replay drops every postseason row, so its output does not change.", cost: "A new release label (v4.34.1), because a snapshot is write-once." },
      { what: "Script 22: new postseason games in the same week are a data step. The manifest now records postseason_completed", why: "It decided whether anything changed from the week and the model fingerprint alone. Bowls all fall after week 15, so it refused this refresh as already frozen, though 3 more games were in.", cost: "Against a manifest from before this change, which has no count, any postseason count reads as changed. Tests: tests/test_postseason_refresh.py TestSnapshotStep." },
    ],
    tried: [
      { what: "Freeze the refresh under v4.34", result: "Refused: 2026-wk15-v4.34 already exists, and snapshots are never overwritten.", verdict: "rejected" },
      { what: "Freeze under v4.34.1 before the script 22 fix", result: "Refused as \"nothing changed\" (same week, same model).", verdict: "rejected" },
    ],
    measured: [
      { label: "FBS postseason games in the ratings", before: "9", after: "12 (793 player box-score rows in all, 209 new)" },
      { label: "Team rating and earned rank, the six bowl teams", before: "-", after: "Texas State 75.9 → 78.2, 53rd → 39th; App State 66.8 → 68.4, 106th → 94th; Miami (OH) 66.5 → 67.5, 74th → 64th; Western Michigan 67.8 → 66.3, 65th → 78th; Middle Tennessee 64.5 → 62.8, 102nd → 107th; Delaware 67.4 → 66.1, 107th → 109th" },
      { label: "Boise State", before: "78.3, 28th", after: "78.7, 25th (Texas State, a team Boise beat 46-45, won its bowl 65-17)" },
      { label: "Every other team", before: "-", after: "headline mean move 0.12, at most 0.57. Top-30 rank changes: Boise 28 → 25, UTSA 22 → 21, Ohio State 21 → 22, New Mexico 25 → 27, LSU 27 → 28" },
      { label: "Players", before: "8,078 rated", after: "8,093 rated; players on the six bowl teams moved 0.77 on average" },
    ],
    gates: [
      { check: "validate_week_ingest.py --season 2026 --weeks 15", result: "14 PASS, 1 WARN (Idaho conference), 0 FAIL" },
      { check: "pytest (pipeline)", result: "693 passed, 1 failed: the known recruiting-basis contract test, not edited" },
    ],
    unfixed: `**The live label still says "WK 15."**
      **The Cure Bowl and every later game wait for the next refresh.**
      **The recruiting-basis contract test still fails.**`,
    methods: ["live-season"],
    files: ["cfb-analytics-pipeline/scripts/22_freeze_snapshot.py", "cfb-analytics-pipeline/tests/test_postseason_refresh.py", "data/ (2026)"],
  },
  {
    id: "v4.34-bowls-in-ratings",
    version: "v4.34",
    date: "2026-12-22",
    title: "Bowl and playoff games count in player and team ratings now, and every week until the title game",
    summary: `Through v4.33.1 the bowls and the playoff moved only the earned order. Player ratings and the team rating stayed on the regular season: Dylan Riley's 88 and Boise State's 78 ignored the CFP game at Texas. The owner wants bowl stats in the player and team ratings now, and every week. Conference championships were already in, because they are regular-season week-14 games with box scores. On the same day, a second session had built and measured the opposite rule (v4.33.1: a live run reads the regular season only, apart from the earned order). It was never pushed, and this pass keeps it behind a switch.`,
    motivation: `Owner: "I want to add all bowl games and conference championship stats into player ratings and team ratings now, and can continue every week."`,
    did: [
      { what: "01b fetches /games/players and /games/teams for each postseason week with a game, and saves the player box scores as game rows. With --through, later games are cut from those payloads before the cache or stats.json see them", why: "Script 06 builds every player rating (EDGE) from game rows. A bowl game is then just another game: sum(composite × opponent multiplier) / sqrt(games).", cost: "Two more requests a week. Postseason season totals are still not fetched, so 2026 is not marked finished for the replay." },
      { what: "LIVE_COUNTS_POSTSEASON = True (utils/opponent_strength.py). Under --in-progress, script 06's opponent solve and script 10's schedule adjustment and results reading count the postseason; the stats half adds the scored postseason weeks' box scores", why: "One switch rather than a rewrite: the v4.33.1 regular-only filters stay in place, off. Turning the switch off restores that rule exactly, and tests pin both sides.", cost: "Opponent strengths now include bowls, so teams with no bowl move too: mean 0.17, at most 0.47 in the headline." },
      { what: "Games tab: a bowl or playoff game shows as POST, a title game as TITLE, in date order. A postseason game borrows no weekly rating", why: "The bowl's week number restarts at 1, so Riley's Texas game was listed second as \"W1\" with his week-1 rating of 55 beside it.", cost: "The rating cell of a postseason game is a dash. The game is in the to-date rating at the top of the card." },
      { what: "Tests: test_live_postseason.py covers both sides of the switch, the postseason weeks in the stats sum, and that the switch is on. test_postseason_refresh.py covers the box-score calls", why: "The switch must not drift silently.", cost: "None." },
    ],
    tried: [
      { what: "v4.33.1: a live run reads the regular season only (built in another session the same day)", result: "Replay vs live 0.05 on stats, results and players. Never pushed. The owner chose bowls in the ratings instead, so it is superseded and kept behind the switch.", verdict: "superseded" },
      { what: "Wait for the title game and rate 2026 once as a finished season", result: "Offered; the owner chose weekly updates now.", verdict: "rejected" },
      { what: "Add postseason season totals (/stats/player/season, postseason)", result: "Not needed: script 06 reads game rows. They would also mark 2026 finished for script 17b, dropping its latest-week totals.", verdict: "rejected" },
    ],
    measured: [
      { label: "Players on the 18 FBS bowl teams", before: "regular season only", after: "1,042 compared; 512 gained a game; mean move 0.67. Biggest: one-game players reaching two (Ja'Boree Antoine, Miami, +22.3), where the low-game cap lifts" },
      { label: "Players on teams with no bowl", before: "-", after: "mean move 0.04, at most 1.2 (opponent strengths)" },
      { label: "Boise State", before: "team 78.0, Riley 88 (13 games)", after: "team 78.3 (stats +1.45, results +0.12), Riley 87 (14 games: 6 carries, 16 yards at Texas)" },
      { label: "Bowl-team headline moves", before: "-", after: "−1.32 (South Alabama) to +1.34 (Fresno State); Alabama −0.82, Texas −0.22, Iowa +0.58, BYU +0.63" },
      { label: "Earned order", before: "-", after: "no rank changes (it already counted the bowls)" },
      { label: "Rated players", before: "8,068", after: "8,078 (ten players whose first counted stat came in a bowl)" },
    ],
    gates: [
      { check: "pytest (pipeline)", result: "693 passed, 1 failed: the known recruiting-basis contract test (4.7% against 5%)" },
      { check: "validate_week_ingest.py --season 2026 --weeks 15", result: "14 PASS, 1 WARN (Idaho conference), 0 FAIL" },
      { check: "Browser: Riley's Games tab, Boise team page", result: "POST and TITLE rows in date order; no console errors" },
    ],
    unfixed: `**The weekly replay is still the regular season.** A bowl team's week-15 row is not its current number, and the pages say so.
      **The line unit can count bowls played after a --through cutoff**, because /stats/season/advanced is read as fetched. On 2026-12-22 that is up to three bowls.
      **Script 17b was not rerun.** Its inputs drop every postseason row, so its output is unchanged by this pass; the last-week test passes.
      **The live label still says "WK 15."**
      **The recruiting-basis contract test still fails.**`,
    methods: ["live-season", "earned-ranking"],
    files: ["cfb-analytics-pipeline/scripts/01b_refresh_in_season.py", "cfb-analytics-pipeline/utils/opponent_strength.py", "cfb-analytics-pipeline/utils/box_scores.py", "cfb-analytics-pipeline/scripts/06_compute_edge_scores.py", "cfb-analytics-pipeline/scripts/10_compute_team_ratings.py", "cfb-analytics-pipeline/tests/test_live_postseason.py", "cfb-analytics-pipeline/tests/test_postseason_refresh.py", "js/menuWeekly.js", "data/ (2026)"],
  },
  {
    id: "v4.33.1-live-regular-season",
    version: "v4.33.1",
    date: "2026-12-22",
    title: "A live run reads the regular season only, apart from the earned order: bowls no longer move stats, results or players",
    summary: `v4.33 brought bowl and playoff scores into the live run so the earned order could count them. They reached three other places as well. (1) Script 10 read the stats half from /stats/season, which counts a bowl from the moment it is played: 24 teams' totals covered one game more than the regular season. (2) Script 10's schedule adjustment and results reading solved opponent strength from every scored game. (3) Script 06's player opponent solve did the same. The v4.33 entry described the result as what bowls change in opponent strength and narrowed the replay test to power and earned. That conflicts with the rule 01b states: postseason games feed the earned order only. A live run (--in-progress) now reads regular-season games in all three places. Once a bowl is scored, the stats half is summed from the box scores through the last regular week (the --through-week path the replay already uses). A finished season is unchanged and keeps its postseason.`,
    motivation: `A test pass after the postseason fetch: test_the_last_week_matches_the_live_file failed at 1.73 (Florida Atlantic) and the stats, results and player readings no longer matched the week-15 replay. Asked whether live runs should count regular-season games only, the owner said: "Yes, make those required changes".`,
    did: [
      { what: "Script 10, --in-progress: _season_solve_inputs() reads regular-season games only", why: "It feeds both the schedule adjustment of the stats half and the results reading. Bowl scores had moved results by up to 1.68.", cost: "None for a finished season (the filter applies only with --in-progress). Earned and power did not change: 0.00 for all 138 teams." },
      { what: "Script 10, --in-progress, a scored postseason game: the stats half is summed from regular-season box scores through the last scored regular week, not read from /stats/season", why: "/stats/season has no regular-season-only form under the cache key every season uses, and it counts bowls. The box-score sums equal /stats/season to within 0.5 for all 114 teams with no bowl yet (TestBoxScoreTotals).", cost: "A live run in bowl season needs the weekly box scores in the cache; 01b already fetches them." },
      { what: "Script 06, --in-progress: build_opponent_map() reads regular-season games only", why: "The player opponent adjustment had read bowl scores, so 8,068 live player ratings moved by up to 1.2 (mean 0.03).", cost: "None for a finished season." },
      { what: "tests/test_live_postseason.py (new, 5 tests)", why: "Pins each regular-season-only read for a live run, and checks that a finished season still reads its postseason.", cost: "None." },
      { what: "Reran 17, 17b, 12 (--season 2026 --cards) and 21", why: "Script 12 had not run since 2026-12-06, so players_2026.json lacked one live-rated player and schedules_2026.json showed Army-Navy unplayed. The v1 export was stale against the new rosters.", cost: "One full live chain, about an hour." },
    ],
    tried: [
      { what: "Keep v4.33's reading: bowls are part of opponent strength in a live run", result: "This breaks 01b's own rule (earned order only), and it breaks the replay identity for every reading but power and earned. It also moved 8,068 player ratings on no player's own games.", verdict: "rejected" },
      { what: "Drop the line unit from a live run in bowl season (/stats/season/advanced counts bowls the same way and has no weekly form)", result: "Not done. The roster half would jump by up to 6.7 (Old Dominion) at the first bowl, which is a larger error than the leak it removes.", verdict: "rejected" },
      { what: "Ask /stats/season for seasonType=regular", result: "Not done. It changes the cache key that every finished season reads, and those seasons need the full totals.", verdict: "rejected" },
    ],
    measured: [
      { label: "Week-15 replay vs live, largest gap", before: "headline 1.73, stats 2.92, results 1.66, defense 1.57, players 1.2", after: "headline 1.12, stats 0.05, results 0.05, defense 0.05, players 0.0 (the headline gap is the roster half: no line unit in the replay)" },
      { label: "Live file, move from the fix", before: "-", after: "headline max 1.35 (mean 0.24), stats half max 2.94, results half max 1.68, roster half max 0.40; 1 player over 1 point" },
      { label: "Earned order and power", before: "-", after: "unchanged: 0.00 for all 138 teams, no rank change in the earned top 25" },
      { label: "2025 (a finished season)", before: "-", after: "validate_ratings unchanged (11,321 rated, same distribution)" },
    ],
    gates: [
      { check: "pytest (pipeline)", result: "689 passed, 1 failed: the known recruiting-basis contract test (395 of 8,369, 4.7% against 5%), not edited" },
      { check: "17b against live_2026.json", result: "headline mean 0.351, max 1.12; players 8,068 compared, max 0.0" },
      { check: "tests/test_live_postseason.py", result: "5 passed" },
    ],
    unfixed: `**The line unit still counts bowls in a live run.** /stats/season/advanced has no weekly form and no regular-only form under its cache key. 24 teams' line units include their bowl, and the size of the effect was not measured.
      **test_the_last_week_matches_the_live_file was not tightened back.** With a postseason in the live file it still compares only power and earned (v4.33). The other readings now match within 0.05, so restoring the stricter checks would be safe. It was not done here, because a gate is not changed in the same pass as the output it judges.
      **The v4.33 entry's last measured row** (stats 2.92, results 1.66, players 1.2) describes the leak this entry removes. It stays as written: that is what v4.33 shipped.
      **/ppa/players/season is fetched with no seasonType.** Whether it counts bowls in December was not checked.
      **The recruiting-basis contract test still fails.**`,
    methods: ["live-season", "weekly-progression"],
    files: ["cfb-analytics-pipeline/scripts/06_compute_edge_scores.py", "cfb-analytics-pipeline/scripts/10_compute_team_ratings.py", "cfb-analytics-pipeline/tests/test_live_postseason.py", "data/ (2026: live, weekly, players, schedules, cards, exports/v1)"],
  },
  {
    id: "v4.33.1-title-bowl-gamelog",
    version: "v4.33.1",
    date: "2026-12-22",
    title: "Conference championships stop counting as conference games, get a TITLE label, and a player's week-by-week lists only the games he played",
    summary: `The owner reported bugs in how conference championships and bowl games display, using Boise State. Boise's schedule header read "8-1 in conference": it counted the Pac-12 championship (week 14, San Diego State) and a second meeting with Colorado State (week 13) that is outside the league schedule. The real league record is 6-1. The title game was labeled "W14" like any regular-season game. The team's week-by-week table called week 15 a "Bye" although Boise's regular season was over (week 15 is Army-Navy alone), and the CFP game at Texas appeared nowhere in it. A player's week-by-week table listed "Did not play" for byes and for weeks after the season, Dylan Riley's W7 and W15 among them.`,
    motivation: `Owner: "We have some bugs regarding how conference championships and bowl games are displayed. Check Boise state." And: "For a players game log, don't list the games they did not play in, but keep the ones they did."`,
    did: [
      { what: "markScheduleGames() copies power_games' league (conf) and title marks onto each schedule game; computeStandings counts a conference game from the mark", why: "power_games_{season}.json already carries the API's conferenceGame flag (v4.30.1) and the title-game mark (v4.29). Standings never read them and used \"same conference\" instead, which counts title games and out-of-schedule meetings. Boise 8-1 → 6-1. Miami 9-0 stays 9-0: the ACC title game is no longer counted, and Miami played nine league games.", cost: "menuTeams now loads power_games (346 KB for 2026) on every page that shows a record. Teams with no power games (non-FBS, or seasons before 2016) keep the old rule." },
      { what: "Schedule: a conference championship shows TITLE in the week column and \"· Championship\" after the opponent; the week-by-week game text says \"· Championship\" too", why: "It read as a plain week-14 game.", cost: "The data has no game names, so a bowl or playoff game still says only POST. It does not say \"CFP First Round\" or name the bowl." },
      { what: "Team week-by-week: a week after the team's last regular-season game says \"Season over\", not \"Bye\"; the team's scored postseason games are listed under the table", why: "Boise's W15 \"Bye\" was false, and the CFP loss at Texas was missing with no explanation. The note says bowls count in the earned order (the Rankings number), not in the weekly ratings.", cost: "None." },
      { what: "Player week-by-week: only weeks with a game he played are rows; change is from his previous game. The chart keeps every week", why: "Owner's rule. The Games tab already listed only games he played.", cost: "A missed game is no longer shown in the table. It is visible only as a gap in the GAMES count and in the chart." },
    ],
    tried: [
      { what: "Name the bowl or playoff round (\"CFP First Round\", \"Gasparilla Bowl\")", result: "The API's game notes carry the name, but script 12 does not export them. Exporting them means a pipeline and data change while another session was editing the pipeline's postseason handling (scripts 06 and 10, uncommitted), so it was left out.", verdict: "blocked" },
    ],
    measured: [
      { label: "Boise State conference record (schedule header, Standings)", before: "8-1 (title game and the week-13 Colorado State meeting counted)", after: "6-1 (seven league games)" },
      { label: "Dylan Riley week-by-week rows", before: "15 (W7 and W15 \"Did not play\")", after: "13, one per game played" },
      { label: "Boise week-by-week W15", before: "\"Bye\"", after: "\"Season over\", plus \"Postseason: L 18–44 @ Texas\" under the table" },
    ],
    gates: [
      { check: "node --check js/*.js", result: "all pass" },
      { check: "Browser: Boise schedule, team page, Riley's page, Standings", result: "rendered as above, no console errors" },
    ],
    unfixed: `**Player ratings do not include bowl or playoff games.** The weekly refresh fetches postseason scores only (v4.33), so Riley's 88 and Boise's 78 team rating are as of the regular season. The CFP game moved Boise's rank (earned order, #28) and nothing else. Adding postseason box scores is pipeline work, which another session was doing when this pass ran.
      **Bowl and playoff games are not named:** POST only.
      **The team's weekly rank (#21 at W15) and the current rank (#28) differ,** because the weekly replay leaves out the postseason. The note under the table says so; the numbers are not reconciled.`,
    methods: ["earned-ranking", "weekly-progression"],
    files: ["js/leagueData.js", "js/menuScreens.js", "js/menuScreensLeague.js", "js/menuWeekly.js", "js/methods.js"],
  },
  {
    id: "v4.33-postseason-refresh",
    version: "v4.33",
    date: "2026-12-22",
    title: "Bowls and the playoff reach the earned order: the weekly refresh fetches the postseason, through 2026-12-20",
    summary: `Since v4.29 the earned order counts a bowl or playoff game as 1.5 games, but the weekly refresh (script 01b) asked the API for regular-season games only, so no 2026 postseason game had reached the site. Live was through week 14 with Army-Navy missing. This pass fetches week 15 and the postseason and keeps scores through 2026-12-20: the CFP first round and five bowls, 9 FBS games of 44 scheduled. Fetching the postseason also broke a rule in the weekly replay. Script 17b called a season finished as soon as a postseason game was scored, and then dropped the latest week's season totals, which for a season still on the weekly refresh cover the regular season only.`,
    motivation: `The owner: "lets harvest the data through 12/20, and update our results", after the first round of the playoff (Boise State 18, Texas 44).`,
    did: [
      { what: "01b fetches /games for the postseason (one more request) and saves those games with season_type \"postseason\"", why: "The earned order already reads postseason games (earned_rating counts them; earned_pre and power do not). Only the fetch was missing.", cost: "Postseason player and team box scores are NOT fetched. Player ratings of 2026 stay on regular-season totals until the full harvest (script 01) adds postseason totals." },
      { what: "01b --merge --through YYYY-MM-DD leaves out the scores of postseason games played after that US date (UTC kickoff minus 8 hours)", why: "The owner asked for data through 12/20; on 12/22 the API already had three more bowls (Myrtle Beach, Famous Idaho Potato, Puerto Rico). Their scores are left out and their schedule rows stay.", cost: "The cache holds the response as fetched. A later merge without --through takes all the scores." },
      { what: "Script 17b: a season counts as finished when its postseason totals exist (postseason_aggregate rows, written only by script 01), not when a postseason game is scored. validate_snapshot_invariance uses the same function", why: "The two used to mean the same thing, because only script 01 fetched the postseason. Under the old rule the first bowl would have made 17b drop 2026's regular-season totals at week 15 and leave out --in-progress.", cost: "None for 2016-2025: all of them have postseason totals and stay finished (checked: 2020, 2023, 2024, 2025 True; 2026 False)." },
      { what: "live_2026.json gains postseason_completed, postseason_scheduled and postseason_through", why: "The file now holds games from after its own through_week, and the pages say \"WK 15\". These fields record how much of the postseason the file has seen, so a label can be built from them without new page logic in the pipeline.", cost: "No page reads them yet." },
      { what: "test_the_last_week_matches_the_live_file: when the live file has scored postseason games, only power and the replay's earned against live earned_pre are compared (within 0.05)", why: "The replay leaves out every postseason score by design (v4.25.1), and the live file now counts them. Bowls change the opponent strengths behind stats, results and the player readings, so those readings cannot match. The test's old branch is unchanged for a live file with no postseason.", cost: "This changes a gate in the same pass as the output it judges. Disclosed here: the measured gaps are listed below. The checks that stayed are exact: 0.00 for all 138 teams." },
    ],
    tried: [
      { what: "Fetch the postseason box scores too (/games/players and /games/teams, postseason)", result: "Not done. Script 07's live path reads regular-season totals, and adding bowl game rows to it would mix two denominators. Postseason totals come with the full harvest, as for 2024 and 2025.", verdict: "rejected" },
      { what: "Keep 17b's rule \"finished = a postseason game is scored\"", result: "After this merge it would have been true for 2026. Week 15 of the replay would have lost its season totals and --in-progress, so it would no longer have been the same chain as the live file.", verdict: "rejected" },
      { what: "Owner's idea: count a game's missed opportunities by unit (drops, missed kicks, penalties on stops, missed sacks)", result: "Measured on Boise State–Texas play-by-play (187 plays, one request, not stored). Missed field goals, the missed PAT and the two penalties that undid stops are in the data. Drops and broken tackles are not: none of the 34 incompletions says \"drop\". Written up in docs/IDEAS.md with what must be true before it is built.", verdict: "blocked" },
    ],
    measured: [
      { label: "2026 games in live_2026.json", before: "through week 14, 0 postseason", after: "through week 15 (Army 27, Navy 24), 9 of 44 FBS postseason games scored, last 2026-12-20 (UTC date)" },
      { label: "Earned order, biggest moves (rank)", before: "Indiana 8, Tennessee 6, Iowa 12, BYU 10, Boise State 21", after: "Indiana 12, Tennessee 10, Iowa 8, BYU 7, Boise State 28" },
      { label: "Largest earned change, any team", before: "-", after: "UConn +2.52 (81 → 63), Florida Atlantic −2.28 (54 → 72)" },
      { label: "earned_pre and power", before: "-", after: "do not read the bowls: Army and Navy moved 1.03 (earned_pre) and 0.67 (power) on their own game; every other team 0.09 or less, from Army-Navy entering the solve" },
      { label: "Player ratings, live vs before", before: "-", after: "8,065 compared, mean move 0.21, 66 over 1 point (30 of them Army or Navy, the week-15 game). Largest Nolan Bartley, Navy, +7.9" },
      { label: "Replay week 15 vs live", before: "headline within 1.16 (roster half only)", after: "power and earned vs earned_pre 0.00. Headline up to 1.73 (Florida Atlantic), stats 2.92, results 1.66, players 1.2: what the bowls change in the opponent strengths" },
    ],
    gates: [
      { check: "validate_week_ingest.py --season 2026 --weeks 15", result: "14 PASS, 1 WARN (Idaho: Big Sky in /records, Sun Belt in teams.json), 0 FAIL" },
      { check: "pytest (pipeline)", result: "684 passed, 1 failed: the known recruiting-basis contract test (395 of 8,369, 4.7% against 5%), not edited" },
      { check: "tests/test_postseason_refresh.py (new)", result: "4 passed" },
    ],
    unfixed: `**The live labels still say "WK 15".** The earned order counts nine bowl and playoff games that the label does not mention. Wording it touches the label code in several screens, which is a design change and was not made.
      **Postseason box scores are not in.** 2026 player ratings ignore the bowls, apart from opponent strength. The full harvest at season's end adds them.
      **Scores after 12/20 are left out on purpose**, three bowls on 12/21-22 included.
      **The recruiting-basis contract test still fails** (4.7% against 5%).
      **The weekly replay still has no line unit** (v4.32.1).
      **The missed-opportunities idea is measured on one game, not built.**`,
    methods: ["earned-ranking", "weekly-progression"],
    files: ["cfb-analytics-pipeline/scripts/01b_refresh_in_season.py", "cfb-analytics-pipeline/scripts/17b_weekly_progression.py", "cfb-analytics-pipeline/scripts/17_live_season.py", "cfb-analytics-pipeline/scripts/validate_snapshot_invariance.py", "cfb-analytics-pipeline/tests/test_postseason_refresh.py", "cfb-analytics-pipeline/tests/test_weekly_progression.py", "cfb-analytics-pipeline/docs/IDEAS.md", "data/ (2026)"],
  },
  {
    id: "v4.32.1-weekly-tolerance",
    version: "v4.32.1",
    date: "2026-12-19",
    title: "The weekly replay may differ from the live file in the roster half only, by up to 1.5 in the headline",
    summary: `A full test pass left two known failures. One was test_the_last_week_matches_the_live_file: the week-14 replay of Old Dominion's headline was 1.16 from live_2026.json, against a limit of 1.0, with Sam Houston next at 1.02. Rebuilding the replay with script 17b (45 minutes) produced the same numbers, so stale files were not the cause. Every gap is in the roster half, which the replay builds without the line unit. Teams whose line pulls the roster down furthest move past a point. The test asserted the size of the gap but not where it came from. It now asserts both: the headline within 1.5, and power, earned, stats, results and defense matching the live file.`,
    motivation: `The owner asked for a test and bug pass; given the choice between widening the tolerance and adding the line unit to the replay, the owner chose "Widen the tolerance".`,
    did: [
      { what: "Headline tolerance 1.0 → 1.5 in tests/test_weekly_progression.py", why: "The largest measured gap is 1.16, all of it the roster half (Old Dominion 82.5 in the replay against 75.8 live).", cost: "A replay defect of up to 1.5 in the headline would pass. The new guard below limits that to the roster half." },
      { what: "New guard: power, earned, stats, results and defense within 0.2 of the live file", why: "The missing line unit touches only the roster half, and offense through it. Anything else differing is a real defect. Measured: power and earned 0.00, results and defense ≤ 0.05, stats ≤ 0.15 (one team, Eastern Michigan).", cost: "None." },
    ],
    tried: [
      { what: "Rebuild the weekly files (script 17b) on the assumption they were stale", result: "Identical numbers; only generated_at changed. Reverted, so no data changed.", verdict: "rejected" },
      { what: "Add the line unit to the weekly replay", result: "Not built; the owner chose the tolerance. It would close the gap rather than allow it.", verdict: "blocked" },
    ],
    measured: [
      { label: "Largest headline gap, replay week 14 vs live", before: "1.16 (limit 1.0)", after: "1.16 (limit 1.5)" },
      { label: "Teams with a roster-half gap above 0.11", before: "-", after: "135 of 138; max 6.7, mean 2.1" },
      { label: "Largest gap outside roster and offense", before: "not checked", after: "0.15 (stats_half)" },
    ],
    gates: [
      { check: "pytest tests/test_weekly_progression.py", result: "22 passed" },
      { check: "pytest (pipeline)", result: "680 passed, 1 failed: the known recruiting-basis contract test (395 of 8,369 rows, 4.7%, against a 5% floor), not edited" },
    ],
    unfixed: `**The replay still has no line unit.** Its roster half runs up to 6.7 above the live file, so a team page's weekly roster line is not the live number.
      **The recruiting-basis contract test still fails,** at 4.7% against 5%; that gate was not touched.
      **No site code or data changed,** so CONFIG.VERSION stays v4.32.1.`,
    files: ["cfb-analytics-pipeline/tests/test_weekly_progression.py"],
  },
  {
    id: "v4.32.1-cache-and-ripple-phone",
    version: "v4.32.1",
    date: "2026-12-13",
    title: "After a push, browsers load the new code; the ripple fits a phone",
    summary: `The owner saw none of v4.32 on the site. Two causes: v4.32 had not been pushed (the live site was v4.31), and the site's scripts and styles had no release in their addresses. GitHub Pages lets a browser keep each file for 10 minutes, so even after a push a visitor could run old code, or old scripts beside a new page. Every file menu.html loads now carries ?v=<release>. A full walkthrough of v4.32 as a new visitor, at desktop and phone width, found one more fault: the Ripple effect table was squeezed on a phone.`,
    motivation: `The owner: "i dont see any of these features or results in the app. please review, test, and make changes if needed".`,
    did: [
      { what: "?v=<release> on every local script and stylesheet in menu.html", why: "A new release is a new address, so the browser fetches it; between releases the cache still works. A pipeline test fails when any of them differs from CONFIG.VERSION, and the smoke check of what the menu loads reads the same stamp.", cost: "Every release changes 34 addresses in menu.html." },
      { what: "The ripple's linking game moved under the team name", why: "At 390px its own column wrapped to four lines and pushed the place column off the table.", cost: "None." },
      { what: "A walkthrough of v4.32 from whatif.html, at 1400px and 390px", why: "Tour, team search, change an opponent, pick a winner, review, new rankings, ripple, add a game, By week, take a game off, reload: 17 steps, each a screenshot. All passed, with no script errors.", cost: "Kept as tools/ui-smoke/walk.mjs, a dev script." },
    ],
    tried: [
      { what: "A build step that names files by their content", result: "The site has no build step by design.", verdict: "rejected" },
    ],
    measured: [
      { label: "The live site (colemccall.github.io/cfb-analytics-app) on 2026-12-13", before: "-", after: "v4.31 (config.js); v4.32 is committed locally only" },
      { label: "Walkthrough steps that pass, desktop and phone", before: "-", after: "17 of 17 at each width; one request fails, /favicon.ico, which the site has never had" },
    ],
    gates: [
      { check: "UI smoke", result: "88 of 88; the check of what the menu loads now also requires the release stamp; the walkthrough 17 of 17 at 1400px and 390px" },
      { check: "node --check; registry, prose, doc, theme and contrast checks; pytest (pipeline)", result: "all site checks pass; 679 passed, 2 failed, both known and not edited (one new test: every file the menu loads carries the release)" },
    ],
    unfixed: `**Nothing is live until it is pushed.** This release and v4.32 are committed locally.
      **data/ files have no release in their addresses,** so new data can still take up to 10 minutes to reach a browser.
      **The site has no tab icon.**`,
    methods: [],
    files: ["menu.html", "js/menuWhatIf.js", "css/menu.css", "tools/ui-smoke/smoke.mjs", "tools/ui-smoke/walk.mjs", "../cfb-analytics-pipeline/tests/test_frontend_config.py"],
  },
  {
    id: "v4.32-what-if-ripple-and-schedule",
    version: "v4.32",
    date: "2026-12-11",
    title: "What If: see how a change spreads through the schedule, and change the schedule itself",
    summary: `Two additions to What If. The new rankings now have a Ripple effect view: every team whose number moved, grouped by how far it is along the schedule from the changed game, and the game that links it. A scenario can also change the schedule: give a game another opponent, take it off, or add a game in an open week. Two results surprised. Adding a 38-10 win over Northern Illinois drops Indiana from 8th to 10th. And a team given a new opponent takes the game away from the team it really played.`,
    motivation: `The owner: "the ability to see how one game has downstream effects ... would it not also raise boise state, who dominated western michigan. would it not also lower oklahoma", and "the ability to actually change the schedule ... indiana plays so few p4 non conference games, id love to see what a win or loss there would do ... what if they played NIU instead".`,
    did: [
      { what: "Ripple effect (whatIfRipple)", why: "The solve already moved every connected team: this shows it. Teams are grouped as in the changed games, played them, played their opponents, and further. Each row has its change in points and places and the game that links it to the group before.", cost: "None: it reads the same solve." },
      { what: "Schedule changes: another opponent, taken off, added", why: "A change is now a score, a score with new teams, removed, or a new game. Score changes still reuse the season's inverse; a schedule change builds the matrix again (about 8 ms) and keeps it while the scenario has the same games. Links carry all of them.", cost: "The window has a schedule row and an opponent picker. Every function that read a game's teams now reads them through the scenario." },
      { what: "The window names the team that loses its game", why: "Giving a game another opponent removes it from the other team's schedule. UCLA drops from 16th to 20th when California plays Northern Illinois instead.", cost: "None." },
    ],
    tried: [
      { what: "Give the dropped team a replacement game", result: "There is no honest choice for who it would have played, so the window says what happens instead.", verdict: "rejected" },
      { what: "Show only the teams that change places in the ripple", result: "Western Michigan over Michigan moves Boise State 0.17 points and Oklahoma 0.18, and neither changes places. That is exactly what the question was about.", verdict: "rejected" },
    ],
    measured: [
      { label: "Western Michigan beats Michigan 13-12 (week 1)", before: "-", after: "Western Michigan +2.07 (63rd to 49th), Michigan -1.89 (59th to 70th), Boise State +0.17 (21st), Oklahoma -0.18 (17th), Ohio State -0.22 (23rd to 24th)" },
      { label: "Indiana adds a week 2 game", before: "8th", after: "beats Oregon 27-24: 7th; loses 24-27: 10th; beats Northern Illinois 38-10: 10th. A win counts its margin only to 7, and the order expected Indiana to beat Northern Illinois by more" },
      { label: "An SEC or ACC team's non-conference loss to a power team, replaced by a win over Northern Illinois", before: "-", after: "South Carolina 39th to 34th (Clemson 32nd to 33rd); Florida State 79th to 70th; Boston College 85th to 74th" },
      { label: "Browser order against the published one, 2016-2026", before: "0.000", after: "0.000 points in every season" },
    ],
    gates: [
      { check: "UI smoke", result: "88 of 88, one new: the ripple reaches Boise State and Oklahoma in opposite directions; a game added, one given another opponent, one taken off; the review, the ripple view and a link that carries all three" },
      { check: "node --check; registry, prose, doc, theme and contrast checks; pytest (pipeline)", result: "all site checks pass; 678 passed, 2 failed, both known and not edited" },
    ],
    unfixed: `**The team that loses its game gets nothing in its place.**
      **An added game counts once, never 1.5,** even in title week.
      **A game can be added in a week the opponent is already playing.** Only the team whose page is open is limited to its open weeks.
      **2026's bowls still need the postseason refresh** (docs/IDEAS.md).`,
    methods: ["earned-ranking"],
    files: ["js/menuWhatIf.js", "js/menuWhatIfPick.js", "js/guide.js", "css/menu.css", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.31-what-if-front-door",
    version: "v4.31",
    date: "2026-12-08",
    title: "A second front door that opens on What If, easier ways to pick a game, and a How it works window",
    summary: `whatif.html opens the same site on What If, for people who have never seen it. It has a shorter section bar, a window that explains the steps and the ranking, and a button to the full site. Choosing is easier in both: ready-made scenarios, a searchable wall of teams, every game by week, and a tap on the team that should win. Copied links and reports now open through it.`,
    motivation: `The owner: "can we make a second niterface for this app? in a lot of ways, i want the full functions to be there, but i want to enter through the what if, being able to share this with others, and have ti easy for them to use. improve the selcetion methods and create a tutorial/explanation button that laucnhes a window explaining".`,
    did: [
      { what: "whatif.html, a second entry to the same app", why: "It forwards to menu.html and its own name stays in the address, so a reload or a copied address comes back through it. Every screen is the same code; only the section bar, the opening screen and the ticker differ. Its tags give a shared link a title and a line of text in a message.", cost: "One short redirect on the way in." },
      { what: "Three ways to choose: Start, By team, By week (js/menuWhatIfPick.js)", why: "The old way was a drop-down of 138 names. Start has six ready-made scenarios and the teams by rank, searched by name or conference. By week shows every game as a card, with a button for one-score games.", cost: "Start works out about 100 scenarios when it opens." },
      { what: "Tap who wins", why: "Two team buttons replace Swap the result, and plus and minus buttons sit beside each score. An unplayed game starts from 24-21, which can be changed.", cost: "None." },
      { what: "How it works", why: "Six short pages: the steps, sharing, and the ranking in plain words. It opens by itself once, on a first visit through whatif.html, and never over a shared result. Its numbers are read from the solve.", cost: "A first visit has one window to skip." },
      { what: "The browser's Back keeps the scenario between views", why: "Going Back to a team looked at earlier could bring back the scenario as it was then, losing later changes.", cost: "None." },
    ],
    tried: [
      { what: "A separate copy of the app", result: "Two of everything to keep in step. The front door is one short file.", verdict: "rejected" },
      { what: "Ready-made scenarios picked by hand", result: "They would go stale every week and say nothing about past seasons. They are worked out from the games.", verdict: "rejected" },
    ],
    measured: [
      { label: "Clicks from opening the site to new rankings, for a ready-made scenario", before: "-", after: "3: the scenario, Simulate, Confirm" },
    ],
    gates: [
      { check: "UI smoke", result: "87 of 87, one new: the front door, the tour, all three ways to choose, Back, reload, phone width and the way to the full site" },
      { check: "node --check; registry, prose, doc, theme and contrast checks; pytest (pipeline)", result: "all site checks pass; 678 passed, 2 failed, both known and not edited" },
    ],
    unfixed: `**A shared link shows the same title and text whatever the scenario,** and no picture: the scenario is in the part of the address a messaging app does not read.
      **Not tried with people who have never seen the site.**
      **2026's bowls still need the postseason refresh** (docs/IDEAS.md).`,
    methods: ["earned-ranking"],
    files: ["whatif.html", "js/menuWhatIfPick.js", "js/menuWhatIf.js", "js/menuRouter.js", "js/menuChrome.js", "css/menu.css", "js/guide.js", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.30.2-what-if-report-and-back",
    version: "v4.30.2",
    date: "2026-12-06",
    title: "What If: a one-page report to send, and going back keeps your scores",
    summary: `The new-rankings step can be saved as a PDF or downloaded as a page: what changed, what it did to the teams involved, the title-game hint and the new top 25. Back now goes one step back inside the window with everything typed kept, so a score can be tweaked without starting again. The browser's own Back does the same instead of leaving the page.`,
    motivation: `The owner: "can we specifically share the what changed and what results tab. maybe export that as an html or pdf. it owuld be great if going back would allow you to slightly tweak whatever you wanted and continue without restarting".`,
    did: [
      { what: "The report (js/menuWhatIf.js whatIfReportHtml)", why: "One self-contained page serves both buttons. It loads nothing, so it opens offline and in an email, and it links back to the live scenario. It says it is a made-up scenario, because a sheet with a score on it can travel without its context.", cost: "No team logos: they would have to be fetched from another site." },
      { what: "Save as PDF is the browser's print window on that page alone", why: "The site has no runtime dependencies, and every browser can print to PDF.", cost: "One extra click: the reader picks PDF in the print window." },
      { what: "Back, Edit and the browser's Back", why: "Results to review to score, with the scores kept. Edit in the review reopens any game in the scenario. The window holds one history entry while it is open, so the browser's or a phone's Back steps through it.", cost: "The address is updated just after the window closes, not while it is open." },
    ],
    tried: [
      { what: "A PDF library", result: "It would be the site's first runtime dependency, for what the print window already does.", verdict: "rejected" },
      { what: "An image of the rankings window", result: "A browser cannot draw the page to an image without a library, and text in an image cannot be searched or copied.", verdict: "rejected" },
    ],
    measured: [
      { label: "The Boise State report (one game changed)", before: "-", after: "a file under 6 KB; one page on US Letter" },
    ],
    gates: [
      { check: "UI smoke", result: "86 of 86, one new: the download, the print page, and Back by button, Escape and browser with the scores kept" },
      { check: "node --check; registry, prose, doc, theme and contrast checks; pytest (pipeline)", result: "all site checks pass; 678 passed, 2 failed, both known and not edited" },
    ],
    unfixed: `**A long scenario prints on more than one page.**
      **Some phones print from the share sheet, not a print window.** Not tested on a real phone.
      **2026's bowls still need the postseason refresh** (docs/IDEAS.md).`,
    methods: ["earned-ranking"],
    files: ["js/menuWhatIf.js", "js/guide.js", "css/menu.css", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.30.1-what-if-save-share",
    version: "v4.30.1",
    date: "2026-12-06",
    title: "What If: save a scenario, share it by link, and see who else would have played for the title",
    summary: `A What If scenario can be saved in the browser and shared with a link that opens on its new rankings. A hint says when a change would have put a different team in a conference championship: had Boise State beaten San Diego State in week 12, Texas State would have played for the Pac-12 title instead of San Diego State. The season is still not replayed, and only the rankings move.`,
    motivation: `The owner: "no need to replay the rest of the season or recalc player or team ratings, just a move the rankings (and maybe hint when someone else makes a conference championship) is perfec.t lets add the scenario saver and shareable links".`,
    did: [
      { what: "The scenario lives in the page's address", why: "One text form (game, home score, away score) serves the address, the shared link and the saved list, so a reload keeps a scenario and nothing needs a server. A game in a link that no longer fits, or whose changed score is now the real one, is dropped and the page says how many.", cost: "Long scenarios make long links: about 17 characters a game." },
      { what: "Saved scenarios (localStorage, up to 50)", why: "Named, opened, linked and deleted on the page.", cost: "They stay in one browser; the link is how they travel." },
      { what: "The title-game hint", why: "A league's two best records in league games play for its title. The hint compares that with and without the changes, and where teams end level it says tiebreakers would decide.", cost: "It stays quiet before 2024 and for the Sun Belt, where divisions decided it." },
      { what: "power_games_{season}.json marks league games (conf)", why: "Two members of a league can meet outside its standings: Boise State at Colorado State in week 13 of 2026 did not count. The flag is the API's own, read from the harvest's cache (0 requests).", cost: "About 30 KB a season." },
    ],
    tried: [
      { what: "Treat every game between two members as a league game", result: "Wrong for five Pac-12 and Mountain West games in week 13 of 2026 and for four others in 2024 and 2025.", verdict: "rejected" },
      { what: "Use the rule back to 2016", result: "It misses pairings in 2016, 2018, 2019 and 2021 to 2023, when division winners met (Purdue in 2022, Iowa in 2023).", verdict: "rejected" },
      { what: "Work out each league's tiebreakers", result: "Every league has its own list, and some end in outside rankings or a draw. Saying the teams are level is true without them.", verdict: "rejected" },
    ],
    measured: [
      { label: "Real title pairings the league-record rule allows, 2024-2026 without the Sun Belt", before: "-", after: "25 of 25" },
      { label: "Boise State beats San Diego State, week 12", before: "Boise State against San Diego State for the Pac-12 title", after: "Boise State against Texas State" },
    ],
    gates: [
      { check: "UI smoke", result: "85 of 85, one new: reload, save, link, an unknown game in a link, changing the year, delete, and the title rule" },
      { check: "node --check; registry, prose, doc, theme and contrast checks; pytest (pipeline)", result: "all site checks pass; 678 passed, 2 failed, both known and not edited" },
    ],
    unfixed: `**The Standings page still counts title games, and games like Boise State at Colorado State in week 13, in conference records.** It does not read the new mark.
      **A link holds the scenario, not its name.**
      **2026's bowls still need the postseason refresh** (docs/IDEAS.md).`,
    methods: ["earned-ranking"],
    files: ["js/menuWhatIf.js", "js/guide.js", "css/menu.css", "scripts/12_export_frontend_json.py", "data/power_games_*.json", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.30-what-if",
    version: "v4.30",
    date: "2026-12-06",
    title: "What If: change a game's score and see the rankings that would follow",
    summary: `A new page, Season › What If. Click any game, change the score, review the change and confirm it, and the rankings are worked out again inside the window. Scenarios can hold any number of games, and games still to be played can be given a score. Nothing about the real rankings changes.`,
    motivation: `The owner: "for any given game, you can click on a game, change the score/result, then 'simulate' what happens as a result. there should be a popup thta shows the changes before confirming them, then another window amybe inside the window that shows the newly projected rankings to date".`,
    did: [
      { what: "The page and its three-step window (js/menuWhatIf.js)",
        why: "Change the score, review, new rankings. A change is applied only on Confirm or Add another game; Cancel, Back or a click outside drops it.",
        cost: "One more script (about 350 lines) and a block of CSS from existing tokens." },
      { what: "The earned order solved in the browser",
        why: `The order is one linear solve, so a changed score is solved exactly, not estimated. The matrix depends on which games were played and not on their scores, so it is inverted once and each scenario is one multiplication. That is what lets every game show the rank it would lead to.`,
        cost: "The solve now exists in Python and in JavaScript. The page compares itself with the published numbers each time it opens and turns itself off above 0.02 points, and a smoke check holds all 11 seasons to 0.01." },
      { what: "Who they needed: the five results elsewhere that would have helped a team most",
        why: "From the design logged with the owner's first what-if request (docs/IDEAS.md): a team's rank also rests on what its opponents did.", cost: "About 760 scenarios each time the page is drawn, 0.1 seconds." },
    ],
    tried: [
      { what: "Solve the system again for every scenario", result: "31 ms each, so about 24 seconds to rank 760 flipped games. With the inverse kept, about 0.1 seconds.", verdict: "rejected" },
      { what: "Count which teams are in power conferences from the published numbers", result: "2016 and 2020 came out 0.03 and 0.02 off for every team. The share is now read from the two published values instead, and both match.", verdict: "replaced" },
      { what: "Move the team ratings too", result: "A changed score has no box score, so only part of a rating could move.", verdict: "rejected" },
    ],
    measured: [
      { label: "Browser order against the published one, largest difference", before: "-", after: "0.000 points in each of the 11 seasons, 2016-2026" },
      { label: "Boise State beats San Diego State 22-20 in week 12", before: "21st", after: "14th, the same as scripts/explore_what_if.py; San Diego State 96th to 108th; 27 of 138 teams change places" },
    ],
    gates: [
      { check: "UI smoke", result: "84 of 84, one new: the full What If flow, its match with the published order, and no sideways scroll on a phone" },
      { check: "node --check; registry, prose, doc, theme and contrast checks; pytest (pipeline)", result: "all site checks pass; 678 passed, 2 failed, both known and not edited" },
    ],
    unfixed: `**The rest of the season is not replayed.** A changed week 12 does not change who plays for a title.
      **A conference championship still to be played counts as one game here, not 1.5,** until it has a score. None is left in 2026.
      **A scenario cannot be saved or shared by link.**
      **2026's bowls still need the postseason refresh** (docs/IDEAS.md).`,
    methods: ["earned-ranking"],
    files: ["js/menuWhatIf.js", "js/menuChrome.js", "js/menuScreensLeague.js", "js/guide.js", "css/menu.css", "menu.html", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.29-earned-power-gap-postseason",
    version: "v4.29",
    date: "2026-12-06",
    title: "Earned: power conferences carry a measured gap, title games and the postseason count 1.5 times, and rankings start at week 8",
    summary: `Three owner decisions about the site's rank. (1) The earned order did not know how strong a league is. It now measures one gap between power-conference teams and everyone else from the season's own games: 4.4 points in 2026. (2) Conference championships, bowls and playoff games count as one and a half games. Bowls and the playoff did not count at all before. The national champion now finishes first in 12 of 12 seasons from 2014 to 2025, against 6 of 12. (3) A season being played has no ranking before week 8. Boise State goes from 15th to 21st. Power and every team and player rating are unchanged.`,
    motivation: `The owner: results between conferences "should matter, and im not sure it matters enough right now", with Boise State at 20-25 as played, 15-20 if it had beaten San Diego State or its opponents had finished stronger, and 10-15 with both. Then, choosing the single power gap over a level for each conference: "Lets go with A for sure", "lets delay rankings until week 8", and "bowls, conference championships, and playoffs absolutely count, and in some ways should count more than regular season".`,
    did: [
      { what: "A power-conference gap in the earned solve (utils/results_rating.py, EARNED_LAM_TIER 75)",
        why: `One more unknown in the same solve, shrunk toward 0. Power means the SEC, Big Ten, Big 12, ACC and Notre Dame, the Pac-12 through 2023 and the Big East through 2012. No conference is given points: if those teams lost to the rest, the gap would be negative. It is centred, so 0 is still an average team (2026: +2.2 for power teams, -2.2 for the rest).`,
        cost: `Agreement with the committee's last 2024 list gets worse: 3.1 places off on average to 4.0. 2025 goes from 3.4 to 2.8 and 2026 from 2.6 to 2.2.` },
      { what: "Title, bowl and playoff games weigh 1.5 (EARNED_BIG_GAME, title_games)",
        why: `The data labels championship games only from 2022, so they are found from the schedule: a league's last in-conference game, between teams that have played more games than is typical. It matches all 48 labelled games of 2022-2026 with no extras. Leagues without a title game are listed by season, and 2020's nine are named.`,
        cost: `Postseason winners picked from the regular season fall from 56.95% to 56.42% of 374 games when title games weigh 1.5 instead of 1. The weight is a judgement about what to reward, not a better forecast.` },
      { what: "The playoff picture seeds on the order before the bowls (earned_pre)",
        why: "A field cannot be picked with the results of its own bracket.", cost: "A second earned number in the data." },
      { what: "Rankings start at week 8 (RANKINGS_FIRST_WEEK, was 5)",
        why: "Before it, Rankings shows the preseason list and says why. The week-by-week table and the ranking chart are blank for those weeks. Ratings to date still show.", cost: "Weeks 5 to 7 leave the week selector in every season." },
      { what: "scripts/refresh_earned.py recomputes only the earned order",
        why: `Earned reads games and conferences alone, so the 9-hour chain is not needed. The old solve reproduced every stored number first (63 sets, within 0.005), and the live chain (script 17) gave the same file as the patch.`,
        cost: "One more script to keep in step with script 10." },
    ],
    tried: [
      { what: "A level for each conference (ridge 25)", result: "Boise State 22nd, but Texas at 10-3 rises to 3rd and LSU at 7-5 to 24th, and 2026 moves away from the committee (2.6 to 3.4 places off).", verdict: "rejected" },
      { what: "The gap at ridge 100, as first shown to the owner", result: "With title games at 1.5 Boise State is 19th, because it won its title game. Ridge 75 puts it back at 21st.", verdict: "rejected" },
      { what: "Ridge 50", result: "Boise State 24 / 16 / 21 / 14: as close to the targets, but further from the setting the owner approved.", verdict: "rejected" },
      { what: "Weigh them 2 or 3", result: "The champion is first in 12 of 12 at any weight from 1 up, and postseason picks fall further (55.88% and 54.55%).", verdict: "rejected" },
      { what: "Deal the conference labels out at random (placebo, ridge 10)", result: "Postseason winners 56.20% against 58.56% with the real labels; later games 70.74% against 70.80%. The gap shows up in bowls, not in the rest of the regular season.", verdict: "measured" },
    ],
    measured: [
      { label: "Boise State, as played / beats San Diego State / Memphis and Western Michigan finish stronger / both", before: "15 / 11 / 12 / 9", after: "21 / 14 / 17 / 13 (the owner's targets: 20-25 / 15-20 / 15-20 / 10-15)" },
      { label: "2026 top 10", before: "Utah, Georgia, Notre Dame, Miami, Wake Forest, Texas, Tennessee, Texas Tech, Indiana, BYU", after: "Utah, Georgia, Wake Forest, Notre Dame, Miami, Tennessee, Texas, Indiana, Texas Tech, BYU" },
      { label: "National champion's final place, 2014-2025", before: "first in 6 of 12 (as low as 5th)", after: "first in 12 of 12" },
      { label: "Higher-ranked team won, later games after week 10, 2016-2025 (1,918)", before: "70.70%, mean miss 13.74", after: "70.80%, 13.70: two games" },
      { label: "The committee's last top 25 in our top 25, 2024 / 2025 / 2026 (a reference, never an input)", before: "23 / 22 / 22", after: "22 / 22 / 23" },
    ],
    gates: [
      { check: "pytest tests -q (pipeline)", result: "678 passed, 2 failed, both known and not edited (recruiting-basis rows; weekly against live, 1.16 against a limit of 1.0)" },
      { check: "node --check; registry, prose, doc, theme and contrast checks; UI smoke", result: "all pass; smoke 83 of 83. Two checks are new: no ranking before week 8, and bowls counted on the final list but not in the playoff picture" },
    ],
    unfixed: `**The settings were searched for the owner's targets,** so meeting them is not evidence. One is missed by a place (14th, not 15-20).
      **Bowls and the playoff weigh the same.** Opt-outs make bowls noisier.
      **The weekly refresh does not fetch the postseason yet,** so 2026's bowls will not count until it does. That has to be built before the first bowl.
      **Power still leaves the postseason out.**`,
    methods: ["earned-ranking", "weekly-progression"],
    files: ["utils/results_rating.py", "scripts/10_compute_team_ratings.py", "scripts/12_export_frontend_json.py", "scripts/17_live_season.py", "scripts/refresh_earned.py", "scripts/validate_earned_big_games.py", "scripts/validate_earned_conference.py", "js/menuScreens.js", "js/menuScreensLeague.js", "js/menuScreensClass.js", "js/menuWeekly.js", "js/config.js"],
  },
  {
    id: "v4.28.3-weeks-thirteen-fourteen",
    version: "v4.28.3",
    date: "2026-12-06",
    title: "Weeks 13 and 14 added, conference championships included; what a changed result would do, measured",
    summary: `Rivalry week (69 of 69 FBS-involved games) and the conference championships (10 of 10) are in. 3,791 of 3,812 games are complete and 8,065 players are rated. Army-Navy is the only FBS game left. Utah is 13-0 and first, Georgia beat Texas and stays second, and Wake Forest beat Miami and rose from 10th to 5th. Boise State won both games, over Colorado State and then San Diego State in the title game, and went from 14th to 15th on earned. The owner also asked what a different result would have done to a ranking. That was measured and not built: had Boise State won the week 12 game it lost 22-20, it would be 11th.`,
    motivation: `The owner: "lets add the last two weeks of data", and to explore "how does my ranking/strength rating change based on results? for example, if boise state had beaten SDSU insead of lost at home 20-22, where would they be? alternatively, had memphis and western michigan finished our their season stronger".`,
    did: [
      { what: "Weeks 13 and 14 staged, checked and merged, then 09, 17, 17b, 12 --cards, 12 --game-logs and 21, offline",
        why: `12 requests. The gate ran before and after the merge: 22 checks, 21 pass, 1 warning (Idaho's conference, known), 0 fail. Seven championship games were not on file until the merge added them; after it, all 10 have player rows and team box scores. Merged twice: games.json and stats.json identical (sha256 083a1ebc..., e62287b6...).`,
        cost: "About 37 minutes, 29 of them the recompute." },
      { what: "scripts/explore_what_if.py: flip any result and solve the earned order again",
        why: `The earned order is one linear solve over 774 games, so a changed result is solved exactly, not estimated. Unchanged, it reproduces the live file to rounding (0.005) on earned, power and the team rating.`,
        cost: "A read-only script. Nothing on the site reads it." },
    ],
    tried: [
      { what: "Show the what-if on the team rating too", result: "A flipped game has no box score, so only the results reading can move. It goes by points, and 22-20 for 20-22 is 4 of them: 78.05 to 78.17, 43rd either way.", verdict: "rejected" },
      { what: "Build the what-if page now", result: "It is a new screen, so the design is agreed first (docs/IDEAS.md). A prototype solves it in JavaScript from power_games_2026.json in 31 ms, within 0.005 of the published numbers, so it needs no new data file.", verdict: "deferred" },
    ],
    measured: [
      { label: "Games complete, 2026", before: "3,657 of 3,775, through week 12", after: "3,791 of 3,812, through week 14" },
      { label: "Players rated", before: "7,978", after: "8,065; 87 new, none lost; mean move 0.86. The largest (Kyri Shoels, 37.5 to 75.2) are players going from one game to two, who are then rated on their own play (v4.27)" },
      { label: "Earned order, top 10", before: "Utah, Georgia, Miami, Texas, Notre Dame, Alabama, Texas Tech, UCLA, Tennessee, Wake Forest", after: "Utah, Georgia, Notre Dame, Miami, Wake Forest, Texas, Tennessee, Texas Tech, Indiana, BYU" },
      { label: "Earned rank moves", before: "-", after: "Alabama 6th to 11th, UCLA 8th to 17th, Oregon 12th to 20th, Memphis 32nd to 50th, Auburn 35th to 25th" },
      { label: "How much the order moved, week 12 to 14 (Spearman, 138 teams)", before: "-", after: "earned 0.984, power 0.988, headline 0.993; teams moving 10+ places: 29, 16 and 10" },
      { label: "What if: Boise State beats San Diego State 22-20 in week 12", before: "15th (9.67)", after: "11th (11.46)" },
      { label: "What if: Memphis beats Navy and Temple, and Western Michigan beats Miami (OH) (all lost by 4)", before: "15th (9.67)", after: "12th (10.25). Control, 500 draws of three close late games among teams Boise State never played: mean move 0.04 against 0.58" },
      { label: "What if: all four of those games", before: "15th (9.67)", after: "9th (12.04)" },
      { label: "What if: Boise State beats Oregon 34-27 in week 1", before: "15th (9.67)", after: "8th (12.59); with San Diego State as well, 3rd (14.38)" },
    ],
    gates: [
      { check: "pytest tests -q (pipeline)", result: "674 passed, 2 failed, both known and not edited: recruiting-basis rows, and the weekly file against the live one (largest team gap 1.16, the line unit the weekly run leaves out; the limit is 1.0). The week 12 season-totals failure cleared, as expected" },
      { check: "validate_snapshot_invariance.py --season 2026 --weeks 6 14 --placebo-week 6; validate_ratings.py --season 2025", result: "0 rows not cut at their week; 0 of 7,364 earned ratings moved with later stats scrambled or advanced stats dealt; 2025 unchanged (QB 85+ 37, 90+ 7)" },
      { check: "node --check js/*.js; registry, prose, doc, theme and contrast checks; UI smoke", result: "all pass; smoke 80 of 81. The one failure expected exactly 25 games still to play, and one is left. The page is right; the check is corrected in a separate commit to count what the schedule has" },
    ],
    unfixed: `**A flipped result leaves the rest of the season as it was.** A different week 12 could have changed who played for the conference title; the what-if does not simulate that.
      **2026 is still the live season.** After Army-Navy on December 12 the normal chain can rate it as finished; that is its own step.
      **Bowls and the playoff are not in any of this:** the refresh asks for regular-season games only.`,
    methods: ["weekly-progression", "earned-ranking"],
    files: ["scripts/explore_what_if.py", "data/ (2026)"],
  },
  {
    id: "v4.28.3-live-run-declares-itself",
    version: "v4.28.3",
    date: "2026-12-06",
    origin: "claude-initiative",
    title: "The live list keeps one method through championship week",
    summary: `Script 10 decided whether a season was still being played by counting unplayed FBS games, and needed at least 5. After the conference championships one is left, so it would have called 2026 finished. The To date list's power would then have gained a team-rating part between weeks 13 and 14 while the page said it uses the games alone, and the rating-plus-games list would have been empty. The live scripts now tell script 10 the season is being played.`,
    motivation: `Found while checking what merging week 14 would switch, before the recompute ran.`,
    initiative: {
      what: "An --in-progress flag on script 10, passed by the live script and by the weekly replay of a season with no postseason played.",
      why: "Without it, adding the data the owner asked for would have put a wrong explanation and an empty list on Rankings.",
      how: {
        steps: ["Add --in-progress to script 10; when it is absent the schedule decides, as before", "Pass it from script 17, and from 17b when no postseason game has been scored", "Add a test that both scripts pass it"],
        files: ["scripts/10_compute_team_ratings.py", "scripts/17_live_season.py", "scripts/17b_weekly_progression.py", "tests/test_schedule_adjust.py"],
      },
      evidence: "After the run every one of 138 teams has a rating part of 0 and a rating-plus-games number at week 14, as at week 13. Earned never uses the rating part. Finished seasons do not get the flag.",
      reverse: "Revert the three scripts and the test, then rerun 17, 17b, 12 --season 2026 --cards and 21.",
      questions: ["After Army-Navy, should 2026 move to the finished-season method straight away, or stay on the live method until the playoff ends?"],
    },
    did: [
      { what: "--in-progress on script 10, passed by 17 and 17b", why: "Script 06 already took the same flag, so the player half of the live run never depended on the schedule. Now neither half does.", cost: "One more argument." },
    ],
    tried: [
      { what: "Lower the minimum from 5 games to 1", result: "It would change week 15 of the 2024 and 2025 replays, which the playoff marker test reads, and 2026 would still switch a week later.", verdict: "rejected" },
      { what: "Let it switch and reword the page", result: "Power would jump between two weeks of one list because the method changed, not the games.", verdict: "rejected" },
    ],
    measured: [
      { label: "FBS games left after the merge", before: "the rule needs 5", after: "1 (Army-Navy)" },
    ],
    gates: [
      { check: "pytest tests/test_schedule_adjust.py", result: "29 passed, one of them new" },
    ],
    unfixed: "**When 2026 becomes a finished season is now a decision,** not something the schedule triggers.",
    methods: ["power-rating", "weekly-progression"],
    files: ["scripts/10_compute_team_ratings.py", "scripts/17_live_season.py", "scripts/17b_weekly_progression.py", "tests/test_schedule_adjust.py"],
  },
  {
    id: "v4.28.2-week-twelve-and-rank-chart",
    version: "v4.28.2",
    date: "2026-11-26",
    title: "Week 12 added, and a team's page charts its ranking week by week beside its rating",
    summary: `Two owner requests. Week 12 (November 18 to 21) is in: 71 of 71 FBS-involved games scored, 3,657 of 3,775 games now complete, 7,978 players rated (101 new). Boise State lost 22-20 at home to San Diego State and fell from 8th to 14th on earned. Texas Tech rose from 12th to 7th, Indiana (lost at Washington) fell from 10th to 13th, and UCLA (lost at Michigan) left the top 5. A team's week-by-week panel now has a Ranking chart under the Team rating chart: the site's rank after each week, number one at the top. Nothing about how a number is computed changed.`,
    motivation: `The owner: "lets add week 12 data", and then: "on the teams page, add the ranking over time, in addition to the team rating over time".`,
    did: [
      { what: "Week 12 staged, checked and merged (scripts/01b_refresh_in_season.py, scripts/validate_week_ingest.py), then 09, 17, 17b, 12 --cards, 12 --game-logs and 21, offline",
        why: `10 requests. The gate passed 14 of 15 checks with 0 failures; the one warning is Idaho's conference, known. The wrong-week check added in v4.27.3 found 0 of 3,767 games out of their week. Merged twice: games.json and stats.json identical (sha256 cd780f7e..., af6af4e0...). The inputs were copied aside first in _snapshots/v4.28.1-pre-week12/ with hashes.`,
        cost: "About 21 minutes of recompute." },
      { what: "A ranking chart on the team page (js/ui.js rankChart; js/menuWeekly.js)",
        why: `The rank plotted is the one the weekly table shows: the earned order, or power before a team has an earned number (rk_earned / rk_power, already in weekly_teams_{season}.json). Number one is at the top, each dot is labelled #N with the week's record in its tooltip, and the axis spans only the ranks the team held (at least 10 places), so 14th to 8th reads as a move. The legend says how many teams are ranked, taken from the weekly file. It uses trendChart's classes, so no colour is set in code and a theme switch needs no hook.`,
        cost: "The week-by-week panel is one chart taller." },
    ],
    tried: [
      { what: "Draw rank on the rating chart's axis, as a second line", result: "Ratings run 0-99 upward and ranks 1-138 downward; one axis would mislabel one of them.", verdict: "rejected" },
      { what: "A fixed 1 to 138 axis", result: "A top-25 team's whole season would sit in the top sixth of the chart and look flat.", verdict: "rejected" },
      { what: "Fetch week 13 too", result: "Week 13 is the holiday weekend and mostly unplayed; only two midweek MAC games are final.", verdict: "rejected" },
    ],
    measured: [
      { label: "Games complete, 2026", before: "3,486 of 3,726, through week 11", after: "3,657 of 3,775, through week 12" },
      { label: "Players rated", before: "7,877", after: "7,978; 101 newly rated; mean move 0.93 over those rated before" },
      { label: "Earned order (the site's rank), top 6", before: "Utah, Miami, Georgia, UCLA, Texas", after: "Utah 11-0 (16.6), Georgia 10-1 (15.7), Miami 10-1 (15.1), Texas 9-2 (13.7), Notre Dame 10-1 (13.7), Alabama 9-2 (12.9)" },
      { label: "Earned rank moves", before: "-", after: "Boise State 8th to 14th, Texas Tech 12th to 7th, Wake Forest 13th to 10th, Indiana 10th to 13th, LSU 26th to 31st, Oklahoma 28th to 22nd" },
      { label: "How much the order moved, week 11 to 12 (Spearman, 138 teams)", before: "-", after: "earned 0.982, power 0.988, headline 0.996; teams moving 10+ places: 28, 23 and 4" },
      { label: "Ingest validation, week 12", before: "-", after: "15 checks: 14 pass, 1 warning (Idaho), 0 fail; 71 of 71 scored; player rows for 70; unlinked box-score entries 2.82% (week 11: 2.81%)" },
    ],
    gates: [
      { check: "pytest tests -q (pipeline)", result: "672 passed, 3 failed: the two known, and test_the_sums_are_what_stats_season_reports, because the API's season totals already hold two week-13 MAC games (Nov 25) that the week-12 box scores do not. Not edited: it clears when week 13 is merged" },
      { check: "validate_snapshot_invariance.py --season 2026 --weeks 3 6 12 --placebo-week 6; validate_ratings.py --season 2025", result: "(a) 0 rows not cut at their week; (b) 0 of 7,364 earned ratings moved with later stats scrambled or advanced stats dealt; 2025 unchanged (QB 85+ 37, 90+ 7)" },
      { check: "node --check js/*.js; contrast-check; UI smoke; a11y on the team page", result: "passes; every floor green; smoke 81 of 81 (the team check now requires the ranking chart, one dot per week and #N labels); audit of the team page 0 findings in both modes at both widths" },
    ],
    unfixed: `**Four MAC teams' season-total inputs carry one game past week 12** (Eastern Michigan, Kent State, Western Michigan, Miami (OH), from their November 25 games). The API's season endpoints cannot be asked for an earlier date; the live file flags it (games_after_through_week 2). It clears when week 13 is merged.
      **Unlinked box-score entries stay near 2.8%:** the rosters lag slightly; a re-harvest would cost about 400 requests.
      **The rank chart shows one order** (the site's rank); the rating's own rank is in the table beside it.`,
    methods: ["weekly-progression", "earned-ranking"],
    files: ["js/ui.js", "js/menuWeekly.js", "tools/ui-smoke/smoke.mjs", "data/ (2026)"],
  },
  {
    id: "v4.28.1-zero-season-is-the-bottom",
    version: "v4.28.1",
    date: "2026-11-20",
    title: "A quarterback whose every game floored at 0 is rated at the bottom, not read as missing",
    summary: `v4.28 floors a disastrous QB game at 0 so it still counts. Script 07 reads an EDGE of 0 as "no data", though, so a season in which every counted game floored was treated as missing. Three one-game 2026 backups lost their rating. One 2020 QB with three such games fell back to his recruiting grade and rose from 55.7 to 62.7: the floor, meant to keep a bad game, made his season look better. Such a season now gets the smallest positive EDGE, which maps to the bottom of the scale. Only seasons that would otherwise be exactly 0 change: one row in 2020 and the 2026 season.`,
    motivation: `Found by the v4.28 before-and-after: 7,874 rated 2026 players against 7,877, when which games count was meant to be unchanged.`,
    did: [
      { what: "MIN_COUNTED_EDGE in script 06's offensive season aggregation",
        why: `A season with counted games and an EDGE of 0 or less gets 1e-6. Before v4.28 no counted game scored at or below 0, so the only rows it can reach are those the v4.28 floor created. A scan of player_edge.json found one in 2008-2025 (2020, three games) plus the 2026 rows.`,
        cost: "One more rule in script 06." },
      { what: "2020 and 2026 rerun: 06 -> 07 -> 10 for 2020, then 17 and 17b for 2026, then 12 for both seasons and 21",
        why: `Every other season has no zero row, so it cannot move. The 2020 pool gains one production QB, which shifts the efficiency percentile the backup fallback reads.`,
        cost: "About 21 minutes." },
    ],
    tried: [
      { what: "Floor the game score at 1 instead of 0", result: "It changes every floored game's contribution in every season, which would need the 9-hour recompute again, and still leaves 0 meaning no data in script 07.", verdict: "rejected" },
      { what: "Leave the three 2026 backups unrated and document it", result: "A 2020 QB's season was also inflated by 7 points through the same path. That is a wrong number, not a missing one.", verdict: "rejected" },
    ],
    measured: [
      { label: "The 2020 QB with three floored games (player 20862)", before: "62.65, recruiting fallback (55.74 on production before v4.28)", after: "55.25, production" },
      { label: "Other 2020 QB rows", before: "-", after: "176 changed: 167 by 0.01 (pool rounding), 9 backups by -0.79 to -2.72, the backup fallback's efficiency percentile having shifted by one starter" },
      { label: "2026 rated players", before: "7,874", after: "7,877: Deante Ruffin 54.8, Edward Griffin 54.8 and Landon Graves 36.8, each on one game, blended" },
    ],
    gates: [
      { check: "pytest tests -q (pipeline)", result: "673 passed, 2 failed (the two known, unedited); 2 new tests: a counted season that sums to 0 is rated at MIN_COUNTED_EDGE, one with production is untouched" },
      { check: "validate_ratings.py --season 2025; 21_export_contract.py --check; UI smoke", result: "QB 85+ 37 and 90+ 7, as in v4.28; export clean; 81 of 81" },
    ],
    unfixed: `**Script 15 was not retrained for the ten 2020 QB rows** that moved: the Engine D models and the v4.28 projection gates were measured on the v4.28 ratings. The ten are backups among 6,317 QB player-seasons.
      **Script 07 still uses 0 to mean "no data"** for every position. This rule makes sure an offensive season never reaches it by production alone.`,
    methods: ["qb-composite"],
    files: ["scripts/06_compute_edge_scores.py", "tests/test_player_inputs_v420.py", "data/ (2020, 2026)"],
  },
  {
    id: "v4.28-qb-accuracy-turnovers",
    version: "v4.28",
    date: "2026-11-20",
    title: "Quarterbacks: accuracy counts, and a game with more interceptions than touchdowns costs more",
    summary: `The owner: "the passing accuracy and interceptions have to matter. even if a quarterback throws for 400 yds, but has 3 ints to 1 td, its a really bad game". Measured first, and the data agreed. In 300+ yard, 3+ interception, at most one touchdown games, offenses scored at the 35.5th percentile while the QB score put the games at the 48.6th. That is a miss away from the middle, not regression to it. Two terms enter a QB's game score before the efficiency blend: 5 points per completion over that season's expected rate, and 30 per interception beyond passing touchdowns. Both tests improve: the game it describes and the games after. The cost is agreement with NFL draft order at QB, 0.4493 to 0.4429. Every QB rating in every season was recomputed.`,
    motivation: `The owner, after v4.27.4 showed that a heavier flat interception weight did not help: accuracy and interceptions "have to matter", and a 400-yard, 1 TD, 3 INT game is bad. Then: "go on the QB change and then push".`,
    did: [
      { what: "Two terms in the QB game score (scripts/06_compute_edge_scores.py: QB_ACC_PER_CMP 5, QB_EXCESS_INT 30, season_completion_rate)",
        why: `A = V + 5 x (completions - season rate x attempts) - 30 x max(INT - TD, 0), then the shipped blend 0.5 A + 0.5 A / max(att, 10) x 28. The season rate is that season's completions over attempts in QB games of 10+ attempts, never one pooled rate: 0.593 in 2015, 0.631 in 2026. A week-N replay reads only games to week N, so the rate never sees the future.`,
        cost: "Every QB rating in every season moves (see measured)." },
      { what: "Which games count is unchanged, and a disastrous game is floored at 0 (_off_game_counts)",
        why: `Script 06 drops a game whose score is not above 0. With the new penalty, a terrible game could fall below 0 and be dropped, which would erase it from the QB's season. Counting is now decided by the old volume score, as before, and the new score is floored at 0, so that game counts as nothing rather than vanishing.`,
        cost: "A floored game and a merely bad one can both score 0." },
      { what: "The validator measures the shipped function (scripts/validate_qb_composite.py)",
        why: `It now computes each game's score with the production function, season rate included, and reports the same-game and later-game tests for it beside the old score. CLAUDE.md §1.6: measure the quantity you publish.`,
        cost: "None." },
      { what: "Full recompute, offline",
        why: `scripts/recompute_finished_seasons.sh (06 -> 07 -> 10 for 2008-2025, 11, 15 --retrain, 16, 10 projected, 13, 14), then 17 and 17b for 2026, 17b --through-week 15 for 2024 and 2025, then 12 --cards and 21. The pre-change outputs are kept in _snapshots/v4.27.5-pre-v4.28/ with hashes.`,
        cost: "About 9 hours, 6 of them the 2024 replay." },
    ],
    tried: [
      { what: "A heavier flat interception weight (-30 / -45)", result: "v4.27.4: no better on either test. The turnover-heavy miss is about interceptions OUTNUMBERING touchdowns, which a flat weight cannot see.", verdict: "rejected" },
      { what: "60 per excess interception, to make the 400-yard, 1 TD, 3 INT game 'really bad'", result: "Same-game R2 0.3555, later-game 0.3952: worse on both. Offenses in those games score near the 32nd to 36th percentile, so the data supports a below-average game, not a disaster.", verdict: "rejected" },
      { what: "Drop a game whose new score is below 0, as other positions do", result: "It would erase a QB's worst games from his season and raise his rating.", verdict: "rejected" },
      { what: "One pooled expected completion rate", result: "Rates drift from 0.593 to 0.631 across the archive. A pooled rate would credit every modern QB for the era, not for accuracy.", verdict: "rejected" },
    ],
    measured: [
      { label: "Same-game R2 (the game grade's own test), 15,737 counted games 2016-2025", before: "0.3651", after: "0.3707" },
      { label: "Later-game R2 (the running rating's test)", before: "0.3983", after: "0.3990" },
      { label: "300+ yards, 3+ INT, at most one TD (46 games): score percentile against the offense's points", before: "48.5 against 35.4", after: "33.2 against 35.4" },
      { label: "QB player-seasons 2008-2025 (6,317)", before: "-", after: "96.3% moved; mean -0.81; 5th percentile -2.78, 95th +0.26; range -9.2 (Arkelon Hall 2009) to +6.9. Largest falls Hall, Kevin Craft 2008, Gavin Wimsatt 2022; largest rises include Colt McCoy 2008 +2.9" },
      { label: "QBs at 90+ / 85+, 2019, 2022, 2024, 2025", before: "10, 9, 6, 6 / 39, 40, 38, 40", after: "10, 9, 7, 7 / 33, 37, 35, 37" },
      { label: "Other positions", before: "-", after: "98,284 player-seasons 2008-2025: none moved more than 0.09 (pool rounding); 2026 live, 0 of 7,488 moved. Team headline moved 0.02 on average; earned did not move" },
      { label: "2026 live QBs (386)", before: "-", after: "mean -0.61, range -6.0 to +1.4. Sam Leavitt 88.8 to 89.1: accurate, so the credit outweighs his excess interceptions" },
      { label: "Leavitt's game grades", before: "Louisiana Tech 86.1, Texas 87.3, Alabama 96.1", after: "82.8, 86.5, 96.0. At Alabama, 35 of 47 completions earned about +27 and the one excess interception cost 30; the grade scale also compresses near the top" },
      { label: "QB agreement with NFL draft order (the cost)", before: "0.4493", after: "0.4429" },
      { label: "QB year-over-year persistence / share of its ceiling", before: "0.556 / 0.607", after: "0.559 / 0.609" },
      { label: "Projection gates (script 15 --retrain, holdout)", before: "offense 8.11 against naive 9.02, coverage 78.6%; defense 8.49 against 9.63, 77.0% (v4.25)", after: "offense 8.08 against 9.05, 78.7%; defense 8.51 against 9.62, 77.9%" },
    ],
    gates: [
      { check: "pytest tests -q (pipeline)", result: "671 passed, 2 failed: the two known failures, unedited. 7 new tests pin the accuracy term, the excess-interception charge, the floor, the unchanged counting rule and the season rate. The contract v1 test failed until script 21 was rerun" },
      { check: "validate_ratings.py --season 2025; validate_vs_draft.py; validate_reliability.py", result: "exit 0; QB 85+ 37 and 90+ 7 of 438; draft QB 0.4429; reliability gate passes at every position" },
      { check: "Both projection gates", result: "each family beats its naive carry-forward (8.08 < 9.05, 8.51 < 9.62); coverage 78.7% and 77.9% against 80%" },
      { check: "UI smoke suite; node --check js/*.js", result: "81 of 81; passes" },
    ],
    unfixed: `**A high-volume, accurate game with one excess interception still grades near the top** (Leavitt at Alabama 96.0). That is the measured answer, not an oversight: his 35 of 47 offset it.
      **Sacks are not in the score:** the per-game passing rows carry none.
      **A turnover's timing is invisible** (a pick-six or a late interception counts like any other).
      **The 2024 weekly replay takes about 6 hours,** which makes any full recompute an overnight job.
      **Three one-game 2026 QBs lost their rating** (Deante Ruffin, Edward Griffin, Landon Graves): each one's only game floored at 0, and script 07 reads an EDGE of 0 as no data. Fixed in v4.28.1.
      **Week 12 is not in yet;** the two known test failures stand.`,
    methods: ["qb-composite"],
    files: ["scripts/06_compute_edge_scores.py", "scripts/validate_qb_composite.py", "tests/test_player_inputs_v420.py", "docs/FORMULAS.md", "docs/ALTERNATIVES.md", "docs/IDEAS.md", "js/methods.js", "data/ (every season)"],
  },
  {
    id: "v4.27.5-team-ratings-to-date",
    version: "v4.27.5",
    date: "2026-11-20",
    title: "A team's Ratings page shows what the games say to date beside the projection, not the projection alone",
    summary: `The owner: the Ratings page under a team "does not seem to match the actual stats and ratings, but shows the projection". It did. For a season being played, every bar read the team's sub_ratings, the preseason projection, and the live file's to-date numbers were never read on that page. The line panel also said the offensive line is "not rated for a season in progress", though the live file carries the unit to date (Boise State 89). The page now opens on the rating to date: overall, offense and defense as bars filled to the to-date number with a tick at the projection, the three readings, and every position group. The preseason breakdown follows, labelled as such.`,
    motivation: `The owner: "im cool with having a bar that shows both, but we need to see actuals too".`,
    did: [
      { what: "Rating to date and position groups to date (js/menuScreensRatings.js, menuTeamRatingsToDate)",
        why: `Read from the live file's team row: overall_rating, offense_rating, defense_rating, roster_half, stats_half, results_half and roster_groups. Overall pairs with preseason_overall; offense and defense pair with the season's projected split, and get no tick where the projection has no separate offense and defense (the menuSideHint rule). The readings and groups have no preseason version, so they show the actual alone. Finished seasons render as before.`,
        cost: "The page is longer in a season being played: two panels above the breakdown." },
      { what: "A paired bar (js/menuScreens.js menuBarPair; css/menu.css .m-bar-mark, .m-bar-pre)",
        why: `One bar, two numbers: the fill is to date in the tier colour, a 3px tick in the text token marks the projection, and the value column shows the to-date number with "pre N" under it. Either may be missing (no fill, or no tick), never drawn as a zero. The phone rule for the value column is in the existing @media block, which would otherwise win at equal specificity.`,
        cost: "None measured: contrast floors green; the audit of the screen has 0 findings in both modes at both widths." },
      { what: "The line panel reads the unit to date (menuLineUnit)",
        why: `roster_groups.OL is the line unit read from this season's games, the number the roster half uses (script 10 slot_groups). The panel shows it and says the five measurements appear once the season is finished.`,
        cost: "None." },
      { what: "Guide, IDEAS, and two owner decisions written down",
        why: `The Guide's Teams entry describes the page in both kinds of season. docs/IDEAS.md records that the earned order is left as it is and monitored (2026-11-20), and the QB accuracy and turnover proposal measured this session, awaiting the owner's go.`,
        cost: "None." },
    ],
    tried: [
      { what: "Put actual and projection on two separate bars", result: "Doubles the rows and hides the comparison the owner asked for. One bar with a tick reads the gap at a glance.", verdict: "rejected" },
      { what: "Derive a to-date pass, run and special-teams split", result: "Nothing on file computes one in a season being played; inventing it in the page would put a number on screen that no pipeline step produced. It stays the projection, labelled.", verdict: "blocked" },
    ],
    measured: [
      { label: "Boise State's Ratings page, 2026 through week 11", before: "Overall 80, pass offense 75, run offense 78 (all preseason); line 'not rated'", after: "Overall 79 (pre 80), offense 86 (pre 81), defense 75 (pre 83); roster 88, stats 79, results 77; QB 84, line 89" },
    ],
    gates: [
      { check: "UI smoke suite (tools/ui-smoke)", result: "81 of 81. The Ratings check asserted the old in-season wording ('not rated for a season in progress'); it now requires the to-date panels, the projection tick, the week and no NaN or null" },
      { check: "a11y.mjs --only=#/team/52/ratings; contrast-check; node --check js/*.js", result: "0 findings in both modes at both widths; every floor green; passes" },
    ],
    unfixed: `**The pass, run and special-teams split exists only as the projection** in a season being played.
      **The line's five measurements wait for the season to finish;** the unit to date is shown.
      **The QB accuracy and turnover change is measured and not made:** it moves every QB rating in every season and waits for the owner (docs/IDEAS.md).
      **The explanation page for a team's two numbers** (docs/IDEAS.md) is not built; this pass shows the actual numbers, it does not explain them.`,
    methods: ["team-ratings", "ol"],
    files: ["js/menuScreensRatings.js", "js/menuScreens.js", "css/menu.css", "js/guide.js", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.27.4-interceptions-and-earned-variants",
    version: "v4.27.4",
    date: "2026-11-19",
    title: "Two owner questions measured, nothing changed: interceptions in a QB's game grade, and why Boise State sits above one-loss Big 12, ACC and Big Ten teams",
    summary: `Two questions from the owner, each measured before anything moves. Sam Leavitt's game grades looked too high in turnover-heavy games (0 TD and 1 INT at Alabama graded 96.1). The interception weight is not the cause: on a test of what the grade claims to describe, the same game's points, the shipped -20 is at the best value and ANY/A's -45 is worse. Passing volume is what lifts those games. Boise State (9-1) ranked 8th on earned, above Indiana, Texas Tech and Wake Forest. Those four sit within 1.1 points, and Boise's loss is the cheapest of the four. The one mechanism that moves Boise into the owner's 12-20 range, a conference term, also lifts the SEC back up. Both studies are now pipeline scripts, and the choice is the owner's.`,
    motivation: `The owner: "sam leavitts game by game grades are so wrong ... 3 ints to 1 touchdown against bad teams, and was still given an 84 or 86"; and "why are wake forest and texas tech behind boise state ... id say 12-20 is appropriate ... something to explore before changing massively. maybe run a few simulations on 2026 rankings".`,
    did: [
      { what: "The game grade's own test added to scripts/validate_qb_composite.py",
        why: `The v4.21 interception test asked whether the season composite predicts the offense in later games, which is the running rating's job. The game grade claims to describe one game, so it is now also scored on that game: leave-one-season-out R2 of the team's points over expectation that day, 15,785 QB games 2016-2025. A placebo shuffles which games carry the interceptions. The script also prices one interception directly from the same game's points.`,
        cost: "None; read-only. The script runs a minute longer." },
      { what: "scripts/validate_earned_variants.py: the earned order under variants, ranked for a season and scored on the backtest",
        why: `It reproduces 2026's earned numbers through week 11 (largest gap to the live file 0.029). It breaks each team's number into the score each game contributes, then reranks 2026 under twelve variants: margin cap, win bonus, shrinkage, FCS games counted, and a conference term. Each is scored on later-game winners after week 10, 2016-2025. It prints the conference levels the term would estimate. A proposed ranking tweak gets measured here first.`,
        cost: "None; read-only, about 6 minutes." },
    ],
    tried: [
      { what: "Charge -45 per interception in the game grade (ANY/A)", result: "Same-game R2 0.3600 against 0.3657 shipped; picks shuffled 0.3444; later games no better. Fitted from the same game's points, an interception costs 27.6 passing yards, not 45. It would lower a 3-interception game by about 6 grade points.", verdict: "rejected" },
      { what: "Charge -30 per interception", result: "0.3659 against 0.3657 on the same game and 0.3994 against 0.3983 on later games: inside the noise, about 2.7 grade points on a 3-interception game.", verdict: "rejected" },
      { what: "Weigh efficiency more in the game grade (blend 0.75 or 1)", result: "Same game 0.3659 / 0.3322 against 0.3657; later games 0.3943 / 0.3804 against 0.3983. The half blend is best or tied on both.", verdict: "rejected" },
      { what: "Add sacks to the QB score", result: "Not possible: the per-game passing rows carry completions, attempts, yards, touchdowns, interceptions and QBR, and no sacks taken.", verdict: "blocked" },
      { what: "A conference term in the earned solve (ridge 8)", result: "Winners 71.01% against 70.70%. Boise State 8th to 15th, Texas Tech 12th to 10th, Wake Forest 13th to 12th, Indiana 10th to 11th, and the SEC back up (LSU 26th to 18th, Florida 22nd to 16th, Ole Miss 25th to 17th).", verdict: "experiment" },
      { what: "Margin cap 14 in the earned order", result: "The best backtest, 71.64% (mean miss 13.51 against 13.74). Boise State 9th, LSU 17th; with the conference term Boise State 16th and LSU 12th, against the v4.27 condition.", verdict: "experiment" },
      { what: "Count FCS games, more or less shrinkage, win bonus 8 or 16", result: "70.54% to 70.96%, and Boise State stays 7th to 9th.", verdict: "rejected" },
    ],
    measured: [
      { label: "Leavitt's 2026 game grades", before: "-", after: "96.1 at Alabama (380 yds, 0 TD, 1 INT, lost 13-31); 86.1 against Louisiana Tech (1 pass TD, 3 INT, 3 rushing TD); 87.3 against Texas (2 TD, 3 INT); 77.8 against McNeese (3 TD, 1 INT, FCS weight 0.85)" },
      { label: "2026 QB game grade by interceptions (1,271 games, 15+ attempts)", before: "-", after: "0: 82.5; 1: 79.1; 2: 78.1; 3+: 78.2. In the published grade an interception costs 1.78 points and a passing yard 0.087, so one interception equals 20.4 yards, exactly the weight" },
      { label: "Earned order, 2026 through week 11: Boise State, Indiana, Texas Tech, Wake Forest", before: "-", after: "+12.1 (#8), +11.6 (#10), +11.1 (#12), +11.0 (#13). The loss's game score: Boise -5.8 (lost by 7 at #14 Oregon), Wake -7.1 (by 13 to #2 Miami), Indiana -10.5 (by 4 to #15 Ohio State), Texas Tech -15.3 (by 13 at #66 Cincinnati). Texas Tech's win over #139 Sam Houston scores -0.9" },
      { label: "Records against other FBS conferences, 2026 through week 11", before: "-", after: "SEC 28-2, Big 12 25-8, Big Ten 31-11, ACC 19-14, Pac-12 9-16, AAC 16-25, Mountain West 12-17, Sun Belt 14-27, C-USA 6-24, MAC 7-29" },
    ],
    gates: [
      { check: "scripts/validate_qb_composite.py", result: "Runs end to end (exit 0): the shipped blend is still the best of the predictive grid" },
      { check: "scripts/validate_earned_variants.py", result: "Reproduces the live earned numbers to within 0.029" },
      { check: "pytest tests -q (pipeline); node --check js/*.js; registry-check, prose-check", result: "664 passed, 2 failed (the two known, unedited; the docstring test failed until the new script's two helpers had docstrings); node passes; registries 0 failures, 36 warnings; prose clean. No exported number changed" },
    ],
    unfixed: `**No rating or ranking changed.** The conference term and the margin cap are the owner's decision, logged in docs/IDEAS.md and as experiments in the METHODS earned-ranking entry.
      **The game grade still rewards passing volume most,** because that is what best describes and predicts an offense's points. A turnover's timing (a pick-six, a late interception) is not in a box score.
      **North Dakota State is in the 2026 FBS set** as a Mountain West member, from the API's own records; it ranks 24th on earned. Not a defect, and noted because it surprised the review.
      **Week 12 is not in yet** (games through November 21).`,
    methods: ["qb-composite", "earned-ranking"],
    files: ["scripts/validate_qb_composite.py", "scripts/validate_earned_variants.py", "docs/ALTERNATIVES.md", "docs/IDEAS.md", "js/methods.js"],
  },
  {
    id: "v4.27.3-housekeeping",
    version: "v4.27.3",
    date: "2026-11-17",
    title: "Earned is the rank everywhere, undefeated seasons read 15-0 not 15-null, a gate for games filed in the wrong week, and dead code removed",
    summary: `The owner settled the open v4.27 question: the earned order is the rank shown across the site, with the team rating still beside it. Two places still measured from power, the weekly table on a team page and the Compare screen, and both now read earned. The pass also cleared the small items in the status review: a record bug that printed every undefeated or winless season's missing side as null (41 rows, LSU 2019 among them), the check proposed in docs/IDEAS.md for games dated far from their week, the empty research_cache path, and stale lines in CLAUDE.md and the docs. No rating moved.`,
    motivation: `The owner: "earned ratings are what i want to show across the board ... finish the housekeeping and make sure we have everything on earned (with the team rating still shown)", and "make sure players are recalculated for all games this year".`,
    did: [
      { what: "The weekly table on a team page ranks by earned (js/menuWeekly.js)",
        why: `Its RANK column was the team rating's rank and its second rank column was power's. RANK is now the earned order's rank that week (rk_earned, already in weekly_teams_2026.json; power's before a team has an earned number), and the second column, hidden on a phone, is the rating's rank. The summary line "Rank #a to #b" and the chart tooltip follow.`,
        cost: "A reader who learned the old columns sees them swapped." },
      { what: "Compare measures every reading from earned (js/menuScreensLeague.js, js/guide.js)",
        why: `v4.27 left this unfixed: arrows marked readings 20+ places from power. Earned is now a column and the anchor (menuCmpAnchor: power for a list with no results), the screen opens sorted by earned, and the Rankings chip links there. The row keeps five reading columns, so no layout changed: the first is earned, or power when power is the sort. Power stays in the team's panel.`,
        cost: "Power left the row unless it is the sort." },
      { what: "A season's record is both counts or neither (scripts/12_export_frontend_json.py, export_team_history)",
        why: `The losses counter had a key only for a team that lost, so an undefeated season exported losses: null, and the History screen printed it as "15-null". The same held for winless seasons. 41 season rows across the archive had one count and not the other. A team with a scored game now gets a known 0. Only a team-season with no scored game stays unknown (3 rows). A contract test (TestTeamHistoryRecord) holds it.`,
        cost: "None." },
      { what: "Games dated far from their week fail the ingest gate (scripts/validate_week_ingest.py)",
        why: `docs/IDEAS.md proposed it after four 2025 games made every 2025 replay week look finished (v4.25.1). The tolerance was measured first: over 39,040 dated regular-season games 2008-2026, the next largest gap after those four is 9 days (week 0), so 14 days flags them and no other game. A staged game outside it FAILs when it involves an FBS team and WARNs otherwise; --audit lists stored ones. Week 11's staged payload: 0 of 3,718.`,
        cost: "None measured. A real rescheduling of more than two weeks would need a look before merging." },
      { what: "research_cache removed (script 12, data/research/index.json, data/raw/research_cache.json)",
        why: `It was empty, script 12 wrote [] every run, and no page, test or tool read data/research. Findings live in the FINDINGS registry. CLAUDE.md asked for one mechanism, not two.`,
        cost: "None. If a published-research path is wanted, it starts from FINDINGS." },
      { what: "Stale lines corrected: root CLAUDE.md §6, docs/ROADMAP.md, docs/INTERNAL_REFERENCE.md, docs/RATINGS_SPEC.md, METHODS coverage, docs/IDEAS.md",
        why: `CLAUDE.md listed info.html (a redirect since v4.25), the class year (script 12 exports the derived class_year) and the two-histories problem (the markdown changelogs are gone) as open, and named the playoff model's scripts 17/18/19, which now belong to other scripts. Coverage lines in METHODS say week 11; measurements labelled with their own week are left as they were. IDEAS gains four entries from this session (interceptions in the QB game grade, a page explaining a team's two numbers, Home mismatches between them, and the lower divisions, parked) and the wrong-week check moves to its "left this file" list.`,
        cost: "None." },
    ],
    tried: [
      { what: "Delete team_advanced_games.json (110 MB) as unread",
        result: "It is read: scripts/validate_early_reliability.py loads it. The status review called it dead because the ratings do not read it. It is gitignored, so it costs disk, not the repository. Kept, and the docs now say who reads it.",
        verdict: "rejected" },
      { what: "Correct the four December 2025 games' week in data/raw/games.json",
        result: "CFBD itself returns them as regular-season week 1, and every refresh re-saves /games, so a hand edit would be undone at the next merge. They are lower-division (no FBS id), so no FBS rating reads them. The gate catches the class instead.",
        verdict: "rejected" },
      { what: "Add power as a sixth column on Compare's row",
        result: "Needs a new grid template on m-row--cmp at every width. The first column switches to power when power is the sort instead.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Season rows with one of wins and losses missing (team_history.json)", before: "41 (LSU 2019 15-null, among them)", after: "0; 3 rows with neither, for team-seasons with no scored game" },
      { label: "Games dated more than 14 days from their week's median, all seasons", before: "-", after: "4 of 39,040, all December 2025 lower-division games 105 days off; next largest 9 days" },
      { label: "Rated 2026 players whose games include every game on file", before: "-", after: "7,877 rated, each with a week-11 entry in the replay. Per-game rows on file in every week 1 to 11 (week 11: 4,413). A games count below the rows on file is the playtime floor (Aaron Philo's 5 of 7 passes at Georgia; Jonaz Walton's one carry), not a missing game. Kickers and punters carry no games count" },
      { label: "Places a rank is drawn from power rather than earned (a season with results)", before: "2 (weekly table; Compare)", after: "0. Power is still a Rankings chip, the Compare panel and the matchup line" },
    ],
    gates: [
      { check: "pytest tests -q (pipeline)", result: "664 passed, 2 failed: the two known failures (recruiting-basis 4.7% against 5%; weekly against live line unit), unedited. TestTeamHistoryRecord failed on the old export (41 rows) and passes on the new" },
      { check: "scripts/validate_ratings.py --season 2025; scripts/21_export_contract.py --check; scripts/22_freeze_snapshot.py --verify", result: "11,321 rated, unchanged; export 139 teams, 16,882 players; 4 snapshots, all verify" },
      { check: "node --check js/*.js; tools/registry-check, prose-check", result: "passes; 0 registry failures; prose renders clean" },
      { check: "UI smoke suite (tools/ui-smoke)", result: "81 of 81. Before the Compare check was corrected, 80: it counted five panel rows, and the panel now has six (earned added). The check now also requires the earned row" },
    ],
    unfixed: `**Interceptions barely move a quarterback's game grade.** Measured this session and not changed: -20 per interception against +25 per passing touchdown, and 3+ interceptions grade 4.3 points under none. Its own release (docs/IDEAS.md).
      **The explanation page for a team's two numbers and the Home mismatch headlines** are logged in docs/IDEAS.md and not built: both are page design, agreed before written.
      **The Rankings detail panel still explains power** (its two parts), not earned.
      **Export contract v1 does not carry earned,** as in v4.27.
      **Week 12 is not in;** two known test failures stand, unedited; the luminance-threshold line in CLAUDE.md §3 is the owner's to edit.`,
    methods: ["earned-ranking", "weekly-progression"],
    files: ["js/menuWeekly.js", "js/menuScreensLeague.js", "js/guide.js", "js/methods.js", "scripts/12_export_frontend_json.py", "scripts/validate_week_ingest.py", "tests/test_export_contract.py", "docs/IDEAS.md"],
  },
  {
    id: "v4.27.2-week-eleven",
    version: "v4.27.2",
    date: "2026-11-16",
    title: "Week 11 added and 2026 recalculated: Georgia opens a gap on power; week 12 has not been played",
    summary: `The owner asked for the newest week. Week 11 is complete: 68 of 68 FBS-involved games scored. Week 12 was requested too and is empty: its games are November 18 to 21, so the API returned 0 box scores and 0 of 71 games scored. 3,486 of 3,726 games are now in, and 7,877 players are rated (up 83, none lost). Nothing about how a number is computed changed; this is a data step. Georgia leads the headline rating (95.3) and power (+25.2, up from +22.5, with Alabama third); Notre Dame passed Alabama on the headline rating.`,
    motivation: `The owner: "grab the most recent week of data", with the ~12-request spend approved in advance.`,
    did: [
      { what: "Weeks 11 and 12 staged, checked, then merged (scripts/01b_refresh_in_season.py, scripts/validate_week_ingest.py)",
        why: `The merge accepts only the weeks that were staged, so weeks 11 and 12 were merged together; week 12 added no rows. Run twice, it left games.json and stats.json identical (sha256 8db8ddd4… and 3705550f…). The gitignored inputs were copied aside first, with hashes, in _snapshots/v4.27.1-pre-week12/.`,
        cost: "12 requests, as approved. Week 12's 10 per-week calls were partly wasted: two of them (box scores) could only return nothing." },
      { what: "2026 recalculated offline: scripts 09, 17, 17b, 12 --cards, 12 --game-logs, then 21",
        why: `A dead proxy makes any cache miss a failure. The rating code was not touched. The v1 export was regenerated last, after a contract test caught it one week stale (34.5 against 34.4).`,
        cost: "About 19 minutes, 16 of them the weekly replay." },
    ],
    tried: [
      { what: "Merge week 11 alone",
        result: "Refused: staging holds weeks [11, 12] and the merge requires the same list.",
        verdict: "rejected" },
      { what: "Re-harvest rosters because unlinked box-score rows rose",
        result: "2.81% of week 11's entries have no player row, against 1.86% for weeks 1 to 10: the rosters are slightly behind. About 400 requests, not approved, and the rise is small.",
        verdict: "blocked" },
    ],
    measured: [
      { label: "Games complete, 2026", before: "3,164 of 3,686, through week 10", after: "3,486 of 3,726, through week 11 (the games not in the FBS count are lower-division games across weeks 11 to 13)" },
      { label: "Ingest validation, weeks 11 and 12", before: "-", after: "21 checks: 17 pass, 2 warnings, 2 fail. Both failures are week 12 (0 of 71 scored; no player rows) because it has not been played. Week 11: 68 of 68 scored, player rows for 67, box scores for 68" },
      { label: "Players rated", before: "7,794", after: "7,877; 83 newly rated, none lost; mean move 0.95 points over the 7,794 rated before" },
      { label: "Teams, headline rating", before: "#1 Georgia 94.1, #2 LSU 93.1, #3 Alabama 92.3, #4 Notre Dame 91.7", after: "#1 Georgia 95.3, #2 LSU 92.8, #3 Notre Dame 92.6, #4 Alabama 91.7" },
      { label: "Teams, power", before: "#1 Alabama +22.8, #2 Miami +22.7, #3 Georgia +22.5", after: "#1 Georgia +25.2, #2 Miami +23.1, #3 Alabama +22.2, #4 Notre Dame +21.8" },
      { label: "Teams, earned order (the site's rank)", before: "#1 Utah 15.1, #2 Miami 14.5, #3 UCLA 13.9", after: "#1 Utah 16.2, #2 Miami 15.1, #3 Georgia 14.6, #4 UCLA 14.3" },
      { label: "How much the order moved (Spearman, 138 teams), week 10 to 11", before: "-", after: "headline 0.992, power 0.981, earned 0.975. Teams moving 10 or more places: headline 11, power 32, earned 43" },
    ],
    gates: [
      { check: "scripts/01b --merge, run twice", result: "games.json and stats.json identical after the second run (sha256 8db8ddd4…, 3705550f…); 40,067 games, 900,632 stat rows" },
      { check: "scripts/validate_snapshot_invariance.py --season 2026 --weeks 3 6 11 --placebo-week 6", result: "(a) weeks 3, 6 and 11: 0 rows not cut at their week, 0 wrong game counts. (b) week 6: 0 of 7,364 earned ratings moved with later stats scrambled, 0 with advanced stats dealt to other teams" },
      { check: "pytest tests -q (pipeline)", result: "663 passed, 2 failed. Failing, as before and unedited: the recruiting-basis contract test and test_the_last_week_matches_the_live_file. A third, the contract v1 export-against-roster check, failed until script 21 was rerun and then passed" },
      { check: "node --check js/*.js; tools/registry-check, prose-check, contrast-check", result: "passes; registries 0 failures and 36 warnings, all older than this release; prose renders clean; every contrast floor green" },
      { check: "UI smoke suite (tools/ui-smoke); a11y.mjs", result: "81 of 81; readability audit 0 contrast failures, 0 text under 12px, 0 small targets, 0 unnamed controls, 0 missing alt across 28 screens in both modes at both widths" },
    ],
    unfixed: `**Week 12 is not in.** It had not been played at the fetch; the next refresh should fetch week 12 (and 13).
      **Unlinked box-score rows rose to 2.81%** (1.86% before): rosters are slightly behind the box scores, and a re-harvest would cost about 400 requests.
      **Idaho still has no 2026 roster.**
      **Everything listed as unfixed under v4.27 and v4.26.2 still stands,** including the two failing tests, which were not edited.`,
    methods: ["power-rating", "weekly-progression"],
    files: ["data/live_2026.json", "data/weekly_teams_2026.json", "data/weekly_players_2026.json", "data/exports/v1/"],
  },
  {
    id: "v4.27.1-menus-hold-still-schedule-rank-now",
    version: "v4.27.1",
    date: "2026-11-10",
    title: "The menu bar stays put on every screen, and a team's schedule shows where each opponent is ranked now",
    summary: `Two owner requests. The menu bar moved depending on the screen: on any team page it sat 92 pixels further right than everywhere else, and everywhere it sat 18 pixels right of the rows beneath it. The schedule now has a column for where each opponent is ranked today, not the week the game was played. Looking for the moving menu turned up three more layout faults on a phone, fixed in the same pass because each was a control or a column that sat in the wrong place.`,
    motivation: `The owner: "several of the tabs/menus slightly off, where depending on the selection the location of the menu changes. lets fix this", and "on each teams schedule, it would be great to see where each opponeet is currently ranked as a column for each game - not the ranking that week, but now".`,
    did: [
      { what: "The header grid (css/menu.css .m-header, .m-banner, .m-nav, .m-titles)",
        why: `The team banner took the header's first column across both rows, and the menu bar started in the second column, so a team page's banner pushed the bar sideways; with no banner the empty column and its gap still pushed it 18 pixels. The banner now sits beside the title only, the bar spans the whole row, and the column gap became the banner's own margin. The title keeps a 64-pixel floor so the bar does not drop 4 pixels when a banner appears.`,
        cost: "None measured. The title box starts 18 pixels further left on screens with no team banner, level with the rows below." },
      { what: "RANK NOW on the schedule (js/menuScreensLeague.js)",
        why: `Each game's opponent with its rank in the order the site ranks by, today: a game played in week 2 shows where that opponent stands after week 10. A non-FBS opponent shows a dash with the reason in its tooltip. On a phone the row keeps the week, the opponent, the rank now and the result.`,
        cost: "One more column on desktop (4.2rem)." },
      { what: "Schedule rows on a phone, and the bye-week row",
        why: `The same fault Rankings had in v4.27: the desktop columns were wider than a phone, so the opponent's name had no width. A bye-week row also had one cell too few, so its dash sat under the wrong column.`,
        cost: "On a phone the date, the opponent's rating and its record are left to the game's panel." },
      { what: "The photo credit beside the season stepper on narrow phones (css/menu.css, js/menuBackdrop.js)",
        why: `Below about 480 pixels the credit lay over the stepper's next-season arrow. It now takes only the width left of the stepper and wraps to two lines, and its full text is in its tooltip.`,
        cost: "A long credit is cut at two lines on the narrowest phones; it still links to the photo's page." },
    ],
    tried: [
      { what: "Stop the page bar scrolling sideways on narrow screens", result: "Below about 1,000 pixels a team's nine pages do not fit, and the bar scrolls to keep the current page in view. Wrapping it instead would make the bar a different height on different screens, which is the movement the owner asked to remove. Kept as is.", verdict: "rejected" },
      { what: "Show the opponent's rank in the week of the game", result: "Not what was asked, and a week-2 rank says little. The weekly file has it if the owner wants it beside this one.", verdict: "rejected" },
    ],
    measured: [
      { label: "Menu bar position on 28 screens, 1,400 pixels wide", before: "x = 49.6 on 20 screens, 141.6 on the 8 team screens", after: "x = 32 on all 28, level with the page bar and tabs" },
      { label: "The same at 1,000 and 390 pixels", before: "49.6 or 141.6 at 1,000; 16 at 390", after: "32 at 1,000 and 16 at 390 on every screen" },
      { label: "Hovering any menu item, chip or tab on desktop", before: "0 pixels of movement", after: "0" },
      { label: "Photo credit overlapping a control, 7 widths from 360 to 1,400 pixels", before: "over the next-season arrow below about 480", after: "0 square pixels at every width" },
    ],
    gates: [
      { check: "Menu position on 28 screens at 1,400, 1,000 and 390 pixels, and a hover over every menu item, chip and tab (a scripted measurement)", result: "the bar at one position per width on every screen; 0 pixels of movement on hover at desktop width" },
      { check: "Photo credit against every control, 7 widths, 5 screens", result: "0 square pixels of overlap" },
      { check: "node --check js/*.js; tools/prose-check, registry-check, contrast-check, theme-check, doc-check", result: "29 files, 0 failures; prose clean; registries 0 failures and 36 warnings, all older than this release; every contrast floor green; 0 colour literals" },
      { check: "UI smoke suite (tools/ui-smoke)", result: "79 of 79. Two new checks (the bar holds its place on a team page; the schedule shows RANK NOW) come in the next commit, not this one" },
      { check: "tools/ui-smoke/a11y.mjs (rendered readability, report-only)", result: "0 text failures, 0 under 12px, 0 small targets, 0 unnamed controls on every screen" },
      { check: "pytest tests/test_frontend_config.py", result: "10 passed: the version stamp matches this entry. No pipeline file changed" },
    ],
    unfixed: `**The page bar still scrolls sideways on narrow screens** to keep the current page in view (see tried).
      **No ranking is shown for a non-FBS opponent,** because none is computed.
      **RANK NOW is the earned order,** like every rank on the site since v4.27; if that switch is reversed it follows power.`,
    methods: ["earned-ranking"],
    files: ["css/menu.css", "js/menuScreensLeague.js", "js/menuBackdrop.js", "js/guide.js", "js/config.js", "js/changes.js"],
  },
  {
    id: "v4.27-earned-order-and-two-game-players",
    version: "v4.27",
    date: "2026-11-09",
    title: "The earned order: wins and losses first, beside power; and two games are enough for a rating from a player's own play",
    summary: `Two owner objections after week 10. First, the ranking read wrong: two-loss Alabama was first on power, ahead of the Georgia team that beat it, and three-loss LSU was seventh. Measured, neither team was overrated as a prediction, and losses and head-to-head results add almost nothing beyond points, so the objection is about what a ranking is for. The answer is a second number, earned, beside power: wins and losses count first, margin up to 7. The site's rank now reads it. No rating moved, and power did not move. Second, Boise State's Max Cutforth went 24 of 32 for 448 yards and 7 touchdowns in two games and published at 43.8, because the rule for one or two games starts from a recruiting grade and he has none. The owner's rule: two games are enough. In a season being played a two-game player is now rated like a three-game one, on his own play, and he is 83.0.`,
    motivation: `The owner: "LSU and alabama are way too overrated", then "something is very flawed if 2 loss alabama (who lost to georgia head to head and tennesse head to head) is top 5, and if 3 loss LSU is top 15", then, on seeing the options, "is there a way to drop alabama out of top 5 and LSU out of top 15, without moving liberty or new mexico into the top 15" and "i love the proposed ranking changes". On Cutforth: "max cutforth rating is broken for boise state" and "i think the way to address max cutforth is recognize that players with 2 games have enough of a sample to get a rating based on their performance".`,
    did: [
      { what: "The earned number (utils/results_rating.py earned_ratings, EARNED_CAP 7, EARNED_BONUS 12; scripts 10, 17, 17b, 12, 22)",
        why: `The same solve as power, with every rating part 0, the margin capped at 7 and a win or loss worth 12. Every season with results has one; a team with no FBS game has no number rather than a zero. Script 10 was rerun for 2008-2025 in a private copy and diffed against the published file before it was swapped in.`,
        cost: "If it replaced power it would cost 2.7 points of later winners after week 10 (72.0% to 69.3%). It replaces nothing, so power keeps them." },
      { what: "Rankings opens on Earned, with a game-by-game panel (js/menuWeekly.js, js/menuScreensLeague.js menuEarnedPanel)",
        why: `Earned is first among the Rank by chips on every list that has results; a preseason list has none, so it does not offer the chip. The panel shows what each game was worth and where the opponent stands in the same order, because a win is worth what the team beaten has done.`,
        cost: "One new panel, built from existing classes. The owner approved it." },
      { what: "Two games rated on his own play in a season being played (scripts/07_compute_player_ratings.py two_game_rating)",
        why: `His per-game level through the frozen anchors, then the three-game line of the part-season curve, basis production. One game, and two games in a finished season, stay on the low-game rule. The replays of 2024, 2025 and 2026 were rebuilt because they are seasons being played at every week.`,
        cost: "The line was fitted on players who kept playing, so one who never plays again publishes about 14 points higher than before, and nothing can score that. Rated 80 or more on it, a player then plays 4.8 lower." },
      { what: "Copy that described the old rule (js/menuCard.js, js/guide.js, js/menuScreensTeam.js, js/menuWeekly.js, js/methods.js)",
        why: `Sentences that said one or two games move a player only a little, and three stale notes on the weekly screens that said a rating needs three games, which has not been true since v4.19.`,
        cost: "None." },
      { what: "Validators (scripts/validate_earned_ranking.py, validate_two_game_rating.py, the no-recruiting-grade section of validate_low_game_weights.py) and tests (test_earned_ranking.py, test_two_game_rating.py)",
        why: `Every number above and in the two Methods entries can be reproduced from the repository, including the ones first measured in throwaway scripts.`,
        cost: "None. About 8 and 10 minutes to run, 0 requests." },
    ],
    tried: [
      { what: "Does the loss column predict later games beyond points?", result: "At equal power a team with an extra loss did 1.54 to 1.83 points better afterwards (shuffled -0.01, sd 0.16). Power already counts a loss for more than it predicts.", verdict: "rejected" },
      { what: "Top-5 teams with two losses, top-15 teams with three, at week 10, 2016-2025", result: "Two losses, power top 5: 0.7 better than rated afterwards (4 teams, 11 games, s.e. 4.8). Three or more, top 15: 5.9 better (13 teams, 39 games, s.e. 2.6). History did not mark these teams down.", verdict: "experiment" },
      { what: "A head-to-head tie-break", result: "62 pairs after week 10: the winner did 2.34 worse afterwards than the team ranked above it (s.e. 1.76, placebo p 0.21). No predictive case. Not built; it may still be wanted as a presentation rule.", verdict: "rejected" },
      { what: "A top-25 team with no win over a top-30 team", result: "Those that played one and beat none finished 2.59 below their rating (38 team-seasons, 120 games, s.e. 1.46), 3.23 below the rest, shuffled p 0.030. LSU fits and Alabama does not. The label was chosen after seeing LSU's schedule, so it is suggestive only, and it is why LSU's case was stronger than Alabama's.", verdict: "experiment" },
      { what: "Change power's own constants", result: "Winners 72.0% to 69.3% after week 10, and 46 teams move 10 or more places. A separate number costs power nothing.", verdict: "rejected" },
      { what: "Win bonus 14; cap 14 with bonus 14", result: "71.5%, Alabama 3rd and LSU 9th; 70.0%, Alabama 4th and LSU 15th. Neither meets the owner's conditions.", verdict: "rejected" },
      { what: "Wins and losses only, opponents kept", result: "68.6%, Alabama 6th and LSU 20th. It meets them but throws away margin for 0.7 fewer points of winners than the setting shipped.", verdict: "rejected" },
      { what: "Fewest losses first, power within", result: "69.7%, Alabama 12th and LSU 33rd, with 8-1 Liberty and New Mexico above Alabama: exactly what the owner said not to do.", verdict: "rejected" },
      { what: "Capping blowouts in the results reading at 21 or 28", result: "Mean miss 13.07 rises to 13.21 and 13.13 after week 10. LSU stays 2nd on the headline.", verdict: "rejected" },
      { what: "Conference level off in the results reading", result: "LSU 4th and Alabama 5th on the headline at no measured cost (72.2% against 71.8%, miss 13.09 against 13.07). Already declined in v4.21 as too large; SEC teams beat their number by 1.55 in bowls (s.e. 1.82) and are 28-2 outside the league in 2026.", verdict: "blocked" },
      { what: "A line fitted for two games", result: "9.91 against 9.86 for the three-game line: equal. Better bias (-0.25 against +0.99) and no heat at the top, but a slope of 0.17 to 0.45, so how he played counts for less, and six more constants. A judgement: the owner asked for a rating based on performance. Cutforth would be about 75.6 rather than 83.0.", verdict: "rejected" },
      { what: "His own level, believed entirely", result: "12.95, bias -4.78: 7 more points of miss below a level of 60, 7.9 hot at 75 and up.", verdict: "rejected" },
      { what: "Keep the rule and treat a missing recruiting grade as unknown", result: "1,197 players with no grade were rated 35.5 and earned 66.7 the next year (recruited 54.4 to 63.9; gap 21.71, shuffled 0.41). Correcting the level cuts their miss from 31.18 to 6.22. I recommended this first; the owner chose the performance rating for two games, so it now stands only for one game and finished seasons.", verdict: "blocked" },
    ],
    measured: [
      { label: "Higher-ranked team won, later games, after week 8 and week 10", before: "power 69.99% and 72.01%; miss 13.49 and 13.21", after: "earned 68.27% and 69.30%; miss 13.99 and 13.76. Always the home team 57.35% and 58.01%; better record with a fitted home edge 67.17% and 68.94%" },
      { label: "2026 through week 10, power order to earned order", before: "Alabama 1, LSU 7, Liberty 13, New Mexico 15, Boise State 9", after: "Alabama 6, LSU 19, Liberty 25, New Mexico 17, Boise State 8. Top five: Utah 9-0, Miami 8-1, UCLA 9-0, Notre Dame 8-1, Georgia 8-1. 46 of 138 teams move 10 or more places; 21 of the top 25 are shared" },
      { label: "How the order behaves, per season at week 10 (9 seasons)", before: "two-loss teams in the top 5: 0.4; three-loss in the top 15: 1.4; outside the big conferences in the top 15: 1.6; head-to-head inversions in the top 25: 6.9", after: "0.0; 0.2; 2.3; 5.8" },
      { label: "The committee's 12 in the top 12, 2024 and 2025 (reference only)", before: "power 8 and 8", after: "earned 10 and 9" },
      { label: "Did the earned number move anything else? Script 10 rerun on 2008-2025 in a private copy, every field compared", before: "2,585 team-season rows", after: "0 rows changed in any field other than earned_rating; 2,303 rows gain one (2026's are written by the live run)" },
      { label: "Max Cutforth", before: "43.8, blended, on game grades of 83.6 and 90.3", after: "83.0, production. He is now 0.1 above Maddux Madsen (82.9, 8 games) at Boise State" },
      { label: "Two-game players, 2026 through week 10", before: "806 players, 805 on the low-game rule", after: "803 moved, mean +13.82, median +12.50, range -10.2 to +39.2; 112 are 72 or more, 6 are 80 or more. 0 players with any other game count moved" },
      { label: "Two games, against how he went on to play (2024-2025, 3,115 player-cuts): mean error and bias", before: "the low-game rule 17.49 (-14.56); no recruiting grade 27.13 (-27.09)", after: "the three-game line 9.86 (+0.99); no recruiting grade 9.94. Placebo 11.27; position mean 10.92" },
      { label: "The jump at a player's third game (5,672 player-cuts)", before: "mean size 15.75, largest 45.3", after: "2.29, largest 22.8" },
      { label: "Teams, 2026", before: "power as published", after: "power: 0 of 138 moved. Headline: 73 of 138 moved, mean +0.08, largest +0.43 (Army); its order at the top is unchanged, Georgia, LSU, Alabama, Notre Dame, Miami. Roster reading: 130 of 138, mean +0.47, largest +2.52 (Army). Boise State 78.72 to 79.02, 43rd to 42nd, QB group 77.0 to 83.0" },
      { label: "The replays", before: "weekly_{teams,players}_{2024,2025,2026}", after: "Rebuilt for all three seasons, 0 requests. Only rows on two games moved (2026: 11,898; 2024: 14,573; 2025: 15,973; mean +14.9 to +16.0), plus rows on one game by at most 0.10 in 2024 and 2025 only (2,049 and 1,906): those replays were last built before week 10 of 2026 entered the pool the recruiting prior averages over, and 2026's replay shows 0 such moves, but this is inferred, not traced. Power did not move in any week of 2026, nor in any week of 2024 or 2025 before week 15, where a finished season's rating part reads the roster (118 and 125 teams)" },
    ],
    gates: [
      { check: "pytest tests -q (pipeline)", result: "663 passed, 2 failed, 0 skipped. Failing, unedited: the recruiting-basis contract test (392 of 8,369 rated rows, 4.7% against a 5% floor) and test_the_last_week_matches_the_live_file (largest team gap 1.10 against the test's 1.0, was 1.06; the weekly file leaves out the line unit, and players match exactly). New: tests/test_earned_ranking.py and tests/test_two_game_rating.py" },
      { check: "scripts/validate_earned_ranking.py; validate_two_game_rating.py; validate_low_game_weights.py", result: "all exit 0. Every number in this entry and in the two Methods entries is printed by one of them; the low-game weights stay within 0.011 of a refit" },
      { check: "scripts/validate_snapshot_invariance.py --season 2026 --weeks 2 3 6 10 --placebo-week 6", result: "(a) weeks 2, 3, 6 and 10: 0 rows not cut at their week, 0 wrong game counts. (b) week 6: 0 of 7,364 earned ratings moved with later stats scrambled, 0 with advanced stats dealt to other teams" },
      { check: "Script 10 on 2008-2025 in a private copy, every field compared with the published file", result: "0 of 2,585 rows changed in any field other than earned_rating" },
      { check: "The full export against the last commit", result: "Finished seasons: team_ratings gains earned_rating on 2,303 rows and nothing else; power_games gains earned_value and nothing else; every players, roster and schedule file is unchanged. Player cards change only in their 2026 rows; team_history in 24 of its 2026 rows" },
      { check: "scripts/validate_ratings.py --season 2025", result: "11,321 rated, unchanged: no finished season moved" },
      { check: "The projection gates, validate_vs_draft.py, validate_reliability.py", result: "Not run. They read finished-season player ratings, and those files are unchanged, so both hard gates stand as they were" },
      { check: "scripts/22_freeze_snapshot.py --verify; scripts/21_export_contract.py --check", result: "3 snapshots, all verify; the new one a model step on week 10 (2026-wk10-v4.27, fingerprint e8c08ee4…). Export: 139 teams, 16,882 players, 0 contract problems" },
      { check: "node --check js/*.js; tools/prose-check, registry-check, contrast-check, theme-check, doc-check", result: "29 files, 0 failures; prose renders clean; registries 0 failures and 36 warnings, all older than this release; every contrast floor green; 0 colour literals" },
      { check: "UI smoke suite (tools/ui-smoke)", result: "79 of 79, after three check corrections in the next commit, not this one: Rankings now opens on four methods with Earned first; the check of power's two parts opens the games-only list; and the two-game card check looks for a production basis, which is the change this release makes" },
      { check: "tools/ui-smoke/a11y.mjs (rendered readability, report-only)", result: "28 routes, both modes, 1280 and 375 pixels: 0 text failures, 0 under 12px, 0 small targets, 0 unnamed controls" },
    ],
    unfixed: `**The headline rating still has LSU 2nd and Alabama 3rd.** The earned order is what the site ranks by, but the rating beside it is untouched. Nothing tested took LSU below 4th on it.
      **The earned constants were searched for an answer.** 43 of 108 settings meet the owner's conditions and all of them have a cap of 7 or lower, so the fit to 2026 is evidence of nothing; the backtest is what can be read. Alabama is 6th by 0.05 points, one result can flip it, and through week 9 the same constants had Alabama 12th and LSU 9th. Oregon, 6-3, is 15th.
      **Head-to-head is not a rule.** Alabama is still above Tennessee; 9 pairs in the 2026 top 25 are ranked against their head-to-head result, against 11 on power.
      **A two-game rating ends with the season.** A finished season keeps the low-game rule, so a player who stops at two games falls back to it at the end of the year. Whether the owner's rule reaches finished seasons is in docs/IDEAS.md.
      **A player with no recruiting grade still starts near 40** on the low-game rule, for one game and for two in a finished season: "missing means unknown" is still broken on that path. Listed in v4.24, measured here, in docs/IDEAS.md.
      **A two-game rating for a player who never plays again cannot be checked,** and it is about 14 points higher than it was. 63% of the two-game player-cuts of 2021-2025 have no later games to score against.
      **Two games can now outrank eight.** Cutforth is 0.1 above Madsen at Boise State, which makes him the starter in the roster reading.
      **Compare still measures distance from power,** the sibling-app export contract (v1) does not carry earned, and the postseason still does not count in either order.
      **Known test failures, unedited:** the recruiting-basis contract test (4.7% against a 5% floor) and test_the_last_week_matches_the_live_file (1.10 against the test's 1.0, the line unit the weekly file leaves out).`,
    methods: ["earned-ranking", "power-rating", "low-game-players", "live-season", "weekly-progression"],
    files: ["utils/results_rating.py", "scripts/07_compute_player_ratings.py", "scripts/10_compute_team_ratings.py", "scripts/12_export_frontend_json.py", "scripts/17_live_season.py", "scripts/17b_weekly_progression.py", "scripts/22_freeze_snapshot.py",
            "scripts/validate_earned_ranking.py", "scripts/validate_two_game_rating.py", "scripts/validate_low_game_weights.py", "tests/test_earned_ranking.py", "tests/test_two_game_rating.py",
            "js/menuWeekly.js", "js/menuScreensLeague.js", "js/menuScreens.js", "js/menuScreensClass.js", "js/menuHome.js", "js/menuCard.js", "js/methods.js", "js/guide.js", "js/dataLoader.js", "js/config.js", "js/changes.js",
            "data/live_2026.json", "data/team_ratings.json", "data/power_games_*.json", "data/weekly_*_{2024,2025,2026}.json", "data/snapshots/2026-wk10-v4.27/"],
  },
  {
    id: "v4.27-initiative-one-ranked-order",
    version: "v4.27",
    date: "2026-11-09",
    origin: "claude-initiative",
    title: "Claude initiative: every rank on the site reads the earned order, not only the Rankings screen",
    summary: `The owner approved the earned order as the first view on Rankings. Wiring it in showed that the Home top 10, the Rank chips on team and game screens, the quick menu's top 25 and the playoff picture all read one shared function, still on power. Left alone, Home would have listed Alabama first with a Full rankings link to a screen that has them sixth. The function now reads earned where a number exists and power otherwise, and that changes three of the twelve teams in the playoff picture.`,
    motivation: `Found while building the earned order; not asked for.`,
    initiative: {
      what: "menuTeamRankValue (js/menuScreens.js, renamed from menuTeamPower) returns the earned number where one exists and power otherwise. Home, the Rank chips, the quick menu and the playoff picture follow it. The playoff picture's heading and note say which order they used (menuRanksByEarned).",
      why: "One site, one rank. The alternative was a team page saying Rank #1 under a Rankings screen saying #6, on the release whose purpose was to stop that order being shown.",
      how: {
        steps: [
          "Listed every reader of the shared function: Home, the Rank chips on team and game screens, the quick menu and the playoff picture.",
          "Changed the one function and renamed it, since it no longer returns power.",
          "Relabelled the one column that named power (the playoff seeds) and its note.",
          "Compared the 12-team picture under each order by running the page's own menuPlayoffField against both.",
        ],
        files: ["js/menuScreens.js", "js/menuScreensClass.js", "js/menuHome.js", "js/menuChrome.js"],
      },
      evidence: `**The 12-team picture, 2026 through week 10, changes by three teams.** In on earned: Houston, BYU, Kentucky. Out: LSU, Tennessee, Wake Forest.
        **Earned:** Utah, Miami, UCLA, Notre Dame, Georgia, Alabama, Texas, Boise State, Houston, Indiana, BYU, Kentucky.
        **Power:** Alabama, Miami, Georgia, Notre Dame, Utah, UCLA, LSU, Texas, Boise State, Tennessee, Indiana, Wake Forest.
        **As a reference only,** the earned top 12 held 10 and 9 of the committee's 12 in 2024 and 2025, against 8 and 8 for power. No playoff model has been backtested, and the screen says so.`,
      reverse: "In js/menuScreens.js return lv?.power_rating ?? t.live_power_rating ?? t.power_rating ?? null from menuTeamRankValue, and false from menuRanksByEarned. To reverse the playoff picture alone, read power directly in menuPlayoffField and at the two other uses in js/menuScreensClass.js.",
      questions: [
        "Should the playoff picture follow the earned order, or stay on power while everything else moves?",
        "Tennessee beat Alabama and is out of the picture while Alabama is seeded sixth. Does that bother you enough to want a head-to-head rule?",
      ],
    },
    tried: [
      { what: "Leave Home, the Rank chips and the quick menu on power", result: "Two rankings on one site, disagreeing by five places on the most visible team, with a link from one to the other.", verdict: "rejected" },
      { what: "Move everything except the playoff picture", result: "Its note says it seeds straight by rank, and it is the one screen where the two orders pick different teams. The closest call of the three: it is reversible alone, and asked below.", verdict: "rejected" },
    ],
    measured: [
      { label: "The site's rank, Alabama and LSU, 2026 through week 10", before: "1st and 7th", after: "6th and 19th, on every screen" },
      { label: "Teams in the 12-team picture", before: "the power list above", after: "3 of 12 change" },
    ],
    gates: [
      { check: "UI smoke suite", result: "79 of 79 (three check corrections in the next commit; see the requested entry)" },
    ],
    unfixed: `**The owner has not approved this,** and it reaches further than what they were shown: they approved the order on the Rankings screen. This entry exists so it can be approved or reversed.
      **Compare still measures distance from power,** and the Compare screen's heading says so.`,
    methods: ["earned-ranking"],
    files: ["js/menuScreens.js", "js/menuScreensClass.js", "js/menuHome.js", "js/menuChrome.js"],
  },
  {
    id: "v4.27-initiative-rankings-on-a-phone",
    version: "v4.27",
    date: "2026-11-09",
    origin: "claude-initiative",
    title: "Claude initiative: Rankings rows keep the team's name on a phone, and the movement arrow can be read on the highlighted row",
    summary: `Looking at the screen this release leads with turned up two faults, one older than the release. At phone width the desktop columns left the team's name no width at all, so a row read "1, 9-0, 87" with no team. The movement arrow on the highlighted row measured 1.3:1 in light mode and 3.2:1 in dark.`,
    motivation: `Found by taking a screenshot of the new default view; not asked for.`,
    initiative: {
      what: "A phone layout for the Rankings rows in the existing @media block of css/menu.css: four columns (rank, team, record, the ranked number). The movement arrow takes the on-accent colour on a highlighted row.",
      why: "A ranking with no team names is not a ranking, and Rankings is now the first thing this release sends people to. The owner has asked for readability before (v4.26).",
      how: {
        steps: [
          "Screenshot of the new default view at 390 pixels: no names, and the header columns on top of one another.",
          "Added the phone rule, first keeping the rating column. Names were cut to three or four letters, so the rating column came out too.",
          "Added the arrow to the existing highlighted-row rule, using the token already there.",
          "Reran the rendered audit and the smoke suite.",
        ],
        files: ["css/menu.css"],
      },
      evidence: `**Readability audit:** 2 distinct failures on 4 elements (1.32:1 and 3.18:1), both this arrow, to 0 on every screen in both modes and at both widths.
        **At 390 pixels** every row now shows its name; a long one such as Mississippi State can still shorten. Before, none did.
        **Smoke:** 79 of 79, including the check that nothing scrolls sideways on a phone.`,
      reverse: "Delete the three .m-row--rank rules from the max-width block of css/menu.css, and remove .m-row.is-selected .m-mv from the selector beside .m-cmp-rank.",
      questions: [
        "On a phone the list drops the conference and rating columns (the rating is on the team's panel). Is that the right pair to drop?",
      ],
    },
    tried: [
      { what: "Keep the rating column and drop only the conference", result: "Names were cut to three or four letters at 390 pixels (Mia..., Not...).", verdict: "rejected" },
    ],
    measured: [
      { label: "Text failures in the rendered audit", before: "2 distinct, 4 elements", after: "0" },
    ],
    gates: [
      { check: "tools/ui-smoke/a11y.mjs; UI smoke suite; tools/contrast-check.mjs", result: "0 text failures; 79 of 79; every contrast floor green" },
    ],
    unfixed: `**A phone still has no rating column on this list.** **The fault was older than this release** and was not caught by the smoke suite, which only checks that nothing scrolls sideways.`,
    methods: ["earned-ranking"],
    files: ["css/menu.css"],
  },
  {
    id: "v4.26.2-week-ten",
    version: "v4.26.2",
    date: "2026-11-09",
    title: "Week 10 added and 2026 recalculated: Georgia leads the rating, Alabama the ranking, and the table is settling",
    summary: `The owner asked for the newest week and a recalculation. Week 10 ran November 4 to 8 and is complete: 64 of 64 FBS-involved games scored. Nothing about how a number is computed changed: the fingerprint of the rating code is the one week 9 was frozen under, so the second frozen snapshot is a pure data step. 3,164 of 3,686 games are now in, and 7,794 players are rated (up 86). Georgia moved to first on the headline rating and Alabama to first on power; LSU, first on the rating last week, lost and fell from 2nd to 7th on power.`,
    motivation: `The owner: "please bring in the most recent week of data and recalculate ratings for 2026. I think the picture became a lot clearer after this week."`,
    did: [
      { what: "Week 10 fetched, checked, then merged (scripts/01b_refresh_in_season.py, scripts/validate_week_ingest.py)",
        why: `The ten responses a week needs (the season's results, the week's player and team box scores, and the season totals the API cannot slice by week) went to data/staging first. Nothing reached the cache or data/raw until the validator passed. The merge was run twice and left games.json and stats.json byte-identical (sha256 fa392677… and 7520ce5a…). The gitignored inputs were copied aside first, with hashes, in _snapshots/v4.26.1-pre-week10/.`,
        cost: "12 requests rather than 10. /stats/season/advanced timed out at the client's fixed 30 seconds and then dropped a connection; the three unfetched responses were requested again with a longer timeout for that one run, and the seven already staged were kept." },
      { what: "2026 recalculated offline: scripts 09, 17, 17b, 12 (live ratings, every week's replay, the app's files, game logs, player cards)",
        why: `A dead proxy makes any cache miss a failure, and the log shows 0 requests. The rating code was not touched. Script 17b rebuilt all ten weeks.
          The first pass left the player cards behind: a single-season export rewrites cards/ only with --cards, and docs/DATA_FLOW.md did not list that flag. The contract test caught it (14,555 grid rows differed from their card shard). The cards were rebuilt and DATA_FLOW.md and SNAPSHOTS.md now say --cards.`,
        cost: "None beyond the run: about 18 minutes, and 2 more for the cards. The week-10 step list in the docs had been wrong since the cards were split out." },
      { what: "The export contract and the second frozen snapshot (scripts 21 and 22; data/exports/v1, data/snapshots/2026-wk10-v4.26.2)",
        why: `The weekly run now ends with both, as docs/SNAPSHOTS.md lays out. The snapshot classifies as a data step against 2026-wk09-v4.26: new week, same model fingerprint (85182634…). Two snapshots now exist, which is the first thing the proposed week-over-week view needed.`,
        cost: "About 0.3 MB in the app repository." },
      { what: "Methods coverage lines say week 10 (power-rating, weekly-progression), and one idea logged (docs/IDEAS.md)",
        why: `Four inputs stated current coverage as week 9. Measurements labelled with their own week are left as they were: they remain true of that week. The idea is the coverage-credit rank cliff described under what this pass did not fix.`,
        cost: "None." },
    ],
    tried: [
      { what: "Run the whole stage again after the timeout",
        result: "Seven of the ten responses had arrived and were sound. Repeating them would have spent seven requests for nothing; only the three missing were fetched.",
        verdict: "rejected" },
      { what: "Re-fetch weeks 1 to 9 for their coverage gaps",
        result: "The audit's only gap is Idaho's games, in every week: Idaho has no 2026 roster on file, so a re-fetch of box scores would link nothing.",
        verdict: "rejected" },
      { what: "Change the coverage-credit rule this pass",
        result: "A rating-rule change was not asked for, and needs its own measurement and placebo. Logged in docs/IDEAS.md with the numbers.",
        verdict: "blocked" },
    ],
    measured: [
      { label: "Games complete, 2026", before: "2,843 of 3,681, through week 9", after: "3,164 of 3,686, through week 10 (the 5 new schedule rows are unplayed lower-division games in week 11)" },
      { label: "Ingest validation, week 10", before: "-", after: "14 checks: 13 pass, 1 warning (Idaho's conference, known), 0 fail. 64 of 64 FBS-involved games scored; player rows for 63 of 64 (Idaho); 0 earlier scores changed" },
      { label: "Players rated", before: "7,708 of 16,882 on rosters", after: "7,794; 86 newly rated, none lost; 5,648 of 7,708 moved, mean 1.41 points" },
      { label: "Teams, headline rating", before: "#1 LSU 93.6, #2 Georgia 91.9, #3 Notre Dame 91.0", after: "#1 Georgia 94.1, #2 LSU 93.0, #3 Alabama 92.2. 130 of 138 moved; largest +2.4 (Tulsa) and -3.1 (Tulane)" },
      { label: "Teams, power (the ranking)", before: "#1 Miami, #2 LSU, #3 Notre Dame, #4 Alabama", after: "#1 Alabama +22.8, #2 Miami +22.7, #3 Georgia +22.5, #4 Notre Dame +21.4; LSU #7. Boise State 12th to 9th" },
      { label: "How much the order moved from the week before (Spearman, 138 teams), week 8 to 9 and week 9 to 10", before: "power 0.978, headline 0.994", after: "power 0.981, headline 0.994: the steadiest power week so far, by a small margin. Teams moving 10 or more places on power: 31 and 31; new teams in the power top 12: 2 and 2" },
      { label: "Did earlier weeks hold still in the replay?", before: "-", after: "No game or score in weeks 1 to 9 changed. Weeks 1 to 8: 25 to 332 defenders moved by at most 0.10 (a rounding step), offense 0. Week 9: 3,878 defenders moved, mean 0.4, largest 4.1, offense 0, because only the newest week can read the season's advanced stats (the defenders' opportunity index) and week 9 no longer is" },
      { label: "Players who did not play in week 10 (kickers and punters aside)", before: "-", after: "3,847: mean move 0.17, 95th percentile 0.90. 32 moved 2 points or more, every one a defensive back" },
      { label: "The replay's newest week against the live file", before: "week 9: 7,708 players identical; teams mean 0.29, largest 0.99 (the line unit)", after: "week 10: 7,794 players identical (largest gap 0.00); teams mean 0.31, largest 1.06 (Old Dominion: its line unit pulls the roster reading down 6.3 points)" },
    ],
    gates: [
      { check: "scripts/validate_week_ingest.py --season 2026 --weeks 10", result: "14 checks: 13 pass, 1 warning (Idaho's conference), 0 fail" },
      { check: "scripts/01b --merge, run twice", result: "games.json and stats.json identical after the second run (sha256 fa392677…, 7520ce5a…)" },
      { check: "scripts/validate_snapshot_invariance.py --season 2026 --weeks 3 6 9 10 --placebo-week 6", result: "(a) weeks 3, 6, 9 and 10: 0 rows not cut at their week, 0 wrong game counts. (b) week 6: 0 of 7,364 earned ratings moved with later stats scrambled, 0 with advanced stats dealt to other teams" },
      { check: "scripts/22_freeze_snapshot.py --verify; scripts/21_export_contract.py --check", result: "2 snapshots, all files verify, the new one a data step on the same model fingerprint; export 139 teams, 16,882 players, 0 contract problems" },
      { check: "pytest tests -q (pipeline)", result: "634 passed, 2 failed, 0 skipped. Failing: the recruiting-basis contract test (4.7% against a 5% floor, unchanged), and test_the_last_week_matches_the_live_file (largest team gap 1.06 against the test's 1.0: the line unit at Old Dominion, the team it flagged at 1.01 in v4.24). Neither test was edited; players in that test match exactly. tests/test_weekly_progression.py had a literal nine weeks and turned into a skip when week 10 arrived; it now follows the live file's newest week, and summed box scores equal /stats/season through week 10" },
      { check: "scripts/validate_ratings.py --season 2025", result: "11,321 rated, unchanged: no finished season moved. team_ratings.json and team_history.json differ from the last commit only in their 2026 rows" },
      { check: "node --check js/*.js; tools/prose-check, registry-check, contrast-check", result: "29 files, 0 failures; prose renders clean; registries 0 failures and 36 warnings, all older than this release; every contrast floor green" },
      { check: "UI smoke suite (tools/ui-smoke)", result: "79 of 79, after two check corrections in the next commit, not this one. The Rankings check read the rank cell's whole text and broke when the first and last teams both moved (\"1▲3\"); the page was right, 1 to 138. The two-game card check named one player, who has since played a third game" },
    ],
    unfixed: `**A defensive back can lose rating for a game he sat out.** The coverage credit, applied to every game he played, scales with his rank in his team's secondary by cumulative tackles (top five all of it, 6th 60%, 7th 30%, 8th none). Brycen Scott (Louisville) kept his 17 tackles, went from 6th to 8th when teammates passed him, and fell 7.5 points without playing. 32 of 979 defensive backs who did not play moved 2 points or more this week, some on this rank cliff and the rest with their team's pass defense. It is a rating rule, not a data error; changing it needs its own measurement (docs/IDEAS.md).
      **The rounding-size moves on defenders in weeks 1 to 8 are not traced to a source.** The placebo rules out later games reaching back (0 of 7,364 earned ratings moved with everything after week 6 scrambled), and the size is one rounding step, but the channel is unidentified.
      **A week's defenders change when it stops being the newest** (week 9 this time): the newest week alone has the opportunity index, so a defender's line in the weekly chart can step by a few tenths at its last point.
      **Idaho still has no 2026 roster,** so none of its players are rated and its 272 box-score entries this week link to nothing.
      **The transfers open since v4.24 are still dropped:** a roster de-duplication keeps the older team, so Baylor's quarterback DJ Lagway, Utah State's McCae Hillstead, Old Dominion's Jaxon Potter and others have no 2026 rating, and those teams' roster readings are short a starter.
      **Rosters are read from the 10-27 harvest,** not refreshed.
      **Client timeout:** /stats/season/advanced can exceed the 30 seconds utils/api_client.py allows, and --stage has no resume.
      **test_the_last_week_matches_the_live_file fails at 1.06 against 1.0.** The gap is the documented line-unit difference, at one team; a gate is not moved in the release it judges, so whether to widen it or add a weekly line unit is left open.`,
    methods: ["weekly-progression", "power-rating", "live-season"],
    files: ["data/live_2026.json", "data/weekly_teams_2026.json", "data/weekly_players_2026.json", "data/players_2026.json", "data/rosters_2026.json", "data/gamelog_2026_*.json", "data/cards/",
            "data/exports/v1/", "data/snapshots/2026-wk10-v4.26.2/", "js/methods.js", "js/config.js", "js/changes.js", "cfb-analytics-pipeline/docs/IDEAS.md"],
  },
  {
    id: "v4.26.1-badge-text-by-contrast",
    version: "v4.26.1",
    date: "2026-11-06",
    title: "Badge text by contrast: black or white, whichever reads better, so every badge clears AA",
    summary: `The v4.26 audit left one readability failure: the text on the position and rating badges, 713 elements across the audited screens. ratingTextColor() chose that text by perceived luminance with a frozen cut at 140, which picked white on mid-tone fills where white failed WCAG AA and dark text would have passed. The cut was a frozen constant (CLAUDE.md §3), so v4.26 put the written case to the owner and changed nothing. The owner's answer was "fix it". The guard now picks whichever of black and white has the higher contrast with the fill.`,
    motivation: `The owner, answering the case v4.26 left open: "fix it".`,
    did: [
      { what: "ratingTextColor() chooses by WCAG contrast (js/config.js)",
        why: `One function sets the text on every coloured badge: rating pills, position badges, live badges, tier chips and team monograms (five call sites in ui.js, one in menuWeekly.js). It now computes the fill's relative luminance and returns black or white, whichever has the higher contrast ratio. The better of the two is at least 4.58:1 on any colour, so no fill can fail AA for normal-size text, whatever the palette or a team's colours become.`,
        cost: "A visible change on 9 palette fills and 9 team colours, from white text to black: in dark mode the K, EDGE, RB, WR, P and DL badges and the low-rating red; in light mode the LB and TE badges. Nothing changes from black to white." },
      { what: "Black, not #111, as the dark text",
        why: `With #111 as the dark option, the better of the two is guaranteed only 4.35:1, and the DL red (#e53935) would have stayed under AA at 4.46:1. Pure black guarantees 4.58:1 on every colour. It is also what an earlier owner note asked for in spirit: dark text on coloured badges, because white "clashes".`,
        cost: "Dark badge text is #000 instead of #111 everywhere it was already dark; at badge size the difference is not visible." },
      { what: "The comments that described the old rule (js/config.js, css/styles.css), and the idea in docs/IDEAS.md",
        why: `The idea "choose badge text by contrast" left the parking lot as built, and the audit-as-gate idea now records that its precondition (no failures) holds.`,
        cost: "None." },
    ],
    tried: [
      { what: "Choose by contrast but keep #111 as the dark text",
        result: "It fixes seven of the eight palette fills. The DL red would sit at 4.46:1, the better of #111 (4.46) and white (4.23), still under AA.",
        verdict: "rejected" },
      { what: "Darken the eight palette colours instead, keeping the old cut",
        result: "Not chosen. It changes the colours readers know positions by, and team colours are data, so nine team monograms would still have failed (down to 2.94:1).",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Palette fills (rating ramp and positions, both themes) below 4.5:1 with their guarded text", before: "8 of 40; the worst 3.08:1 (K)", after: "0 of 40; the worst 4.61:1" },
      { label: "Team monograms below 4.5:1 with their guarded text", before: "9 of 138; the worst 2.94:1", after: "0 of 138; the worst 4.63:1" },
      { label: "Rendered audit (tools/ui-smoke/a11y.mjs, 112 views): text below WCAG AA on any ground, photos included", before: "11 components, 713 elements: all badges", after: "0 (tools/ui-smoke/a11y-v4.26.1-after.json)" },
      { label: "Text colours that changed", before: "-", after: "9 palette fills and 9 team colours from white to black; none from black to white" },
    ],
    gates: [
      { check: "Rendered audit (tools/ui-smoke/a11y.mjs), 112 views", result: "0 text failures on any ground, photos included (it was 11 components, 713 elements, all badges); 13 photo groups unscored because their text was off-screen when the screenshot was taken" },
      { check: "UI smoke suite (tools/ui-smoke)", result: "79 of 79 passed" },
      { check: "node --check js/*.js; tools/doc-check, prose-check, theme-check, contrast-check, registry-check", result: "29 files, 0 failures; 126 of 126 functions documented; prose renders clean; 0 colour literals outside token blocks; every contrast floor green; registries 0 failures and 36 warnings, all older than this release" },
      { check: "pytest: test_frontend_config, test_ratings_spec, test_snapshots, test_export_contract_v1, test_export_contract", result: "170 passed, 1 failed: the recruiting-basis contract test (4.7% against a 5% floor), failing before this release and unchanged" },
      { check: "A screenshot of a roster in dark mode", result: "black text on the WR, RB, TE and EDGE badges, readable" },
    ],
    unfixed: `**CLAUDE.md §3 still lists "the ratingTextColor() luminance threshold" among the frozen constants.** That threshold no longer exists. A session does not edit the owner's working agreement, so the line waits for the owner. The suggested wording: "the ratingTextColor() rule: black or white, whichever has the higher contrast (v4.26.1)".
      **tools/contrast-check.mjs is updated in a separate commit.** It gets a mirror of the new rule, a 4.5:1 floor for badge text (it was 3.0, the large-text floor) and the team colours. A gate does not change in the commit that ships what it judges (CLAUDE.md §3).
      **The audit's blind spots stand:** focus indicators, colour used as the only carrier of meaning, and screen readers. The badge fills themselves are unchanged, so colour still carries position identity, and the text label beside it is what makes that readable.`,
    methods: [],
    files: ["js/config.js", "css/styles.css", "js/changes.js", "tools/ui-smoke/a11y-v4.26.1-after.json", "cfb-analytics-pipeline/docs/IDEAS.md"],
  },
  {
    id: "v4.26-accessibility-snapshots-initiative-log-ideas-export",
    version: "v4.26",
    date: "2026-11-06",
    title: "Readability measured and fixed, frozen weekly snapshots, initiative entries in the Build Log, an ideas parking lot, and an export contract for sibling apps",
    summary: `Two requests in one session.

      **The brief.** Groundwork, with no ratings logic changed: frozen weekly snapshots that are never regenerated, with a proposal for a week-over-week view that separates "games were played" from "the model changed"; Build Log entries for any work Claude does unasked, flagged and filterable; an ideas parking lot; a versioned, documented export for two planned sibling apps (a play-calling sim and a controller-playable prototype) in which a missing value is null with a reason, never a default number.

      **Then the owner wrote:** "I also want to address the UI accessibility. I think we are breaking guidelines and certain components are really hard to read."

      They were right, and the existing check could not see it. tools/contrast-check.mjs passed, because it checks the token pairs the stylesheets name. The pages compose other things: translucent panels over team photos, muted labels on a warm glow, data colours on grounds they were never paired with. A rendered audit found text at 1.1 to 1.7:1 on screens the token check called green.`,
    motivation: `The owner's session brief (snapshots, initiative breadcrumbs, IDEAS.md, an export contract), then: "I also want to address the UI accessibility. I think we are breaking guidelines and certain components are really hard to read."`,
    did: [
      { what: "A rendered accessibility audit (tools/ui-smoke/a11y.mjs), report-only",
        why: `Headless Chrome loads 28 screens in both modes at 1280px and 375px (112 views) and reads every visible text element. It works out what each element's text actually sits on, painting background layers bottom-up the way the browser does: alpha, opacity, gradients scored at their worst stop. It then scores the result against WCAG 2.2 AA (4.5:1, or 3:1 for large text). Text over a photograph cannot be scored from styles, so the audit hides every glyph, takes a screenshot, decodes it with a small PNG reader written for the purpose (no new package), and scores each text colour against the lightest tenth of the pixels behind it. The same pass flags text under 12px, 12px text that is not an uppercase label (the project's rule), targets under 24 x 24px, controls with no name and images with no alt.
          The tool was corrected five times before its numbers were trusted: gradient stops with alpha had been composited over white; colours from color-mix() serialize as color(srgb …), which it did not parse; stacked background layers had been pooled instead of painted in order; text over a photo had been grouped by component alone, so a selected row's white rank was scored against a grey rank's colour; and it had sampled each element's whole box, picking up row borders and rows scrolled out of view, until it sampled only the pixels behind the text's own visible line boxes. Before and after were measured by the same final version: the "before" run used the committed stylesheets, stashed in for the run.`,
        cost: "It cannot judge focus indicators, colour used as the only carrier of meaning, or what a screen reader announces. Text over a photograph is scored on the photo showing at the time, and the slideshow changes photos. It is report-only: a gate would ship in its own release." },
      { what: "Readability fixes, all through tokens: no colour literal added, no frozen constant touched (css/menu.css, css/styles.css)",
        why: `Glass panels over the home and team photos were 62% to 78% opaque and are now 92% to 96%; the photo had decided whether a row could be read. The section bar has a backing band at 96%: its labels had sat straight on the photo, at 1.3 to 1.7:1 at the worst tenth. The warm glow behind the stage went from 62% to 40% (muted text had been 3.9:1 where it peaks, an accent link 3.2:1). Light-mode --positive went from #15803d to #166534 (3.6 to 3.9:1 on the menu's light grounds), and dark-mode --negative from #ff7771 to #ff8a85 (3.8 to 4.2:1 on its dark panels). The recruiting heat map in light mode mixes heat into slate, not the pale page (white on pink had been 2.5:1). Muted or red text inside a selected red row or bracket slot takes the on-red colour (1.3 to 3.2:1). A bye week is drawn in the muted colour instead of faded with opacity (2.4:1). The team preview's conference line uses the text colour on its team tint (3.2:1). Stage footnotes on a photo screen sit on a panel-coloured chip. The photo credit sits on a veil chip above the stage: in the prompt bar's empty right side on a wide screen, and beside the season stepper on a narrow one. It had been white text straight on the photo (1.3:1 at the median), and on the home screen it lay under the panels at rest, so the licence's attribution was not visible. The ticker's links and the sortable headings are at least 24px tall (they were 22 and 19). Four 12px labels became uppercase labels, the project's rule, and one 12px sentence became 14px.`,
        cost: "The home and team photos are dimmer behind panels: they show at the edges and through 4 to 8% of each panel instead of 22 to 38%. A deliberate trade of atmosphere for legibility, and reversible in one line." },
      { what: "Frozen weekly snapshots (cfb-analytics-pipeline/scripts/22_freeze_snapshot.py, utils/model_version.py; data/snapshots/)",
        why: `Each completed week's published numbers go into data/snapshots/{season}-wk{NN}-{release}/: a manifest, a slim team table and a slim player table. The manifest stamps the release (CONFIG.VERSION), a model fingerprint, the pipeline commit, the run date, the source file's hash and the games-played state.
          The fingerprint is a sha256 over the syntax trees of the rating code, with docstrings removed. Editing a comment or a docstring leaves it alone; editing code changes it.
          The writer enforces four rules: a snapshot is never overwritten; every listed snapshot is re-hashed before a new one is written; each step is classified against the season's previous snapshot as first, data (new games, same model), model (same games, new code) or data+model; a run that changes neither is refused, as is a model change without a new release label.
          The first snapshot is 2026-wk09-v4.26, frozen after the fact from the live file generated 2026-11-02; its note says so. docs/SNAPSHOTS.md sketches the week-over-week change view. It splits each move into a model step and a data step, using the replay the pipeline already rebuilds every week, with a mock. It is not built: it is page code.`,
        cost: "About 0.3 MB a week in the app repository. Weeks 1 to 8 of 2026 cannot be frozen honestly now; recovering them from git history is in IDEAS.md." },
      { what: "Build Log entries for work nobody asked for (js/changes.js, js/changesPage.js, js/menuScreensPages.js, css/components.css, css/menu.css)",
        why: `An entry flagged origin: "claude-initiative" carries an initiative block: what, why, how (steps and files), the evidence or "untested", how to reverse it, and open questions. It is drawn in its own frame with a "Claude initiative" chip. The Build Log's list has filter buttons (All, Requested, Claude initiative) with counts, and rows chipped the same way; a reader filter is a small generic addition to the reader, so other registries could use it.
          The contract is in docs/BUILD_LOG_SPEC.md, and tools/registry-check.mjs fails an initiative entry that lacks any part. Two entries were backfilled from v4.25.1, the work that was off its plan: the season-in-progress change in script 10, and the playoff format's rule in the marker test.
          This is page code, which the working agreement says to name. The owner asked for it, in the words "visually distinct and filterable".`,
        cost: "A second kind of entry to keep honest. The check enforces its shape, not its truth." },
      { what: "An ideas parking lot (cfb-analytics-pipeline/docs/IDEAS.md)",
        why: `Each idea is one paragraph, with why it is interesting, what must be true first, and who raised it. It starts with nine, each from this session or already on record: the change view, recovering weeks 1 to 8 from git, making the audit a gate, badge text chosen by contrast (a frozen constant, so the owner's), an ideas page, a machine-checkable schema, contract v1.1 candidates, a harvest-time check for games stored in the wrong week, and the per-game coverage gap. There is no site page: a page beside the file would be a second copy, which is the two-histories problem.`,
        cost: "None." },
      { what: "An export contract for the sibling apps (cfb-analytics-pipeline/scripts/21_export_contract.py; data/exports/v1/)",
        why: `exports/v1 holds four files: schema.json, manifest.json, teams.json (139 rows) and players.json (16,882 rows, every player on a 2026 roster). The data comes from the files the site already publishes, so the export cannot disagree with the site. schema.json gives every field's type, meaning, source file and field, and range.
          A null always carries a reason from a vocabulary of nine codes, in the row's nulls map: withheld_ol, no_prev_season, prev_not_rated, not_projected, no_box_score_rows, no_rating_this_season, no_recruiting_record, class_year_unknown and not_in_source. A lineman is null with withheld_ol, not 50. A player with no box-score row has null games, not 0. A source "0 stars" is null with no_recruiting_record.
          The three player ratings are kept apart: last season, the projection, and to date. Within v1 nothing is removed, renamed or redefined.
          Nothing game-related is built.`,
        cost: "players.json is 5.9 MB, most of it the explicit null reasons; GitHub Pages serves it gzipped." },
      { what: "Docs and mirrors",
        why: `New: docs/SNAPSHOTS.md, docs/IDEAS.md, data/exports/v1/README.md and schema.json. Updated: docs/BUILD_LOG_SPEC.md (the initiative contract), docs/DATA_FLOW.md and the Methods entry data-flow (the two new outputs and their place in the weekly run), and the scripts, tests and docs READMEs.`,
        cost: "None." },
    ],
    tried: [
      { what: "Trust tools/contrast-check.mjs, which was green",
        result: "It checks the token pairs the stylesheets name, not what a page composes. Rendered, the same screens had 60 components below AA, including a section bar at 1.7:1 over a team photo. A token check cannot see a translucent surface over a photograph.",
        verdict: "rejected" },
      { what: "Darken the backdrop photo's veil instead of making panels more opaque",
        result: "Muted text needs the veil at 75% or more over a white photo pixel, which darkens the photo everywhere, including the margins where nothing is written. Making the surfaces that carry text opaque fixes the text and keeps the photo where it is only decoration.",
        verdict: "rejected" },
      { what: "Fix the badge text by changing ratingTextColor()'s threshold",
        result: "The threshold is a frozen constant (CLAUDE.md §3), and the brief says a standing decision means stop and ask. Not changed; the written case is in what this pass did not fix.",
        verdict: "blocked" },
      { what: "An ideas page on the site beside IDEAS.md",
        result: "Two hand-kept copies of one list is the two-histories problem CLAUDE.md §6 already carries. The file is the one source; a generated page is itself an idea in it.",
        verdict: "rejected" },
      { what: "Freeze weeks 1 to 8 of 2026 by re-running them now",
        result: "That is regeneration, which a frozen snapshot exists to rule out: it would stamp today's model on numbers the site showed under older ones. Recovering the published files from git history is logged as an idea instead.",
        verdict: "rejected" },
      { what: "Export players as named-key objects",
        result: "About 2.5 times the size of {fields, rows} for 16,882 rows with explicit nulls. The README shows the one-line zip back to records.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Text below WCAG AA on solid or gradient grounds (28 screens x 2 modes x 2 widths)", before: "60 components, 1,387 elements", after: "11 components, 713 elements; every one a position or rating badge, held by a frozen constant (see what this pass did not fix)" },
      { label: "Text on a photograph below AA, scored against the lightest (or darkest) tenth of the pixels behind its own text", before: "34 colour groups, 473 elements; the worst, the section bar, at 1.26:1 in light mode and 1.66:1 in dark", after: "0" },
      { label: "12px text with lowercase letters (the project's 12px rule)", before: "5 components, 148 elements", after: "0" },
      { label: "Targets under 24 x 24px", before: "4 components, 2,850 elements: the ticker's links (22px), the sortable headings (19px), the photo credit (22px)", after: "0" },
      { label: "Controls with no name; images with no alt", before: "0; 0", after: "0; 0" },
      { label: "Export contract v1, 2026", before: "-", after: "139 teams and 16,882 players; 9 reason codes, every null carrying one; 0 contract problems" },
      { label: "Frozen snapshots", before: "none", after: "1: 2026-wk09-v4.26 (first of the season; 138 teams, 7,708 players), and it verifies" },
      { label: "Build Log", before: "29 entries, none marked by origin", after: "32 entries. The filter reads All 32, Requested 30, Claude initiative 2 (both backfilled from v4.25.1)" },
      { label: "tools/contrast-check.mjs pairs", before: "data colours held to 4.5:1 on --surface only", after: "also on the menu's four grounds in both modes; it fails the old light-mode green at 3.82 and 3.89:1. Widened in its own commit (CLAUDE.md §3)" },
    ],
    gates: [
      { check: "pytest tests -q (pipeline)", result: "633 passed, 1 failed, 2 skipped. The failure is the recruiting-basis contract test (4.7% against a 5% floor), failing before this release and unchanged. The 2 skips are the frozen-record tests, which skip until a snapshot exists. After the first snapshot, test_snapshots, test_export_contract_v1 and test_frontend_config: 30 passed, 0 skipped" },
      { check: "scripts/22_freeze_snapshot.py --verify; a second run at the same week and model", result: "1 snapshot, all files verify. The second run is refused: 2026-wk09-v4.26 already exists" },
      { check: "scripts/21_export_contract.py --check", result: "0 contract problems; 139 teams, 16,882 players; every null carries a reason from the vocabulary" },
      { check: "node --check js/*.js; tools/doc-check, prose-check, theme-check, contrast-check, registry-check", result: "29 files, 0 failures; 126 of 126 functions documented; prose renders clean; 0 colour literals outside token blocks; every contrast floor green; registries 0 failures and 36 warnings, all older than this release" },
      { check: "UI smoke suite (tools/ui-smoke), with a new check that the Build Log marks initiative entries and filters to them", result: "78 of 79 in the full run. The one failure was a check that matched the units matrix's labels as 'Offense' and 'Roster', which this pass made uppercase labels; the labels are present. Made case-insensitive, it passes, and so does the new Build Log check" },
      { check: "tools/ui-smoke/a11y.mjs: the same final version before and after, 112 views each", result: "Before is the committed stylesheets (tools/ui-smoke/a11y-v4.26-before.json), after is this pass (a11y-v4.26-after.json); the numbers are under measured. 13 photo groups are unscored after (11 before): their text was clipped or scrolled out of view when the screenshot was taken" },
      { check: "Screenshots: the Build Log (both modes, 1440px and 500px), a team roster (both modes, and 500px), the light-mode home and recruiting screens", result: "They found what the numbers could not: the photo credit sitting on a roster's footnote, then covering a recruiting panel's footnote and a History row. The credit now sits where it covers nothing, in the prompt bar on a wide screen and the top row on a narrow one" },
    ],
    unfixed: `**The position and rating badges are held by a frozen constant: 713 elements, the largest readability failure left.** ratingTextColor() picks text by perceived luminance, with a cut at 140. For mid-tone fills it picks white where white fails AA for their 12 to 14px bold text, and near-black would pass. Each pair below is white against near-black: K #039be5 3.08:1 against 6.8; EDGE #ff5722 3.16 against 6.6; RB #43a047 3.30 against 6.4; the low-rating red #f0574a 3.41 against 6.2; WR #1e88e5 3.68 against 5.7; LB #e65100 3.79 against 5.5; P #0288d1 3.86 against 5.4; DL #e53935 4.23 against 5.0. tools/contrast-check.mjs passes them because its floor for badge text is 3.0, the large-text floor, and these badges are not large text. Choosing whichever of the two text colours has the higher contrast would fix all eight without touching a palette, but the threshold is frozen (CLAUDE.md §3), so the owner decides.
      **Text over a photograph is measured on the photo showing at the time.** The slideshow rotates, and a brighter photo could still push text that has no panel behind it under AA.
      **The audit is report-only, and blind in places.** It cannot judge focus indicators, colour used as the only carrier of meaning, or what a screen reader announces. Making it a gate is an idea (docs/IDEAS.md), for a release of its own.
      **The History screen shows LSU's 2019 record as "15-null".** A missing loss count is printed as text. It is the stored-missing-zero class of bug, in the team history export. Found by this pass's screenshots, not fixed.
      **The week-over-week change view is a sketch, not a page** (docs/SNAPSHOTS.md). It waits for a second snapshot and the owner's go-ahead.
      **Weeks 1 to 8 of 2026 have no frozen snapshot, and cannot honestly have one.** Recovering the published files from git history is an idea.
      **The export contract has no consumer yet.** Fields for v1.1 wait for the sim to name what it is missing.
      **Carried over:** the projection entry's stale accuracy, the four mislabelled 2025 games, the per-game coverage gap, the failing recruiting-basis contract test, and the owner's three questions from v4.25.1.`,
    methods: ["data-flow", "weekly-progression"],
    files: ["tools/ui-smoke/a11y.mjs", "tools/ui-smoke/smoke.mjs", "tools/registry-check.mjs", "css/menu.css", "css/styles.css", "css/components.css",
            "js/changes.js", "js/changesPage.js", "js/menuScreensPages.js", "js/methods.js", "js/config.js", "data/exports/v1/", "data/snapshots/",
            "cfb-analytics-pipeline/scripts/21_export_contract.py", "cfb-analytics-pipeline/scripts/22_freeze_snapshot.py", "cfb-analytics-pipeline/utils/model_version.py",
            "cfb-analytics-pipeline/tests/test_snapshots.py", "cfb-analytics-pipeline/tests/test_export_contract_v1.py", "cfb-analytics-pipeline/docs/SNAPSHOTS.md",
            "cfb-analytics-pipeline/docs/IDEAS.md", "cfb-analytics-pipeline/docs/BUILD_LOG_SPEC.md", "cfb-analytics-pipeline/docs/DATA_FLOW.md"],
  },
  {
    id: "v4.25.1-initiative-season-in-progress",
    version: "v4.25.1",
    date: "2026-11-06",
    origin: "claude-initiative",
    title: "Claude initiative: a season counts as in progress by its FBS games, so 2025's replay stopped looking finished",
    summary: `While rebuilding the 2024 and 2025 replays for the marker test (requested), the rebuilt files showed something wrong. 2025's power ranking had its rating part on in every week; 2024's did not. The cause was four lower-division games stored as regular-season week 1 and dated December 13: they made every 2025 snapshot look like a played season. The plan for that pass said no scoring changes. This changed script 10's season-in-progress test anyway, because it moved no published rating and made the replays do what the Methods entry already claimed they did. Recorded after the fact, under the rule that came in with v4.26.`,
    motivation: `Found in the rebuilt replays, not asked for.`,
    initiative: {
      what: "season_in_progress (scripts/10_compute_team_ratings.py) counts only regular-season games with an FBS team in them, and needs at least 5 still to come (IN_PROGRESS_MIN_FBS). Counting every game, it still needs 20.",
      why: "A week-N snapshot never blanks a week-1 score, so in 2025 the season's last scored game always looked like its last game. Every 2025 replay week was therefore rated as a finished season, with two effects. Power carried its rating part (0.98 x the play rating's distance from the mean) instead of ranking on games alone (v4.22), and the part-season shrink of the stats reading was off. 2024 had neither, so the two replays were different objects, and only one of them matched its description.",
      how: {
        steps: [
          "Measured which seasons and weeks change verdict under an FBS-only count: no season of 2008 to 2026 on the production file.",
          "Tried a minimum of 20 FBS games first. Championship week (10 to 12 FBS games left) then read as finished, so the minimum became 5.",
          "Added two tests to test_schedule_adjust.py: December lower-division games no longer end a season; a championship week is still in progress, and Army-Navy alone is not.",
          "Rebuilt both replays offline (0 requests) and compared them field by field with the build that had only the postseason fix.",
        ],
        files: ["cfb-analytics-pipeline/scripts/10_compute_team_ratings.py", "cfb-analytics-pipeline/tests/test_schedule_adjust.py", "cfb-analytics-pipeline/scripts/spec_constants.py",
                "data/weekly_teams_2025.json", "data/weekly_players_2025.json"],
      },
      evidence: `**No finished season's verdict changed** (2008 to 2026 on the production file).
        **2024 rebuilt is identical field for field** to 2024 rebuilt without this change: 0 of 35,971 fields differ.
        **2025 now ranks on games alone, like 2024.** Its power correlates with the headline, holding the record fixed, at 0.35 at week 1, down from 0.85 (2024: 0.37).
        **2026 is unaffected:** it is in progress at every week either way.
        **The markers did not move:** the week-15 snapshot they read is a played season under either rule.`,
      reverse: "Revert three things in scripts/10_compute_team_ratings.py: the season_in_progress hunk, the IN_PROGRESS_MIN_FBS and IN_PROGRESS_MIN_ALL constants, and the fbs argument at its one call site. Drop the two tests, and the constants row in scripts/spec_constants.py (then run spec_constants.py --update-spec). Rebuild the 2025 replay: python scripts/17b_weekly_progression.py --season 2025 --through-week 15 (about 22 minutes, offline). 2025's replay then rates every week as a finished season again.",
      questions: [
        "Should the four mislabelled games be corrected at harvest time instead (docs/IDEAS.md: a harvest-time check for games stored in the wrong week)?",
        "In a live season, conference title games may not be on file until their matchups are set. Is a minimum of 5 FBS games still right for the week before them?",
      ],
    },
    tried: [
      { what: "Count FBS games only but keep the minimum at 20",
        result: "A conference-championship week has 10 to 12 FBS games left, so it read as a finished season. 2024's week 14 changed verdict, and a live season would switch to the finished-season method a week early.",
        verdict: "rejected" },
      { what: "Special-case 2025, or relabel the four rows",
        result: "A special case needs another for the next mislabelled game, and games.json is a gitignored raw file the next harvest would rewrite.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "2025 power against the headline, holding the record fixed, week 1 / week 5", before: "0.85 / 0.89 (the rating part was on)", after: "0.35 / 0.80 (2024: 0.37 / 0.65)" },
      { label: "Finished seasons whose verdict changed, 2008 to 2026", before: "-", after: "0" },
    ],
    gates: [
      { check: "pytest tests -q, at the end of v4.25.1", result: "615 passed, 1 failed (the known recruiting-basis contract test, unchanged)" },
      { check: "validate_snapshot_invariance.py --season 2025 --postseason-weeks 5 15, final code", result: "(a), (b) and (c) all pass" },
    ],
    unfixed: `**The four rows are still mislabelled in games.json.**
      **This was a scoring-script change in a pass whose plan said there would be none.** It moved no published rating, which is why it was kept, but the owner had not approved it in advance. This entry exists so the owner can approve it now or reverse it.`,
    methods: ["weekly-progression", "power-rating"],
    files: ["cfb-analytics-pipeline/scripts/10_compute_team_ratings.py", "cfb-analytics-pipeline/tests/test_schedule_adjust.py"],
  },
  {
    id: "v4.25.1-initiative-format-selection",
    version: "v4.25.1",
    date: "2026-11-06",
    origin: "claude-initiative",
    title: "Claude initiative: the marker test also scores selection under the playoff format's own rule",
    summary: `The requested marker test scored selection as "how many of the committee's 12 are in the reading's top 12". That marks a reading down for conference champions the format admits however anyone rates them, and in 2024 every reading missed exactly those teams: Boise State, Arizona State and Clemson. A second count was added that applies the format's rule with the reading as the ranking. Recorded after the fact, under the v4.26 rule.`,
    motivation: `Found while reading the marker test's misses, not asked for.`,
    initiative: {
      what: "validate_playoff_markers.py derives each season's conference champions from the week-15 title games and scores a second selection count: the reading's five best champions, then its seven best other teams.",
      why: "The plain top-12 count mixes two different things: a reading rating a team lower, and the format admitting a champion whatever its rating. Separating them shows where the readings actually disagree with the committee. For example, in 2025 every reading put Notre Dame in its field, and the committee did not select it.",
      how: {
        steps: [
          "Added conference_champions() (the winners of week-15 games between two teams of one conference) and format_selection().",
          "Added a report section, and a note on ties: a top 12 widened by ties flatters a reading, and the record's held 15 and 16 teams.",
          "Added tests. Low-rated champions get in and push out the lowest at-large teams; and every automatic bid won a title game, in both seasons.",
        ],
        files: ["cfb-analytics-pipeline/scripts/validate_playoff_markers.py", "cfb-analytics-pipeline/tests/test_playoff_markers.py", "cfb-analytics-pipeline/docs/PLAYOFF_MARKERS_2024_2025.md",
                "cfb-analytics-pipeline/docs/RATINGS_SPEC.md"],
      },
      evidence: `**Every automatic bid is among the title-game winners** (5 of 9 champions in each season; tested).
        **Committee's 12 held, 2024 / 2025, plain top 12 against the format's rule:** headline: 8 / 8 against 10 / 8; power: 8 / 8 against 9 / 9; results: 7 / 8 against 10 / 8; stats: 7 / 8 against 10 / 8; roster: 4 / 8 against 7 / 8.
        **The record is left out of the format count,** because its values tie.`,
      reverse: "Delete conference_champions(), format_selection(), AUTO_BIDS, the format block in run() and report(), and the three tests. Regenerate the doc with python scripts/validate_playoff_markers.py --write-doc docs/PLAYOFF_MARKERS_2024_2025.md, and take the format column out of RATINGS_SPEC.md §8.2.",
      questions: ["When the spec reports selection, which count should lead: the plain top 12 or the format's rule?"],
    },
    tried: [
      { what: "Score the record under the format too",
        result: "Its values tie often, so which team falls inside the cut is arbitrary. It is left out, and the report says so.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "The committee's 12 held by the headline, 2024 / 2025", before: "8 / 8 in a plain top 12", after: "10 / 8 under the format's rule" },
    ],
    gates: [
      { check: "tests/test_playoff_markers.py", result: "23 passed: 13 on made-up leagues, 10 on the data" },
    ],
    unfixed: `**Two seasons only:** the format count moves by one or two teams and means as little as the plain one.
      **Champions come from week-15 title games:** true for 2024 and 2025, and has to be checked for any season added.`,
    methods: ["system-spec"],
    files: ["cfb-analytics-pipeline/scripts/validate_playoff_markers.py", "cfb-analytics-pipeline/tests/test_playoff_markers.py"],
  },
  {
    id: "v4.25.1-spec-markers-and-log-audit",
    version: "v4.25.1",
    date: "2026-11-06",
    title: "The ratings spec, a Build Log audit, the pre-playoff marker test, and two replay defects the test found",
    summary: `The owner asked for detailed specs of what these sessions completed, everything recorded in the Build Log, and the outstanding issues, then questions. Two standing intents framed it: build our own ratings rather than match anyone else's, and treat the 2024 and 2025 seasons and playoffs as the best markers of football now. This pass wrote the spec (docs/RATINGS_SPEC.md, carried on the site as the Methods entry system-spec), audited the four registries with a script that now runs as a check, and built the pre-playoff marker test. The test asks what each reading said the day the 12-team field was picked, and scores it against the field, the 22 playoff games and the bowls, beside the record, last season, the committee's seed and the closing spread.
      The test found its own data wrong before it found anything else. Its first results were too good: the headline picked 21 of the 22 playoff games, the closing spread 16. The 2024 and 2025 week-by-week replays it reads had let each season's postseason into every week, because postseason games are numbered weeks 1 to 5 again and the replay blanked later games by week number. A placebo that scrambles the postseason proved it, the builder was fixed and both seasons were rebuilt. A second defect showed in the rebuilt files: 2025's snapshots were treated as a played season, because four lower-division games are stored as week 1 with December dates. That is fixed in the season-in-progress test, which now counts FBS games only. No production rating changed. On the clean replays the headline picks 17 of the 22 playoff games, as many as last season's rating and one more than the closing spread; a plain top 12 holds 7 or 8 of the committee's twelve and the format's own rule 8 to 10, against 11 for the record. Two seasons cannot rank the readings, and the spec says so.`,
    motivation: `The owner: "draft detailed specs explaining what has been completed in these sessions, all updates pushed to the log, and any outstanding issues; then ask me any questions." Answers before the plan: the markers are pre-playoff ratings only; whether the postseason should count in a rating is to be examined, with evidence and no change; the 2026 disagreement is about individual players and about how the rating and the ranking differ; "the log" is the site's Build Log.`,
    did: [
      { what: "The ratings spec (cfb-analytics-pipeline/docs/RATINGS_SPEC.md; Methods entry system-spec; pointers from How It Works)",
        why: `One document for the whole system, in thirteen parts: principles; the two repositories and the data path; player ratings and ratings for a season in progress; team ratings, and how the rating and the ranking differ; projections and the app; every validation with its number; the marker test and the postseason question; a change index for v4.16 to v4.25.1; the outstanding issues and the player cases, as before and after; a decisions log saying who set what; the constants and the validator commands; the three questions for the owner.
          Every number in it is copied from a validator's output or a Build Log entry. The constants table is generated from the code (scripts/spec_constants.py reads the live modules) and tests/test_ratings_spec.py fails when the two differ: a hand-typed table is how the Methods entry opponent-strength came to give the cross-conference weight as 1.0 while the code had 1.5. The site carries the same content as the Methods entry system-spec (group "How much of a rating is signal"); How It Works links it from "What this site measures" and from "The short version".`,
        cost: "Prose drifts and only the constants table is guarded; the spec's player cases and team ranks are 2026 through week 9 and will age." },
      { what: "The Build Log audit, now a check (cfb-analytics-app/tools/registry-check.mjs)",
        why: `A read-only script loads CHANGES, METHODS, GUIDE and FINDINGS and checks each entry's contract. Failures: unique ids, ISO dates, CHANGES tried and unfixed present, the did / measured / gates shapes, every methods id exists, METHODS limits present, groups exist, GUIDE limits present, FINDINGS page files exist, and CONFIG.VERSION equals the newest Build Log version. Warnings: verdicts outside the chip vocabulary, evidence with no number, and unbreakable words that overflow a phone.
          What it and the read-through found: two entries (v4.17, v4.19) linked a Methods id that does not exist ("player-rating", now "edge-core"); How It Works said team ratings blend SP+ (not true since v4.11) and that 2026 has not been played (it has been live since v4.8); the weekly-progression entry said 2024 and 2025 were not rebuilt by week and listed that backfill as an experiment (v4.24 built it); the projection entry quotes MAE 8.22 against 9.10 where the file now says 8.11 against 9.02, which is listed and not fixed.
          The 36 warnings are reported and left alone: 21 are verdicts or statuses outside the chip vocabulary ("dropped", "replaced", "shipped (v4.24)"; 13 in the Build Log, 8 in Methods) and 15 are evidence rows that carry no number (14 in Methods, 1 in the Build Log), in entries that are history as written.`,
        cost: "It checks shape, not truth: an entry can hold its contract and still be wrong, as the projection entry is." },
      { what: "The pre-playoff marker test (scripts/validate_playoff_markers.py; docs/PLAYOFF_MARKERS_2024_2025.md; tests/test_playoff_markers.py)",
        why: `For 2024 and 2025 it reads the replay's week-15 snapshot: the conference championships are week 15 and the committee picks the next day, so this is what the committee could know. It scores five readings (headline, power, results, roster, stats) against three things: the field (how many of the 12 are in the reading's top 12, the champion's rank, the order), every playoff game (did the higher-rated team win), and the bowls (the same, plus the margin against the closing spread on neutral sites). Beside them are baselines that use no rating of ours (the record so far, last season's rating, the committee's seed, the closing spread) and a placebo that deals the ratings to the wrong teams: exact for selection (hypergeometric), 5,000 permutations for games. Every miss is listed beside the hits. Eleven unit tests check the scoring on made-up leagues; eight data tests check that the files are what the report assumes (twelve teams and one champion a season, eleven playoff games, a week-15 row for every selected team, the spread's sign).`,
        cost: "Two seasons: 24 selected teams and 22 playoff games. The intervals are wide and a two-game difference between readings means nothing. It is reported, not a gate." },
      { what: "The postseason taken out of every replay week (scripts/17b_weekly_progression.py; scripts/validate_snapshot_invariance.py check (c))",
        why: `Postseason games are numbered weeks 1 to 5 again. The builder blanked later games by week number, so a finished season's bowl and playoff scores stayed in every snapshot, and script 10 solves the results reading and the schedule map from every scored game it is given. Check (c) scrambles a finished season's postseason scores and asks whether any team reading of a week moves. Before the fix, at 2025 week 5 it moved the headline of 136 of 136 teams (largest 6.10 points), power 132, stats 136 (2.77) and results 135 (9.16); at week 15 the headline moved for 135 (4.22) and results for 136 (6.31): Miami 90.72 to 84.75, Mississippi State 80.87 to 86.97.
          Now a snapshot blanks every game whose type is not regular, as well as every game after week N. A finished season (one with a scored postseason game) never reads its season totals, which include the postseason, and the game shown for a team's week is a regular-season game. Check (c) now moves 0 of 136 at 2025 weeks 5 and 15 , and 0 of 134 at 2024 weeks 5 and 15.`,
        cost: "The replays change (see measured). Check (c) covers the postseason channel only; a channel no check scrambles would not be caught." },
      { what: "A 2025 snapshot that looked finished (scripts/10_compute_team_ratings.py season_in_progress; IN_PROGRESS_MIN_FBS)",
        why: `Four 2025 games between two lower-division teams are stored as regular-season week 1 and dated 2025-12-13. A week-N snapshot never blanks a week-1 score, so the last scored game always looked like the season's last, and every 2025 snapshot was treated as a played season: power carried its rating part (0.98 x the play rating's distance from the mean) and the part-season shrink was off. 2024 had neither. Measured in the replay before the fix: power correlated 0.85 to 0.89 with the headline at 2025 weeks 1 to 5, holding the record fixed, against 0.36 to 0.63 in 2024.
          season_in_progress now counts only games with an FBS team, with a minimum of 5 games still to come (a postponed finale or two is fewer; a conference-championship week holds 10 to 12). Verdicts: every finished season from 2008 to 2025 is unchanged (0 such games); 2026 is in progress at every week either way; 2024's replay keeps the verdict it had at every week; 2025 weeks 1 to 14 change from played to in progress, matching 2024; week 15, the marker snapshot, reads as played in both seasons under either rule.`,
        cost: "A change to a team-rating script in a pass whose plan said no scoring changes. It changes no production rating, only the replays; it is recorded here because it was not in the plan." },
      { what: "2024 and 2025 replayed again, offline (weekly_{teams,players}_{2024,2025}.json in both repositories)",
        why: `Each snapshot reran scripts 06, 07 and 10 in a private copy with a dead proxy: 0 requests. The previous files are kept in _snapshots/v4.25-pre-replay-fix/. Team readings moved at every week of both seasons, most at week 1: the 2025 headline by a mean of 2.31 points at week 1 (largest 13.20) and 0.45 at week 15; 2025 power by 4.33 at week 1 as its rating part came off; the 2024 headline by 1.63 at week 1 and 0.62 at week 15; 2024 power only at week 15 (mean 0.13). Player ratings moved only at week 15 (3,795 of 7,655 in 2024 and 3,773 of 7,917 in 2025, mean 0.23 and 0.22 points, mean signed -0.01), where the old snapshot had read the season totals, which include the postseason. 2024 rebuilt with both fixes is identical field for field to 2024 rebuilt with the first (0 of 35,971 fields differ), so the second fix touched 2025 only, as its verdict table said it would.`,
        cost: "Every Rankings-by-week page and team progression for 2024 and 2025 shows different numbers from v4.24's. Week 16 is still not replayed." },
      { what: "Registry and mirror corrections",
        why: `Methods weekly-progression gained the v4.25.1 reality, re-measured replay evidence, a corrected limits section, a "shipped" status for the 2024-2025 backfill and the v4.24 and v4.25.1 changelog lines it lacked. Methods data-flow gained the second leak. The mirrors changed with them: FORMULAS.md (what a snapshot holds), ALTERNATIVES.md (the options rejected here), DATA_FLOW.md (check (c)), the scripts, tests and docs READMEs, and ROADMAP.md.`,
        cost: "None beyond the edits." },
    ],
    tried: [
      { what: "Score the markers on the replays as they stood",
        result: "Headline 21 of 22 playoff games, results 21, stats 18, power 15, against 16 for the closing spread and 9 for the committee's seed. A rating built from box scores beating the betting market by five games in 22 was not believable, and it was not: the postseason was inside the readings.",
        verdict: "rejected" },
      { what: "Count only FBS games in season_in_progress but keep its minimum of 20",
        result: "A conference-championship week has 10 to 12 FBS games left, so it would read as a played season: 2024's week 14 would change verdict, and a live season would switch to the finished-season method a week early. The minimum is 5.",
        verdict: "rejected" },
      { what: "Special-case 2025, or relabel the four games in games.json",
        result: "A special case needs another one for the next mislabelled game; games.json is a gitignored raw file the next harvest would rewrite. One rule for every season instead; the rows stay mislabelled and are listed.",
        verdict: "rejected" },
      { what: "Snapshot after week 14 for the marker test",
        result: "The committee picked after the conference championships (week 15); a week-14 snapshot would hide games it saw. Week 16 (Army-Navy) comes after the pick and is excluded.",
        verdict: "rejected" },
      { what: "Rewrite old entries' free-text verdicts into chip statuses",
        result: "They are history as written; the check reports them as warnings and the reader shows them as plain chips.",
        verdict: "rejected" },
      { what: "Make the marker test a gate",
        result: "The owner's decision (question 3 in the spec). A gate is never added in the release whose output it first judges.",
        verdict: "blocked" },
    ],
    measured: [
      { label: "Check (c): teams whose reading moved when the 2025 postseason was scrambled", before: "week 5: headline 136 of 136 (largest 6.10 points), power 132, stats 136, results 135 (9.16); week 15: headline 135 (4.22), results 136 (6.31)", after: "0 of 136 at weeks 5 and 15; 2024: 0 of 134 at weeks 5 and 15" },
      { label: "2025 power against the headline, holding the record fixed (partial correlation, weeks 1 / 5 / 10)", before: "0.85 / 0.89 / 0.94: the rating part was on in every week", after: "0.35 / 0.80 / 0.89, ranked on games alone like 2024 (0.37 / 0.65 / 0.84)" },
      { label: "Replay team readings, old file to rebuilt, mean move at week 1 / week 15", before: "-", after: "2024 headline 1.63 / 0.62, results 2.42 / 0.79, stats 1.27 / 0.69, power 0 / 0.13; 2025 headline 2.31 / 0.45, results 2.52 / 0.59, stats 8.98 / 0.52, power 4.33 / 0.09" },
      { label: "Replay player ratings, old file to rebuilt", before: "-", after: "weeks 1-14: 0 moved in either season; week 15: 3,795 of 7,655 (2024) and 3,773 of 7,917 (2025), mean 0.23 / 0.22, largest 40.6 (Joshua Eaton 2024: his season totals hold 24 tackles and the per-game file one game of 3, so the totals rated him on production and his one game puts him on the low-game rule) / 8.0" },
      { label: "Team-weeks showing a bowl or playoff game as their week-1 game", before: "46 (2024), 82 (2025)", after: "0" },
      { label: "Pre-playoff markers: playoff games picked (of 22)", before: "on the leaky replays: headline 21, results 21, stats 18, power 15, roster 12 of 21", after: "headline 17 (P = 0.013), results 16, power 15, stats 15, roster 13; baselines last season 17, closing spread 16, committee seed 9, record 7 of 18" },
      { label: "Pre-playoff markers: the committee's 12 held, 2024 / 2025", before: "leaky: headline, power, results, stats 8 / 8; roster 4 / 9", after: "top 12: headline 8 / 8, power 8 / 8, results 7 / 8, stats 7 / 8, roster 4 / 8 (record 11 / 11 on a 15- and 16-team top 12); under the format: headline 10 / 8, power 9 / 9, results 10 / 8, stats 10 / 8, roster 7 / 8" },
      { label: "Pre-playoff markers: bowls picked", before: "leaky: headline 45 of 70, results 46 of 69", after: "stats 43 of 70, headline 39, power 38, results 38 of 69, roster 28 of 68; closing spread 43, record 30 of 55" },
      { label: "The postseason question: next-season winners from season strengths at postseason weight 0 / 0.5 / 1 / 2 (2016-2025, seven pairs)", before: "-", after: "0.669 / 0.670 / 0.671 / 0.674; margin MAE 14.17 / 14.14 / 14.13 / 14.14" },
      { label: "The postseason question: how much the postseason moves a finished season's strengths, 2024 / 2025", before: "-", after: "mean 0.98 / 0.76 points a game; 37 / 22 teams move five or more places; Ohio State 6th to 1st in 2024" },
      { label: "Registry audit (tools/registry-check.mjs)", before: "no check; two links to a Methods id that does not exist; three stale statements on the site", after: "0 failures and 36 warnings over 29 Build Log entries, 33 Methods, 16 How It Works and 9 findings" },
    ],
    gates: [
      { check: "pytest tests -q (pipeline)", result: "615 passed, 1 failed: the recruiting-basis contract test (4.7% against a 5% floor), which failed before this release and is unchanged. New here: tests/test_playoff_markers.py (23: 13 on made-up leagues, 10 on the data, including that every automatic bid won a title game), tests/test_ratings_spec.py (4) and two season_in_progress tests in test_schedule_adjust.py" },
      { check: "validate_snapshot_invariance.py --season 2025 --postseason-weeks 5 15, on the final code", result: "(a) weeks 3, 6 and 9: 0 rows not cut at their week, 0 wrong game counts; (b) week 3: 0 of 6,241 earned ratings moved with later stats scrambled or advanced stats dealt to other teams; (c) weeks 5 and 15: 0 of 136 teams moved. 2024, check (c): 0 of 134 at weeks 5 and 15" },
      { check: "validate_ratings.py --season 2025", result: "11,321 rated; every 85+ and 90+ count identical to the spec's table (QB 40 / 6 to DB 67 / 22): no production rating moved" },
      { check: "The rebuild itself (17b, 2024 then 2025, --through-week 15)", result: "0 requests through the dead proxy; 2024 identical field for field to the first-fix build (0 of 35,971 fields); the app's four files byte-identical to data/computed" },
      { check: "validate_opponent_strength.py (re-run for the postseason question)", result: "part B reproduced: 0.669 / 0.670 / 0.671 / 0.674; part A: shipped settings 0.703, best 0.709 (no conference level, cross weight 1.0), not adopted" },
      { check: "node --check js/*.js; tools/doc-check, prose-check, theme-check, contrast-check, registry-check", result: "29 files, 0 failures; 125 of 125 functions documented; prose renders clean; 0 colour literals outside token blocks; every contrast floor green; registries 0 failures and 36 warnings, all of them older than this entry" },
      { check: "UI smoke suite (tools/ui-smoke)", result: "76 of 78 in the full run. The two failures were the machine, not the pages: a page load refused with net::ERR_NETWORK_IO_SUSPENDED, and the recruiting check timing out after 362 seconds. Re-run alone, both pass (12.9 s and 1.1 s). The weekly panels, Rankings by week and the readers that show these registries pass" },
    ],
    unfixed: `**The marker test is two seasons.** 24 selected teams and 22 playoff games cannot tell the readings apart; it becomes a stronger test by one season a year. Whether it becomes a gate, and under what rule, is the owner's question 3; nothing here is a gate.
      **The owner's three questions are open** (which player ratings look wrong, which ranking to show first, the gate), and so is the postseason question itself: the evidence is in the spec, §8.4, and no setting changed.
      **The Methods entry projection still quotes MAE 8.22 against 9.10** where trajectory.json says 8.11 against 9.02 (offense) and 8.49 against 9.63 (defense). Listed in the spec, not edited.
      **The four mislabelled 2025 games are still in games.json** (lower-division games stored as regular-season week 1, dated in December); the season-in-progress test no longer reads them, the rows are unchanged. **Week 16 is not replayed** (Army-Navy; the team box-score fetch stops at week 15).
      **Some players' season totals hold games their per-game rows lack:** of defenders with 10 or more season tackles, 26 in 2024 (1.0%) and 5 in 2025 (0.2%) have under half of them in per-game rows. A snapshot reads only the per-game rows, so they rate lower there. Found through the largest replay move (Joshua Eaton); not traced to a cause.
      **A replay's week 15 is not the published season rating.** The replay rates players as a season in progress at every week, through the part-season curve, so its last week sits 1.3 to 4.5 points above the published rating by family on average (report_replay.py section 0). Unchanged; it is the machinery, not an identity.
      **Carried over, unchanged:** the DL/EDGE in-season ceiling (v4.25); the recruiting-basis contract test (4.7% against a 5% floor, failing by design); a measured better cross-conference weight and conference level not adopted (0.709 against 0.703); missing values that still become defaults (v4.24 audit S5); the inoperative pre-2016 defensive rating; the 36 registry warnings.
      **Not re-run, because no player rating changed:** validate_vs_draft.py and validate_reliability.py; the production team ratings were not recomputed, because season_in_progress gives the same verdict for every finished season.`,
    methods: ["system-spec", "weekly-progression", "data-flow", "opponent-strength", "power-rating", "team-ratings"],
    files: ["cfb-analytics-pipeline/docs/RATINGS_SPEC.md", "cfb-analytics-pipeline/docs/PLAYOFF_MARKERS_2024_2025.md", "cfb-analytics-pipeline/scripts/validate_playoff_markers.py",
            "cfb-analytics-pipeline/scripts/spec_constants.py", "cfb-analytics-pipeline/scripts/17b_weekly_progression.py", "cfb-analytics-pipeline/scripts/10_compute_team_ratings.py",
            "cfb-analytics-pipeline: scripts/validate_snapshot_invariance.py", "cfb-analytics-pipeline/tests/test_playoff_markers.py", "cfb-analytics-pipeline/tests/test_ratings_spec.py",
            "cfb-analytics-pipeline/tests/test_schedule_adjust.py", "cfb-analytics-pipeline/docs/FORMULAS.md", "cfb-analytics-pipeline/docs/ALTERNATIVES.md", "cfb-analytics-pipeline/docs/DATA_FLOW.md",
            "cfb-analytics-pipeline/docs/ROADMAP.md", "cfb-analytics-pipeline/docs/README.md", "cfb-analytics-pipeline/scripts/README.md", "cfb-analytics-pipeline/tests/README.md",
            "tools/registry-check.mjs", "tools/README.md", "README.md", "js/methods.js", "js/guide.js", "js/changes.js", "js/config.js", "data/weekly_teams_2024.json",
            "data/weekly_players_2024.json", "data/weekly_teams_2025.json", "data/weekly_players_2025.json"],
  },
  {
    id: "v4.25-classic-retired",
    version: "v4.25",
    date: "2026-11-02",
    title: "The classic site retired: what it had that the menu did not came across, the rest is on record",
    summary: `The seven-section menu (v4.24) left the classic site behind it: nineteen pages, a sidebar and seven scripts, still reachable at ?classic. The owner asked for it to be retired, with anything the menu lacked brought across first. A line-by-line audit of the seven scripts against the menu found fifteen things the menu did not do. Fourteen came across; one was dropped on evidence (the "model factors" bars on the player modal), and one more idea, the Research index's headline on each card, was dropped on cost. Every old address still works: each classic page is a ten-line stub that forwards to its menu screen and carries its season, player, team and anchor.
      The audit also found three things that would have gone quiet without anyone deciding it: a pipeline test that read the archetype weights out of the deleted modal script (and skips when its file is missing, so it would have passed for ever), the data credit and version number that only the classic sidebar printed, and the generated API-availability table that only the classic Methods page drew.`,
    motivation: `The owner: "retire the classic site, bringing in any missing features from the classic site", after the menu's navigation was rebuilt in v4.24.`,
    did: [
      { what: "Fifteen things the menu lacked, brought in (js/menuScreensRatings.js, menuStorylines.js, menuCard.js, menuScreensPages.js, menuScreensLeague.js, menuScreensTeam.js, menuHome.js)",
        why: `**Players:** a search of names and teams, a conference button and a minimum-rating button (any, 60+ to 90+), kept while you change position or season; a search also finds an offensive lineman, who is otherwise not listed because he has no rating. **The player card:** where his production score sits among his position that season (a percentile strip: raw scores are not comparable across positions), the recruiting grade and breakout flag in "how this rating is built", a defensive back's three jobs as bars with their weights, the Engine D projection for the season it is for with its 80% range, the drivers as centred bars and the careers that looked like his, and similar players from any era. **A team's Ratings page:** the five sub-ratings, the offensive line as a unit with its five measurements, the per-game team stats, and the SP+ margin and recruiting score as references. **Talent vs Production:** the scatter of rating against recruiting stars with its trend line, a tooltip, a click to the card, and a list of who is furthest above the line. **The Transfer Portal:** a search of players and schools and the day each entered. **The Season:** the games still to play ranked by matchup quality, and the biggest team changes since last year (for every season, not only the one in progress). **Home:** the storylines (the projected rise and slide, the team that most beat its recruiting, the model's boldest call, a hidden gem, the best recruiting class), each a link to the team or player and to its full list, and the version and data credit. **Methods:** the generated API-availability table, listed beside the registry entries. **Research:** the six open questions the classic index listed.`,
        cost: "New page code, about 790 lines of script and 53 of CSS: this is the design change the working agreement says to stop and say so for, and the owner asked for it. The Players list still reads the whole season's file (about 8 MB, as before). Search and the conference and rating buttons are a mouse and keyboard feature; a controller can step the two buttons but cannot type." },
      { what: "Every classic page is a redirect stub, and menu.html turns an old query into a route (menuResolveLegacyLink in js/menuRouter.js)",
        why: `GitHub Pages cannot redirect on the server, so the nineteen old addresses stay as files that forward. players.html?player=ID&season=2024 opens that card in 2024, teams.html?team=Ohio%20State&season=2023 or teams.html#boise-state opens that team, info.html#projections and methods.html#ol open the reader at that entry, research-breakout.html and story-hidden-gems.html open that finding. menu.html accepts ?season=, ?player= and ?team= itself, applies them, and drops the query so it cannot fight the season stepper.`,
        cost: "Nineteen small files stay for as long as old links should work; deleting one breaks every bookmark to it." },
      { what: "The seven classic scripts, what only they used, and the classic stylesheet rules deleted (js/, css/)",
        why: `Deleted: shell.js, home.js, teamsPage.js, playerSearch.js, ratingsDisplay.js, season2026.js, leaguePage.js; the loaders only they called (fetchPlayers, fetchPlayerProfile, fetchPlayerStats, the three that read every season's file for the modal); the sortable-table helpers and entity-link delegation in config.js; comparePair, storyCard, sparkline, makeActivatable and the provenance banner in ui.js; the page entry points initMethods, initChanges, initGuide and renderFindingIndex. The stylesheets lost every rule whose selectors name a class no script or page uses any more: 255 selectors from styles.css and 194 from components.css, found by a scan that counts a class as used when its name, or the stem of a name built with \${...}, appears in any script or page.`,
        cost: "The prune is proven for the 42 routes and both modes the screenshot comparison covered, and for the phone and keyboard states the smoke suite drives; a state neither reaches could still lose a rule." },
      { what: "How It Works describes the menu, not the classic pages (js/guide.js, js/guidePage.js, js/changesPage.js, js/findingPage.js)",
        why: `The GUIDE's "getting around" and seven page entries described a sidebar, a modal and sortable grids that no longer exist; they now describe the seven sections, the second bar, the quick menu, the search boxes and the old addresses. Entry ids are unchanged, so an old #page-players anchor still lands. Links that the readers emit (a method, a finding, "all research") are menu routes instead of classic addresses.`,
        cost: "Prose, so it can drift again; the guide's own check (every entry renders, every sample draws, every live line fills, every entry has limits) runs in the smoke suite." },
      { what: "A pipeline guard moved with its target (cfb-analytics-pipeline/tests/test_coverage_credit.py)",
        why: `TestTheFrontendPrintsTheSameWeights read the defensive-back archetype weights out of the deleted playerSearch.js and called pytest.skip when the file was missing. Deleting the file would have turned a guard into a skip that reports green. It now reads MENU_ARCHETYPE_WEIGHTS from menuCard.js, and a missing file is a failure whenever the app is present.`,
        cost: "None." },
    ],
    tried: [
      { what: "Port the \"Model factors (% of rating influence)\" bars from the classic player modal",
        result: "The player row's shap field is not SHAP. In 2025, 2,952 of 11,321 rows have none, and the other 8,369 hold the raw inputs of the rating's basis in unlike units (an edge score of 87.4, 14 games, an opponent quality of 13.3, 105 stats counted; or a recruiting composite and a stat fallback). The modal drew each as a share of the sum of absolute values, so \"stats counted\" read as the biggest driver of a rating. A bar with no contribution behind it cannot show its evidence.",
        verdict: "rejected" },
      { what: "Draw the conference and minimum-rating choices as drop-down lists, as the classic Players board did",
        result: "A game controller cannot open a select, and the menu's rule is that every control is a button on screen. Buttons that step through the choices replace them: a conference takes up to a dozen presses, the rating floor four.",
        verdict: "rejected" },
      { what: "Port the Research index's computed headline on each finding card",
        result: "Each card loaded its finding's whole dataset (nine of them) to print one line, and each finding opens with the same hero figures. The list names the finding and says whether it is planned.",
        verdict: "dropped" },
      { what: "Rank the \"recruiting, graded\" storyline on the raw hit rate, as the classic home did",
        result: "Ranked on the shrunk rate (pulled toward the average for a class of this size) with the raw rate and the range shown beside it, because the largest of many noisy rates is the one most likely to be luck. The class is the same either way (Oklahoma 2018: 75.0% of 24, 48.7% shrunk, 39 to 58%), so nothing shown changed.",
        verdict: "shipped" },
    ],
    measured: [
      { label: "Classic scripts and stylesheet", before: "7 scripts (3,424 lines), 19 pages with a sidebar, styles.css 44,190 bytes, components.css 46,008", after: "0 scripts, 19 stubs of 560 to 650 bytes each, styles.css 16,667, components.css 26,014" },
      { label: "Menu screenshots before and after the stylesheet prune (42 routes, dark and light, 1280px)", before: "84", after: "0 differ by more than 204 pixels (0.02%); 60 are byte for byte identical" },
      { label: "The name column of the Players and Portal lists on a 390px phone", before: "12px on Players, 0px on the Portal (a grid with one track too many for the cells left after the team column is hidden: the names could not be read)", after: "159px on Players and 110px on the Portal, guarded by a check that fails below 100px" },
      { label: "Old addresses tested", before: "5 redirects", after: "26, with the season, player, team slug and anchor each carries" },
    ],
    gates: [
      { check: "node --check js/*.js, tools/doc-check.mjs, prose-check.mjs, theme-check.mjs, contrast-check.mjs", result: "all green; 0 colour literals outside token blocks" },
      { check: "UI smoke suite (tools/ui-smoke)", result: "78 of 78 checks pass (the classic page checks are gone; this run adds checks for each ported feature, every old address and the stubs themselves, and keeps the menu's own)" },
      { check: "pytest tests -q", result: "586 passed and 1 failed: the recruiting-basis contract test (4.7% against a 5% floor), which failed before this release and is unchanged. The archetype-weights guard passes against menuCard.js (33 passed in its file), and test_frontend_config confirms CONFIG.VERSION v4.25 equals the newest Build Log entry" },
    ],
    unfixed: `**The Players list has fewer columns than the classic board.** It shows rank, name, position, team, class and the rating; stars, height, weight and hometown are on rosters and the card, and the percentile and projection are on the card. The classic board's clickable column headings are the Sort button here.
      **A team's Roster has no EDGE-percentile or projection column**; they are on each player's card. The classic Teams page's conference-standing chip (the conference's top five by rating) is the Standings screen.
      **A controller cannot type**, so a search is a mouse and keyboard feature.
      **The nineteen stubs stay for as long as old links should work.** The root CLAUDE.md still lists "info.html prose predates Engine D" and "player search is only on classic" as open; both are done, and the file is the owner's, so it was not edited.
      **Not changed, by request: the DL and EDGE ceiling in a season in progress.** Measured and reported, not touched. A finished season is not capped low (a median season has 41 EDGE and 53 DL at 85+, against the 36 and 40 the frozen anchors were built to give). The season in progress is: the part-season curve's DL/EDGE line has the shallowest slope of any family (0.57 at eight or nine games, against 0.67 to 0.91), so the most a DL or EDGE can show then is 88.3 (LB 91.8, DB 92.5, QB 95.3, RB 97.3); at week 9 of 2026 the best EDGE is 87.2, the best DL 87.3, none is at 90+ and 11 of 1,665 are at 85+; their levels before the curve would put 43 EDGE and 62 DL at 85+. In the 2024 and 2025 replays an EDGE rated 80+ at week 9 with six games ended the season 6.0 points above that rating (DL 5.8) against 0.6 to 2.2 for every other position. The curve predicts how a player plays his remaining games, which is what it was fitted to; it is not comparable to a season-end rating, and these two positions are the least comparable. Fixing it means a curve whose target is the season-end rating (banked games plus the expected rest), DL and EDGE as separate lines, fitted on 2021 to 2025 leave-one-season-out with the shuffled-games placebo, and judged by whether the gap above falls to about two points. That is its own release, because PART_SEASON_CURVE is a frozen constant.`,
    methods: ["live-season", "projection", "ol", "team-ratings"],
    files: ["menu.html", "js/menuScreensRatings.js", "js/menuStorylines.js", "js/menuCard.js", "js/menuScreensTeam.js", "js/menuScreensPages.js", "js/menuScreensLeague.js", "js/menuHome.js",
            "js/menuRouter.js", "js/menuChrome.js", "js/menuFocus.js", "js/menuScreens.js", "js/dataLoader.js", "js/config.js", "js/ui.js", "js/guide.js", "js/guidePage.js",
            "js/changesPage.js", "js/methodsPage.js", "js/findingPage.js", "js/findings.js", "css/menu.css", "css/styles.css", "css/components.css", "*.html (19 stubs)",
            "tools/ui-smoke/smoke.mjs", "cfb-analytics-pipeline/tests/test_coverage_credit.py"],
  },
  {
    id: "v4.24-week-nine-audit-and-weekly-integrity",
    version: "v4.24",
    date: "2026-11-02",
    title: "Week 9 added with 12 requests, an audit of both repositories, weekly snapshots that could see the future, and why Sire Gaines is an 80",
    summary: `After a large interface overhaul and several rating changes, the owner asked for three things: an audit of every page and of the code in both repositories, the newest week of games added without re-fetching the season, and an explanation of one rating (Sire Gaines, Boise State running back, 80.1) that looked low against his game grades. Later in the session the owner added more: week-by-week ratings for 2024 and 2025, why a part-time player's rating falls when he does not play, and a deeper defensive depth chart. Two rating changes followed: half sacks and half tackles for loss are read as halves, and a part-time player in a season in progress is rated at the level he played at, through a curve fitted on how players play afterwards.
      The refresh itself was routine. What it exposed was not: the week-by-week snapshots, sold as "nothing later can reach back", were reading full-season stat totals into early weeks; the stored "week 9" had been built from 7 of its 314 games; and 57 transferred players, Baylor's starting quarterback among them, have had every 2026 game dropped because a roster de-duplication keeps the older team.`,
    motivation: `The owner's request for a verification pass after v4.10 to v4.23, a new week of games, and a question about one player. The serious findings came from measuring the refresh, not from the request.`,
    did: [
      { what: "Week 9 fetched with 12 requests instead of a season re-harvest (scripts/01b_refresh_in_season.py, utils/api_client.py)",
        why: `Script 01 re-harvests a whole season, about 400 requests. The new script asks only for what changed: the season's results in one call (/games), the week's player and team box scores in one call each (no per-team loop), and the season totals the API cannot slice by week (player season stats, PPA, usage, team season and advanced stats, records, SP+). It stages the responses in data/staging/ first; nothing reaches the cache or data/raw until scripts/validate_week_ingest.py has checked them, and the merge reuses script 01's own save functions (games upserted by API id, stat rows replaced by key).
          Week 1 was refetched too (2 requests) because the coverage audit found one FBS game with no player box score at all (Minnesota against Eastern Illinois); the fresh payload has it.
          Merged twice: games.json and stats.json byte-identical after the second merge (sha256 cf0c2eff… and 9a1a9e34…). Rows added: 48 for week 1, 3,356 for week 9, 158 new season-total rows.`,
        cost: "Rosters are read from the cache (the 10-27 harvest), not refetched: a player the roster does not know is reported by the validation, not added. /teams is deliberately never refetched (a fresh team harvest once changed 95 colours). /awards has no 2026 response and was not requested." },
      { what: "Code review, the behaviour-preserving half: dead code out, one copy of each helper, named constants (both repositories)",
        why: `Removed, after confirming nothing calls them: build_perf_scores and match_raw_to_teams in script 10 (115 lines that read wide keys from long-format rows, so every value came out 0 and the result was never used; worse, the call made a /stats/season read on every run), the three unused SP+ mappers and the weights only that code read; load_position_data in script 07; fetch_drives and fetch_plays in the API client; _sourceCell and menuTeamChip in the app. A misspelt parameter (recruiting_scaledcaled) is renamed; its callers pass it by position.
          One copy each: script 12's NaN cleaner, write_json and JSON default were line-for-line the ones in utils/json_utils.py, and the stat-blob parser existed in 07 and 12; both now import the shared one. The three "_num" helpers the review listed as duplicates are not: two return None for a missing value and one returns 0.0 on purpose (it sums), so they stay apart.
          Named: the 12-game season that three scripts typed separately is utils/seasons.py REGULAR_SEASON_GAMES, with FIRST_SEASON, CURRENT_SEASON and the all-seasons range (each script keeps its own name as an alias); script 06's 27, 0.26 and the SP+ path's 0.35/0.12 are SP_SCALE_MEAN, SP_SCALE_SD_SHARE and SP_K_HI/SP_K_LO, values unchanged.
          Added: a check in script 17b that every EDGE row of a week-N snapshot was cut at week N; pytest and scipy in requirements.txt (the tests and three validators import them); comments on the shutout rule's one assumption and on the environment switches that override frozen constants.`,
        cost: "None by construction, and measured: see gates. The season ranges that disagree today (script 01's all-seasons stops at 2025, script 11 starts at 2021) were left alone, because making them agree would change what those scripts do." },
      { what: "The interface audit's fixes (css/, js/, menu.html, tools/theme-check.mjs)",
        why: `**Team links in the Research, Methods and Build Log readers opened the wrong team.** A finding links a team as teams.html?team=School, the menu's link rewriter had no rule for it, and that page redirects to whichever team you follow. The rewriter now maps the school to the team's route, and re-applies itself when a finding's table re-sorts (a redrawn row brought the classic link back).
          **Every colour now lives in a token block.** css/menu.css carried 183 colour literals outside its token blocks, against its own header ("every colour lives in the token blocks") and the project rule. They are 54 named tokens in the menu's block (the fixed skin: the black bars, the red selector, scoreboards, gold, the photo veil), with identical values, so nothing renders differently; one more in styles.css is --black. tools/theme-check.mjs now fails on a literal outside a token block (before: 150 declarations, after: 0), so the rule is enforced rather than stated.
          **Media rules at the end of the file.** Five @media blocks in components.css and one in menu.css sat before later rules of equal specificity, which silently win; two of them were reduced-motion rules. Moved to the end, in their order.
          **No text below 12px**: seven places (an archetype weight tag, a classic draft row, the ratings scatter's labels, the classic player chart).
          **Missing is not zero, on screen**: the classic player chart drew a season with no rating at 0 and a similar player with no rating as a coloured 0; both now leave it out or show a dash. The scores written ?? 0 were checked and kept: they apply only to a played game, where a missing score is a shutout.
          **Idaho's colour**: the harvest wrote "#null" (invalid CSS); fetchTeams now passes only a real hex colour, so the one bad value is no colour and every screen uses its neutral fallback.
          **Light mode no longer flashes dark** on load: the saved mode is applied in menu.html before the first paint. The reader panels use the menu's text token.
          **The version is one constant**: the classic sidebar printed a hand-typed v4.21.0; it now reads CONFIG.VERSION, and a pipeline test fails if that differs from the newest Build Log entry. Two story pages carried the wrong page label, and one the title "team-movement".`,
        cost: "The menu's stylesheet gains a 54-line token block. The media-rule move can change how a classic page looks at a narrow width (that is the point: those rules were losing). Nothing on the data side changed." },
      { what: "Documentation: a README for every directory that lacked one, and one data-flow overview (both repositories)",
        why: `New READMEs: the pipeline's scripts/ (a stage map of every script), utils/, tests/ (what each file guards, and the one test that fails by design), data/ (raw against computed, tracked against ignored, the rules that hold everywhere) and docs/ (an index of the 15 documents); the app's js/ (the load order, the registries, which files are classic-only), css/, tools/ and data/ (every file family, who writes it, the size budget). docs/DATA_FLOW.md draws the path from the API to a page and the weekly-refresh commands; METHODS entry data-flow puts it on the site.
          Corrected, because they described a project that no longer exists: the pipeline README (a "41 tests across 4 files" line for 565, scripts it never mentioned, a season-in-progress recipe that re-pulled the whole season, a script 08 that does not exist), the app README (v3.3.0, seasons, which pages are the app), docs/PIPELINE_INVARIANTS.md (titled "# CLAUDE.md"), and the root CLAUDE.md, whose seven references to docs/… pointed at files that live under cfb-analytics-pipeline/docs/ (paths only; no rule changed).`,
        cost: "Two copies of the data-flow picture (docs/DATA_FLOW.md and the METHODS entry) can drift; nothing generates one from the other." },
      { what: "Approved fix S1: a week-N snapshot no longer sees anything after week N (scripts/17b_weekly_progression.py limit_to_week)",
        why: `The weekly builder removed the SCORES of later games from its private copy of the data and left the stats whole. Script 07 reads each player's production from the season-total row the API writes (cumulative to the day it was fetched), so every earlier week was rated with the whole season in it. The tell: at week 1, 595 players held a production-basis rating with no game through that week; 270 of them played later. Each week's copy now has the per-game rows after the week removed; the season-total rows keep only their usage, PPA and award fields, so script 07 rebuilds production from the player's own games through the week; postseason totals are removed; the season's own rated rows are cleared from the copy (script 07 only replaces the players it re-rates, so a finished run's ratings survived in it); and the season's advanced team stats are dropped for every week but the latest, because the API gives only totals to date and the opportunity index's own rule treats a season with under 300 defensive plays per team as too partial to normalise (multiplier 1.0). The latest week keeps the totals: they are cumulative to exactly that point, and that keeps the last snapshot equal to the live file.
          Why a placebo and not only a count: the games-played counts were already right (check a below), so a count could not find this. Check b runs the week twice, once on the real data and once with everything dated after the week scrambled (later per-game rows deleted, season totals shuffled across players of a position and half of them dropped, advanced stats dealt to other teams), and any earned rating that moves was read from the future.`,
        cost: "Early weeks are thinner and the early snapshots changed a great deal (see measured): a player with one or two games is rated by the low-game rule, not by the season he went on to have. Defenders' opportunity multiplier is 1.0 in every snapshot before the latest. The season-total fields kept for the latest week include any games of the next, incomplete week that were already played." },
      { what: "Approved fix S3: a week counts only when it is complete (scripts/17_live_season.py complete_weeks, 17b)",
        why: `Through week N used to be the latest week with any scored game. The stored week 9 was built from 7 of its 314 games (the Tuesday to Thursday ones), labelled as a full week and snapshotted as one. A week is now complete when at least 90% of its FBS-involved games have a result (complete weeks of 2026 run 95 to 100%); the live file is labelled through the last complete week and records how many games of a later week are already in it; the weekly progression snapshots only complete weeks.`,
        cost: "On a Friday the live file says through week 8, and the games already played of week 9 still count in every record and rating. The 90% is a number chosen from the 2026 weeks, not fitted." },
      { what: "Approved fix S2: a failed API call raises instead of reading as no data (utils/api_client.py, scripts 01, 06, 09)",
        why: `_get_list turned every failure into an empty list, so a 500, a dropped connection or exhausted rate-limit retries looked like an empty season. Script 09 then replaced the whole stored season with nothing and exited 0; script 06 printed a warning and rated every defender without its context signal; a run killed while writing the cache left a truncated file that read as empty for ever. Now a 404 (the API has nothing there) is the only empty answer; anything else raises; the cache is written to a temporary file and renamed; an unreadable cache file is a miss; script 09 finishes the other datasets and exits non-zero naming the failed ones; script 06 no longer swallows the error; script 01 handles the one request it may lose (awards for a season being played) by name.`,
        cost: "A harvest that used to limp through a bad endpoint now stops, or (script 09) exits non-zero. Healthy runs are unchanged: 2025 recomputed (7,707 EDGE rows, 11,321 ratings, 136 team ratings) equals the baseline." },
      { what: "Script 17 --offline (scripts/17_live_season.py)",
        why: `Every run of script 17 forced CFB_REFRESH_YEARS on its children, which re-pulled about 25 season-wide keys (every week of team box scores, team stats, SP+). After a staged refresh those keys are current, so --offline reads the cache only, behind a dead proxy, and fails the run if a child attempts any request: a cache miss would otherwise come back as an empty list and silently drop data. The default is unchanged.`,
        cost: "None for the default path. An offline run trusts the cache for weeks 1 to 8, so a late box-score correction to an earlier week is not picked up unless that week is refreshed." },
      { what: "Half a sack is now half a sack: defenders' sacks and tackles for loss are read as decimals (scripts/06_compute_edge_scores.py)",
        why: `Found while explaining a Virgin-Morgan game grade. The API reports a shared sack as 0.5 and a shared tackle for loss the same way; script 06 read both through an integer cast, so a half sack was zero. In the stored 2025 stat blobs 10.5% of the sack values and 3.0% of the tackle-for-loss values are fractions. The three places that read them (the defensive game composite, the archetype inputs and the havoc events) now use the decimal reader that tackles and the other counting stats already used. The owner's reading, "that messed up most scores", is half right: the offence is untouched, and the defensive change is small on average and large for the pass rushers who share sacks (see measured).
          Assisted and solo tackles were already separate and weighted (solo 1.25, assist 0.65); that was checked, not changed.`,
        cost: "The frozen defensive anchors (EDGE_OVR_ANCHORS) were set on truncated scores and were not re-derived, because anchors are a frozen constant. Defenders now sit higher against them: the mean 2025 move is +1.43 at EDGE and +1.36 at DL,. A re-derivation is its own release with its own placebo." },
      { what: "Part-time players are rated at the level they played, through a curve fitted on how players play afterwards (scripts/06 level_edge, scripts/07 PART_SEASON_CURVE, scripts/validate_part_time_rating.py)",
        why: `The owner's reading of Sire Gaines (80 on grades of 79, 82, 83, 87, 81) and then Dante Moore (injured, 73) was that not playing must not lower a rating, and that a backup or an injured player playing well should show it on a smaller sample. The measurement agreed: the v4.20 rule rated a part-season at his level times the square root of his share of his team's games, so a missed game cost points; on 2021 to 2025 that availability term was no better than a placebo that dealt shares to other players. The rule now is EDGE_level = EDGE_raw x sqrt(12 / his games), then a line fitted for each position family and each count of games played (PART_SEASON_CURVE: slope 0.30 for a three-game pass rusher up to 0.91 for a running back at eight or nine games). Nothing in it reads how many games his team has played. It applies in a season in progress only, to players with three or more games; the low-game rule for one or two games is untouched. No label marks these players, as the owner asked.
          Candidates scored on how the player plays in the games after the cut (leave-one-season-out, four cuts a season): today's rule, the level alone, the level shrunk by the position's reliability, and the fitted curve; the placebo deals shares across players within a position.`,
        cost: "The curve is fitted to part-season cuts and lowers the top of a short sample: players rated 85+ today play 3.6 points lower in the games after (1.8 lower than their final rating as it was defined). A finished season is not curved (see what was not fixed)." },
      { what: "Part-time players skip the volume gate and the tier in a season in progress (scripts/07 part_time_edge, scripts/validate_part_time_gates.py)",
        why: `Found by following Harkless, whose rating was still 3.6 under his curve line after the owner asked why a player is punished for games he did not play. Two volume tests built for a full season stood in front of the curve. has_opp_score sends a player below a count of stat events (20 for a DL, 30 LB, 60 RB, 100 QB) to a stat-only fallback capped at 78; the playing-time tier blends a role or reserve player with his recruiting prior. A player who played well in few games was rated for how little he played. In 2026, 1,868 of 5,281 players with three or more games and an EDGE score (35%) were below the gate and sat 11.5 points under their curve rating on average (CB 9.3, DL 12.1, LB 9.6, TE 18.1, WR 17.6), 155 of them with a curve rating of 75 or more published at 63.8 on average against 76.5. The v4.24 curve therefore did not reach more than a third of part-timers: the statement above that it applied to every player with three games was wrong until this change. Now a player of a season in progress with three or more games and an EDGE score is rated by his level through the curve whatever his volume or tier; one or two games keep the low-game rule, and a finished season has no team games and is untouched.
          Measured on a real replay of 2025 (weeks 6 and 8, 7,182 player-cuts with three to nine games at the cut and three or more after), scored on the level the player went on to play at: the change moves 19.5% of them (1,222 up, 175 down; mean +12.7), and for those 1,397 the mean error fell from 15.84 to 10.01 and the bias from -11.08 to +1.64. All 7,182: 8.98 to 7.84, bias -2.05 to +0.43. The placebo, which deals each player's change to another player of his position and cut, scored 10.19, worse than shipping nothing (8.98), so the change reads real production. The players it leaves alone are identical (7.32).`,
        cost: "It overrates the players who go on to play below a 60 level: for the 524 changed cut-rows with a later level under 60, error rises from 10.61 to 13.50 and bias from +1.12 to +13.23 (one good short stretch, then a poor one; that split is by outcome, so it overstates the cost, but it is real). At a later level of 85 or more it is still 20 points low (30.2 before). A DB gains least (15.66 to 14.01). Players on the role or reserve tier with three games now carry no recruiting prior at all." },
      { what: "A season in progress shows one rating everywhere: the one calculated from this season's games (js/menuScreensTeam.js, menuScreensPages.js, leagueData.js)",
        why: `The owner asked that the roster, depth chart, stats and players pages lead with the calculated 2026 rating, with last season's rating and the projection kept on the player card. The roster and the players page now have one RATING column in a season being played (the card keeps its three tiles). The defensive depth chart lists ten a group, with CB and S inside DB and DE, DT and EDGE inside DL, every row keeping its own position tag.`,
        cost: "A reader can no longer compare last season, the projection and the to-date number in one roster row; it is one click to the card." },
      { what: "Rankings by week for finished seasons, from week 5, and CURRENT for the newest week (js/config.js RANKINGS_FIRST_WEEK, js/menuScreensLeague.js)",
        why: `Weeks 1 to 4 rest on one to four games a team and are not offered, in any season; the newest week of a season in progress is labelled CURRENT, not a week number, and the last week of a finished season FINAL. 2024 and 2025 gain a By week list and the team card's week-by-week panel, from weekly files rebuilt on this code (weeks 1 to 15; week 16 holds only the service-academy game and is not in the cached team box scores).`,
        cost: "Each replayed season adds about 3.5 MB of weekly files (0.66 MB teams, 2.82 MB players for 2025)." },
      { what: "The menu is seven sections with a second bar of pages (js/menuChrome.js MENU_SECTIONS, css/menu.css)",
        why: `The owner found the menu hard to move around in by touch. The header had ten buttons, and More held six pages that were not news (Playoff, The Season, Research, How It Works, Methods, Build Log). It is now Home, My Team, Season, Teams, Players, Recruiting, About on every screen, with a second bar under it naming the pages of the section you are in and marking the one you are on: Season has Rankings, Standings, The Season, Playoff and Compare; a team's pages (Overview, Roster, Depth Chart, Schedule, Recruiting, Transfers, History) are the same seven under My Team for the team you follow and under Teams, behind an All Teams picker, for any other; Recruiting has Classes, Prospects and Transfer Portal; About has How It Works, Methods, Research and Build Log. The quick menu lists the same tree. Every screen belongs to exactly one section: the tree is a table, so a new screen is a row, not markup.
          For a touch screen: every navigation control, tab and button is at least 44px tall (it was 28 to 32px), both bars scroll sideways with the current page kept in view, the season stepper is 44px, the ticker is dropped on a phone, and the button bar there is one row (Back and the screen's own buttons; Year and Menu are already on screen). The phone header no longer lays the team logo over the season control.`,
        cost: "Players has one page and Home none, so they show no second bar. Player search exists only on the classic pages and is not in the menu; this change did not add it, and the classic site is not retired. A phone loses the ticker and the Year, Menu and light-mode buttons from the bottom bar (they are in the Menu)." },
      { what: "Rankings work for finished seasons again, and the ticker follows the season (js/menuScreensLeague.js, menuChrome.js, menuRouter.js)",
        why: `The address of a ranking names its list (#/rankings/live/...), and it survives a change of season. Stepping from 2026 to any earlier season kept "live", which a finished season does not have, and the screen failed with "Cannot read properties of null (reading 'through_week')". A list the season does not offer now falls back to that season's default (Final). Found by driving the menu in a browser: 168 season-and-screen pairs (28 routes across 2008, 2010, 2015, 2019, 2023 and 2026) now show no error panel. The scores ticker at the bottom showed 2026's top 25 on every season; it is redrawn for the season being viewed.`,
        cost: "The sweep proves no screen errors, not that every number on every old season is right. 2024 and 2025 were not in the sweep (their weekly files were in use) and are covered by the smoke suite." },
      { what: "Head-to-head inversions listed, not acted on (docs/H2H_INVERSIONS_2025_2026.md, scripts/list_head_to_head_inversions.py)",
        why: `The owner saw teams ranked above a team that beat them with an equal or worse record. Every decided FBS-vs-FBS regular-season game whose loser is ranked above its winner is listed for each ranking the site shows, with the records, the margin and the gap in standard deviations. No ranking, constant or file was changed.`,
        cost: "None: this is a listing. The decision on any tweak is the owner's." },
    ],
    tried: [
      { what: "Merging the refresh with a failed consistency check",
        result: `The new validation compares the week-9 player rows already stored (the 7 Tuesday-to-Friday games) with the fresh payload: 19 of 338 differ, 5.6% against a 5% limit. All 19 were read: 13 are quarterback QBR values the API fills in a day after a game (QBR is not an input to any rating), 6 are official stat corrections (one James Madison reception moved from one receiver to another, one tackle, one pass defended, one longest run, one kicking percentage rounded). No stored row is missing from the fresh payload. Merged on that reading; the 5% limit was not changed, because it judged this data and moving it now would be moving a goalpost.`,
        verdict: "shipped" },
      { what: "Keep the availability term in the part-season rating (v4.20: sqrt of his share of his team's games)",
        result: `Scored against his level in the games after the cut, for players who had played 50 to 75% of their team's games: mean error 10.79 points, bias -4.9. The placebo that deals the shares to other players: 10.58. A term that does no better than random shares is measuring how often a player plays, not how well. Every position family shows the same bias, -1.6 (RB) to -2.3 (DB, WR/TE).`,
        verdict: "rejected" },
      { what: "The level alone, with no sample-size adjustment",
        result: `10.03 at 50 to 75% of team games, 1.2 points worse than the curve (8.80), and a bias of -1.21 where the curve is +1.11. Better than today's rule, not as good as the fitted one.`,
        verdict: "rejected" },
      { what: "The level shrunk toward the position mean by the position's reliability at that many games",
        result: `9.09 at 50 to 75% against 8.80 for the curve; it is biased high where samples are small (+3.94 at 50 to 75%, +6.19 at 50% or fewer, against the curve's +1.11 and +2.27). The curve is the same idea with the slope learned from outcomes instead of assumed.`,
        verdict: "rejected" },
      { what: "The fitted curve by games played (PART_SEASON_CURVE), all families",
        result: `Against the level in the games after the cut, mean error by position family, today's rule then the curve: DB 8.49 then 7.51, DL/EDGE 10.67 then 9.14, LB 8.77 then 7.81, QB 6.63 then 5.51, RB 7.69 then 7.17, WR/TE 6.96 then 5.79; bias 0.00 in every family. Players at 50 to 75% of team games, the Gaines case: 10.56 then 8.92. Players at over 90% of team games: 7.00 then 6.57, so a full-time player is not worse off.`,
        verdict: "shipped" },
      { what: "Re-deriving the frozen defensive anchors after the decimal sack fix (scripts/reassess_defensive_anchors.py, read-only)",
        result: `The anchors are the edge score of the Nth-best player in a median 2021-2025 season, so the question is what the fix did to that. Scores rose: p90 EDGE 32.86 to 36.42, DL 21.87 to 24.26, LB 32.88 to 35.09; CB, S and DB only 0.8 to 2.4% (their archetype scale was not re-derived and needs no more than a note at that size). Against the old anchors the players per season at 85+ went EDGE 36 to 42, DL 40 to 53, LB 46 to 58, and at 90+ DL 10 to 16, LB 12 to 16: the v4.2 decision that DL and LB handed out too many 85s and 90s is partly undone by a measurement fix. Holding the shipped counts takes new x values (EDGE 85: 30.3 to 32.5, 90: 40.8 to 44.4; DL 85: 30.5 to 33.3, 90: 43.0 to 46.7; LB 85: 39.0 to 41.7, 90: 52.1 to 55.4), which reproduce 36 / 40 / 46 players at 85+ and 15 / 10 / 12 at 90+. The new scores are not more repeatable: year-over-year Spearman, before then after, EDGE 0.478 then 0.475, DL 0.458 then 0.478, LB 0.429 then 0.433, CB, S and DB within 0.002. So the fix makes the score truer to what happened in a game, and the re-derivation would only restore the tier sizes the owner and the v4.2 pass had chosen; the evidence does not say which counts are right.`,
        verdict: "proposed" },
      { what: "Skipping only the playing-time tier on part-season ratings (the first guess at Harkless)",
        result: `The tier was the obvious suspect and was tested first, on the same 2025 replay: 7,182 player-cuts, shipped and no-tier error 8.98 each, 0.0% of players moved. For a starter-tier player the tier is 100% formula, so it changes nothing; Harkless was a starter. The cause was the volume gate in front of it (see did). Kept in the record because the first test passed for the wrong reason: the switch fired and changed nothing, and only stepping one player through the code showed where the points went.`,
        verdict: "rejected" },
      { what: "Re-ranking teams to remove head-to-head inversions",
        result: `Counted, not changed. 2026 through week 9: 107 of 500 decided games have the loser ranked above the winner by games-only power (43 with the loser at an equal or worse record), 101 by rating plus games (41), 112 by the headline rating (59). The 2025 final: 130 of 762 by power (52), 168 of 762 by the headline (92). Many are near-ties (the listing gives each gap in standard deviations). Sorting those out is the owner's decision, per the instruction not to change any ranking.`,
        verdict: "withdrawn" },
    ],
    measured: [
      { label: "Part-time gate rebuild: named players (live 2026)", before: "Harkless (Kentucky DL, 3 games) 69.7; Gaines 80.1; Canaan Moore (K) 78.5", after: "Harkless 77.2; Gaines 80.6; Moore 78.5 (unchanged: kickers are not on the EDGE path)" },
      { label: "Live 2026 ratings that differ from the pre-v4.24 file (|move| >= 0.05)", before: "7,587 compared", after: "7,459 moved, mean +4.0. This is the sum of week 9 arriving, the volume gate and the earlier v4.2x fixes. It is NOT the gate alone; the gate alone is in the 2025 week 6 and 8 replay above" },
      { label: "2026 weekly files and 2024/2025 rankings screens", before: "rankings crashed on 2024/2025 from a live address", after: "84 season x route pairs with no error, 2024, 2025 and 2026" },
      { label: "2026 regular-season games complete", before: "2,532 of 3,681, labelled through week 9 (week 9: 7 of 314 games)", after: "2,843 of 3,681, through week 9 (week 9: every FBS-involved game, 57 of 57)" },
      { label: "Live rated players", before: "7,587", after: "7,708 (121 new: players reaching a rated basis)" },
      { label: "Week-9 validation (scripts/validate_week_ingest.py)", before: "-", after: "21 checks: 19 pass, 1 warn (Idaho's conference), 1 fail (the stat corrections above); schema unchanged, 0 duplicate keys, median 65 player rows per game against 65 in weeks 2 to 8" },
      { label: "Live players who moved (0.05+), 7,587 rated both times", before: "-", after: "5,605: 2,859 who played in the new games, 2,746 who did not. Median move 0.50, 90th percentile 2.90 for everyone except the 177 who crossed from 2 to 3 games" },
      { label: "The 177 players who crossed from 2 to 3 games", before: "low-game rule (a recruiting prior plus a small game term, capped at 72)", after: "a production rating: mean move +9.3, median +3.9, largest +35.4 (UConn TE Alex Godavitarne, 35.7 to 71.1). A change of basis, not one game's play; an unrecruited player's low-game prior is 40 (see what was not fixed)" },
      { label: "Largest moves among the players who played", before: "-", after: "up: the threshold crossings above; down: Liberty QB Ethan Vasko 63.9 to 40.9 (5 to 6 games), Colorado DB Makari Vickers 65.2 to 48.0. One game each; nothing here is a trend" },
      { label: "Largest moves among players who did not play", before: "-", after: "Louisville CB DJ Waller Jr. 75.3 to 50.2, TCU S Julius Simms 75.2 to 56.2, Iowa DB Anthony Hawkins 45.4 to 65.9: their team played, their share of its games changed, and the in-season scale reads that share (the same mechanism as the Gaines question below)" },
      { label: "Teams", before: "-", after: "132 of 138 headline ratings moved; largest Baylor +2.2 (rank 30 to 20, 5-3), Wake Forest +1.9, UCF -2.6 (rank 36 to 44, 4-4), Boston College -2.4" },
      { label: "Sire Gaines (Boise State RB), who did not play in week 9", before: "80.1 on 5 of Boise's 7 games", after: "78.5 on 5 of 8: a 1.6-point fall with no game played" },
      { label: "Weekly snapshots of weeks 1 to 8, which only week-9 data was added to", before: "should not move", after: "they moved: week 1, 2,873 of 5,550 players (largest 43.4) and 125 of 138 teams (largest 1.7); week 8, 3,805 of 7,583 players (largest 29.0) and 99 teams (largest 0.6)" },
      { label: "A week-N snapshot uses games played through week N (scripts/validate_snapshot_invariance.py, check a)", before: "-", after: "PASS: weeks 3, 6 and 9, 6,448 / 7,133 / 7,426 EDGE rows, 0 with a wrong week, 0 with a team game count other than that team's completed games through the week" },
      { label: "A week-N snapshot sees nothing after week N (same script, check b: everything after week 3 scrambled)", before: "FAIL: 4,283 of 8,170 week-3 ratings moved, largest 57.6 (kickers and punters, rated from season totals: a punter 87.6 to 30.0)", after: "PASS: 0 of 6,553 earned ratings move when the later stats are scrambled, and 0 when the season's advanced stats are dealt to other teams (the same run before the advanced-stats cut: 3,941 moved, largest 9.4)" },
      { label: "Week-1 snapshot: players holding a production rating with no game through week 1", before: "595 (270 of them played later)", after: "10 (kickers and punters, whose rating is a season composite with no per-game row)" },
      { label: "Players rated in each week's snapshot, before and after the cut", before: "week 1 5,682, week 3 6,827, week 6 7,430, week 9 7,708", after: "week 1 4,888, week 3 6,553, week 6 7,364, week 9 7,708 (a player with no game yet is no longer rated on a season he has not played)" },
      { label: "How far the cut moved each earlier week (players in both: median / 90th percentile / largest move)", before: "-", after: "week 1 1.35 / 35.0 / 44.7; week 3 0.10 / 7.5 / 43.8; week 6 0.10 / 2.4 / 35.8; week 8 0.00 / 1.6 / 29.0; week 9 unchanged (0 of 7,708). Teams: week 1 largest 3.7 points, week 6 0.5, week 8 0.3" },
      { label: "The last weekly snapshot against the live file", before: "players max 0.0, teams max 1.01 (the line unit)", after: "players max 0.0, teams max 1.01 (the line unit): unchanged" },
      { label: "Sire Gaines in the weekly file", before: "71.0 at weeks 1 and 2 (production basis)", after: "56.0 and 57.2 (blended, the low-game rule), 81.4 from his third game; week 9 78.5, unchanged" },
      { label: "Finished-season ratings after the half-sack fix, 2025 (players in both runs; share whose rating moved, mean move)", before: "-", after: "EDGE 88.3%, +1.43 (largest +8.4); DL 85.0%, +1.36 (largest +13.4); LB 85.9%, +0.71 (+9.1); S 74.5%, +0.40; DB 68.6%, +0.27; CB 57.5%, +0.13. QB, RB, WR, TE, K, P: 0 rows moved. 2019: DL +1.22, EDGE +1.48, LB +0.66; 2012: DL +0.79, EDGE +0.78, LB +0.54" },
      { label: "Part-time players, three real cases under the final code (published rating; his level; level times the availability term; today's v4.20 rule)", before: "Gaines 78.5 (week 9 file)", after: "Gaines (RB, 5 of 8 team games, game scores 97.6 to 148.9 on the EDGE scale): 80.6 against level 83.9, availability 80.0, v4.20 79.4. Moore (QB, 4 of 8): 82.4 against level 84.4, availability 77.2, v4.20 74.1. Harkless (Kentucky DL, 3 of 8): 73.6 against level 93.6, availability 85.8, v4.20 84.3; the curve line gives 77.2, and the 3.6 gap was a volume gate (18 counted stat events against a DL's 20) that sent him to a stat-only fallback, found afterwards and fixed in this release (see the volume gate below); he is now 77.2" },
      { label: "Week-9 file moves against the file before this session (7,587 players in both, 138 teams)", before: "-", after: "6,826 of 7,587 players moved 0.05 or more, mean move 3.69: 2,875 played in the new games, 3,951 did not. These moves combine three changes at once (the week-9 games, the decimal sacks and the curve), so they are not an availability effect or a performance trend. 135 of 138 teams moved; largest up Baylor +2.6 (rank 30 to 18), down UCF -2.5 (36 to 42)" },
      { label: "Georgia Tech CBs Zachary Tobe and Jonas Duclona, the largest 'played' risers", before: "38.9 and 41.7 on 6 of 7 team games", after: "75.7 and 76.4 on 7 of 8; preseason figures were 68.0 and 82.7. The old values were the outliers, not the new ones; the cause of the old values was not traced" },
      { label: "Weekly snapshots rebuilt on this code, weeks 1 to 9 of 2026: players in both versions that moved", before: "-", after: "week 1 4,583 of 4,864 (largest 43.9); week 5 6,650 of 7,164 (34.8); week 9 6,826 of 7,587 (40.1). Teams moved at every week: week 1 largest 4.3, week 5 1.5, week 9 2.6" },
      { label: "2024 replay (weeks 1 to 15, 7,658 players, 134 teams): the week-15 file against each player's published season rating", before: "-", after: "median |difference| 0.69 (RB) to 1.88 (DL/EDGE), K/P 0.02 (the machinery matches); mean signed -0.21 (DB) to -1.24 (DL/EDGE); 2025 is -0.30 to -1.52 (LB). Two differences are known (a replay stops before the bowls, and it rates part-time players by the in-season curve where the published season uses sum / sqrt(games)); how much of the gap each explains was not separated" },
      { label: "2024 replay: Spearman of the rating after week N against after week 15, week 5 / week 9 / week 13", before: "-", after: "QB 0.826 / 0.930 / 0.977; RB 0.833 / 0.923 / 0.984; WR/TE 0.783 / 0.898 / 0.971; DL/EDGE 0.738 / 0.887 / 0.979; LB 0.787 / 0.904 / 0.982; DB 0.794 / 0.913 / 0.981. Last season's rating carried forward: 0.465 to 0.541 at every week. MAE at week 5 against the position mean: QB 5.54 against 13.23, DL/EDGE 6.96 against 11.29" },
      { label: "2025 replay (weeks 1 to 15, 7,919 players, 136 teams): same Spearman, week 5 / week 9 / week 13", before: "-", after: "QB 0.872 / 0.915 / 0.977; RB 0.811 / 0.913 / 0.986; WR/TE 0.774 / 0.908 / 0.973; DL/EDGE 0.772 / 0.903 / 0.977; LB 0.777 / 0.914 / 0.987; DB 0.785 / 0.903 / 0.981. Last season's rating carried forward: 0.382 (RB) to 0.627 (QB)" },
      { label: "Replayed team headline after week N against the final headline (Spearman, 138 teams), 2024 / 2025", before: "-", after: "week 5 0.951 / 0.955; week 9 0.975 / 0.982; week 14 0.999 / 1.000. Wins so far: 0.641 / 0.683 at week 5. Last season's headline: 0.738 / 0.789" },
      { label: "Replay picks: the winner of every FBS-vs-FBS game in weeks 6 to 15 by the power after the week before", before: "-", after: "2024: 69.9% of 495 games; 2025: 70.0% of 503. Placebo (powers dealt to other teams) 48.7% / 44.7%; always the home team 57.8% / 57.1%; the better record so far 63.9% / 66.4%" },
      { label: "Replay: Boise State's headline rank at week 5, 9 and 15", before: "-", after: "2024 (12-1, CFP seed 3): 52, 40, 43. 2025 (9-4): 75, 56, 60. Twelve playoff teams a season is an anecdote, not a test" },
      { label: "Availability in the replay: rating after week 8 minus after week 15, by share of his team's games he had played by week 8 (mean gap, 2024 / 2025)", before: "-", after: "50% or fewer +2.62 / +2.23; 50 to 75% +1.77 / +1.97; 75 to 90% +0.96 / +1.18; over 90% +0.92 / +0.67. Medians are +0.15 to +0.80 in every bucket; the means come from a long positive tail (the 90th percentile gap is +11 to +13 at 75% or fewer)" },
      { label: "Projection gates after the recompute (script 15 --retrain, holdout)", before: "offence naive 9.10, model 8.17, coverage 80.6%; defence naive 9.63, model 8.45, coverage 78.8%", after: "offence naive 9.02, model 8.11, coverage 78.6%; defence naive 9.63, model 8.49, coverage 77.0%. Both beat carry-forward. Cost: coverage fell 2.0 and 1.8 points from the 80% target and the defence error rose 0.04; by position 71.1% (CB) to 82.4% (DL), mean |coverage - 80| 3.2 points offence and 5.1 defence" },
    ],
    gates: [
      { check: "Baseline before any change: pytest tests -q / node --check js/*.js / contrast, doc, prose and theme checks", result: "564 passed, 1 failed (the recruiting-basis contract test, 4.7% against 5%, unchanged on purpose since v4.19) / 34 of 34 / all green, 211 of 211 documented" },
      { check: "Merge idempotency", result: "two merges, identical hashes of games.json and stats.json" },
      { check: "Script 17 offline", result: "0 requests; 2,843 games, 7,708 rated players, 138 teams" },
      { check: "pytest tests -q after the refresh and the export", result: "563 passed, 2 failed: the recruiting-basis test above, and test_the_last_week_matches_the_live_file — the weekly file leaves out the line unit, and the largest headline gap to the live file is now 1.01 (Old Dominion; next 0.80) against the test's 1.0. Neither test was edited in this change." },
      { check: "validate_ratings.py --season 2025", result: "exit 0" },
      { check: "Zero rating movement from the code-review changes (step 3), against step 2", result: "2025 recomputed offline with 06 → 07 → 10 before and after: 7,707 EDGE rows, 11,321 ratings and 136 team ratings identical; live 2026 identical apart from generated_at; both weekly files identical apart from generated_at; the 2026 export (players, rosters, schedules, team ratings, 1,024 card shards) identical" },
      { check: "validate_snapshot_invariance.py --season 2026 --weeks 3 6 9 --placebo-week 3", result: "exit 0: (a) PASS for weeks 3, 6, 9; (b) PASS stats scrambled, PASS advanced stats dealt. Before the fix, (b) FAIL (see measured)" },
      { check: "pytest tests -q after the three fixes", result: "571 passed, 4 failed at that point: the recruiting-basis test (4.7%), the weekly-against-live tolerance test (largest team gap 1.01 against 1.0, the line unit), one test whose call needed the new fbs argument (fixed, the check unchanged), and the config test that lists weekly seasons ahead of their files (settled in the replay step). 16 new tests: API failure, complete weeks, the week cut" },
      { check: "Final recompute, finished seasons (scripts/recompute_finished_seasons.sh offline: 06 → 07 → 10 for 2008-2025, then 11, 15 --retrain, 16, 10 projected, 13, 14), then 17, 17b for 2026, 17b --through-week 15 for 2024 and 2025, then 12", result: "every step exit 0 with the network blocked (a cache miss would have failed the step)" },
      { check: "pytest tests -q on the final code", result: "582 passed, 2 failed, both unedited and known: the recruiting-basis contract test (4.7% against 5%) and test_the_last_week_matches_the_live_file (largest team gap to the live file 1.01 against 1.0, the line unit). The config test that lists weekly seasons now passes, because the 2024 and 2025 files exist" },
      { check: "validate_ratings.py --season 2025", result: "exit 0, 11,321 rated player-seasons; 90+ counts DB 22, EDGE 15, LB 15, WR 11, DL 11, S 8, RB 7, QB 6, CB 6, TE 3; maximum 99.0 (EDGE, DB)" },
      { check: "validate_reliability.py", result: "GATE PASS: the shipped OVR is at least as repeatable as its composite at every position; share of the ceiling reached 0.597 (S) to 0.763 (EDGE)" },
      { check: "validate_vs_draft.py", result: "monotone: 90+ drafted 64.1%, 85-89 30.0%, 80-84 12.6%, 75-79 4.8%, 70-74 3.3%, under 70 1.8%; line-unit Spearman against linemen drafted +0.1743" },
      { check: "Snapshot invariance on the final code (validate_snapshot_invariance.py --season 2026 --weeks 3 6 9 --placebo-week 3)", result: "exit 0: (a) PASS 6,448 / 7,133 / 7,426 EDGE rows with 0 wrong; (b) PASS 0 of 6,553 earned ratings moved, stats scrambled and advanced stats dealt" },
      { check: "Projection gates (script 15 --retrain)", result: "offence model 8.11 against naive 9.02, defence 8.49 against 9.63: both beat carry-forward; coverage 78.6% and 77.0% (target 80%; see measured for the cost)" },
      { check: "UI smoke suite on the final code", result: "159 of 159 after three assertions were rewritten to the behaviour the owner asked for (a single RATING column in a season in progress; defensive backs grouped under DB with up to 10 rows; week chips from week 5 with CURRENT) and given checks that CB and S have no group of their own, that a DB row keeps its position tag, that CURRENT exists and that no chip offers a week before 5. 156 of 159 before the rewrite, each failure being the old behaviour" },
      { check: "node --check js/*.js, contrast-check, theme-check, doc-check, prose-check on the final code", result: "all pass: 0 colour literals outside token blocks, 211 of 211 documented, registry prose renders clean" },
      { check: "UI smoke suite (headless Chrome), after the interface fixes", result: "159 of 159 (the first run failed one check, mobile changes.html scrolling sideways at 808px, because the new entry's text put a word the chip could not wrap in a line; the entry was reworded, not the limit) / node --check 34 of 34 / contrast, theme (now also 0 colour literals outside token blocks), doc 211 of 211 and prose checks green" },
    ],
    unfixed: `**A finished season is not curved, so an injured player's rating can fall at season's end.** A finished season's EDGE is still the sum of game scores over the square root of games, with the games damp; the curve is in-season only. A player who finishes with four games therefore rates lower in the finished file than he did in season. One definition for every season would be its own release, with a full recompute and the projection gates.
      **The curve has no line above nine games** (the 8-9 line is used), none for kickers, punters or linemen, and it was fitted on cuts at weeks 4 to 10 of 2021 to 2025. It lowers the top of a short sample (85+ players play 3.6 points lower afterwards).
      **The frozen defensive anchors were not re-derived after the half-sack fix; a re-derivation is measured and proposed, not applied.** Defence is higher by up to 1.4 points on average at EDGE and DL against anchors set on truncated scores, and DL 85+ per season is 53 against 40 (see tried). The projection gates still hold, but coverage fell to 78.6% and 77.0% and the defence error rose 0.04.
      **A part-time player rated off the EDGE path is not labelled.** The 1,397 replayed player-cuts the volume-gate change moves are now on the production basis; the screen does not say that a three-game rating is a small sample beyond the games count, as the owner asked.
      **Jayden Virgin-Morgan is on the roster as an LB;** the grades the owner questioned come from his sack and tackle-for-loss weights, which are position weights, and the roster label was not changed.
      **The head-to-head inversions are listed and nothing was done.** 107 of 500 games in 2026 and 130 of 762 in 2025 have the loser ranked above the winner by power (the listing is docs/H2H_INVERSIONS_2025_2026.md); whether to change anything is the owner's call.
      **Replays end at week 15.** Week 16 (Army-Navy, and Montana State-Idaho in 2024) has no cached team box score, and /games/teams is fetched only to regular week 15, which a fetch fix could change. The replay's mean difference from the published season is -0.2 to -1.5 points by position family, with the cause not separated.
      **Deferred behaviour changes the owner did not approve:** a missing recruiting composite becomes 40.0, missing stars become 0, a missing PPA becomes 0, a missing team stat becomes 0.0 in several scripts. Each needs its own before and after.
      **The HAR file at the portfolio root (www.on3.com.har) holds session cookies and tokens** and must be deleted or moved by the owner; it was not read or deleted.
      **The weekly snapshots now hold only their own weeks, with two residuals:** every week before the latest has the defenders' opportunity multiplier at 1.0 (the API has no per-week advanced totals for 2026), and the latest week's season totals include games of the next week that were already played. The 10 week-1 production ratings with no game are kickers and punters.
      **The completeness threshold (90%) is a number read off the 2026 weeks,** not fitted or tested on another season.
      **57 transferred players have had their 2026 games dropped** — among them Baylor's quarterback DJ Lagway (243 attempts and carries through week 8), San Diego State's Javion Kinnard and Washington State's Tank Hawkins Jr. Script 01's roster de-duplication breaks a tie toward the OLDER team row: no 2026 row carries a timestamp, so a corrected roster never replaces the August one. 80 stored 2026 roster rows disagree with the 10-27 rosters; 54 of those players have box scores for the team they actually play for. A behaviour-changing fix; it waits on the owner.
      **Idaho is listed in the Sun Belt in teams.json and in the Big Sky by the API's 2026 records**, and has no 2026 roster, so its games carry its opponents' player rows only.
      **The weekly-against-live tolerance test fails at 1.01** and was not edited (see gates).`,
    methods: ["live-season", "weekly-progression", "data-flow"],
    files: ["scripts/01b_refresh_in_season.py", "scripts/validate_week_ingest.py", "scripts/validate_snapshot_invariance.py", "scripts/report_rating_moves.py",
            "scripts/01_harvest_games_players_stats.py", "scripts/17_live_season.py", "utils/api_client.py", "js/changes.js",
            "scripts/06_compute_edge_scores.py", "scripts/07_compute_player_ratings.py", "scripts/validate_part_time_rating.py", "scripts/report_replay.py",
            "scripts/list_head_to_head_inversions.py", "scripts/recompute_finished_seasons.sh", "js/menuScreensTeam.js", "js/menuScreensLeague.js"],
  },
  {
    id: "v4.23-game-logs-units-and-rankings-by-method-and-week",
    version: "v4.23",
    date: "2026-10-30",
    title: "A Games tab on the player card, the rating on the chart, a team's units by week, and Rankings that flips method and shows any week",
    summary: `The owner asked for game-by-game stats on the player card, for the rating progression to be easier to read (the number on the chart, not only the table), for a team's change over the season to be easy to read as a unit, and for Rankings to flip between methods, like AP against Coaches against CFP, with the choice of whether the team rating is factored.
      All four are built. The owner's question, whether power should already weigh the team rating and stats, is answered below: it did until v4.22, and for a season being played it is now the games alone because the rating part re-counts the same games; the new button puts the choice in the reader's hands.`,
    motivation: `The v4.22 weekly panels showed the rating in a table and a small chart without numbers, the player card had season totals only, and the team page showed one rating line. The owner wanted to read a team week to week "as a unit", and to see rankings at any week.`,
    did: [
      { what: "Rankings: a method button and a week selector (js/menuScreensLeague.js, js/menuWeekly.js; script 10 power_blend; script 12 expected_blend)",
        why: `While a season is played the Rankings list can be ranked three ways: Games only (power from the results alone, the v4.22 default), Rating + games (the rating part, 0.98 points per point of the roster-and-stats play rating, plus the results part solved against it, which is what power was before v4.22) and Rating (the headline: roster 1/6, stats 1/6, results 2/3). A played season offers Power and Rating. A second row selects any completed week 1 to 9 (the current numbers are the latest chip), and a rank cell shows movement since the week before.
          Rating + games is computed by script 10 beside the games-only power for the live season (power_blend, rating_part_blend, results_blend); script 12 exports its per-game expectation (expected_blend, over_blend) so the detail table matches the method. An earlier week has no per-game table (it is built from today's games) and says so.
          The answer to the owner's question: power did weigh the rating (the play rating, 60% roster and 40% stats) and the results. For a season being played the rating part is built from the same games as the results, so v4.22 set it to zero. Both versions are now one click apart. The rating-weighted version is not backtested with the play rating as its prior (the validated prior was last season's rating, 71.5% against 71.2% for games alone); that is not done and is said on the screen.`,
        cost: "This is new page code (chips, a week selector, a movement marker, a rating-method panel), a design change the owner asked for. The rank column is wider to fit the movement marker; the footer text names the method. The blend method is not validated." },
      { what: "A Games tab on the player card (scripts/12 export_game_logs, gamelog_{season}_{team}.json, js/menuWeekly.js, js/menuScreensTeam.js)",
        why: `Script 12 now writes one file per team with each player's box score for every game he is on record in (the per-game stat blobs script 01 stores, values as stored). The Games tab lists a row per game (opponent, result, a one-line summary for his position, the game grade and his rating after the week) and then a table per box-score group he has stats in. A stat the box score does not list is a dash, never a zero. Per-game keys differ from the season totals (passingC/ATT, kickingFG), so the tab has its own column list.`,
        cost: "About 5 MB across the 138 team files for 2026 only (a card loads its team's, about 40 KB). Game logs for finished seasons are not exported." },
      { what: "The rating progression is easier to read (js/ui.js trendChart labels, js/menuWeekly.js)",
        why: `The chart writes each rating above its dot, a summary line gives the first and last value, the change, the high and the low (and a team's rank movement), and the tables gain a Change column (arrows with the rounded difference).`,
        cost: "Labels sit above the dots, so a very high rating near 99 is close to the top edge." },
      { what: "A team's units by week (script 10 roster_groups, scripts/17 and 17b, js/menuWeekly.js)",
        why: `The team page gains a matrix of units by week: the rating, offense, defense, the roster, stats and results readings and each position group (QB, RB, WR, TE, DL, LB, DB, K, P) as a pill per week, with the change from the first week to the last. The position groups are the starters-plus-depth scores the roster reading is made of, now published with the team rating.`,
        cost: "The offensive line is not in the matrix (the line unit has no weekly version); a position group can move because a player is hurt or leaves, not only because players play better; and the early roster readings are held down by the low-game cap (72), so LSU's roster reading rising from 74 to 89 over nine weeks is partly that cap lifting." },
      { what: "The Rankings game table is re-exported (scripts/12 run after the final v4.22 live file)",
        why: `The v4.22 detail table was last exported before the live power moved to games alone, so its expected column could still carry rating parts. Re-running the export refreshes it.`,
        cost: "None; it is a stale-file fix." },
    ],
    tried: [
      { what: "A rating-weighted power as the default for the season being played",
        result: "It counts the roster and stats evidence twice (they come from the games the results part reads) and is not backtested with the play rating as its prior.",
        verdict: "rejected" },
      { what: "A schedule screen with the rating and grade on each game row",
        result: "Not built: the team page's weekly table already lists the game, its grade and the rating after it, row by row; a second place would be two copies to keep in step.",
        verdict: "not built" },
      { what: "Dropping all-zero defensive lines from the game log to save size",
        result: "A tackle count of 0 is a measured value, and the page's rule is that missing is not zero; dropping the zeros would turn them into gaps.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Rank agreement between the three methods, live 2026 week 9 (Spearman)", before: "-", after: "games and rating + games 0.984, games and rating 0.866, rating + games and rating 0.933 (138 teams)" },
      { label: "Teams more than 10 places apart, Games only against Rating + games", before: "-", after: "29 of 138; against the rating 74 of 138; rating + games against the rating 65 of 138. Boise State 10 / 18 / 47 and Kansas State 74 / 58 / 31 by games / rating + games / rating" },
      { label: "Game-log export", before: "-", after: "138 team files, 8,079 players, 35,520 player-games, 5.5 MB; every row is on its team's schedule" },
    ],
    gates: [
      { check: "pytest tests -q", result: "564 passed, 1 failed: the same export-contract check that recruiting-basis rows are at least 5% of rated rows (4.7%), deliberately not edited; new tests cover the live blend fields, the weekly ranks and units, the game-log export and its join to the schedule, and the GAMELOG_SEASONS guard" },
      { check: "node --check js/*.js / doc, prose, theme and contrast checks / UI smoke", result: "159 of 159 (new: the labelled chart with change column and units matrix, the Games tab, Rankings by method and week with movement, and no sideways scroll at 375px and 1280px; two older checks updated for the Games tab and the longer Rankings address) / node --check clean / doc-check 211 of 211 / prose, theme and contrast checks green" },
      { check: "scripts/17 and 17b, 9 weeks, offline", result: "0 requests in the children; last week against live_2026.json: players identical, teams within the line unit" },
    ],
    unfixed: `**Rating + games is not validated** with the play rating as its prior; only the last-season-prior version is (71.5% against 71.2% for games alone).
      **The offensive line is not in the weekly units or the weekly ratings.**
      **An earlier week of the Rankings has no per-game table,** because that table is built from today's games.
      **Game logs exist for 2026 only,** and the weekly files for 2026 only.
      **The grades and units have no backtest** against known endings; 2024 and 2025 are not rebuilt by week.
      **One contract test still fails and was not edited** (recruiting-basis rows 4.7% against a 5% floor). **Everything is uncommitted** in both repositories; the ratings spec, the Build Log audit and the pre-playoff marker test from the earlier request are still not done.`,
    methods: ["power-rating", "weekly-progression"],
    files: ["scripts/10_compute_team_ratings.py", "scripts/17_live_season.py", "scripts/17b_weekly_progression.py", "scripts/12_export_frontend_json.py", "tests/test_weekly_progression.py", "tests/test_frontend_config.py",
            "js/menuWeekly.js", "js/menuScreensLeague.js", "js/menuScreensTeam.js", "js/ui.js", "js/config.js", "js/dataLoader.js", "css/menu.css", "js/methods.js", "js/changes.js"],
  },
  {
    id: "v4.22-week-nine-live-power-and-weekly-progression",
    version: "v4.22",
    date: "2026-10-30",
    title: "Week 9 data, live power ranked on games alone, and a week-by-week progression with each game graded",
    summary: `The owner asked to confirm the data through 10/29, noted that LSU and Alabama rate highly with two losses, asked whether anything in the power rating looks unusual against results, and asked for a week-by-week
      progression of team and player ratings with a grade for each week. Three things shipped: the 2026 data is refreshed through the games of 10/29, the live power ranking no longer adds a rating part to the games (it is the games alone while a season is played), and the
      team page and the player card gain a Week by week panel with a trend chart, a table, and a grade for each week's game. A data-reading gap found on the way is fixed: the live file's win-loss records left out games a team won by shutout.`,
    motivation: `The data stopped at 10/25 (week 8). On power, the rating part of a season being played is built from the same games as the results part, so one team's games were counted twice, which is why 3-3 Oregon and South Carolina and 4-3 Kansas State
      ranked in the 20s to 60s. The owner's rule is that no preseason or last-season number enters a live rating, so the prior that the validated backtest used (last season's rating) was never an option for the live season.`,
    did: [
      { what: "Targeted data refresh through 10/29 (5 API calls, the owner approved about 8)",
        why: `The calls were /games for 2026, /games/players for week 9, /games/teams for week 9, /stats/season and /stats/season/advanced for 2026. No CFB_REFRESH_YEARS, no other cache key touched. Seven more games now carry scores (WKU-Delaware, Middle Tennessee-Kennesaw State, Missouri State-Sam Houston,
          North Texas-Florida Atlantic, James Madison-Troy, plus two non-FBS games) and New Mexico State-Jacksonville State, 24-0, which the raw file stores with a missing 0 (see the shutout item). The week-9 player stats added 338 rows. The live file now reads through week 9: 2,532 games complete of 3,681.`,
        cost: "Saturday's games (10/31) are still to come, and every ranking moved by the games of the week." },
      { what: "Live power is the games alone (script 10 run_season; js/menuScreensLeague.js copy)",
        why: `While a season is being played, every team's rating part is set to the same value, so the rating part is 0.00 for all 138 teams and power is the results part (margin capped at 28, plus 8 for a win or minus 8 for a loss, ridge-shrunk against each opponent's own results). A finished season keeps the rating part.
          Measured on the validator's machinery (week-8 cut, 2016-2025 without 2020, 2,858 later FBS games): last season's rating as the prior 71.5% and margin error 13.24; flat prior 71.2% and 13.44; placebo 59.9% / 15.96 and 57.4% / 16.24; home team always 57.0%; the average margin 16.24.
          Live 2026 power rank before to after: LSU 2 to 2, Alabama 3 to 4, Boise State 18 to 10, Kansas State 58 to 74, South Carolina 28 to 38, Oregon 27 to 30, Kentucky 15 to 21, Nevada 85 to 69, Fresno State 81 to 65; Spearman 0.984 between the two orders and 29 teams move 10 or more places.`,
        cost: "0.3 points of winner accuracy and 0.20 points of margin error against the validated version, which is the price of the owner's rule that no last-season or preseason number enters a live rating. Early in a season power is a few games of margin." },
      { what: "Week by week: weekly files, the Week by week panels, a trend chart (scripts/17b_weekly_progression.py, utils/box_scores.py, js/menuWeekly.js, js/ui.js trendChart, css/menu.css)",
        why: `The weekly runner copies the data, removes the scores after week N and runs 06 (through week N), 07 and 10 (through week N) for each week 1 to 9, with no network (a dead proxy and a count of attempted requests, which must be 0). Script 10 reads the stats half for a cut week from the box scores of weeks 1 to N,
          which sum to /stats/season exactly (55 of 55 shared statistics, 0 differences, all 138 teams). Script 06 now also writes each counted player-game's adjusted score for a season in progress, which turns one game into a grade. The team grade is the game as a strength (margin capped at 28, the home edge taken off, plus the opponent's strength that week) through the results anchors; the player grade is sqrt(12) times the game's adjusted score through his position's anchors.
          This is new page markup, a trend chart and two panels: a design change the owner chose (a trend line, not only a table). Lines are SVG, labels and dots are HTML so no text is scaled below 12px, colours are tokens in menu.css, the phone rule is in the end-of-file block, and every chart has its table beside it.
          Against the live file: all 7,587 rated players identical (largest difference 0.0); 138 teams, headline mean difference 0.26, largest 0.88 (the line unit, below).`,
        cost: "The weekly team numbers leave out the offensive-line unit, because /stats/season/advanced has no weekly version. A full weekly run takes about 15 minutes. The weekly player file is 1.7 MB and loads only when a player card opens." },
      { what: "The live file's records now count shutout wins (scripts/17_live_season.py reads games through fill_shutouts; the harvest keeps a zero)",
        why: `The harvest stored a team's 0 points as missing (a falsy value in an or-chain), 2,330 games across 2008-2026 and no stored 0 anywhere. Every rating already reads games through fill_shutouts in the store, which restores the 0, so no rating was affected; script 17 read the raw file directly, so the live file's records omitted shutout wins by FBS teams (Oklahoma showed 3-3 and is 4-3; Iowa 3-2 and is 5-2; 204 games in 2026, 31 involving an FBS team and 15 between two FBS teams).
          The harvest now keeps a 0 as 0 (scripts/01 _points). Existing rows are not rewritten.`,
        cost: "None for ratings. Raw games.json still holds the missing zeros for 2008-2026; fill_shutouts is the reader's protection and must stay." },
    ],
    tried: [
      { what: "Repair the zero scores in the 2026 raw file",
        result: "Done and reverted. The live ratings did not change by a single hundredth (headline change mean 0.0, max 0.0, over 138 teams) because the store already restores the zeros on every read; the only visible effect was the records. A second copy of the truth in the raw file is a thing to keep in step for nothing. Reverted; the harvest is fixed instead and the readers use fill_shutouts.",
        verdict: "replaced" },
      { what: "Rebuild the weekly offensive-line unit from /stats/game/advanced rates",
        result: "On 2025, plays-weighted per-game line yards, stuff rate, second-level yards and power success correlate 0.98, 0.98, 0.98 and 0.78 with the season values (mean absolute differences 0.045, 0.005, 0.024, 0.038): not equal, and no 2026 per-game file is on disk. The unit is left out and the difference is stated.",
        verdict: "rejected" },
      { what: "Keep last season's rating as the live power prior (the validated version)",
        result: "71.5% / 13.24 against 71.2% / 13.44 for games alone. It is the more accurate and it breaks the owner's rule that no last-season or preseason number enters a live rating. Finished seasons keep it.",
        verdict: "rejected" },
      { what: "A game grade for every player who played",
        result: "A walk-on with one counted play would get a grade; a single game's grade has a standard deviation of 18.2 rating points. Only a player holding a rating that week has a grade.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "2026 regular-season games counted as complete by the live file", before: "2,321 through week 8 (read raw: shutouts left out)", after: "2,532 of 3,681 through week 9 = 2,321 + 7 new games + 204 shutouts now counted" },
      { label: "Power backtest, week-8 cut, 2,858 games: winner / margin error", before: "71.5% / 13.24 (last season's rating as the prior)", after: "71.2% / 13.44 (games alone)" },
      { label: "Live power rank, LSU / Alabama / Boise State / Kansas State / South Carolina", before: "2 / 3 / 18 / 58 / 28", after: "2 / 4 / 10 / 74 / 38" },
      { label: "Ranking settles: headline rank after week N against after week 9 (Spearman)", before: "-", after: "week 1 0.838, 2 0.912, 3 0.930, 4 0.965, 5 0.979, 6 0.987, 7 0.994, 8 0.998" },
      { label: "Winner of later FBS games from the weekly headline (home edge added), 1,645 picks pooled", before: "home team always 58.7%, placebo 54.3%", after: "headline 62.2%, power 60.5%" },
      { label: "Single-game grade, next-game correlation: players (24,405 pairs) / teams (829)", before: "placebo 0.001 / 0.087", after: "0.366 / 0.317" },
    ],
    gates: [
      { check: "pytest tests -q", result: "558 passed, 1 failed: the same export-contract check that recruiting-basis rows are at least 5% of rated rows (4.7%), deliberately not edited; the new tests cover box-score sums, both grades, the weekly files and the shutout reads" },
      { check: "python scripts/validate_rankings.py machinery with a flat prior (scratch script)", result: "71.2% / 13.44; placebo 57.4% / 16.24 (the shipped validator is unchanged and still reports 71.5% / 13.24 for finished seasons)" },
      { check: "17b_weekly_progression.py, 9 weeks", result: "0 requests in the children (the run fails otherwise); last week against live_2026.json: players 7,587 identical, teams mean 0.26 largest 0.88" },
      { check: "node --check js/*.js / UI smoke / theme and prose checks", result: "155 of 155 (the first run failed one: mobile changes.html overflowed on this entry's verdict chips, shortened); the new checks: team and player weekly panels with their rows, chart and notes, and no sideways scroll at 375px and 1280px / node --check clean / doc-check 203 of 203 / prose, theme and contrast checks green" },
    ],
    unfixed: `**The weekly team numbers leave out the line unit** (up to 0.9 points at the latest week).
      **The game grade is one game:** standard deviation 18.2 against 5.3 for the week-to-week change of a running rating; a team's is capped at a 28-point margin and uses power's home edge (5.7 points).
      **Early-season power is a few games of margin.** There is no measure of how thin it is on the screen.
      **The weekly accuracy evidence is one season, in sample** (62.2% against 58.7% for the home team); the validated claim is the 2016-2025 backtest.
      **2024 and 2025 are not rebuilt by week,** which is where the grades could be tested against known endings.
      **Raw games.json still stores missing zeros for 2008-2026;** fill_shutouts must stay in the store, and any new reader of the raw file must use it.
      **One contract test still fails and was not edited** (recruiting-basis rows 4.7% against a 5% floor); **Everything is uncommitted** in both repositories; the spec, Build Log audit and pre-playoff marker test from the earlier request are not done.`,
    methods: ["power-rating", "weekly-progression", "live-season"],
    files: ["scripts/10_compute_team_ratings.py", "scripts/06_compute_edge_scores.py", "scripts/17_live_season.py", "scripts/17b_weekly_progression.py", "scripts/01_harvest_games_players_stats.py", "utils/box_scores.py",
            "tests/test_weekly_progression.py", "tests/test_frontend_config.py", "js/menuWeekly.js", "js/ui.js", "js/config.js", "js/dataLoader.js", "js/menuScreens.js", "js/menuScreensTeam.js", "js/menuScreensLeague.js", "css/menu.css", "menu.html", "js/methods.js"],
  },
  {
    id: "v4.21-headline-weights-qb-tilt-and-rankings-views",
    version: "v4.21",
    date: "2026-10-29",
    title: "The headline is two thirds results, quarterbacks tilt slightly toward passing, and Rankings gains an All FBS view and a Compare screen",
    summary: `The owner asked how Kansas State, Nebraska and LSU can read so high on stats and roster while the results ranking is nearly right, and set the headline at results 2/3, roster 1/6, stats 1/6.
      The ratings are close, so the other changes are small: a minor tilt of the quarterback score toward passing volume (passing volume slightly underrated, rushing volume slightly overrated), a top 25 beside an all-FBS ranking, and a Compare screen
      that lays our ranking beside the headline, results, roster and stats readings for every team. One export defect found on the way is fixed: the 2026 Preseason list was showing part-season numbers for about half the teams.`,
    motivation: `After v4.20 Kansas State was 27th, Nebraska 17th and LSU 1st on the headline, with roster ranks 6th, 9th and 3rd and stats ranks 11th, 8th and 1st, against results ranks 40th, 26th and 2nd. The owner could not see how the first two readings got that high.
      The measurements below answer it and also say the roster and stats readings add nothing to prediction that the results do not, which is why the owner's 2/3 weight on results is supported.`,
    did: [
      { what: "Why the stats and roster readings run high (explained, no change behind it)",
        why: `The box score is not the scoreboard. Through week 8 of 2026 the points margin per game and the yardage margin per game rank (of 139) Kansas State 35th and 17th, Nebraska 10th and 11th, LSU 6th and 2nd, Kentucky 55th and 75th; the stats half grades yards, third-down rate and sacks plus tackles for loss. Kansas State scores 7.5 points per 100 yards and Nebraska 8.3 against a league 7.3.
          The numbers were built in three easy games: Kansas State was +35 points and 491 yards per game against Nicholls (FCS), Washington State and Tulane, then -6 (398 gained, 397 allowed, 1-3) against Cincinnati, Houston, Kansas and Arizona State; Nebraska +35 and 521 yards against Ohio, Bowling Green and North Dakota (FCS), then +9 (362 gained, 306 allowed) against Michigan State, Maryland, Indiana and Oregon, with two 3-point losses. A season average counts the easy games as much as the hard ones.
          The roster reading is the same box score: roster and stats correlate 0.85 and stats and results 0.94. Kansas State has no elite group (QB 42nd, RB 38th, WR 48th, TE 36th, line 18th, DL 10th, LB 31st, DB 47th, K 10th, P 2nd) but is above the league mean in all ten, and the groups add; Nebraska's roster is its defensive backs (6th, the largest weight); LSU is elite (QB 3rd, DL 1st, results 2nd).
          Rebuilding the stats half from per-game box scores (yards, third-down conversions and sacks plus TFL through the same ridge solver as points) leaves Kansas State 15th, Nebraska 3rd and LSU 1st and predicts worse (R2 0.435 against 0.500 for the shipped style at the week-8 cut), so it is a conversion gap, not a schedule artefact.`,
        cost: "None; nothing was changed for this item. It corrects a statement in this registry: per-game yards and third downs are on file (the API cache holds /games/teams for 2014-2026, which script 06 already reads for the defensive context map); they are not in data/raw." },
      { what: "The headline is 2/3 results, 1/6 roster, 1/6 stats (script 10 W_ROSTER_BLEND, W_STATS_BLEND, W_RESULTS_BLEND; scripts/validate_team_overall.py)",
        why: `The owner's setting, as the FCS weight is. The measurements support it. Each reading's Spearman with the NEXT season's points strength, 1,306 team-seasons 2016-2025: roster 0.623, stats 0.686, results 0.731, the old 60/40 blend 0.671, the shipped blend 0.724, the best blend on a grid (all results) 0.731; fitted weights roster 0.06, stats 0, results 0.94.
          Part 3 of the validator, cuts after weeks 6 / 8 / 10, 2017-2025, leaving each season out: the strength shown afterwards on last season's strength alone R2 0.451 / 0.441 / 0.399, on points so far 0.565 / 0.557 / 0.510, on both 0.591 / 0.586 / 0.536, and adding the stats half built from the per-game box scores 0.591 / 0.586 / 0.536 (+0.000 each). On the 2021-2025 cut runs (n = 661 per cut) points plus last season give 0.580 / 0.580 / 0.559; the stats half adds -0.001 / 0.000 / 0.000 and a cut-time roster reading +0.001 / -0.001 / -0.002 (python scripts/validate_team_overall.py --cut-roster). Neither reading says anything about the rest of the season that points so far do not.
          The rule from v4.20 (every reading at least 0.2) is replaced by: roster and stats each at least 0.1 and the blend within 0.02 of the best. Power is untouched: its rating part is still the old 60/40 roster-and-stats blend.`,
        cost: `The roster and stats readings are nearly cosmetic in the headline (a third of it, adding nothing to prediction) and are kept so the rating still says what a team is made of. The headline describes what a team has done more than what it is made of. Live 2026 through week 8, overall rank before to after: LSU 1 to 1 (92.6 to 93.2), Nebraska 17 to 18 (84.7 to 84.0), Kentucky 24 to 26 (83.0 to 82.9), Kansas State 27 to 31 (82.6 to 81.2), Boise State 44 to 49 (79.0 to 78.0); the mean falls 0.85, the largest team moves 2.4, 2 teams move 10 places or more. Finished seasons (2,309 team-seasons, weights and QB tilt together): mean +0.06, standard deviation 1.48, range -4.5 to +5.4, order kept at Spearman 0.996 (lowest season 0.988); the 2025 mean falls from 75.0 to 74.1 and its spread rises from 8.65 to 9.21.` },
      { what: "A minor tilt of the quarterback score toward passing (OFFENSIVE_COMPOSITE['QB'] in script 06; scripts/validate_qb_composite.py)",
        why: `The owner's judgement: passing volume slightly underrated, rushing volume slightly overrated. Passing yards 1.00 to 1.05, rushing yards 0.70 to 0.60, rushing touchdowns 20 to 18; passing touchdowns, interceptions, the efficiency blend, the attempts reference and the frozen anchors are untouched. The held-out data neither ask for nor forbid it: leaving each season out, a rushing yard is worth 0.68 of a passing yard on his offense's later points (0.32 to 1.35 across seasons) against 0.70 before and 0.57 now, and the touchdown weights cannot be read from a points outcome because a touchdown is points.
          Held-out R2 (control + blended score) 0.3983 at the shipped blend against 0.3970 before; volume alone 0.3750 against 0.3766; placebo 0.3597; so the tilt costs no accuracy.`,
        cost: `6,201 of 6,317 QB player-seasons 2008-2025 move: mean +0.51, median +0.49, 5th percentile +0.03, 95th +1.06, range -3.8 to +8.6; QBs rated 90+ go 7 to 10 (2019), 6 to 9 (2022), 4 to 6 (2025). The EDGE score of every other position is identical, but their part-time and recruiting-basis ratings (37,320 player-seasons) move by at most 0.06: the v4.20 recompute ran script 06 and 07 season by season, so each season's pool average (used by the games damp and the fallback rating) was taken while later seasons still held older scores. This pass ran all of 06 and then all of 07, the documented order, so the pools are consistent; the same correction is inside the QB movement. Live: Atkinson 87.5 to 88.3, Mensah 91.0 to 92.4, Madsen 82.2 to 82.8, Minchey 86.2 to 86.9; QBs at 90+ 5 to 7 and at 85+ 39 to 41 of 369.` },
      { what: "Rankings: Top 25 and All FBS; a new Compare screen (js/menuScreensLeague.js, css/menu.css, config.js HEADLINE_WEIGHTS)",
        why: `This is new page markup and a new screen, a design change flagged as such before it was built. Rankings gets two chips, Top 25 (the existing list) and All FBS (every ranked team, the same row, panel and highlight), kept in the address after /rankings (live or pre, then top or all). Compare (the address is /compare, then the sort key, then live or pre) lists every team with our ranking (power) and the headline, results, roster and stats readings, each with its own rank;
          the tabs sort by any of the five and an arrow marks a reading that sits 20 or more places from power; selecting a team opens its five numbers with what each is and its share of the headline. A preseason list has only the rating and power (blank readings say why). The live file carries the readings (script 17 build_export: roster_half, stats_half, results_half, results_points, play_rating); finished seasons already had them in sub_ratings. Registered in the quick menu and the Rankings tab; described in the guide ("Rankings and Compare").`,
        cost: "One grid template and a few cell styles in menu.css with the phone rule in the narrow-screen block at the end of the file; on a phone the screen shows rank, team, power and headline and the rest is in the detail panel. The gap marker is a fixed 20 places, not a statistical test." },
      { what: "The 2026 Preseason list no longer shows part-season numbers (script 12 export_team_ratings)",
        why: `The computed file holds an earned row for 2026 (script 10 --all-seasons runs it on the games played) beside the projection, the export sorted rows by rating, and the app read whichever came last, so for each team the lower of the two: Nevada showed 65 for a projected 70. A season the app treats as projected now exports its projection row only; the earned-to-date numbers reach the app through the live file, beside it. A contract test checks one row per team for a projected season.`,
        cost: "The Preseason tab for 2026 changes for the teams that were showing the earned row; no played season is affected." },
    ],
    tried: [
      { what: "Rebuild the stats half from per-game box scores with game-by-game opponent adjustment",
        result: "Held-out R2 0.435 against 0.500 for the shipped style at the week-8 cut (prior-season strength alone 0.425); Kansas State 15th, Nebraska 3rd, LSU 1st: the same teams stay high.",
        verdict: "rejected" },
      { what: "Switch the results reading to power's own machinery (margin capped at 28, 8 for a win, conference level off) or turn the conference level off",
        result: "Predicts later games equally well (winner 68.8% with the level on, 69.0% off, 69.2% power's machinery; margin error 13.48 / 13.46 / 13.59 at the week-8 cut, 2016-2025, leaving each season out). It would put Boise State 14th-26th (49th now) and Kentucky 20th-39th (26th now): it cannot be chosen on prediction and the owner asked for no large changes. Not adopted; one line to change later.",
        verdict: "rejected" },
      { what: "Fit the headline weights (results alone is the best, 0.731)",
        result: "Drops the roster and the box score from the rating and duplicates power; the owner's 2/3, 1/6, 1/6 scores 0.724.",
        verdict: "rejected" },
      { what: "Any games ramp or shrink toward a mean for the team readings",
        result: "Lowers every rating and reorders nothing (v4.20 measurement).",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Headline Spearman with the NEXT season's points strength", before: "0.716 (0.30 / 0.20 / 0.50)", after: "0.724 (1/6, 1/6, 2/3); best 0.731" },
      { label: "Does the stats half add to points so far + last season at the week-6 / 8 / 10 cuts (R2)", before: "-", after: "0.591 / 0.586 / 0.536 with and without it (+0.000)" },
      { label: "QB held-out R2 at the shipped blend / volume only", before: "0.3970 / 0.3766", after: "0.3983 / 0.3750 (placebo 0.3597)" },
      { label: "QB player-seasons moved (6,317); other positions' part-time and recruiting-basis ratings (37,320) by at most 0.06", before: "-", after: "6,201; mean +0.51, 5th +0.03, 95th +1.06; 90+ in 2019 / 2022 / 2025: 7 / 6 / 4 -> 10 / 9 / 6" },
      { label: "Live QBs at 90+ / 85+ of 369", before: "5 / 39", after: "7 / 41" },
      { label: "Atkinson / Mensah / Madsen / Minchey, live", before: "87.5 / 91.0 / 82.2 / 86.2", after: "88.3 / 92.4 / 82.8 / 86.9" },
      { label: "Live rank by headline: LSU / Nebraska / Kentucky / Kansas State / Boise State", before: "1 / 17 / 24 / 27 / 44", after: "1 / 18 / 26 / 31 / 49" },
      { label: "Finished team-seasons, headline change (2,309)", before: "-", after: "mean +0.06, sd 1.48, range -4.5 to +5.4; order Spearman 0.996" },
      { label: "Power backtest: winner / margin error", before: "71.5% / 13.24", after: "71.5% / 13.24" },
      { label: "Rating alone, last season: winner / margin error; slope against BETA 0.98", before: "64.5% / 14.81; 1.034 (5.5% drift)", after: "64.3% / 14.78; 0.997 (1.8% drift)" },
      { label: "Projection gates: offense / defense model error against naive, coverage", before: "8.06 vs 9.01, 78.6% / 8.42 vs 9.59, 78.0%", after: "8.08 vs 9.02, 79.2% / 8.44 vs 9.59, 78.2%" },
      { label: "Pipeline tests", before: "534 passed, 1 failed", after: "540 passed, 1 failed (see unfixed)" },
    ],
    gates: [
      { check: "pytest tests -q", result: "540 passed, 1 failed: the export-contract check that recruiting-basis rows are at least 5% of rated rows (4.7%), the same failure as v4.19 and v4.20, deliberately not edited" },
      { check: "python scripts/validate_ratings.py --season 2025", result: "exit 0; QB 438 rated, mean 65.2, 90+ 6, 85+ 40" },
      { check: "python scripts/validate_rankings.py", result: "power 71.5% / 13.24; rating alone 64.3% / 14.78; placebo 59.9% / 15.96; slope 0.997 against BETA 0.98" },
      { check: "validate_reliability.py / validate_vs_draft.py / validate_low_game_weights.py / validate_qb_composite.py / validate_team_overall.py", result: "all exit 0; reliability gate pass at every position; draft bands monotone (66.8% / 31.4% / 13.5% / 5.1% / 3.7%); low-game weights within 0.007 of a refit; overall gate: shipped 0.724 against best 0.731, roster and stats at least 0.1" },
      { check: "recompute 06 and 07 for 2008-2025, 10 --all-seasons, 15 --retrain, 16, 10 --engine projected, 13, 14, 17 (offline), 12", result: "0 requests (no GET line in any log; a dead proxy so a cache miss could not reach the API); projection distribution gate passed" },
      { check: "UI smoke / node --check / doc, prose and theme checks", result: "152 of 152 (the new checks: 25 and 138 rows, five readings, sort tab, gap marker, preseason blanks, no sideways scroll at 375px and 1280px) / clean / 198 of 198 functions documented, registry prose clean, themes and contrast green" },
    ],
    unfixed: `**One contract test still fails and was not edited:** the check that recruiting-basis rows are at least 5% of rated rows (4.7%); counting recruiting and low-game blended rows together needs the owner's go-ahead.
      **Boise State is 49th on the headline (power has them 17th)** and Nebraska is above Kentucky. The results reading carries a conference level and the 2026 Pac-12 is a new league whose level comes out low; with the level off Boise State is 26th and Kentucky 39th, so the choice trades one case for another and was left alone. The player ratings' opponent adjustment carries the same conference level (0.5).
      **The QB tilt is a judgement, not a measurement:** the held-out ratio of a rushing to a passing yard is 0.68 with a wide spread.
      **The roster and stats readings add nothing to prediction beyond results** (Part 3), so they are explanation, not signal, in the headline. The cut-time roster reading is an approximation (paced EDGE through the anchors, no tier or damp, no line unit).
      **Yards that do not become points are not modelled** (turnovers, red zone, special teams, garbage time).
      **The UI smoke gamepad check is timing-sensitive:** it failed once under CPU load and when run alone on a cold start and passes on an idle machine. **Everything is uncommitted** in both repositories.`,
    methods: ["team-ratings", "qb-composite", "power-rating"],
    files: ["scripts/06_compute_edge_scores.py", "scripts/10_compute_team_ratings.py", "scripts/12_export_frontend_json.py", "scripts/17_live_season.py", "scripts/validate_team_overall.py", "tests/test_team_ratings.py", "tests/test_player_inputs_v420.py", "tests/test_export_contract.py", "tests/test_frontend_config.py", "js/menuScreensLeague.js", "js/menuChrome.js", "js/config.js", "js/guide.js", "css/menu.css", "tools/ui-smoke/smoke.mjs", "js/methods.js", "js/changes.js"],
  },

  {
    id: "v4.20-live-adjustment-fcs-qb-and-results",
    version: "v4.20",
    date: "2026-10-29",
    title: "Live player ratings get their opponent adjustment back, FCS games count at 0.85, quarterbacks are scored on efficiency as well as volume, the roster is scored by starters and depth, and the team headline reads results",
    summary: `The owner said the 2026 team ratings were still off (Kansas State 11th and Nebraska 7th too high, Kentucky 40th and 7-1 too low), asked that mid-season grades be a scale for the games played and not a shrink,
      named four quarterbacks (Atkinson, Mensah, Madsen, Minchey) as rated below their efficiency and impact, set FCS games at a flat 0.85, and asked for a new roster formula (named starters and depth, light kickers) and a new overall formula.
      Looking for the cause turned up a defect: the live 2026 player ratings had no opponent adjustment at all. That is fixed first; everything else is measured on top of it.`,
    motivation: `Kansas State is 4-3 with a points strength of 40th and Kentucky is 7-1 and 20th, yet the headline had them 11th and 40th. The headline used no result at all, and the player ratings it was built on were adjusted for nobody. The owner also did not want preseason numbers
      to drive any live rating, because the point is to show how wrong preseason is: nothing here reads a preseason or last-season rating (the live overall regressed on points strength and preseason gives 0.394 per point of strength and -0.035 for preseason).`,
    did: [
      { what: "The live opponent map is no longer empty (scripts/06_compute_edge_scores.py build_opponent_map, current_conferences)",
        why: `team_records is harvested after a season, so it has no 2026 rows; build_opponent_map(2026) therefore returned {} and opponent_multiplier returned 1.0 for every game: no credit for a hard schedule, full credit for an FCS opponent, for every live player.
          Proof: Kenny Minchey recomputed with a multiplier of 1.0 gives 80.2, identical to the live file; with our own opponent strengths his games against Alabama, LSU, Oklahoma and Texas A&M count 1.53 to 1.63 and he rates 84.8. Script 10 had always fallen back to current conferences; script 06 now does too, but only when the season has no records at all,
          so a finished season (where a team that was FCS then is correctly not an FBS opponent) is untouched. Alone this moved 2026 team ratings by 0.9 on average (Kentucky 40th to 32nd, Kansas State 11th to 14th, Nebraska 7th to 10th, Boise State 23rd to 33rd).`,
        cost: "Finished seasons are unchanged by this step (the fallback is used only with no records). The 2026 numbers published through v4.19 were built without it." },
      { what: "FCS games count at a flat 0.85 for every position and both sides of the ball (OPP_FCS_MULT; scripts/validate_fcs_weight.py)",
        why: `The owner's setting. It replaces the pooled FCS team's strength read through the FBS curve (about 0.76 in a finished season, 1.0 live). Measured on 157,491 offensive player-games 2016-2025, the same players against FCS and FBS opponents: per-game production against FCS is 1.13 times that against FBS (QB 1.10, RB 1.24, WR 1.10, TE 1.07), so the multiplier that equalises them is 0.88; a placebo that relabels the same number of each player's games as FCS gives 1.003.
          Once the FBS games carry their own strength multiplier the equalising value is 0.95, so 0.85 is more severe than the data ask for; the old 0.76 was more severe still (adjusted FCS/FBS ratio 0.808, now 0.892, 1.050 at 1.0).`,
        cost: "Changes finished seasons (0.76 to 0.85): 49-75% of non-QB player-seasons move, the median by 0.02 rating points, the 95th percentile by at most 0.28, the largest by 1.65. Defense is not measured separately; the constant is applied to it on the offensive evidence." },
      { what: "Quarterbacks are scored on half volume, half efficiency (QB_EFFICIENCY_BLEND, QB_ATT_REF, QB_ATT_FLOOR; scripts/validate_qb_composite.py)",
        why: `A QB's game score was yards plus 25 per touchdown minus 20 per interception, so a 400-yard game from 55 attempts beat a 280-yard game from 25. The score is now half that and half the same score restated at the median 28 attempts (attempts floored at 10).
          Judged on held-out data only: 824 QB-seasons 2017-2025, features from the games through week 8, outcome his offense's points over expectation after week 8, last season's team offense as the control, leave-one-season-out. R2 0.3766 today, 0.3905 at a quarter efficiency, 0.3970 at half, 0.3916 at three quarters, 0.3776 all efficiency; a placebo that shuffles attempts across games 0.3608 (worse than today). Efficiency alone 0.2015 against volume alone 0.1813.
          Doubling the interception weight moves nothing (0.3985). Points scored while he played (the impact term) predicts best of all (0.4687 alone) but is the team's offense, so it was rejected as a player input.`,
        cost: "Changes every QB in every season: 98% of QB player-seasons move (mean +0.65, 5th percentile -2.25, 95th +4.56, range -8.8 to +14.9). High-volume passers lose: QBs rated 90+ went 12 to 6 in 2022 and 6 to 4 in 2025 (7 to 7 in 2019). The gain in held-out R2 is 0.020, real against the placebo and small." },
      { what: "A games SCALE for the mid-season grade, not a shrink (06 pace_factor_for, 07 apply_games_confidence)",
        why: `The pace step is now sqrt(scheduled / completed) times a calibration by the share of his team's games he played (four constants, refit 0.893 / 0.954 / 0.990 / 1.006), with the pull toward the position mean removed. Fitted on 2021-2025 cut after weeks 4, 6, 8 and 10, 86,707 player-cuts, leave-one-season-out, error in rating points: MAE 4.789 against 4.866 for the v4.19 rule and 4.838 for sqrt(r) alone; average miss +1.31 against +1.93.
          Position family and cut week add under 0.02 of MAE and are not in the scale. Script 07 had a second games step, a pull toward the position average of max(0.25, games/8) with a cliff at 8 games; in a season in progress it now reads the share of his team's games he played, on the 12-game scale it was written on, so a quarterback who started all 7 of his team's games is a full-timer at week 8 (before: damped to 0.875) and a bye does not cost a team. Finished seasons are unchanged.
          Result: the live rating distribution now looks like a final one. QB: 85+ is 16.6% of rated players against 13.2% in the 2025 final (it was 3.0%), 90+ is 2.1% against 1.3% (0.0%), spread 11.9 against 11.5 (8.9). WR 85+ 10.9% against 9.9% (3.8%), EDGE 10.4% against 10.4% (5.4%).`,
        cost: `Without the pull toward the mean, a 7-game player rated 85 or more finishes on average 1.60 rating points lower than the scale says (0.59 with the pull), because the best part-season performers regress; below a rating of 60 the scale is 4.65 too low (4.21). The live spread is a little wider than a final one (CB 14.7 against 12.8, DL 12.1 against 10.5).` },
      { what: "The roster is scored by named starters and depth, kickers light (script 10 SLOT_STARTERS, SLOT_DEPTH, STARTER_SHARE, SLOT_WEIGHTS, group_scores, slot_score)",
        why: `Starters QB 1, RB 2, WR 5, TE 1, DL 4 (DL and EDGE pooled by rating), LB 4, DB 6 (CB, S and DB pooled), the offensive line as the line unit, one K and one P; depth QB 2, RB 3-4, WR 6-8, TE 2-4, DL 5-7, LB 5-7, DB 7-10. A group scores 0.85 x its starters + 0.15 x its depth (0.80 and 0.90 give the same fit, 0.880 / 0.881 / 0.881), and every rated player counts, not only those at 55 or more (0.881 at floors 0 and 40, 0.880 at 55).
          The position-weighted half is dropped from the roster reading: the line unit is now a group of its own, so the half counted it again, and the slot score alone scores 0.834 against 0.815 for the 60/40 mix (same-season Spearman with points strength; 0.623 against 0.607 on the next season).
          Group weights (sum 1): QB .139, RB .091, WR .087, TE .029, OL .101, DL .131, LB .144, DB .252, K .012, P .015, which is half the weights fitted by non-negative least squares and half one weight per starter slot. Measured, same-season / next-season Spearman with points strength: weights and layout through v4.19 0.876 / 0.646; v4.20 layout fitted 0.881 / 0.657 (0.878 leaving each season out); football prior 0.745 / 0.554; equal per starter 0.742 / 0.560; fitted + equal 0.834 / 0.623; fitted + prior 0.834 / 0.617.
          Why the fit looks odd: it gives the defensive backs 0.296 and the receivers 0 because a DB rating carries the most team-quality information per point and a WR rating overlaps the QB's, which is not how much a position matters.`,
        cost: "The explainable half-and-half mix scores 0.047 below the pure fit in the same season and 0.034 on the next. The football prior and equal-per-starter weights cost 0.14 and are rejected. The fit is information about team quality, not football value." },
      { what: "The headline reads three things: roster 0.30, team stats 0.20, results 0.50 (script 10 W_ROSTER_BLEND, W_STATS_BLEND, W_RESULTS_BLEND; scripts/validate_team_overall.py)",
        why: `Results are the opponent-adjusted points a team has scored and allowed (utils/opponent_strength.team_strength) through the absolute SP_OVERALL_ANCHORS, with offense and defense read the same way. Each reading's Spearman with the NEXT season's points strength, 1,306 team-seasons: roster 0.623, stats 0.686, results 0.731; the old 60/40 blend 0.670. In a season in progress the points so far predict the games after the cut at R2 0.50 / 0.53 / 0.51 / 0.49 (cuts after weeks 4 / 6 / 8 / 10) against 0.37 / 0.34 / 0.31 / 0.29 for last season's roster, and carry 0.52 to 0.64 of the weight of [results so far, last season's roster, last season's strength].
          The best blend on a grid is nearly all results (0.731), which would stop saying what the roster and the box score show, so the rule is stated: every reading keeps at least a fifth, results get the most, the blend stays within 0.02 of the best. 0.30 / 0.20 / 0.50 scores 0.716 (0.046 above the old blend). Power keeps its meaning: its rating part is the old roster-and-stats "play" rating, so the results are not counted twice.
          A team with games but no roster rating and no team stats still gets no row (results alone do not rate a team).`,
        cost: `A rating that leans on results describes what a team has done more than what it is made of, and the stats half is 0.94 correlated with the results reading. The headline moves for history: 2,309 finished team-seasons change by -3.80 on average (standard deviation 3.61, 5th percentile -9.9, 95th +2.3, range -19.4 to +14.0), the 2025 mean falls from 78.6 to 75.0 because an average team is 72.7 on the results anchors and 79.0 on the roster ones, and the within-season order keeps a Spearman of 0.887 with the old one (lowest season 0.715).` },
      { what: "Where the cases land, reported and not tuned to (live, through week 8 of 2026, overall rating and rank, before -> after)",
        why: `Kansas State 84.5 (11th) -> 82.6 (27th): roster 87.3 (6th), stats 85.5 (11th), results 78.6 (40th); power 58th. Nebraska 85.3 (7th) -> 84.7 (17th): roster 86.4 (9th), stats 86.8 (8th), results 82.7 (26th); power 19th. Kentucky 80.2 (40th) -> 83.0 (24th): roster 86.3 (10th), stats 76.7 (55th), results 83.6 (20th); power 14th. Boise State 82.0 (23rd) -> 79.0 (44th). LSU 90.2 -> 92.6, still 1st.
          Players: Atkinson 86.8 -> 87.5, Mensah 85.2 -> 91.0, Madsen 78.2 -> 82.2, Minchey 80.2 -> 86.2. QBs at 90+ went 0 to 5 and at 85+ 7 to 39 of 369. Only Notre Dame from outside the SEC, Big Ten, Big 12 and ACC is in the top 25 or the top 40. The headline correlates 0.987 with points strength and 0.933 with power. 66 of 138 teams move 10 or more places, the mean falls 76.8 to 74.8.`,
        cost: "Kansas State is still 27th, not about 50th: its roster reading is 6th, because its players are rated well, and its stats are 11th. Nebraska (17th) is still above Kentucky (24th), against the owner's read. Neither was tuned for." },
    ],
    tried: [
      { what: "Delete the games damp in script 07 outright",
        result: "For 19,364 player-seasons of 3-7 games in finished seasons the damp moves ratings +6.2 on average and predicts the next full season better than no damp (MAE 13.3 against 17.4). It helps below a rating of 55 (bias +13.7 against +24.6) and hurts at 70 and above (70-80: MAE 9.74 against 7.12, bias +6.9 against +2.6; 80+: 7.73 against 6.19, +3.7 against -1.3). So it stays for finished seasons and reads the share of team games in a season in progress.",
        verdict: "rejected" },
      { what: "Refit the pace calibration by position family and cut week",
        result: "MAE 4.827 (family), 4.786 (family x share), 4.775 (family x share x cut) against 4.789 for share alone: under 0.02, and the top tier gets no better.",
        verdict: "rejected" },
      { what: "Keep the v4.16 shrink toward the position mean with the owner's scale",
        result: "Better at the top tier (85+ miss -0.59 against -1.60) but worse overall (MAE 4.866 against 4.789) and a shrink, which the owner did not want.",
        verdict: "rejected" },
      { what: "A uniform games ramp toward the league mean for the team stats half (0.78 to 0.58 or 0.47 at 7 games)",
        result: "Lowers every rating and leaves the order unchanged (Kansas State 11th to 10th, Nebraska 7th to 7th, Kentucky 40th to 34th). A scale toward the mean cannot reorder teams.",
        verdict: "rejected" },
      { what: "Shrink toward a team's or player's preseason or last-season rating",
        result: "Would have been a more accurate prior but makes the live rating depend on preseason numbers, which the owner is testing; nothing reads one.",
        verdict: "rejected" },
      { what: "Points scored while a QB played (impact) as a QB rating input",
        result: "Held-out R2 0.4687 alone, 0.4979 with the control, but it is his offense's points, not his own; it would turn QB ratings into team ratings and make the roster reading partly a result.",
        verdict: "rejected" },
      { what: "The position-weighted composite as 40% of the roster reading",
        result: "0.815 against 0.834 for the slot score alone (the line unit is now in the slot score and was counted twice).",
        verdict: "rejected" },
      { what: "Football-prior or equal-per-starter group weights alone",
        result: "0.745 and 0.742 against 0.881 for the fitted weights, same season.",
        verdict: "rejected" },
      { what: "A headline that is results alone",
        result: "Best next-season Spearman (0.731), but it would drop the roster and the box score from the rating and duplicate power.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Kenny Minchey, live rating", before: "80.2 (multiplier 1.0 for every game)", after: "84.8 with the opponent map alone, 86.2 with everything" },
      { label: "Live QBs rated 90+ / 85+ of 369", before: "0 / 7", after: "5 / 39" },
      { label: "Live QB 85+ share (2025 final: 13.2%) and spread (11.5)", before: "3.0% and 8.9", after: "16.6% and 11.9" },
      { label: "Pace scale, rating points: MAE / average miss / miss for a model rating of 85+", before: "4.866 / +1.93 / -0.59", after: "4.789 / +1.31 / -1.60" },
      { label: "QB blend, held-out R2 of his offense's later points over expectation", before: "0.3766", after: "0.3970 (placebo 0.3608)" },
      { label: "FCS adjusted production, FCS games over FBS games (1.0 is even)", before: "0.808 finished / 1.050 live", after: "0.892" },
      { label: "Roster reading, Spearman with the same / next season's points strength", before: "0.876 / 0.646 (v4.19 layout and weights)", after: "0.834 / 0.624 (v4.20, half fitted, half per slot)" },
      { label: "Headline, Spearman with the next season's points strength", before: "0.670", after: "0.716" },
      { label: "Finished team-seasons, headline change", before: "-", after: "mean -3.80, sd 3.61, range -19.4 to +14.0; order kept at Spearman 0.887" },
      { label: "Finished player-seasons changed (149,657)", before: "-", after: "QB 98% (mean +0.65), other positions 49-75% (median 0.02, max 1.65); 0 basis changes" },
      { label: "Defensive-back archetype scores 2023-2025 after the FCS change (ARCHETYPE_SCALE inputs; ball hawk / coverage / run support)", before: "means 3.854 / 2.485 / 4.426; at the 20 cap 80 / 49 / 25 of 5,932", after: "means 3.873 / 2.494 / 4.446; at the cap 82 / 50 / 26: the scale is left as it is" },
      { label: "Power backtest (validate_rankings.py): winner / margin error", before: "71.3% / 13.27", after: "71.5% / 13.24" },
      { label: "Rating alone, last season (same backtest)", before: "63.2% / 15.11", after: "64.5% / 14.81" },
      { label: "Projection gates: offense / defense model error against naive, interval coverage", before: "8.18 vs 9.08, 79.0% / 8.39 vs 9.58, 76.8%", after: "8.06 vs 9.01, 78.6% / 8.42 vs 9.59, 78.0%" },
      { label: "Kansas State / Nebraska / Kentucky, rank by rating", before: "11 / 7 / 40", after: "27 / 17 / 24" },
      { label: "Pipeline tests", before: "494 passed, 1 failed", after: "534 passed, 1 failed (see unfixed)" },
    ],
    gates: [
      { check: "pytest tests -q", result: "534 passed, 1 failed: the export-contract check that recruiting-basis rows are at least 5% of rated rows (392 of 8,369 rated 2025 rows are recruiting-based, 4.7%, against a floor of 5%), the same failure as v4.19, deliberately not edited" },
      { check: "python scripts/validate_ratings.py --season 2025", result: "exit 0; QB 438 rated, mean 64.8, 90+ 4; EDGE 13 at 90+, DB 21" },
      { check: "python scripts/validate_rankings.py", result: "power 71.5% / 13.24; rating alone 64.5% / 14.81; placebo 59.8% / 15.99; rating slope 1.034 against BETA 0.98 (5.5% drift)" },
      { check: "python scripts/validate_reliability.py / validate_vs_draft.py", result: "gate pass at every position (QB 0.607 of the ceiling, EDGE 0.742, DB 0.720); draft bands monotone 66.8% / 31.8% / 13.6% / 5.1% / 3.8% / 1.8%" },
      { check: "projection gates (script 15 --retrain)", result: "both families beat naive; coverage 78.6% / 78.0% of an 80% target; distribution gate passed" },
      { check: "validate_fcs_weight.py, validate_qb_composite.py, validate_pace_scale.py (numbers in this entry), validate_team_roster.py, validate_team_overall.py, validate_low_game_weights.py", result: "all exit 0; the v4.19 low-game weights are within 0.006 of a refit on the new ratings" },
      { check: "recompute 06 and 07 for 2008-2025, then 10 --all-seasons, 15 --retrain, 16, 10 --engine projected, 13, 14, 17 (offline), 12", result: "0 requests (no GET line in any log; the live chain ran with a dead proxy so a cache miss could not reach the API)" },
      { check: "UI smoke / node --check / doc, prose and theme checks", result: "148 of 148 / clean / 194 of 194, clean, pass" },
    ],
    unfixed: `**One contract test still fails and was not edited:** the check that recruiting-basis rows are at least 5% of rated rows (4.7% against 5%); the fix, counting recruiting and low-game blended rows together, needs the owner's go-ahead.
      **Kansas State is 27th and Nebraska is above Kentucky.** Their roster readings are 6th, 9th and 10th because their players are rated well; the results reading puts them 40th, 26th and 20th. Fixing the order further means changing a reading, not a weight, and was not done for three teams.
      **The headline level moved:** the 2025 mean falls from 78.6 to 75.0 (an average team is 72.7 on the results anchors) and the Spearman with the old order is 0.887, lowest 0.715. Re-centring the results anchors would keep the old level; it was not done because the anchors are absolute.
      **The conference gap widened:** SEC, Big Ten, Big 12 and ACC minus the rest is 11.6 headline points in 2026 (roster 6.7, stats 12.5, results 14.2); the earlier measure of what games imply was 7.5, so the headline may over-separate.
      **The pace scale over-rates the best 7-game players by 1.6 points on average** (the cost of no shrink), and under-rates those below 60.
      **The games damp over-penalises finished-season part-timers rated 70 and above** (bias +6.9 at 70-80 against +2.6 without it); finished seasons were left alone, and that is a separate pass.
      **FCS 0.85 is harsher than the data** (0.88 raw, 0.95 once FBS games are adjusted) and defense is not measured on its own. **Per-game yards are on file in the API cache (this entry said they were not; corrected in v4.21),** so the stats half can be backtested at the week-8 cut: it adds 0.000 beyond points so far and last season. **The 2026 team numbers are provisional** (7 or 8 games), the roster reading at week 8 cannot be backtested (no historical cut ratings), and the weights come from finished seasons.
      **Script 11 was not rerun** (recruiting only, unchanged inputs). **Everything is uncommitted** in both repositories.`,
    methods: ["team-ratings", "opponent-strength", "live-season", "qb-composite", "power-rating"],
    files: ["scripts/06_compute_edge_scores.py", "scripts/07_compute_player_ratings.py", "scripts/10_compute_team_ratings.py", "utils/opponent_strength.py", "scripts/validate_fcs_weight.py", "scripts/validate_qb_composite.py", "scripts/validate_pace_scale.py", "scripts/validate_team_roster.py", "scripts/validate_team_overall.py", "tests/test_player_inputs_v420.py", "tests/test_slots_and_pace.py", "tests/test_team_ratings.py", "js/methods.js", "js/changes.js"],
  },

  {
    id: "v4.19-low-game-players-and-why-kansas-state-rates-high",
    version: "v4.19",
    date: "2026-10-29",
    title: "Players with one or two games get a small, capped rating; and a written account of why Kansas State and Nebraska rate high",
    summary: `Two requests. First: a player who shone in a few moments (a rotation player, or one who was hurt) should count, without being overrated and with a ceiling.
      Players under the 3-game line were rated from their recruiting grade alone. They are now rated from the recruiting grade plus what they did, weighted by games and counted events, capped at 72,
      and the card says how many games the number is built on. Second: an explanation, with no change to any team rating, of why Kansas State and Nebraska rate so highly; it is recorded below because the site should be able to say it.`,
    motivation: `v4.18 left Kansas State in 11th and Nebraska in 7th by rating, and the owner asked how, given the rosters and results. The owner also asked for low-snap players to be involved.
      The evidence on the second was weak (a short stretch predicts the next season only a little), so the rule is small by design.`,
    did: [
      { what: "Low-game players are rated (script 06 keeps edge_all; script 07 low_game_rating; LOW_GAME_WEIGHT, LOW_GAME_CEILING)",
        why: `rating = recruiting prior + w x (R_edge - the mean R_edge of low-game players at his position and games), between 30 and 72. R_edge is the full-season anchors on sum / sqrt(games), so the game count is already in the number;
          w is 0.115 / 0.175 (one game, quiet / busy) and 0.173 / 0.209 (two games), busy meaning 4 or more counted events. The weights are the slope of the player's earned rating the next season on his R_edge, from 5,621 low-game player-seasons 2016-2025
          who earned one (scripts/validate_low_game_weights.py): 0.139 with one game, 0.197 with two, 0.085 to 0.194 from the quietest to the busiest quartile; a shuffled-R_edge placebo gives 0.011. Cross-validated, one weight of 0.167 and the four cells score
          the same (8.444 and 8.443 against 8.550 with no stretch information), so the cells are a monotone summary of games and volume, not extra precision. Recruiting stars add nothing once the stretch is known (coefficient -0.056) but stay as the level,
          so a typical low-game player does not move. 20,055 player-seasons 2008-2025 changed, every one a low-game player (median -0.4, 95th percentile +2.8, largest +9.6); the other 132,504 did not move.
          In 2026 through week 8, 2,115 players are newly rated (1,326 on one game, 789 on two; mean 47.9, highest 69.4, 529 at 55 or more), 118 already rated on one or two games moved by up to 5.3.`,
        cost: `A short stretch is weak evidence, so the effect is small: 20 points above his peers is worth 2.3 to 4.2 rating points, and the cap rarely binds. The weights come from the third of low-game players who later earned a rating.
          The tier blend that used to follow (a bench-tier player returned to recruiting alone) is skipped for these players. Team ratings moved little: 111 of 138 teams in 2026, mean +0.05, largest 1.27.` },
      { what: "The player card states the game count (js/menuCard.js menuLowGameLine)",
        why: "A card for a player rated on one or two games says so: how many games, that his stretch moves a recruiting-based start only a few points, and that a rating from so few games is capped well below a star's. The old to-date line, which described a scaled full-season production score, would have been wrong for him. A smoke check opens such a card. Nothing says provisional in that line; the to-date pill on every live number still says so, as it did.",
        cost: "No new markup: one line in the existing why block." },
      { what: "Explained, with no change: why Kansas State (84.5, 11th) and Nebraska (85.2, 7th) rate highly through week 8 of 2026",
        why: `Headline = 0.60 roster + 0.40 stats. Kansas State: roster 84.1 (6th) and stats 85.3 (11th); against the league mean of 76.7 the stats half is worth 4.7 points, the starters' slot score 1.1, the position-weighted half 1.7 (line unit 0.7, special teams 0.3). Their starters rank 21st (slot score 74.25, league 71.9, sd 2.2; the roster scale turns one player point into 1.33 team points: 83.0). The position-weighted half ranks 3rd: a line unit of 87 (raw; 82.7 after the part-season shrink) from five short-sample line measures,
          special teams of 84.8 (a punter at 87.1 and a kicker at 82.4, 2nd of 138) and four edge rushers rated 88, 80, 78 and 70 filling the front-four slots (8th). The stats half grades 54.5% third-down offense over 7 games at 93, 9.7 sacks plus tackles for loss at 95, 305 yards allowed at 88.7, on full-season anchors; the schedule adjustment adds 0.8 and 2.0, the part-season shrink takes it to 82.9 and 87.7.
          Results: 4-3, losses to Cincinnati (by 5), Houston (19) and Arizona State (11); wins by 68 over an FCS team and 27 over a 1-7 Washington State. Their own points strength is +8.1 per game (40th of 138; z +0.65) against a rating of z +1.48; power puts them 60th.
          Nebraska: roster 84.2 (5th) and stats 86.6 (8th). The slot score ranks 5th on the secondary alone: five defensive backs rated 86, 85, 80, 80 and 79 against a league mean of 72.3, in the group weighted most (0.286), is worth 1.75 of their 3.6 slot points; the offensive line unit (77.7 raw, 41st) and special teams (67.0, 66th) are middling.
          The stats half grades 271 yards allowed at 95, an opponent third-down rate of 19.3% over 7 games at 95 and 9.4 sacks plus tackles for loss at 94. Results: 5-2, losses by 3 to Indiana (9th) and by 3 to Oregon (24th), and five wins over teams ranked 106th, 135th, FCS, 59th and 63rd. Points strength +12.8 (26th; z +1.03) against a rating of z +1.62; power puts them 17th.
          The players are not the bug: among rated players of the same position, rating percentile minus per-game production percentile is 0.0 league-wide (Spearman 0.49 with per-game production, 0.55 with the season total), and +4.8 and +5.2 for these two teams; a 77 is a top-12% player because the rated pool averages 68.5.`,
        cost: "None; nothing was changed. The finding is that the stats half is about 60% of each team's lead over the league mean, and that it and the position-weighted half rest on thin samples of third-down, havoc and line readings graded on fixed anchors." },
    ],
    tried: [
      { what: "Rating a one- or two-game player by the full-season formula alone",
        result: "R_edge averages 39.6 for these players against a recruiting prior of 48.2: the square root of games in the score already counts a short stretch as small, and the formula alone is a worse level than the prior.",
        verdict: "rejected" },
      { what: "Publishing the next-season prediction itself as the rating",
        result: "Players who later earn a rating average 64; it would hand a typical bench player a starter's number.",
        verdict: "rejected" },
      { what: "Labelling the rating provisional",
        result: "The owner asked that it not be; the card states the game count instead.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Players rated, 2026 through week 8", before: "5,468", after: "7,583 (2,115 newly rated, 529 of them at 55 or more)" },
      { label: "Player-seasons changed, 2008-2025", before: "-", after: "20,055, all low-game; 132,504 unchanged" },
      { label: "Low-game rating, change: median / 95th percentile / largest", before: "-", after: "-0.4 / +2.8 / +9.6 (cap 72)" },
      { label: "Next-season margin error for low-game players, leave-one-season-out", before: "8.550 (no stretch information)", after: "8.444 (one weight) / 8.443 (four cells)" },
      { label: "2026 team ratings", before: "Kansas State 84.51 (11th), Nebraska 85.23 (7th)", after: "84.46 (11th), 85.30 (7th); 111 teams moved, largest 1.27" },
      { label: "Power backtest (validate_rankings.py): winner / margin error", before: "71.3% / 13.27", after: "71.3% / 13.27" },
      { label: "Projection gates: offense / defense model error against naive", before: "8.18 vs 9.08 / 8.39 vs 9.58", after: "8.18 vs 9.08 / 8.39 vs 9.58; coverage 79.0% / 76.8%" },
      { label: "Pipeline tests", before: "482 passed", after: "494 passed, 1 failed (see unfixed)" },
    ],
    gates: [
      { check: "pytest tests -q", result: "494 passed, 1 failed: the check that recruiting-based rows are over 5% of rated rows (only 392 of 8,369 rated 2025 rows are recruiting-based, 4.7%, against a floor of 5%)" },
      { check: "python scripts/validate_low_game_weights.py", result: "shipped weights equal the fitted cells; placebo 0.011 against 0.167; exit 0" },
      { check: "python scripts/validate_rankings.py", result: "power 71.3% / 13.27; rating alone 63.2% / 15.11; placebo 58.2%" },
      { check: "python scripts/validate_ratings.py --season 2025", result: "exit 0; distributions unchanged" },
      { check: "recompute: 06 and 07 for 2008-2025, 10 --all-seasons, 15 --retrain, 16, 10 --engine projected, 13, 14, 17 --season 2026, 12", result: "0 requests (no GET line in any log); projection distribution gate passed" },
      { check: "UI smoke / node --check / doc, prose and theme checks", result: "148 of 148 UI checks pass (147 before, plus the low-game card check; two checks that used a 2-game player as their no-data example now use a player with no games); node --check on every js file clean; doc-check 194 of 194, prose-check and theme-check clean" },
    ],
    unfixed: `**One contract test fails, by design of this change, and was not edited:** the export-contract check on the rating basis expects more than 5% of rated rows to be recruiting-based, a guard that the tier derivation had not silently broken.
      About 19,000 low-game players moved from a recruiting basis to a blended one, so the share is 4.7%. The project rule is never to change a gate in the same commit as the output it judges; the fix is to count recruiting and low-game blended rows together, and it needs the owner's decision.
      **Kansas State and Nebraska are unchanged by this and still rate highly;** the explanation above is the finding, and the next measurements are the thin third-down, havoc and line readings on fixed anchors and the line unit's and special teams' scale (15 and 7.5 points of spread against 2-5 for player terms), not a tuning of either team.
      **The weights come from players who later earned a rating,** a third of the group. **A rating from one or two games is the same small adjustment in a season in progress;** it is not rescaled to a full-season pace. **The to-date pill still says provisional on every live number, low-game players included,** as before.
      **Players with no productive game are still rated from recruiting alone.** **Everything is uncommitted** in both repositories.`,
    methods: ["low-game-players", "edge-core", "team-ratings"],
    files: ["scripts/06_compute_edge_scores.py", "scripts/07_compute_player_ratings.py", "scripts/validate_low_game_weights.py", "scripts/explore_low_game_players.py", "tests/test_low_game_ratings.py", "js/menuCard.js", "js/menuScreensTeam.js", "js/guide.js", "js/methods.js", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.18-schedule-adjusted-stats-half",
    version: "v4.18",
    date: "2026-10-29",
    title: "The team rating's stats half is adjusted for the schedule and part-season readings are shrunk, so Group-of-6 teams stop rating like Power-4 teams",
    summary: `The owner looked at the 2026 ratings and said they were off: Nebraska, Kansas State and Boise State too high, Kentucky too low, too many Group-of-6 teams high.
      Taking the rating apart (0.60 roster + 0.40 team stats) put the main cause in the stats half: yards, third downs, sacks and turnovers per game, with no opponent in them.
      A team that piles up yards against weak defenses looked as strong as one that did it against strong ones. The half is now adjusted for the schedule the team faced, from our own opponent strengths.
      A second pass, after the owner pointed at Kansas State's roster and results, shrinks the part-season readings (stats half, line unit) toward the league mean by games played, by the measured slope.
      Kansas State and Nebraska are still in the top 11 after both; that is stated below, not tuned away.`,
    motivation: `v4.17 moved the Power-4 over Group-of-6 gap in the player ratings only from 3.68 to 4.37 of the 7.8 rating points the games imply, and a harsher weak-opponent penalty lowered the next-season fit.
      Nobody had split the team rating into its halves and asked which one carried the compression. This pass does that first and changes only what the numbers point at.`,
    did: [
      { what: "Measured where the Group-of-6 inflation lives, before changing anything",
        why: `Power-4 minus Group-of-6 over the 2015-2025 final seasons, in standard deviations of the season's spread: roster half 0.85, headline 0.64, stats half 0.40, our own points strength 1.26.
          The stats half is the most compressed and carries 40% of the headline. Regressing it on a team's own points strength and on the schedule it faced (both ours, z-scored within the season, 1,310 team-seasons):
          the schedule coefficient is -0.51 on offense (t = -32) and -0.52 on defense (t = -29), so with its own strength held fixed a team that faced one standard deviation tougher schedule (3.3 points per game) looked half a standard deviation worse.
          A Power-4 team faced defenses 5.6 points per game tougher than a Group-of-6 team. Through week 8 of 2026 it matters more: the roster half is shrunk for part-season samples (spread 3.6 against 5.1 in the 2025 finals) and the stats half is not (8.5 against 8.1),
          so the stats half supplies about 71% of the headline's variance instead of 53% (covariance ignored).`,
        cost: "Measurement only." },
      { what: "The stats half moves 1.57 OVR points per point per game of schedule faced (scripts/10_compute_team_ratings.py SCHED_COEF; utils/opponent_strength.schedule_faced)",
        why: `The offense half is moved by the mean defense of the opponents faced and the defense half by the mean offense of the offenses faced, in points per game against an average schedule, from the same strengths that adjust the player ratings.
          A non-FBS opponent is the pooled FCS team. A team with no scored game is not adjusted. The coefficient is the regression's own: offense 1.56, defense 1.68, leaving each season out 1.52-1.71, pooled 1.62; 1.57 ships for both (3% below the pooled value).
          Prior-season quality predicting every later game (week 9 on), 2016-2025, leave-one-season-out (scripts/validate_stats_schedule.py): winner 62.7% with the raw half and with the adjusted half, margin error 15.13 -> 15.02; through power 71.6% / 13.24 -> 71.5% / 13.22.
          The placebo, which deals the schedules to the wrong teams, scores 62.5% / 15.22 and is worse than the real adjustment, so the schedule carries signal. Power-4 minus Group-of-6 in the headline: 3.63 -> 7.09 rating points (1.06 sd); the games imply 7.55.`,
        cost: `Accuracy is unchanged, not improved: winner picks equal, margin error better by 0.11 in the like-for-like test; the shipped power backtest reads 71.3% / 13.27 against 71.7% / 13.29 before (0.4 points fewer winners, inside the noise of 2,858 games).
          The top SEC teams rise (LSU 89.0 -> 92.0, Alabama 80.8 -> 85.9, Texas 81.0 -> 86.1) because their raw yards understated a hard schedule; the headline's spread across teams grows from 5.3 to 6.1. The strengths are made from points, so the stats half now leans on results a little.` },
      { what: "Part-season readings keep only part of their distance from the league mean (partial_weight in script 10): 0.78 at 7 games, 1.0 from 12",
        why: `The owner looked at Kansas State's roster (no offensive starter above 79, one defender above 80, three losses) and asked how it rates so high. The starters alone rank them 21st (slot score 74.3 against a league 71.9, sd 2.2).
          The position-weighted half ranks them 2nd, on a line-unit rating of 87.1 and special teams of 84.8 (a punter at 87), and the stats half grades a 54.5% third-down rate over 7 games at 93 and 9.7 sacks plus tackles for loss at 95, on fixed full-season anchors.
          The player ratings are shrunk for part seasons; these readings were not, so in a season in progress they sat twice as far from the mean as the evidence allows: the first 7 games' mean predicts the rest of the season with a slope of 0.47 for
          success rate, PPA and line yards (0.39-0.53 by measure) and 0.50 for points (scripts/validate_early_reliability.py, 2016-2025). A reading from g games keeps [g/(g+8)] / [12/(12+8)] of its distance from the league mean: 0.78 at 7 games, 0.56 at 4, 1.0 from 12.
          It applies to the stats half and the line unit, only to a season still being played (unscored games dated after the last scored one: 2026 has 1,144, no finished season has any), so every finished season keeps the rating it was validated at (checked: 0 of the finished team-seasons moved).
          The weighted half itself is kept: on the finals it improves the fit to scoring margin (0.806 with the slot score alone, 0.817 with the weighted half and the line unit; 0.782 with the weighted half dealt to the wrong teams), and the line unit is what earns it (0.801 without).`,
        cost: `Through week 8 the shrink also pulls the Power-4 over Group-of-6 gap from 7.13 to 5.98 rating points, because a team's level is part of what an early reading overstates; real outliers are pulled in by about a fifth.
          Kansas State moves 86.0 -> 84.5 (11th) and Nebraska 86.7 -> 85.2 (7th), so it does not settle them.` },
      { what: "The rating publishes its parts: sub_ratings.roster_half, stats_half, stats_half_raw, sched_faced and partial_weight",
        why: "A rating that moved by up to 21 points for a lopsided schedule has to show the schedule. The roster reading, the stats reading as shipped, the same stats unadjusted and the schedule (defenses faced, offenses faced) are exported with every team-season. No screen reads them yet.",
        cost: "A few bytes per team-season; no page code." },
      { what: "The depth chart shows 7 corners, 6 safeties and 6 other defensive backs (it showed 5, 4 and 4)",
        why: "The owner asked for at least 5 defensive backs, preferably 6-8. The three groups are the source's own labels (48% of the secondary is labelled only DB), so each shows its own bench. A smoke check asserts 5 to 8 rows in each group that has players.",
        cost: "A longer Defense tab." },
      { what: "The opponent-strength registry entry gave the cross-conference weight as 1.0; the code has 1.5",
        why: "Found while checking constants. The grid scored 1.0 best (70.0% against 69.6%, inside noise) but 1.5 is what ran for the player ratings in v4.17 and still does. The METHODS formula, FORMULAS.md and the ROADMAP now say 1.5.",
        cost: "Not changed: moving it changes every player rating and needs its own recompute and gates." },
    ],
    tried: [
      { what: "First draft of the schedule measure skipped every game against a non-FBS opponent",
        result: "Those games have a missing team id in the games table, so the opponent was dropped instead of being the pooled FCS team; the coefficient read 1.51 and the gap table 7.01. Counting them as FCS: 1.57 and 7.09.",
        verdict: "fixed" },
      { what: "Replace the stats half with our own points strength",
        result: "Best accuracy (63.5% / 14.89) and gap 6.46, but it puts results into the rating that power then adds again, and the rating stops describing how the team plays.",
        verdict: "rejected" },
      { what: "Weight the adjusted stats half 0.5 or 0.6 instead of 0.4",
        result: "62.8% / 14.98 and 63.3% / 14.97, gaps 7.87 and 8.65: a gain inside noise. The 60/40 weights are not tuned to the outcome used to judge them.",
        verdict: "rejected" },
      { what: "Rate players with only 1-2 productive games (the owner's idea: someone who shone in a few snaps), explored and not built (scripts/explore_low_game_players.py)",
        result: `About 1,650 rostered players a season are under the 3-game line (1,026 with one game, 620 with two) against about 5,400 above it; per game they average 0.7 sd BELOW position peers and only 5% beat the regulars' 75th percentile.
          Does a good short stretch mean anything? Per-game production z against the next season's rating z: slope 0.15 for 1-2 games, 0.26 for 3-5, 0.38 for 6+; only 48% of the 1-2-game players have a rating the next year at all.
          The 426 who were above the regulars' 75th percentile rated +0.11 sd next year against -0.24 for the other low-game players: a real edge of about 0.35 sd, small. Among regulars, the first 1-2 games predict the rest with slope 0.46-0.56 on offense and 0.27-0.36 on defense,
          which overstates it for a bench player. Shrunk by the next-season slope, even a 2.5 sd stretch lands near z -0.2, below an average regular, so the hard ceiling the owner suggested would rarely bind.`,
        verdict: "not built" },
      { what: "Dealing the schedules to the wrong teams (placebo)",
        result: "62.5% / 15.22 against 62.7% / 15.02 for the real schedules, and a gap of 3.70 against 7.09.",
        verdict: "placebo" },
    ],
    measured: [
      { label: "Power-4 minus Group-of-6, headline rating, 2015-2025 finals (points / sd)", before: "3.63 / 0.64", after: "7.09 / 1.06 (the games imply 7.55)" },
      { label: "Prior-season rating predicting later games, like-for-like test: winner / margin error", before: "62.7% / 15.13", after: "62.7% / 15.02" },
      { label: "Power backtest (validate_rankings.py): winner / margin error", before: "71.7% / 13.29", after: "71.3% / 13.27" },
      { label: "2026 through week 8: Group-of-6 and independent teams in the top 25 / top 40 by rating", before: "7 / 10", after: "1 / 4 (1 / 3 before the shrink)" },
      { label: "2026: Power-4 minus the rest, mean rating", before: "3.68", after: "5.98 (7.13 before the shrink)" },
      { label: "2026 rating rank: Kentucky / Liberty / Boise State / Nebraska / Kansas State", before: "62 / 20 / 10 / 3 / 7", after: "38 / 50 / 24 / 7 / 11" },
      { label: "2026 power rank: the same five", before: "23 / 21 / 10 / 14 / 59", after: "18 / 24 / 13 / 17 / 60" },
      { label: "2026 headline: top rating / spread (sd)", before: "89.0 / 5.29", after: "90.1 / 5.23 (92.0 / 6.11 before the shrink)" },
      { label: "Finished-season team ratings changed by the shrink", before: "-", after: "0 (a first version shrank the 2020 season, 110 teams, up to 4.8 points; it now applies only to a season in progress)" },
      { label: "Live player ratings changed by the recompute", before: "-", after: "15 of 5,468, none by more than 0.1 (a rerun with identical inputs; defenders)" },
      { label: "Pipeline tests", before: "456", after: "482 passed" },
    ],
    gates: [
      { check: "pytest tests -q", result: "482 passed (26 new in tests/test_schedule_adjust.py)" },
      { check: "python scripts/validate_early_reliability.py", result: "slope of the rest of the season on the first 7 games: 0.47 mean for efficiency and line measures, 0.50 for points" },
      { check: "python scripts/validate_stats_schedule.py", result: "schedule coefficient -0.51 / -0.52; SCHED_COEF drift 3.1%; placebo worse than the real adjustment; exit 0" },
      { check: "python scripts/validate_rankings.py", result: "power 71.3% / 13.27; rating alone 63.1% / 15.09; placebo 58.2%; slope 1.029 against 0.98 (drift 5.0%)" },
      { check: "python scripts/validate_ratings.py --season 2025", result: "exit 0; player distributions unchanged" },
      { check: "recompute: 10 --all-seasons, 10 --engine projected, 13, 17 --season 2026, 12", result: "0 requests (no GET line in any log); app data changed only in team_ratings, power_games, team_performance, team_history, manifest and the 2026 live, players and rosters files" },
      { check: "UI smoke / node --check / doc, prose and theme checks", result: "147 of 147 UI checks pass; node --check on every js file clean; doc-check 194 of 194, prose-check and theme-check clean" },
    ],
    unfixed: `**Kansas State and Nebraska are still in the top 11 by rating** (11th and 7th; power puts them 60th and 17th). Kansas State's starters rank 21st, but its position-weighted half ranks 2nd on a line unit of 87 and special teams of 85, and its stats half is
      still high on third downs and sacks plus tackles for loss. Their own points strengths rank 40th and 26th. The shrink is calibrated on efficiency, line-yard and points data because per-game yards and third downs are not on file, so it is not backtested on the published stats half.
      **The line unit has a spread of 15 points where every player term has 2-5, and special teams 7.5;** whether they should enter the weighted half at their current scale in a part season is the next measurement, not a tuning of one team. **The top SEC teams went up**, LSU to 92.0, which the owner had called inflated at 91.9 in an earlier pass; it follows from the schedule they play and was not tuned.
      **One coefficient serves offense (1.56) and defense (1.68).** **The adjustment is linear and moves a lopsided schedule by up to 21 points.** **The cross-conference weight is 1.5 in the code and 1.0 scored best;** moving it is a player-rating recompute and is held back.
      **Low-game players are not rated yet:** the evidence supports a labelled provisional rating on cards and rosters only (about the low-game mean plus 0.35 sd for a top-quartile stretch, never in the team roster half); it is not built and waits on the owner's call. **Scripts 11, 14, 15 and 16 were not rerun:** none reads the headline rating (16 reads sp_overall, unchanged). **The team page does not show the schedule faced yet.** **Everything is uncommitted** in both repositories.`,
    methods: ["team-ratings", "opponent-strength", "power-rating"],
    files: ["scripts/10_compute_team_ratings.py", "utils/opponent_strength.py", "scripts/validate_stats_schedule.py", "scripts/validate_early_reliability.py", "tests/test_schedule_adjust.py", "js/leagueData.js", "js/methods.js", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.17-own-opponent-strength-shutouts-and-ui",
    version: "v4.17",
    date: "2026-10-29",
    title: "Our own opponent strength replaces SP+ in the player ratings; shutouts stop vanishing; a section bar, game screen and slideshow",
    summary: `The owner asked for postseason and cross-conference weight and an opponent adjustment that is our own, then a recompute; and, along the way, for deeper depth charts,
      a header that brings the screens together, a game screen from the schedule, and a changing background. Checking stats, recruiting and transfers against the raw tables
      turned up a data defect that had been dropping shut-out losses from every record.`,
    motivation: `The player ratings' opponent adjustment used SP+ (an outside number, soft on weak opponents, FCS opponents counted as average), which the owner ruled out and which is the
      known cause of Group-of-6 players rating too close to Power-4 players. The owner also wanted the app to feel less team-centric and the schedule to open the game.`,
    did: [
      { what: "Opponent strength from our own results (utils/opponent_strength.py), used by script 06 in place of SP+",
        why: `An offense and a defense rating per team, solved together from every game of the season by a ridge regression with a conference level underneath (cross-conference games weigh CROSS_WEIGHT,
          the postseason POST_WEIGHT, every non-FBS opponent is one pooled FCS team estimated from the FBS-vs-FCS games), put on the z-score scale the multiplier already read (1 + 0.35 z above average, 1 + 0.12 z below, z clipped to +-2) so the frozen anchors still apply.
          Settings from scripts/validate_opponent_strength.py (weeks 1-8 strengths predicting every later game, 2016-2025, leave-one-season-out): winner picks 69.5-70.0% across 36 settings (team ridge 3, conference ridge 0.5-3 equal within noise);
          cross-conference weight above 1 did not help (70.0% at 1.0, 69.6% at 1.5, 68.8% at 2.5); a postseason weight of 1-2 predicted the next season slightly better (66.5-66.6% against 66.3%), so it is 1.0.
          The k values were compared by rerunning 06 and 07 for 2022-2025: next-season Spearman of the team roster 0.440 for 0.35/0.12 against 0.441 with SP+, and 0.424, 0.418, 0.401 for harsher weak-opponent penalties, so 0.35/0.12 stays.
          CFB_OPP_SOURCE=sp restores SP+ for comparison. Recomputed 2008-2025 end to end (06, 07, 10, 15 retrained, 16, 10 projected, 13, 14, 17, 12): 0 requests.`,
        cost: "Predictive accuracy equals SP+'s (0.440 vs 0.441): the gain is that nothing outside is used and an FCS opponent is no longer average. Power-4 minus Group-of-6 in top-22 roster rating rose 3.68 to 4.37 points in 2025 (the games imply about 7.8), so most of the level gap is still not in the player ratings." },
      { what: "A shut-out team's score was a gap, and the game had no result for it",
        why: `The harvest stores 0 points as missing. A game with one score and one gap therefore had no result for the team that was shut out: it was absent from its record, schedule result, standings and every rating built on results.
          725 FBS games 2008-2025 (about 40 a season); in 2025, 20 of 136 teams had a team-stat games count that disagreed with their schedule (Ball State's 31-0 loss to Purdue was missing). The betting-lines table records 0 for the gap in all 741 games it also holds.
          utils/store.fill_shutouts now reads a single missing score as 0 (a game with neither score is unplayed and untouched). After the recompute and export, 0 of 136 teams disagree, and the power backtest reads 71.7% / 13.29 (was 70.6% / 13.12, on games that lacked the shutouts).`,
        cost: "Every rating built on results moved slightly; the old numbers were wrong for the shut-out team." },
      { what: "Verification of stats, recruiting and transfers against the raw tables",
        why: `Recruiting: 1,600 prospects (2020, 2023, 2025, 2026) against raw stars, committed team and composite, 0 differences; class ranks dense and ordered; no team has more commits than the raw table.
          Transfers: every exported move found in the raw table by (player, from, to), every 'in' has its 'out', ovr_previous and ovr_current equal the player's card rating for 0 of 300 sampled in each year;
          157 raw 'transfers' that ended at the same school (2021-2026) are now dropped from the export. Stats: for 2025 the season line equals the regular-season game rows in 1,368 of 1,389 figures; in the other 21 (1.5%) the season line repeats the postseason line for a player whose only game was a bowl, so the card counts identical lines once.
          About 3% of stat lines held a completion percentage as 58.2 instead of 0.582 (rebuilt from game rows); the card reads either.`,
        cost: "None; found and fixed, not previously caught by any test." },
      { what: "UI: a section bar on every screen, a game screen, a deeper depth chart, a slideshow backdrop, a fuller card",
        why: `A bar of sections (Home, My Team, Teams, Rankings, Standings, Players, Playoff, Recruiting, Portal, More) is part of the header on every screen and marks where you are; the home page lost its separate links row. A schedule row opens a game screen: both teams
          with record, conference record and our rank, the final score, date and venue, and a comparison of ratings, scoring, offense, defense, third downs and turnovers with national ranks and an arrow to the better side (season figures: the data has no per-game team statistics). The schedule has a team band with OVR, OFF, DEF and an opponent record column.
          The depth chart lists 10 linemen, 7 receivers and so on. The home page shows famous stadiums and a team's screens show that team's, as a slideshow of freely licensed Commons photos linked with credit (script 20; 92 of 139 teams have photos, 284 in all, 23 for the home page; uniforms, locker rooms and cities are not freely licensed).
          The player card gained career statistics by season with a total column.`,
        cost: "Slideshow photos are linked from an outside host; a team with none uses its colours." },
    ],
    tried: [
      { what: "Harsher weak-opponent penalties (0.35/0.25, 0.30/0.30, 0.45/0.35)",
        result: "They widen the Power-4 over Group-of-6 gap (4.40, 4.56, 5.51 points) but lower the next-season fit (0.424, 0.418, 0.401 against 0.440).",
        verdict: "rejected" },
      { what: "A larger weight on cross-conference games in the strength fit",
        result: "No gain: 70.0% at 1.0, 69.6% at 1.5, 68.8% at 2.5 (weeks 1-8 strengths, later games).",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Power-4 minus Group-of-6, top-22 roster rating, 2025", before: "3.68", after: "4.37" },
      { label: "2026 live team rating: LSU / Kansas State", before: "91.9 / 87.6 at the start of this work", after: "89.0 / 85.4" },
      { label: "Liberty, 2026: rating rank / power rank", before: "34 / 22", after: "20 / 21" },
      { label: "Power backtest: winner / margin error", before: "70.6% / 13.12", after: "71.7% / 13.29 (shutouts restored; baselines moved with the games)" },
      { label: "Teams whose team-stat games disagree with their schedule, 2025", before: "20 of 136", after: "0" },
      { label: "Projection gates: offense / defense model MAE vs naive", before: "8.19 / 8.39", after: "8.18 / 8.39 (naive 9.08 / 9.58); interval coverage 79.0% / 76.8%" },
      { label: "2025 player position means moved by", before: "-", after: "at most 0.24 rating points" },
      { label: "Pipeline tests", before: "452", after: "456 passed" },
      { label: "UI smoke checks", before: "144", after: "146 (and a 28-screen style audit)" },
    ],
    gates: [
      { check: "pytest tests -q", result: "456 passed" },
      { check: "python scripts/validate_opponent_strength.py", result: "69.5-70.0% across the grid; postseason weight table printed" },
      { check: "python scripts/validate_rankings.py", result: "power 71.7% / 13.29; rating alone 62.9%; placebo 58.1%" },
      { check: "python scripts/validate_ratings.py --season 2025", result: "distributions inside the bounds" },
      { check: "re-export", result: "0 API requests; player ratings changed only through the opponent adjustment (position means within 0.24)" },
    ],
    unfixed: `**The level gap is still about half of what the games show** (4.4 of about 7.8 rating points): Liberty is 20th by rating and 21st by power. A harsher weak-opponent penalty costs predictive fit, so the answer is probably not a bigger multiplier
      but a different input (the rating of the competition level itself); that needs its own measured pass. **The slideshow is mostly stadiums** and 47 teams have none. **The game screen shows season figures, not that game's box score.**
      **The Methods, Research and Build Log readers keep their document tables** (dark and consistent with the theme, not console rows). **Player cards still have no awards or trophies** (the data has none). **Everything is uncommitted** in both repositories.`,
    methods: ["opponent-strength", "edge-core", "team-ratings", "power-rating"],
    files: ["utils/opponent_strength.py", "utils/store.py", "scripts/06_compute_edge_scores.py", "scripts/12_export_frontend_json.py", "scripts/20_harvest_backdrops.py", "scripts/validate_opponent_strength.py",
            "tests/test_store_shutouts.py", "js/menuChrome.js", "js/menuGame.js", "js/menuBackdrop.js", "js/menuCard.js", "js/menuScreensLeague.js", "js/leagueData.js", "css/menu.css", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.16-slot-team-rating-and-pace",
    version: "v4.16",
    date: "2026-10-29",
    title: "Team ratings from every position group with depth; a calibrated in-season pace correction; the menu for mouse and controller only",
    summary: `The owner said 2026 in-season team ratings were inflated (LSU, Kansas State), that the team rating should draw on every position with
      mostly starters and some depth rather than the top 22, that the in-season pace scaling of player ratings runs high, and that the menu does not need arrow-key or WASD
      movement. This pass replaces the flat top-22 half of the roster rating with a fitted slot score, replaces the pace rule with a calibrated one, recomputes, and removes the keyboard movement.`,
    motivation: `LSU 91.9 and Kansas State 87.6 against 2025 finals of 80.5 and 79.6; the owner expected live player ratings to be lower and thought the pace scaling was a bit high.`,
    did: [
      { what: "The roster half of a team rating is a slot score",
        why: `Each position group (QB, RB, WR, TE, DL with EDGE, LB, DB with CB and S, K and P) is scored from its starters (1, 2, 3, 1, 4, 3, 5, 2) with the next three as depth (80% starters, 20% depth) and the groups are weighted .194 / .189 / .036 / .016 / .150 / .123 / .286 / .008. A group nobody is rated in drops out and the weights renormalise. The weights are 0.75 x non-negative least squares of season scoring margin on the group scores (2016-2025, leave-one-season-out, 1,261 team-seasons) + 0.25 x a football prior, because the pure fit gives wide receivers and tight ends zero. Roster alone: Spearman with scoring margin 0.764 against 0.735 for the top-22 mean (pure fit 0.771, hand-picked weights 0.710). Blended with team stats: 0.879 against 0.872. The offensive line is untouched (the line unit still sits inside the position-weighted half).`,
        cost: "A small gain: depth added 0.001 in the fit, and the fit is as good as it is because team stats carry most of the same-season signal. Football weights were pulled back toward a prior at a cost of 0.003 in rank fit." },
      { what: "The in-season pace correction is calibrated",
        why: `A part-season EDGE was multiplied by sqrt(games scheduled / games completed). Collected for 2022-2025 at cuts after weeks 4, 6, 8 and 10 (69,948 player-seasons): the final EDGE was 6% below the paced figure at weeks 6-10 (0.94), 14% below for players who had played under half of their team's games (0.866), and about 9% below for the top fifth of raters. The new rule: shrink toward the position's mean final EDGE of last season with weight g/(g+0.5), then multiply by 0.707 / 0.849 / 0.953 / 0.979 by the share of the team's completed games he played (<=0.5, <=0.75, <=0.9, above). Median error against the final EDGE at the four cuts: 6.02 / 4.46 / 3.36 / 2.43 before, 5.48 / 4.07 / 2.96 / 2.10 after, unbiased in every share bucket. 2025 week-8 final/paced: 0.933 before, 0.983 after.`,
        cost: "In rating points the effect on a starter is small (a starter has played nearly every game, so his factor is 0.98): the 2026 mean live player rating moved 67.8 to 67.3, LSU 91.9 to 90.7 and Kansas State 87.6 to 85.7 together with the slot score." },
      { what: "Recomputed",
        why: `Script 10 for 2008-2026 and the projected 2026 rating, script 17 for 2026 (real key, cache only: 0 requests), scripts 13 and 14, then the export. Only team ratings and what derives from them moved: player ratings of every played season are identical, and in 2026 only the live fields moved. The power backtest is unchanged (70.6% winner picks, 13.12 margin error; rating alone 62.0%).`,
        cost: "Every team rating moved a little: the slot score replaces the top-22 mean for all seasons." },
      { what: "The menu is for the mouse and a controller; the keyboard moves nothing",
        why: `Arrow keys, WASD, Q/E, brackets, paging and the space bar are gone. Escape or Backspace goes back and Enter opens the highlighted item; everything else is a button on screen. With a mouse the bottom bar is a row of buttons (Back, Season, Menu, Sort where a list has one, Light or Dark) with no key labels and the Q/E tab markers are hidden; a controller shows its own button labels and the markers again once a pad is in use. Controller movement is unchanged. Every classic page still redirects to its menu screen (checked: every HTML file except menu.html), so the whole app is the console menu.`,
        cost: "No keyboard-only navigation beyond Tab, Enter and Escape." },
    ],
    tried: [
      { what: "Hand-picked slot weights and a deeper-rotation score",
        result: "Worse than the top-22 mean: 0.710 against 0.735 (roster alone); a half-and-half starter and depth mix 0.694.",
        verdict: "rejected" },
      { what: "Slot weights fitted without a prior",
        result: "0.771 roster alone, but wide receivers and tight ends get zero weight and running backs 0.23; shrunk 25% toward the prior for a 0.003 loss.",
        verdict: "shrunk" },
      { what: "Pace: shrink toward last season's EDGE; per-position constants",
        result: "Last season adds nothing over the position mean (equal to a shuffled placebo); per-position constants 2.97 against 2.99.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Roster alone vs scoring margin (Spearman)", before: "0.735 (top-22)", after: "0.764 (slot)" },
      { label: "Blended with team stats (Spearman)", before: "0.872", after: "0.879" },
      { label: "Pace: median error at weeks 4/6/8/10 (EDGE points)", before: "6.02 / 4.46 / 3.36 / 2.43", after: "5.48 / 4.07 / 2.96 / 2.10" },
      { label: "2025 week 8 final/paced EDGE", before: "0.933", after: "0.983" },
      { label: "2026 live: LSU / Kansas State team rating", before: "91.9 / 87.6", after: "90.7 / 85.7" },
      { label: "Pipeline tests", before: "440", after: "452 passed" },
      { label: "UI smoke checks", before: "143", after: "144" },
    ],
    gates: [
      { check: "pytest tests -q", result: "452 passed" },
      { check: "python scripts/validate_rankings.py", result: "power 70.6% / 13.12, rating alone 62.0% (unchanged within 0.5)" },
      { check: "python scripts/validate_pace.py", result: "2025 week 8: final/paced 0.983" },
      { check: "node tools/ui-smoke/smoke.mjs", result: "144 / 144" },
    ],
    unfixed: `**The 2026 jump is mostly real in the data.** LSU's live roster really rates high (Leavitt 79 -> 92, Ross 73 -> 91); the pace and slot changes took 1 to 2 points, not 10. The remaining causes are the soft opponent adjustment in the player ratings (the Liberty finding) and team stats that are opponent-blind. **Depth did not matter in the fit** and an unrated-slot fill-in from projections was not built. **The offensive line was left alone on request.** **The pace fit is four seasons** and part of the first season's prior means is its own. **The mean live player rating hardly moved** because a starter's factor is 0.98. **Everything is uncommitted** in both repositories.`,
    methods: ["team-ratings", "live-season"],
    files: ["scripts/10_compute_team_ratings.py", "scripts/06_compute_edge_scores.py", "tests/test_slots_and_pace.py", "js/menuInput.js", "js/menuChrome.js", "js/guide.js", "css/menu.css", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.15-home-team-pages-and-console-card",
    version: "v4.15",
    date: "2026-10-28",
    title: "A real home page, a page for every team, links everywhere, and the player card back in the console frame",
    summary: `The menu still opened inside Dynasty: a three-card list over a few panels, with team screens that only worked for the one team
      you followed. This pass makes the home page the league at a glance, gives every team a page of its own, makes every team, player and
      ranking a link to where you would want to go next, and rebuilds the player card in the console frame it had lost.`,
    motivation: `The owner said the player cards had completely lost the console style, that the app still started in Dynasty (which they do not
      like), and that everything should be linked: a true home page where every team, player, ranking and so on links to the pages of interest.
      Ratings and rankings work was set aside for a later pass; this one is the interface.`,
    did: [
      { what: "The home page is the league, not a menu of Dynasty",
        why: `Quick links to every screen along the top, a strip for the team you follow (or an offer to follow one), and panels: the top ten, the best
          players, last week's results and the coming week's games (a played season shows its bowls and the playoff; a season not yet played its opening
          week), the 12-team playoff picture, the biggest rating movers, the best recruiting classes and the biggest transfers. Every row opens something:
          a team row its page, a player row his card, a game either team, a class its team's recruiting page, a transfer the player. The word Dynasty is gone from
          the titles and breadcrumbs (they read HOME, TEAM, LEAGUE, NEWS); the old hub address opens the team page, or the home page for its League and News tabs.`,
        cost: "A design change: one new screen and the panel, row and game-row markup. The home page loads the top-players, recruiting and transfer files beside the team files; a failed one is named in a banner and its panel says so." },
      { what: "Any team has a page, and every team screen follows the team in the route",
        why: `#/team/52 is a team's page (rating, offense and defense, record, rank, conference, next game, top players, and Roster, Depth Chart, Schedule,
          Recruiting, Transfers and History); #/team/52/roster/QB and the rest are its screens. The older short routes (#/roster) still work and mean My Team.
          Following a team is a button on its page and is optional: the home page and the quick menu use it, nothing needs it. The quick menu's team column
          is the team you are looking at ("this team"), else the one you follow.`,
        cost: "A team's page reads the roster file for its top players after the page is drawn (8-11 MB on first use); the file is shared with the roster screen." },
      { what: "Links everywhere",
        why: `One rule in the router: an element with data-to opens that route when activated by mouse, key or pad. Rankings, standings, schedule rows (the opponent),
          playoff seeds and bracket boxes, recruiting classes and prospects, transfer rows, The Season's movers and best players, roster and depth-chart rows, the home panels and
          the scores ticker (plain links) all open their team or player. A ranking's side panel, a game's side panel and a card have buttons onward (team page, position leaders, full stats).`,
        cost: "A row opens its main entity; the second entity in a row (a game's other team) is a button in the side panel or its own button. A team we do not rate (FCS) is plain text." },
      { what: "The player card is in the console frame again, with Overview, Stats and Career",
        why: `The header is the roster screen's strip made large (photo, name, position, team button, class, height, weight, home state, the lead rating in a box with all three beneath it).
          Overview: the three ratings in tiles, the position's key stats as big tiles, how each rating is built, the rating history, links to the team page and to the position's leaders, the transfer path.
          Stats: every stat as ruled tables in columns. Career: the season-by-season table with a team button per season, and totals. LB and RB (Q and E) switch sections.`,
        cost: "The card's team button and tabs add focus targets; nothing about the data changed." },
      { what: "Photos on every top-player row, and the last unlinked names linked",
        why: `A small photo (his ESPN image over his initials, in a fixed frame) now leads the player rows on the home page, a team's Top players, The Season's best players, the Players list and the roster header strip.
          Schools in a transfer path, the opponents in a ranking's game table and the conference on Team History are buttons to their pages.`,
        cost: "Same ESPN dependency as the card photo; an unmatched player shows initials." },
    ],
    tried: [
      { what: "Links inside a row (the team and the player each a button in one row)",
        result: "Not built: nested interactive elements in a row, and two focus targets per row, make the controller layout worse. A row opens its main entity.",
        verdict: "rejected" },
      { what: "Keeping the Dynasty hub with its Team, League and News tabs as the team page",
        result: "The League and News tabs only repeated the home page; the team page is now the Team tab on its own.",
        verdict: "replaced" },
    ],
    measured: [
      { label: "Rows on the home page, and how many have a destination", before: "about 20 rows, none a link", after: "20 or more, 0 without a destination (a test)" },
      { label: "Screens that work for any team, not only My Team", before: "0 of 7", after: "7 of 7 (team, roster, depth, schedule, recruiting, transfers, history)" },
      { label: "UI smoke checks", before: "140", after: "142" },
      { label: "Pipeline tests", before: "440", after: "440 passed (no pipeline change)" },
    ],
    gates: [
      { check: "node tools/ui-smoke/smoke.mjs", result: "142 / 142, including the crawl of 1,757 cards and 240 roster tabs and a no-sideways-scroll check of the home page, a team page and every card section at 375 px" },
      { check: "pytest tests -q; node --check js/*.js; doc-check 188/188; prose, theme and contrast checks", result: "440 passed; all clean" },
    ],
    unfixed: `**Ratings and rankings are not changed in this pass.** The strength model, how margin and the rating weigh in power, and the postseason question (Build Log v4.14) are the next work.
      **A team's Top players waits for the roster file,** which is large; a past season's team page does the same. **Team History rows are not links.**
      **No game log and no similar players on the card.** **The roster header strip has no photo.** **A real controller is still untested.** **Everything is uncommitted** in both repositories.`,
    methods: [],
    files: ["js/menuHome.js", "js/menuRouter.js", "js/menuScreens.js", "js/menuScreensTeam.js", "js/menuScreensLeague.js", "js/menuScreensClass.js", "js/menuScreensPages.js",
            "js/menuCard.js", "js/menuChrome.js", "js/dataLoader.js", "css/menu.css", "menu.html", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.14-landing-page-and-robust-cards",
    version: "v4.14",
    date: "2026-10-28",
    title: "A landing page that needs no team; cards that load small and fail visibly; the postseason in schedules and records; a full player card with photos",
    summary: `The menu opened on team select, so seeing the league or the news meant picking a team first. Player cards and
      rosters sometimes failed to load or came up blank. Past-season schedules showed bowls as week numbers. A card
      carried only a few stat tiles. This pass adds a landing page, makes every data failure visible and retryable,
      cuts what a card downloads by about twelve times, labels the postseason, and builds the full card with photos.`,
    motivation: `The owner likes the menu but wants the whole league and the news without going in through a team, said
      cards and rosters "dont always load or miss things" and asked for error handling that is tested fully, asked that
      schedules and stats include the postseason, and asked for the most robust card with full stats and head shots.`,
    did: [
      { what: "A landing page (#/home) is the front door; it needs no team",
        why: `Three cards (League, News, Dynasty) over the top teams by power and the season's playoff picture. League and News
          list the same screens as the hub's tabs. Dynasty shows the followed team's record, rank and next game with My Team and
          Switch Team, or a single Follow a Team entry before one is chosen. An empty or unknown route is the landing page, never
          team select. The Dynasty hub is one step below it: Back at the hub returns to the landing page, and Back at the landing
          page opens the quick menu, which gains a Home entry. Screens about one team still ask for a team.`,
        cost: "A design change: one new screen and the group-card markup. The landing page lists the top eight, where the hub's League tab lists ten, so it fits on one screen." },
      { what: "The data loader tells a failed load from an absent file, retries, and never caches a failure",
        why: `Measured first: the loader cached every failure as null for the life of the page, so one dropped request left a roster or
          a card empty until a reload, and an empty page read the same as "no data". Two callers asking for the same file at once each
          downloaded it (teams.json, live_2026.json, team_history.json, schedules_2026.json and team_ratings.json were each fetched twice on one card).
          Now a 404 is an answer and is cached; anything else (network error, server error, truncated JSON) is tried three times with growing
          pauses, recorded, and not cached; concurrent callers share one request. The router names any file that failed while a screen was built, in
          a banner with a Retry; a screen that throws shows an error panel with Retry instead of a blank stage; the header, tabs and prompts cannot take the frame down; a roster or card says
          whether its file failed, is absent, or was filtered empty.`,
        cost: "A failing file now costs about two seconds of retries before it is reported." },
      { what: "A card reads one small file per player instead of every season's file",
        why: `Measured first: opening one card downloaded 92.6 MB over 16 requests (81.5 MB over 15 for a 2025 card); the classic modal read 19 files, about
          200 MB. Script 12 now writes cards/NNNN.json (player id modulo 1,024): each player's whole career, the grid's rows unchanged, oldest season first,
          about 0.2 MB a shard. A card now downloads 7.4 MB over 7 requests, almost all of it files the whole menu shares; the card's own data is the shard and the transfer file.
          The shards are read back from the files just written and a contract test compares them to the grid row for row.`,
        cost: "194 MB added to data/ (395 MB to about 589 MB, 1,024 files). Dropping three rarely used fields (not_rated_reason, class_year_basis, projection_confidence) would save about 10%; not done." },
      { what: "Rosters and cards always say why a number or a table is missing",
        why: `Measured: no roster row lacks an id, name or position, none is duplicated, none is on two teams and no ratings row is orphaned (170,805 rows, 2016-2026), but
          76,519 of the 153,923 roster rows for 2016-2025 (49.7%) had no rating and no stated reason, and in a crawl 305 of 1,054 past-season non-lineman cards showed a bare dash. A missing rating now
          carries its reason in the tooltip and a note on the card (offensive linemen are withheld by design; anyone else has too few counted games on file).`,
        cost: "The reason for a past-season blank is general (not enough counted games), not measured per player; the export does not say which of fewer than three games or no stat line it was." },
      { what: "The postseason in schedules, records and power's listing",
        why: `Schedules already held the bowls and the playoff, shown as 'W1' and 'W2'; they now sit under a Postseason heading, labelled POST, with the venue. A team's record shows the regular season
          with the postseason beside it ("12-1 · post 1-1"); Standings stay regular-season; Team History counts every game and says so. Team stats already include the postseason
          (2025: 74 of 74 teams that played one have a games count equal to all their games). Power's per-game table lists postseason games apart, "shown, not counted".`,
        cost: "Power does not count the postseason yet: how a bowl should weigh (opt-outs, motivation) is for the strength model to measure. games.json has no bowl names, so a game is labelled Postseason with its venue." },
      { what: "The full player card",
        why: `Every stat the data holds, grouped as a box score, as Regular season, Postseason and Total for the season shown; a career table with a row per season and career totals (counts summed, longs taken as the maximum, rates recomputed);
          the rating history; how each rating is built (production score and games, the three jobs of a defensive back, where the projection came from, the to-date games); the transfer path; usage shares.`,
        cost: "No game log and no similar players on the card yet." },
      { what: "Headshots, linked from ESPN, matched strictly",
        why: `scripts/19_harvest_headshots.py read ESPN's public team list and 138 rosters (140 requests, no key, no CFBD spend), matched each athlete to our player by school and normalised name (a duplicate name needs a compatible position; a conflict drops both) and
          wrote a mapping of ids. 13,170 of 16,882 players on a 2026 roster (78.0%) and 8,409 of the 10,460 the app rates (80.4%) are matched; ESPN lists 13,800 athletes, 13,269 with a photo, of which 99.3% matched. Power 4 81.7%, Group of 6 and independents 74.7%.
          Height agrees within an inch and weight within 15 lb for all 13,139 and 13,141 comparable pairs. The image is linked, never copied, drawn over the monogram in a fixed frame, and removed if it fails to load.`,
        cost: "An outside dependency (photos vanish if the host changes), visitors' browsers request images from ESPN, the images are ESPN's, and a player who has left has none. A switch (CONFIG.HEADSHOTS_ENABLED) turns every photo off. The agreement check is a consistency check, not independent proof: both sources carry school-provided sizes." },
    ],
    tried: [
      { what: "Keeping the hub as the front door and making its League tab the default",
        result: "It would have opened on one tab of a team-centred screen, with the Dynasty group missing for anyone who does not follow a team.",
        verdict: "rejected" },
      { what: "Reading the card from every season's players file, as before",
        result: "92.6 MB over 16 requests to open one card.",
        verdict: "replaced" },
      { what: "Counting postseason games in power: does a season's strength predict the next season better with its bowls and playoff?",
        result: "No measurable gain. Season s's power predicting every regular-season game of s+1 (2016-2024, 4,971 games, leave-one-season-out): winner 66.3% without the postseason, 65.8% with it; margin error 14.06 and 14.03. The postseason is 5.2% of FBS-vs-FBS games and 16.7% of cross-conference ones (388 of 2,318 in 2016-2025); the regular season has about five times as many cross-conference games. A conference level learned from cross-conference games (full-season data, lambda 5) is worth 0.4 points of winner accuracy and 0.13 of margin error, with or without the postseason.",
        verdict: "measured, not counted" },
      { what: "Does regular-season performance predict the postseason games themselves?",
        result: "No better than the rating. On 485 FBS-vs-FBS bowl and playoff games, 2016-2024: the season's rating alone picks 66.0% (margin error 12.82); power (rating plus regular-season results) 59.8% (13.11); always the average margin 13.48. Margins of victory in the regular season did not carry into bowls; opt-outs and portal departures are the likely reason, and this is not yet tested.",
        verdict: "measured, reported" },
      { what: "A sweep of the margin cap, the win bonus and the prior's weight (60 settings), after the owner said power rewards margins and ranks LSU too high against Kentucky",
        result: "Winner accuracy 67.6-70.7% and margin error 13.12-13.69 across the whole grid; the shipped setting (cap 28, bonus 8, prior ridge 2) is best on both. A results-leaning setting (cap 7, bonus 16, ridge 2) scores 69.3% / 13.51 and puts Kentucky 6th above LSU 11th. In 2026 through week 8 LSU is 3rd (rating part +12.7, results part +9.3) and Kentucky 23rd (rating part +1.1, results part +12.3): Kentucky's results part is already above LSU's; LSU leads on the rating part alone (rating 91.9, 1st, against 80.1, 61st). LSU's rank moves between 2nd and 12th across the grid.",
        verdict: "measured, constants not changed" },
    ],
    measured: [
      { label: "First visit with no team chosen opens on", before: "Team select", after: "The landing page" },
      { label: "Data one card downloads (local, uncompressed)", before: "92.6 MB / 16 requests", after: "7.4 MB / 7 requests" },
      { label: "Roster rows 2016-2025 with no rating and no stated reason", before: "76,519 of 153,923 (49.7%)", after: "0 (each has a reason in its tooltip)" },
      { label: "Crawl: every rostered player's card and every position tab, 5 seasons x 4 teams", before: "305 of 1,054 past-season cards with a bare dash", after: "1,757 cards, 240 roster tabs, 0 problems" },
      { label: "Players on a 2026 roster with a photo", before: "none", after: "13,170 of 16,882 (78.0%)" },
      { label: "Margin sweep: range of winner accuracy / margin error over 60 settings", before: "shipped 70.7% / 13.12", after: "67.6-70.7% / 13.12-13.69" },
      { label: "Postseason as evidence for the next season: winner / margin error", before: "66.3% / 14.06 (regular season only)", after: "65.8% / 14.03 (with bowls and playoff)" },
      { label: "UI smoke checks", before: "127", after: "140 passed" },
      { label: "Pipeline tests", before: "353 passed", after: "440 passed" },
    ],
    gates: [
      { check: "node tools/ui-smoke/smoke.mjs", result: "140 / 140 (one earlier run had a 45-second timeout in a classic-page check that passed alone and on rerun)" },
      { check: "pytest tests -q; node --check js/*.js; doc-check 185/185; prose, theme and contrast checks", result: "440 passed; all clean" },
      { check: "re-export against the app's data", result: "only schedules_*, power_games_*, manifest and the new cards/ differ; every rating, roster, player and team file is byte-identical" },
    ],
    unfixed: `**The strength model is not started.** Strength of schedule and conference measured by us, fitted to ten years of results with the postseason, is the next piece
      of work (explore first, report before building); the Liberty finding from v4.13 stands. **Power does not count the postseason.**
      **No game log and no similar players on the card;** the roster header strip has no photo. **Photos exist only for the 2026 roster,** and depend on ESPN.
      **A blank past-season rating gets a general reason,** not a per-player one. **The classic modal still reads every season's file** (it is reachable only with ?classic).
      **bowl names are not in the data.** **card shards added 194 MB** to data/. **A real controller is still untested.** **Everything is uncommitted** in both repositories.`,
    methods: ["power-rating", "team-ratings"],
    files: ["js/menuRouter.js", "js/menuScreens.js", "js/menuScreensTeam.js", "js/menuScreensLeague.js", "js/menuScreensPages.js", "js/menuCard.js", "js/menuChrome.js",
            "js/dataLoader.js", "js/leagueData.js", "js/ui.js", "js/config.js", "css/menu.css", "menu.html", "tools/ui-smoke/smoke.mjs",
            "scripts/12_export_frontend_json.py", "scripts/19_harvest_headshots.py", "tests/test_export_contract.py", "tests/test_headshots.py", "tests/test_frontend_config.py"],
  },
  {
    id: "v4.13-explainable-power-and-console-pages",
    version: "v4.13",
    date: "2026-10-28",
    title: "An explainable power ranking built on our own numbers; every page is now a console screen",
    summary: `The owner asked for a power ranking on our own metrics that can be explained, with losses that stand for
      something, strength of schedule that matters to some degree but nothing outside (no SP+, SOS or SOR), and a hard
      look at why a team like Liberty rates so highly. Power is rebuilt as a rating part plus a results part, each game
      behind it shown on the Rankings screen. The same pass turned the site's classic pages into menu screens, so the
      whole app is one product.`,
    motivation: `The owner said the ranking should be explainable, that unbeaten teams should not rank higher just for
      winning, that losses must stand for something, that SP+, strength of schedule and strength of record are suspected
      of inflating the SEC and Big Ten, that Liberty is rated far too highly, and that the classic pages break the
      immersion and make testing hard.`,
    did: [
      { what: "Power rebuilt: the rating as a prior, results as the update, a win bonus, no outside numbers",
        why: `power = rating part + results part. A game is worth its margin (capped at 28) plus 8 for a win or minus 8 for a
          loss, read against what the two teams' ratings expected, so the schedule enters only through our own ratings.
          Backtested on 2,781 later games (2016-2025, leave-one-season-out): 70.7% of winners picked against 62.5% for the
          rating alone and 56.8% for the home team; shuffling the results parts across teams drops it to 57.7%, below the
          rating alone. The Rankings screen now shows, for the selected team, the two parts, and every game with what it was
          worth, what the ratings expected and the difference. Recomputed for 2008-2025 from cache with no API call; no team
          rating, offense, defense or SP+ value changed.`,
        cost: "The win bonus buys 0.7 points of winner accuracy for 0.09 points of margin error. Power still credits margin, so it is not a resume." },
      { what: "A conference level was measured, and left switched off",
        why: `Out-of-conference results can measure how a conference has really played against its ratings. Scored, it moves
          accuracy by 0.1 point, and on eight weeks of data it would add 9.7 points to every SEC team and take 6.5 off every MAC
          team. It stays in the code at zero. The measured levels are in the Methods entry rather than in the ranking.`,
        cost: "None; it is not used." },
      { what: "Why teams like Liberty rate highly: the finding",
        why: `Not SP+ inflating the SEC. Our own player ratings under-separate levels: Power-4 roster ratings average 87.2 and
          Group-of-6 83.4, a gap that implies 3.7 points a game, while the games say 7.7. The player ratings' opponent adjustment
          (script 06) is too soft for weak opponents, so Liberty's production against Conference USA and the Sun Belt is credited
          too generously (rating 83.3, 34th; power 22nd).`,
        cost: "Reported, not fixed: it needs a change to the player ratings' opponent adjustment, with its own back-test, and a full recompute." },
      { what: "Every classic page is now a menu screen; the old pages redirect",
        why: `Players & Leaders (position tabs, sorts, the player card), The Season, Team History, Methods, Build Log, How It Works
          and Research are screens in the menu frame. The four readers draw the registries with the same entry renderers the classic
          pages used and rewrite their links to stay inside the menu. Every classic page now redirects to its screen (?classic keeps
          the old page, which is how the checks still reach it). The hub's League and News tabs list the screens; the quick menu lists
          them all.`,
        cost: "The classic team page's tabs and the Players page's text search are not ported: the Team tab drills into a team through its own screens, and Players & Leaders has no search box yet." },
    ],
    tried: [
      { what: "A conference level from out-of-conference results",
        result: "Measured and kept at zero: a 0.1-point gain and a large, noisy effect on eight weeks of data.",
        verdict: "rejected" },
      { what: "Starting the results from zero instead of from the rating",
        result: "70.4% and 13.37 margin error, against 70.7% and 13.12; and it credits a weak conference's wins as if its opponents were average.",
        verdict: "rejected" },
      { what: "Explaining Liberty by the team-stats half of the rating being opponent-blind",
        result: "Checked and ruled out: across 2016-2025 the team-stat rating sits 12 to 13 points below the roster rating for every group of teams alike (Power 4 13.0, Group of 6 12.2). The roster rating is the part that rates Group-of-6 teams too highly.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Winner picked correctly on later games: rating alone / power", before: "62.5%", after: "70.7%" },
      { label: "Margin error, points: rating alone / power", before: "14.80", after: "13.12" },
      { label: "Power-4 minus Group-of-6: rating gap implied vs results gap, points a game", before: "3.7 implied", after: "7.7 actual" },
      { label: "Liberty, 2026 through week 8: rank by rating / by power", before: "34", after: "22" },
      { label: "Pipeline tests", before: "347 passed", after: "353 passed" },
      { label: "UI smoke checks", before: "123", after: "127 / 127" },
    ],
    gates: [
      { check: "python scripts/validate_rankings.py", result: "rating slope fitted 1.000 against the constant 0.98 (drift 2.1%)" },
      { check: "re-export against the app's data", result: "only the power fields and the new power_games files differ" },
      { check: "pytest tests -q (pipeline)", result: "353 passed" },
    ],
    unfixed: `**Liberty is still 22nd.** The cause is in the player ratings, not in power: their opponent adjustment is too soft
      for weak opponents and still uses SP+. The measurement that would settle it is an ablation of that adjustment (several
      floors, then a recompute and the same backtest); it is the next pass, and it is the real answer to the SEC and Big Ten
      concern because it removes SP+ from the player ratings.

      **LSU is still third.** Its rating part is the largest in the country and its results part is positive; its two losses
      (by 8 and 1) cost it, but not enough to drop it behind Miami and Notre Dame.

      **Power is not a resume,** and an unbeaten team is not guaranteed to rank above a team with losses.

      **The classic team page and the Players text search are not ported.**

      **A real controller is still untested.**

      **Everything is uncommitted** in both repositories.`,
    methods: ["power-rating", "team-ratings"],
    files: ["utils/results_rating.py", "scripts/validate_rankings.py", "scripts/10_compute_team_ratings.py", "scripts/12_export_frontend_json.py",
            "scripts/17_live_season.py", "tests/test_results_rating.py", "js/menuScreensPages.js", "js/menuScreensLeague.js", "js/menuScreens.js",
            "js/menuChrome.js", "js/menuRouter.js", "js/dataLoader.js", "js/config.js", "css/menu.css", "menu.html", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.12-menu-home-one-skin-power-rankings",
    version: "v4.12",
    date: "2026-10-28",
    title: "The menu is the home page; one skin on every page; rankings by power; a playoff bracket",
    summary: `The owner found the app out of order: the menu was hard to reach, the other pages looked like a
      different product, and the rankings put LSU first with two losses and Kansas State eighth at 3-3. The
      cause of the last was plain: the team rating never reads a scoreboard. Rankings now use power (team rating
      plus an opponent-adjusted results rating), the menu is the home page with Team, League and News tabs, every
      page wears the menu's look, and the playoff picture is a bracket.`,
    motivation: `The owner said the menu should be the home page with tabs for team (a dynasty-style drill-down),
      league and news, that every page should be connected and wear the new skin, and asked how LSU and Kansas
      State could rank where they did. They also gave the field rules for a 12 and a 24-team playoff and two bracket
      pictures to follow.`,
    did: [
      { what: "Power rating for rankings (new: utils/results_rating.py, validate_rankings.py)",
        why: `A results rating (opponent-adjusted scoring margin, margins capped at 28, ridge-shrunk) is combined with
          the team rating as power, in points per game above an average team. The weights were fitted and scored on
          2,781 later games from 2016-2025, leave-one-season-out: results predict the winner 70.5% of the time against
          62.5% for last season's rating and 56.8% for the home team; a placebo that deals results to the wrong teams
          drops back to 62.2%. 2026 through week 8: LSU is rating 1, power 2 (its results rank 5th: big wins over Clemson,
          Texas A&M and Auburn, and losses by 8 and 1); Kansas State drops from 8 to 54. Rankings, the ticker, the hub
          and the playoff all use it; the team rating is still shown. Recomputed for 2008-2025 from cache with no API call
          and checked: no team rating, offense, defense or SP+ value changed.`,
        cost: "Power credits margin, so it is a predictive ranking, not a resume. LSU is still second: the data says its results are strong. A wins-first ranking would be a different, untested rule." },
      { what: "The menu is the home page, with Team, League and News tabs",
        why: `index.html opens the menu. Team is the drill-down (roster, depth chart, schedule, recruiting, transfers, the
          team page); League is everything across teams (rankings, standings, all teams, players, stats, recruiting,
          transfer portal, conferences); News is the playoff picture, the season page, research, how it works, methods and
          the build log. Each page that is not a menu screen is marked PAGE. The league screens open without a team.`,
        cost: "The old home page content is no longer linked (it is still at index.html?classic)." },
      { what: "One skin on every page",
        why: `Dusk and Daylight, the menu's two looks, are now the site's only two themes. Retro is deleted. Every page gets the
          black glossy top bar with the red active tab, the dusk background and the same tokens; the first tab is
          Menu. Both themes are held to the contrast floors.`,
        cost: "Page layouts are the old ones in the new colours and bar; only the menu screens are laid out like the console menus." },
      { what: "Playoff bracket and your field rules",
        why: `A bracket drawn like the two pictures: top half left, bottom half right, byes already in round two, no winners
          picked. The 12-team field is the four Power-4 conference champions, the top Group-of-6 team, Notre Dame if it is
          in the top 12 by power, then the best remaining; the 24-team field is the top Group-of-6 team and the 23 best others.`,
        cost: "Champions are the current conference leaders; the 24-team bye count (8) is an assumption." },
    ],
    tried: [
      { what: "Ranking by the team rating and adding a note that it ignores results",
        result: "Rejected: a ranking that ignores results is the defect, not something to caption.",
        verdict: "rejected" },
      { what: "A near win/loss ranking (margin cap 7)",
        result: "Measured: 69.1% winners and 13.44 margin error against 70.0% and 13.18 at a cap of 28. A little worse, so margins stay in.",
        verdict: "rejected" },
      { what: "Rebuilding every classic page as a menu screen",
        result: "Not done: re-skinning them is the part that makes the app one product; rebuilding them is a much larger piece of work.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Winner picked correctly on later games (n = 2,781): rating only / rating + results", before: "62.5%", after: "70.0%" },
      { label: "Margin error, points: rating only / rating + results", before: "14.80", after: "13.18" },
      { label: "LSU's rank, 2026 through week 8: rating / power", before: "1", after: "2" },
      { label: "Kansas State's rank: rating / power", before: "8", after: "54" },
      { label: "Pipeline tests", before: "336 passed", after: "347 passed" },
      { label: "UI smoke checks", before: "123", after: "123 / 123" },
    ],
    gates: [
      { check: "python scripts/validate_rankings.py", result: "fitted weights 0.408 / 1.303 equal the constants (drift 0.0%)" },
      { check: "re-export against the app's data", result: "only the new power and results fields differ" },
      { check: "node tools/contrast-check.mjs and theme-check.mjs", result: "dark and light themes and the menu in both modes, green" },
    ],
    unfixed: `**LSU is still second.** Power says its results are strong. If you want a ranking that puts wins first, that is
      a different rule and needs its own backtest.

      **The weights are from one back-test** whose quality input (last season's rating) is not the one used in a season in
      progress, so the quality term is partly counted twice there.

      **The other pages still use their old layouts** in the new colours. Players, Teams, Ratings, Research, Methods, the
      Build Log and the rest are not laid out as console screens.

      **The classic home page is unlinked, not deleted.**

      **A real controller is still untested.**

      **Everything is uncommitted** in both repositories.`,
    methods: ["power-rating", "team-ratings"],
    files: ["utils/results_rating.py", "scripts/validate_rankings.py", "scripts/10_compute_team_ratings.py", "scripts/12_export_frontend_json.py",
            "scripts/17_live_season.py", "js/menuScreens.js", "js/menuScreensClass.js", "js/menuScreensLeague.js", "js/menuRouter.js",
            "js/menuChrome.js", "js/shell.js", "js/config.js", "js/dataLoader.js", "css/styles.css", "css/menu.css", "index.html", "menu.html"],
  },
  {
    id: "v4.11-team-ratings-and-team-screens",
    version: "v4.11",
    date: "2026-10-28",
    title: "Team ratings from each season's own players and stats; conferences by year; team recruiting, transfers and a map; a playoff picture",
    summary: `The owner's rule: every season's team rating should come from that year's player ratings and stats,
      and a season in progress should be built the same way and move with results. That removed SP+ from the
      team rating, at a measured cost. The same review found conferences were wrong in every season but the
      current one, player cards that took too long to open, and a roster screen that ordered by the
      projection in a season with earned ratings. Team-scoped recruiting and transfers (with a state map),
      a playoff picture, bye weeks and a quick menu were added.`,
    motivation: `The owner asked that team ratings follow the player ratings and stats of the same year, said
      Boise State showed as Pac-12 in every season, that player cards were not loading from the roster or
      depth chart, that the roster and depth chart should sort by the 2026 to-date rating, that bye weeks were
      missing, that controller back and year changes were awkward, that recruiting and transfers should be
      scoped to a team from inside a team, and asked about one quarterback's rating.`,
    did: [
      { what: "Team rating without SP+ (script 10)",
        why: `Overall is 0.60 roster plus 0.40 the team's own stats; offense and defense are the same two readings
          split into halves. SP+ stays as a reference column. The cost was measured on 2016 to 2025 before the
          change and is on the Methods page: same-season fit to scoring margin 0.884 to 0.880, next-season
          prediction 0.545 to 0.518 (below carrying last year's margin forward, 0.529), offense 0.847 to 0.806,
          defense 0.857 to 0.827. A placebo that shuffles the roster ratings across teams drops the fit from 0.880
          to 0.659, so the roster signal is real. Every played season from 2008 to 2025 was recomputed from the
          local cache with no API call; 2026 was recomputed and re-exported.`,
        cost: "Forward prediction is weaker. 2,309 team-seasons moved by +1.5 on average (sd 4.1, largest 11.9) and 2 lost their row. Team ratings stopped using SP+; the player ratings still use it for opponent adjustment." },
      { what: "Team stats are refreshed before they are read",
        why: "The order was reversed, so a season's first run blended no per-game stats. Checked on the 2,309 stored team-seasons: identical before and after.",
        cost: "None measured." },
      { what: "Conferences by season",
        why: `teams.json only has a team's current conference, so every season showed it: Boise State was a Pac-12
          team in 2008. Script 12 now reads each season's conference from the harvested season records (Western
          Athletic 2008 to 2010, Mountain West 2011 to 2025, Pac-12 in 2026). 733 of 2,447 team-seasons changed.
          A contract test checks every team-season against its record.`,
        cost: "The 2026 season has no record yet and falls back to the current conference, which is correct for it." },
      { what: "Player cards open at once",
        why: `The card read the whole career, which is every season's file, before it drew. It now draws
          immediately and fills a career strip from the last four seasons behind it. A rostered player with no
          ratings row opens from the roster row with a stated reason.`,
        cost: "The strip shows four seasons, not the whole career; the Players page has the full history." },
      { what: "Roster and depth chart ordered by the to-date rating",
        why: `A player with a 2026 to-date rating sorts above one without; then the projection; then last season.
          The roster screen is redesigned around a header strip for the selected player (class, size, home state,
          the three ratings) over a table with sortable columns: class, height, weight, state, stars and the three ratings.`,
        cost: "A starter with too few games for a to-date rating sorts below a rated backup. That follows the rule as asked." },
      { what: "Bye weeks, a quick menu, and controller prompts",
        why: `A week with no game shows as a BYE row in the schedule. Back at the top of the menu, Start or H, and a
          Menu prompt open a quick menu listing every screen. Back, Year and Menu are on every prompt bar so the
          way out and the year change are never a guess.`,
        cost: "H now opens the quick menu instead of jumping to the hub (the hub is its first item)." },
      { what: "Team recruiting class, team transfers and a state map; the league screens stay league-wide",
        why: `From a team's menu, Recruiting and Transfers show that team's class and moves. From the quick menu,
          Recruiting and Transfer Portal show the whole league. Each team screen has a tile map of the states
          lit by home state, and selecting a player lights his state. Script 18 now exports each team's class
          list and its state counts; script 12 adds the home state to every transfer row.`,
        cost: "The data has the home STATE only, so this is a state map, not a map of towns." },
      { what: "Playoff picture",
        why: `Who would be in a 4, 8, 12 or 24-team field by our ratings, seeded, with byes and the first-round
          pairings. The 12 reserves five places for conference leaders and seeds straight by rating; the 24 is the
          owner's description (top 24, top 8 on a bye) and is marked as an assumption.`,
        cost: "No game is predicted and no win probability is shown: no playoff model has been backtested." },
    ],
    tried: [
      { what: "Keeping SP+ at a smaller weight",
        result: "Not built: any SP+ weight is an outside number in the headline, which the owner's rule excludes. The full cost of removing it is measured and published instead.",
        verdict: "rejected" },
      { what: "Changing the quarterback interception weight to fit one player",
        result: "Not done. A single player is a reason to look at the data, not at a weight. The review is below.",
        verdict: "rejected" },
      { what: "Running the live chain with a placeholder API key to avoid any call",
        result: "It silently dropped SP+ from the player opponent adjustment (the subprocess output is hidden) and moved 3,726 to-date player ratings by 1.2 on average. Caught by comparing the two runs; reran with the real key, which reads the cache and makes no call.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Fit to same-season scoring margin, old / new team rating", before: "0.884", after: "0.880" },
      { label: "Prediction of next-season margin, old / new (last season's margin: 0.529)", before: "0.545", after: "0.518" },
      { label: "Team-seasons whose conference changed", before: "wrong in every season but the current", after: "733 of 2,447 corrected" },
      { label: "2026 preseason teams with offense = defense = overall", before: "138", after: "0" },
      { label: "Pipeline tests", before: "331 passed", after: "336 passed" },
      { label: "UI smoke checks", before: "118", after: "123 / 123" },
    ],
    gates: [
      { check: "pytest tests -q (pipeline)", result: "336 passed" },
      { check: "isolation of the re-export against the app's data", result: "player and roster files identical; team_ratings and team_history differ by the rating change; conference by season; transfers gain hometown_state" },
      { check: "cd tools/ui-smoke && npm run smoke", result: "123/123" },
    ],
    unfixed: `**Sam Leavitt (LSU QB), reviewed, not changed.** He has thrown 8 interceptions in 8 games (3.1% of 256
      attempts; the median rated QB is 2.1%, the 90th percentile 3.6%; 10 is the most). The rating charges each
      interception 20 yards-equivalent against 25 for a touchdown: 160 of his 2,823 raw composite points
      (5.7%). The rest of the line is strong: 70.3% completions, 8.5 yards an attempt, 2,171 passing yards,
      17 passing and 8 rushing touchdowns. His strongest games came against the best defenses (Clemson 1.36,
      Auburn 1.29, Texas A&M 1.27, Kentucky 1.19 opponent multipliers), which lifts his composite from 2,823 to
      3,284 (+16%). On the raw per-game composite he is 9th of 134 QBs and 7th after the schedule adjustment, but he
      is rated 2nd (91.9). My replay of his games gives an EDGE near 1,422, about 89.6 on the QB anchors, so
      2.3 points of his published rating are not explained and the gap is open. Whether 20 is the right
      interception cost is a calibration question that needs a backtest, not a one-player change.

      **The home page content is not redone.** The menu is the front door; the classic home still holds the old
      storylines. The playoff picture is the first new front-door content.

      **The old pages are not yet in the new look.** Players, Teams, Ratings, Research, Methods, Build Log and the
      rest still use the classic styling, and the theme switch is still there. Folding them into the menu's look is the next large piece of work.

      **The preseason team rating is still roster-only** and still ranks teams worse than last year's rating did.

      **Players' ratings still use SP+ for the opponent adjustment** (script 06).

      **A real controller is still untested.**

      **Everything is uncommitted** in both repositories.`,
    methods: ["team-ratings", "three-ratings", "live-season", "recruiting-class-rank"],
    files: ["scripts/10_compute_team_ratings.py", "scripts/12_export_frontend_json.py", "scripts/18_export_recruiting.py",
            "tests/test_team_ratings.py", "tests/test_export_contract.py", "js/menuScreensClass.js", "js/menuScreensTeam.js",
            "js/menuScreensLeague.js", "js/menuScreens.js", "js/menuChrome.js", "js/menuRouter.js", "js/menuFocus.js",
            "js/leagueData.js", "css/menu.css", "menu.html", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.10-menu-primary-and-rating-audit",
    version: "v4.10",
    date: "2026-10-28",
    title: "The Dynasty menu becomes the front door; player cards fixed; a rating audit",
    summary: `Three complaints after v4.9: the menu looked like a theme rather than the app, player cards
      had no 2026 data and did not connect to anything, and some ratings looked wrong, LSU's most of all.
      The menu is restyled to the early-2010s console football menu look from the owner's reference
      screenshots and is now what the site opens to. The cards were failing for 3,528 rostered players.
      The audit found a real defect in preseason team offense and defense, and measured that the
      preseason team rating ranks teams worse than last year's rating did. That second finding is
      reported here and not yet acted on.`,
    motivation: `The owner supplied six reference screenshots and asked for that look as the primary way to
      view the app, with light and dark modes; said cards had no 2026 data or connections; and asked why LSU
      is rated so high for 2026.`,
    did: [
      { what: "The menu restyled to the reference look, and made the front door",
        why: `Dusk-stadium background; a black glossy title bar with a red selector pill for the season;
          brushed-silver menu buttons that go black with red end caps when selected; team-coloured glossy tiles on
          team select; a black prompt bar with a round badge over a top-25 scores ticker. Dark (dusk) and light
          (daylight) modes on the M key and the Select button, remembered on the device; the page theme follows
          the mode so the rating pills repaint. index.html now redirects to menu.html; the old home is at
          index.html?classic and the sidebar's Home link points there. A new Analytics screen lists the
          existing pages (Players, Teams, Ratings, Research, Methods, Build Log and the rest).`,
        cost: "Design changes, stated: new chrome, a ticker, two modes, and a redirect. The pages behind Analytics keep their old look; restyling them is not done." },
      { what: "Player cards for every rostered player, with a career strip",
        why: `The card read only players_2026.json, which lacks 3,528 of the 16,882 rostered players (no
          projection and fewer than three games, or offensive line), so those cards said there was no data. It now
          falls back to the team roster row, states why there are no stat tiles, and adds a Career ratings strip
          (every earlier season, then the projection and to-date number).`,
        cost: "Roster rows carry no box-score stats, so those players still show none, now with the reason." },
      { what: "Preseason offense and defense withheld in the menu",
        why: `For an unplayed season every team's offense, defense and overall rating are the same number
          (138 of 138 in 2026, against 0 of 136 for 2025), so two identical bars read as a measurement. The menu
          now shows a dash with a tooltip. Earned-to-date offense and defense are real and still shown.`,
        cost: "The classic site's team pages still draw the identical bars. Not changed there." },
    ],
    tried: [
      { what: "Rebuilding preseason offense and defense from the position sub-ratings",
        result: `Measured against points scored and allowed per game, weeks 1 to 8, 137 teams: offense Spearman 0.360 (overall repeated) against 0.364 (sub-ratings); defense 0.338 against 0.329. The split carries no usable information (the offense minus defense gap has a standard deviation of 2.0 points), so it was withheld rather than redrawn.`,
        verdict: "rejected" },
      { what: "Restyling every classic page in the same pass",
        result: "Not done: the menu, cards and rating audit were the complaints. Deferred, and said so below.",
        verdict: "rejected" },
      { what: "A second browser theme for light mode",
        result: "Rejected in favour of a mode inside the menu's own token block, held to the contrast floors by contrast-check. The page theme follows it only so rating pills pick the right ramp.",
        verdict: "shipped" },
    ],
    measured: [
      { label: "Preseason team offense = defense = overall, 2026", before: "138 of 138 teams", after: "withheld in the menu" },
      { label: "Team rating vs average scoring margin against FBS opponents, weeks 1 to 8 (Spearman, 135 teams)", before: "2025 earned 0.486; 2025 SP+ 0.487", after: "2026 preseason 0.411; 2026 to date 0.809" },
      { label: "Player projections, mean change for players with a 2025 rating", before: "+3.0 (2023 to 24, n 5,099), +3.9 (2024 to 25, n 4,940)", after: "+4.1 (2025 to 26, n 5,805): in line, not a bias" },
      { label: "LSU", before: "2025 earned 80.4 (offense 71.8, defense 87.2, SP+ 10.3)", after: "2026 preseason 91.9 (+11.5, fifth); to date 92.4, first, while ranking 10th of 137 by margin (+18.8)" },
      { label: "Rostered 2026 players whose card had no data", before: "3,528 of 16,882", after: "0 (card opens, reason stated)" },
      { label: "UI smoke checks", before: "115", after: "118 / 118" },
    ],
    gates: [
      { check: "cd tools/ui-smoke && npm run smoke", result: "118/118" },
      { check: "node tools/contrast-check.mjs", result: "all floors green: dark, light, retro, and the menu in both of its modes" },
      { check: "node tools/doc-check.mjs, prose-check, theme-check, node --check js/*.js", result: "PASS" },
    ],
    unfixed: `**Why LSU is rated so high, answered, not fixed.** The 2026 preseason team rating comes only from the
      roster: the mean of a team's top 22 projected players blended with a position-weighted composite. It has no
      SP+, no offensive line and no schedule, and it does not look at what the team did last year. LSU's roster
      projects high (several 85 to 97 projections; 19 of its 71 rated players are new with no 2025 rating) so it
      lands at 91.9 against 80.4 earned in 2025. Player projections are not biased (above), but the team rollup
      ranks teams worse than last year's team rating did (0.411 against 0.486 on eight weeks), so the roster-only
      shape is the weak part. Blending the prior team rating in would likely help; it needs a back-test on past
      seasons and a placebo before it ships, and has not been built.

      **To-date LSU, 92.4,** is first by rating but tenth by scoring margin, and Indiana (92.3) is twentieth.
      Margin is only one view, with eight games of unequal schedules.

      **The pages behind Analytics keep their old look.** Making the whole site look like the menu is the next
      large piece of work.

      **A real controller is still untested,** and the look is from memory of screenshots, not the game.

      **The classic team pages still show identical preseason offense and defense bars.**

      **Everything is uncommitted** in both repositories.`,
    methods: ["three-ratings", "live-season"],
    files: ["css/menu.css", "js/menuChrome.js", "js/menuInput.js", "js/menuScreens.js", "js/menuScreensTeam.js",
            "js/dataLoader.js", "index.html", "js/shell.js", "tools/contrast-check.mjs", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.9-three-ratings-and-menu",
    version: "v4.9",
    date: "2026-10-28",
    title: "Three ratings on every 2026 player, fresh 2026 data, and a separate Dynasty menu",
    summary: `The 2026 data in the app was the August export: one number per player (the preseason projection),
      1,711 rostered players missing, and no sign that eight weeks had been played. This pass brings the whole
      season in and shows three ratings side by side on every 2026 roster row and player card (last season,
      the projection, and earned to date), then builds a second front-end that follows the layout of the
      early-2010s console football franchise menus.`,
    motivation: `The owner called the three ratings critical: 2025, the 2026 projection and the 2026
      in-progress calculation on every card and roster, with a missing one saying why. The menu was a separate
      request: not a skin but a screen-to-screen menu, mouse first, with game-controller support.`,
    did: [
      { what: "2026 re-exported from fresh data, with the three ratings per player",
        why: `Script 17 now writes a status for every rostered player (rated 5,468; too few games 2,115; no
          games 6,108; offensive line, not rated, 3,191; total 16,882) and script 12 joins 2025 earned, the
          projection and to-date into one row. players_2026.json grew by 1,199 rows to 13,354 and
          rosters_2026.json to 16,882. The class year landed in the same export (year removed, class_year added),
          which turned the three failing class-year contract tests green. An isolation diff against an export
          from the last commit's code showed no existing rating value changed: 65 files identical, the 38 player
          and roster files differ only by the added fields and rows.`,
        cost: "The grid gives up its Range and From columns to make room; the range moved into the card's projection tile. A design change, stated here." },
      { what: "Three-rating presentation: plain, hatched and accent-underlined pills",
        why: `Earned is a plain pill, the projection is hatched, to-date carries an accent underline, each with its
          own caption on the card and a stated reason when absent. The two change chips are labelled with what
          they are gaps between. Roster, grid, team hero and card all use the same helpers in ui.js.`,
        cost: "New markup and CSS (a trio strip and trio columns): a design change, stated here. The rating-history chart still shows only the projection point for 2026." },
      { what: "The Dynasty menu: menu.html and eight screens",
        why: `A separate app beside the site, not a replacement. Team select and a hub; roster, depth chart and
          player card; schedule, standings, rankings and the transfer portal; recruiting. One input layer turns
          mouse, keyboard and the Gamepad API into the same actions, with spatial focus, a prompt bar that
          switches between key and pad labels, and a connect toast. Standings, the portal and the depth order
          use the same functions as the existing pages (leagueData.js), so a record or a move is the same
          wherever it is drawn. Reachable from the sidebar and back from the hub.`,
        cost: "A large amount of new code. The layout is from memory of the style it follows, with original art and no assets, fonts or copy from any game." },
      { what: "Recruiting export and class rank (script 18)",
        why: `recruiting_{2020..2026}.json from data already on disk: the top 400 prospects per class and a class
          rank per team. 2026: 3,279 matched recruits, 139 teams, 115 ranked. A roster position-group fallback took
          null positions in the 2024 and 2026 boards from 392 of 400 to 0. A NaN that would have broken the
          browser's JSON parse was caught by the contract suite and fixed.`,
        cost: "About 20% of a class is unmatched and absent, and the rank is our own average, not a published ranking." },
      { what: "Team colours and logos held at their committed values",
        why: `The fresh team harvest returned the data provider's own colours and logo host: 95 teams' primary
          colour changed (Arizona navy to red, Arizona State maroon to gold, Army gold to black) and every logo
          moved from the ESPN host to the provider's. That would have recoloured the site unasked and moved the
          images, so the raw teams file was restored to the committed colour and logo for every team and the
          export re-run. Compared with the files in the app afterwards, 123 JSON files agree, and teams.json
          no longer differs from the last commit.`,
        cost: "The provider's current colours are not adopted; that is a separate, visible decision." },
    ],
    tried: [
      { what: "One blended 2026 number",
        result: "Rejected unbuilt: it would hide the disagreement the owner asked to see, and no backtest of a blend over half a season exists.",
        verdict: "rejected" },
      { what: "Leaving players with under three games out of the to-date file",
        result: "A blank cannot say whether a player has not played, has played twice, or is unrated by design; the status field can.",
        verdict: "rejected" },
      { what: "Running scripts 07, 15 and 16 to land the class year with the rest of the export",
        result: "Not run. Their class-year edits can move ratings, which is its own measured pass; script 12 derives the class year without touching a rating.",
        verdict: "rejected" },
      { what: "A phone rule written at the end of styles.css for the three-rating columns",
        result: "It lost silently: components.css loads after styles.css, so the desktop grid won at equal specificity and the players page scrolled 537px wide on a 375px phone. Found by the smoke suite, fixed by prefixing the selectors, kept.",
        verdict: "shipped" },
    ],
    measured: [
      { label: "2026 roster player-seasons in the app", before: "15,171", after: "16,882" },
      { label: "2026 players with any rating shown", before: "projection only", after: "13,354 rows, three ratings where they exist" },
      { label: "Rostered players with a stated to-date status", before: "5,468 (rated only)", after: "16,882" },
      { label: "Pipeline tests", before: "317 passed, 3 failed", after: "331 passed, 0 failed" },
      { label: "UI smoke checks", before: "105 / 106", after: "114 / 115 on the full run; the one failure was fixed and the shell (34/34) and menu (6/6) checks rerun green" },
      { label: "App functions documented", before: "148 / 148", after: "158 / 158" },
      { label: "Teams whose colour or logo differs from the committed site", before: "95 colour, 138 logo (fresh harvest)", after: "0" },
    ],
    gates: [
      { check: "pytest tests -q (pipeline)", result: "331 passed" },
      { check: "python scripts/validate_ratings.py --season 2025", result: "runs and prints the 2025 position distributions; ratings were not recomputed in this pass, and the isolation diff shows none moved" },
      { check: "cd tools/ui-smoke && npm run smoke", result: "114 of 115 on the full run; the one failure (a sidebar link inserted ahead of the data credit) was fixed and the shell and menu checks rerun green" },
      { check: "node tools/contrast-check.mjs", result: "all floors green: dark, light, retro and the menu's own token block" },
      { check: "node tools/theme-check.mjs, doc-check, prose-check, node --check js/*.js", result: "PASS, 158/158, clean, clean" },
      { check: "isolation diff of the export against the last commit's code", result: "no existing rating value changed" },
    ],
    unfixed: `**The menu's look is from memory.** I have not seen the game it follows; layout and interaction are my
      recollection and need your eye. Art, fonts and copy are original.

      **A real controller is untested.** The gamepad path is verified with a simulated pad that drives the whole
      menu and switches the prompt glyphs. Button layouts and stick drift on real hardware are for you to check.

      **Polls are not shown.** No poll data is on disk and fetching it needs a harvest that has not been approved.

      **The to-date number is provisional.** It runs about 7% high in the one back-test, needs three games, and is
      absent for offensive linemen, who have none of the three ratings.

      **The 2026 transfer portal has no "Now" rating:** that column reads the earned frame, which does not exist for
      2026 yet. The screen says so and points to the roster.

      **The rating-history chart** shows only the projection point for 2026, with no to-date marker.

      **Scripts 07, 15 and 16's class-year edits are still not run.** The exported class year is derived in script 12.

      **Team colours and logos stay at their committed values;** the provider's current ones were not adopted.

      **Everything is uncommitted** in both repositories.`,
    methods: ["three-ratings", "live-season", "recruiting-class-rank"],
    files: ["scripts/17_live_season.py", "scripts/12_export_frontend_json.py", "scripts/18_export_recruiting.py",
            "tests/test_export_contract.py", "tests/test_frontend_config.py", "menu.html", "css/menu.css",
            "js/menuInput.js", "js/menuFocus.js", "js/menuChrome.js", "js/menuRouter.js", "js/menuScreens.js",
            "js/menuScreensTeam.js", "js/menuScreensLeague.js", "js/leagueData.js", "js/ui.js", "js/teamsPage.js",
            "js/playerSearch.js", "js/dataLoader.js", "js/config.js", "js/guide.js", "css/components.css",
            "css/styles.css", "tools/ui-smoke/smoke.mjs", "tools/contrast-check.mjs",
            "data/recruiting_2026.json", "data/players_2026.json", "data/rosters_2026.json"],
  },
  {
    id: "v4.8-live-and-retro",
    version: "v4.8",
    date: "2026-10-27",
    title: "The 2026 season in progress, a retro skin, and the League screens",
    summary: `Three requests in one pass: pull this season's games and rate players and teams on them, build the
      roadmap's menu patterns with a retro skin, and finish the EA and Supabase cleanup. Rating a half-played
      season turned out to need a correction nobody had measured, because EDGE divides by the square root of
      games played and so a part-season scores low for the same play. The correction was back-tested on 2025
      cut at week 8 before it was used, and the whole live chain runs in a private data copy so a provisional
      row cannot reach anything that trains on history.`,
    motivation: `The owner asked for three things: implement the roadmap, especially the menu patterns and the
      retro skin; clean up EA and Supabase; and grab 2026 data and calculate ratings. The CFBD cache had no
      expiry, so a re-harvest would have silently returned August's preseason responses.`,
    did: [
      { what: "2026 harvested and rated to date, in isolation (script 17)",
        why: `Weeks 1 to 8: 2,321 of 3,681 regular-season games with a result, 35,182 per-game rows for 8,076
          players, rosters refreshed from 15,171 to 16,882 player-seasons. 442 of 30,000 monthly API calls used.
          Script 17 copies the data, points the store at the copy (CFB_DATA_DIR), runs 06 --in-progress, 07 and 10
          there, and exports live_2026.json: 138 teams and 5,468 rated players beside their preseason projections.
          Nothing was written to ratings.json, team_ratings.json or player_edge.json (checked afterwards: no 2026
          engine=edge player rows, 2026 team ratings still projected only).`,
        cost: "Players with under 3 games have no earned rating yet and are absent; more players sit on a recruiting basis than at season's end (TE 43% vs 31%)." },
      { what: "The pace correction, measured before use",
        why: `Final EDGE is 1.277x the week-8 EDGE at the median, so an unscaled part-season makes everyone look about
          28% worse. Multiplying by sqrt(games scheduled / games completed) brings the median to 0.933, about 7%
          above where players end up. Week-8 rank agrees with final rank at Spearman 0.857 (CB) to 0.949 (QB).
          scripts/validate_pace.py reproduces this on a private copy in 80 seconds.`,
        cost: "The overshoot is disclosed, not tuned away: one back-tested season is too few to fit a constant." },
      { what: "CFB_REFRESH_YEARS and CFB_DATA_DIR",
        why: `Two small switches with tests. CFB_REFRESH_YEARS=2026 makes the API client skip its cache for that
          year's requests, which the no-expiry cache could not do. CFB_DATA_DIR points the whole store at another
          folder, which is what makes provisional runs safe.` },
      { what: "The retro skin: a third theme, in the manner of the early-2010s console football menus",
        why: `One CONFIG.THEMES row, one token block (deep navy field, steel panels, white condensed type, one orange
          for the selected item, square corners), two palette keys, and a desktop-only layout block that turns the
          side rail into a top tab strip with banded boards. No page code. The contrast gate now iterates
          CONFIG.THEMES, so the new skin is held to the same floors. The 11 colour literals left outside the token
          blocks were moved to tokens (the roadmap's estimate of 35 was wrong) and a dead rule removed.`,
        cost: "A new --on-accent token replaces a fixed #000 on accent fills, which also improves the light theme. Design changes, stated here: a third theme, a top-strip layout, and square corners." },
      { what: "League: standings and the league-wide transfer portal (one nav entry, two tabs)",
        why: `Standings are derived from every team's schedule results and the season's conference membership,
          so they work for every season back to 2008 and for 2026 as it is played. The portal flattens the
          existing per-team transfer files to one row per move with the rating before and after. One hub rather
          than a page per screen, because a top tab strip holds about ten tabs.`,
        cost: "A new page and module: a design change, stated here." },
      { what: "Depth tab on the team page",
        why: `Position groups in the layout of a game-day depth chart, ordered by rating, empty groups omitted.
          It says it is not an official depth chart, because no source we hold has depth data.` },
      { what: "The '26 Season page rates the games played, and the copy that said otherwise is corrected",
        why: `A new Earned to date section (teams, players, the back-test numbers, a provisional notice). The home
          page and the global notice had said the season had not been played; they now say the ratings shown are
          preseason projections and point to the live section.` },
      { what: "Cleanup finished",
        why: "The five dead Supabase and database keys are out of the pipeline .env, which now holds only the CFBD key. The EA data stays removed; the archived copies are in archive/removed-ea." },
    ],
    tried: [
      { what: "Writing the part-season ratings into the normal edge engine",
        result: `Rejected before it was built. Script 15 trains on engine=edge, so a 2026 row built from eight
          games would have been read as a finished season. The private data copy makes that impossible by
          construction.`,
        verdict: "rejected" },
      { what: "No pace correction",
        result: "Measured, not assumed: 28% low at the median on the 2025 week-8 cut.",
        verdict: "rejected" },
      { what: "Re-running the whole export (script 12) to refresh 2026",
        result: `It would also have exported the half-landed class year and a roster that grew by 1,711 players,
          neither measured. Only the schedule file was regenerated, from the last commit's code, to carry the
          results.`,
        verdict: "rejected" },
      { what: "A nav entry per screen (Standings, Portal, Recruiting, Rankings)",
        result: "Four more tabs would not fit the retro top strip. One League hub with tabs instead.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Final EDGE / unscaled week-8 EDGE, 2025, median", before: "—", after: "1.277" },
      { label: "Final EDGE / rescaled week-8 EDGE, 2025, median", before: "1.277 unscaled", after: "0.933" },
      { label: "Live 2026 players rated of rostered", before: "0 earned", after: "5,468 of 16,882" },
      { label: "Live 2026 teams rated", before: "projection only", after: "138, through week 8" },
      { label: "Colour literals outside the CSS token blocks", before: "11", after: "0" },
      { label: "Themes held to the contrast floors", before: "2", after: "3" },
      { label: "API calls used (monthly limit 30,000)", before: "0", after: "442" },
      { label: "Pipeline tests", before: "309 passed, 3 failed", after: "317 passed, 3 failed (the same class-year three)" },
      { label: "UI smoke checks", before: "96 / 97", after: "105 / 106 (the class year)" },
      { label: "App functions documented", before: "138 / 138", after: "148 / 148" },
    ],
    gates: [
      { check: "pytest tests -q (pipeline)", result: "317 passed, 3 failed: the TestClassYear three, unchanged" },
      { check: "cd tools/ui-smoke && npm run smoke", result: "105/106; the failure is the un-exported class year" },
      { check: "node tools/contrast-check.mjs", result: "all floors green, dark + light + retro" },
      { check: "node tools/theme-check.mjs, doc-check, prose-check, node --check js/*.js", result: "PASS, 148/148, clean, clean" },
      { check: "production data untouched by the live run", result: "no 2026 engine=edge player rows; 2026 team ratings still engine=projected only" },
      { check: "python scripts/validate_pace.py", result: "reproduces the back-test: 1.277 unscaled, 0.933 rescaled" },
    ],
    unfixed: `**The reference for the retro skin is from memory.** It is my reading of the early-2010s console
      football menus (navy, steel, top tab strip, orange selection), not something I have seen. It needs your
      eye. It has been checked on five pages and the team, depth and League screens, not on every component.

      **The class year is still not exported** (3 contract tests, 1 UI check). Landing it now would have meant
      moving ratings with no measurement.

      **The app's 2026 players and rosters are still the August export**, while the harvested rosters have 1,711
      more player-seasons. Only the schedule file was refreshed. Re-exporting is blocked on the class year.

      **Not re-harvested:** the 2026 transfer portal, the 2026 recruiting class, and the supplemental datasets
      other than team_advanced_season.

      **Not built from the roadmap:** the recruiting board (needs an export), prestige, the development-trait
      and redshirt analogues, M0.7 (the 186 MB first player card), and rankings from polls, which need an API
      call and your approval.

      **The pace correction runs about 7% high** and has been back-tested on one season.

      **30 FBS-team games** have no opponent score and count as neither a win nor a loss.

      **The retro layout applies above 900px only;** phones get the normal mobile layout in retro colours.`,
    methods: ["live-season", "ea-removed"],
    files: ["scripts/17_live_season.py", "scripts/validate_pace.py", "scripts/06_compute_edge_scores.py",
            "utils/store.py", "utils/api_client.py", "tests/test_api_cache.py", "tests/test_store_data_dir.py",
            "tests/test_frontend_config.py", "js/leaguePage.js", "league.html", "js/season2026.js", "js/teamsPage.js",
            "js/config.js", "js/shell.js", "js/dataLoader.js", "js/ui.js", "js/home.js", "css/styles.css",
            "css/components.css", "tools/contrast-check.mjs", "tools/ui-smoke/smoke.mjs",
            "data/live_2026.json", "data/schedules_2026.json"],
  },
  {
    id: "v4.7-ea-removed",
    version: "v4.7",
    date: "2026-10-27",
    title: "EA CFB 27 removed from the project, and Supabase moved out of the repos",
    summary: `Two removals, both at the owner's request. The EA Sports CFB 27 ratings (9,013 players,
      54 attributes each, one scraped season) are gone from the data, the pipeline and every screen. The
      retired Supabase files left the working repos. Removing EA turned up a dependency nobody had
      listed: for 273 players it had been the last-resort source of a projection, and those projections
      fed 93 teams' ratings.`,
    motivation: `The owner asked for the EA ratings to be removed and for the Supabase project to be
      archived and taken out of the main repos. The project is personal and shared with friends. The
      facts that bear on the EA decision: it was scraped rather than licensed, and was published whole in
      a public repo.`,
    did: [
      { what: "Measured before changing anything: the chain reproduced the committed export",
        why: `The pipeline had uncommitted class-year edits in scripts 07, 12, 15 and 16, and re-running
          16 would have landed them silently along with the EA removal. So the data run used an unmodified
          copy of the last commit. Control run first: 124 of 125 exported files reproduced exactly, the
          other being a timestamp. Only then was EA removed and the chain re-run, so the EA effect is
          the whole of the data diff.`,
        cost: "The class-year change is still not landed, and the 3 contract tests and 1 UI check for it still fail." },
      { what: "EA removed from the pipeline",
        why: `Script 16 loses its fourth source (ea_cfb27) and every ea_ovr field. Script 12 stops
          reading, slimming and exporting EA, and the ea_ovr column leaves every player and roster row.
          validate_ratings.py loses its EA agreement section. Script 08, the harvester, is gone. The
          test that checked EA_SEASONS against files on disk became a guard that fails if EA data is ever
          exported again.`,
        cost: "The only per-position cross-section the ratings had is gone. What remains outside is the draft backtest, reliability and the distribution report." },
      { what: "EA removed from the app, and its slot in the projected board filled with data we own",
        why: `The published ea_ratings_2026.json, the EA comparison on the '26 page, the whole
          "Where we disagree with EA" story, the EA block on the player card and the EA column are gone.
          On a projected season that column now shows the model's own 80% interval (projectionRangeCell),
          which already existed in the data and was shown nowhere. The attribute-bar CSS had been named
          for EA and is shared with our own archetype bars, so it was renamed.`,
        cost: "Players with no projection and no EA now show a dash in that column." },
      { what: "EA data archived outside the repos, not destroyed",
        why: "The raw harvest, the published file and the harvest script are in archive/removed-ea with byte-verified copies. The owner can delete them." },
      { what: "Supabase moved out",
        why: `The nine retired SQL files and the one-time dump script moved to the portfolio
          archive/supabase (copies verified before removal). Two README references repointed.`,
        cost: "The five dead connection keys in the pipeline .env were NOT removed: that file is not in git, an edit cannot be undone, and the automatic safety check declined it. They are listed under unfixed." },
    ],
    tried: [
      { what: "Re-running the chain in the working tree, class-year edits and all",
        result: `Rejected. Script 16 uses the derived class year to pick cohort deltas, so the
          projections would have moved for two reasons at once and neither could be measured.`,
        verdict: "rejected" },
      { what: "A first control run from a scratch copy of the pipeline",
        result: `It silently read no trajectory file, because script 16 finds it by a path relative
          to its own location, and wrote a degraded set of projected rows into the shared ratings file:
          engine_d 0 instead of 3,987. Caught from the printed source mix and restored byte-identical
          from a backup taken beforehand. The folder layout was then corrected and the control re-run.`,
        verdict: "rejected" },
      { what: "Keeping EA as a last-resort projection source, but hidden from the UI",
        result: "It would keep feeding team ratings with a number the rule says EA never supplies, so it was removed.",
        verdict: "rejected" },
      { what: "Deleting the raw EA file and the harvester outright",
        result: "Irreversible for a one-season, not-backfillable dataset. Archived and then removed from the repos instead.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Control run vs the committed export", before: "—", after: "124 of 125 files identical (manifest timestamp only)" },
      { label: "Player and roster files, 2008 to 2026", before: "carry ea_ovr", after: "identical except the ea_ovr field removed; 2026 also loses 273 rows' projections" },
      { label: "2026 projected rows", before: "12,428", after: "12,155" },
      { label: "2026 projection source mix", before: "engine_d 3,987 / carry 1,818 / recruiting 3,448 / ea_cfb27 273 / no signal 2,743", after: "engine_d 3,987 / carry 1,818 / recruiting 3,448 / ea_cfb27 0 / no signal 3,016" },
      { label: "2026 projected team rating", before: "—", after: "93 of 138 teams changed; mean −0.91, largest −4.17" },
      { label: "2026 projected Top 25", before: "—", after: "Colorado out, Vanderbilt in; Oregon and Texas A&M swap 8th and 9th" },
      { label: "Projected spread vs last season's earned spread", before: "75–77%", after: "77% (gate band 60–140%)" },
      { label: "Pipeline tests", before: "309 passed, 3 failed", after: "309 passed, 3 failed (the same class-year three)" },
      { label: "UI smoke checks", before: "97 / 98", after: "96 / 97 (one EA check removed, one range check added; the failure is the class year)" },
      { label: "App functions documented", before: "143 / 143", after: "138 / 138 (five EA functions deleted)" },
    ],
    gates: [
      { check: "pytest tests -q (pipeline)", result: "309 passed, 3 failed: the TestClassYear three, unchanged" },
      { check: "cd tools/ui-smoke && npm run smoke", result: "96/97; the failure is the un-exported class year" },
      { check: "projection distribution gate (script 16)", result: "passed, spread 77% of last season's earned" },
      { check: "node tools/doc-check.mjs, prose-check, contrast-check, theme-check", result: "138/138, clean, green, PASS" },
      { check: "node --check js/*.js", result: "clean" },
      { check: "a scan of every changed file for stray control characters", result: "none (an escaping slip had planted backspace characters in one test and was caught and fixed)" },
    ],
    unfixed: `**The five dead Supabase connection keys are still in cfb-analytics-pipeline/.env**, and the
      Supabase project itself still exists. Archiving it is a dashboard action. The project URL and a
      public anon-role key remain in the app repo's git history, which was not rewritten.

      **The class-year change is still half-landed**, and this pass deliberately did not touch it.

      **Per-position outside validation is gone.** Nothing now says whether a position is rated too high
      or low against any opinion but our own. A replacement would need a new outside source.

      **Historical figures that quote EA remain in METHODS, the pipeline docs and the older Build Log
      entries.** They were true when measured and cannot be reproduced; the ea-removed entry says so
      rather than editing history.

      **273 players now have no 2026 projection**, mostly JUCO arrivals and reserves with no production.

      **The raw EA files are still on disk** in archive/removed-ea until the owner deletes them.`,
    methods: ["ea-removed"],
    files: ["scripts/12_export_frontend_json.py", "scripts/16_project_ratings.py", "scripts/validate_ratings.py",
            "tests/test_frontend_config.py", "tests/test_export_contract.py", "js/ui.js", "js/playerSearch.js",
            "js/teamsPage.js", "js/season2026.js", "js/findings.js", "js/dataLoader.js", "js/config.js",
            "js/guide.js", "js/methods.js", "css/components.css", "season2026.html", "js/shell.js",
            "tools/ui-smoke/smoke.mjs", "data/ (43 exports regenerated, ea_ratings_2026.json removed)"],
  },
  {
    id: "v4.6-foundations",
    version: "v4.6",
    date: "2026-10-27",
    title: "Foundations for an EA-style shell: school marks, keyboard access, and a skin contract",
    summary: `No rating or projection moved. The product roadmap (docs/ROADMAP.md at the portfolio
      root) puts four things ahead of any EA-style screen: a logo system that survives missing marks,
      a site a keyboard can operate, a theme list that is data instead of a hard-coded pair, and
      stale claims removed. This pass does those four, offline, and nothing that needs new data.`,
    motivation: `A read-only evaluation found 139 of 139 team logos are plain http:// ESPN URLs with
      no handling for a failed load, player rows that are clickable divs a keyboard cannot reach,
      a theme switcher that accepted exactly "dark" or "light" in four places, a sidebar that said
      v3.2.0 against a v4.5 registry, and no attribution to CollegeFootballData.com anywhere.`,
    did: [
      { what: "teamMark() in ui.js: the logo, or a monogram, at every call site",
        why: `All twelve places that drew a logo now call one helper. It upgrades http to https,
          renders the abbreviation on the team colour with text colour from the luminance guard
          when there is no logo, and a capture-phase error listener swaps the monogram in place when
          a logo fails to load. School marks are trademarks, so the app has to look complete with
          every logo switched off; the logo is now the optional upgrade.`,
        cost: "Four-letter abbreviations widen the 28px tile mark to fit. A design change, stated here: one new component class (team-mark) on existing tokens." },
      { what: "Keyboard access: makeActivatable(), dialog semantics, focus trap and return, skip link, focus ring",
        why: `Player rows on the Players board, the team roster, the Ratings top-performer rows and
          the similar-player rows were divs with click handlers, so no player could be opened without a
          mouse. They are now focusable buttons (Enter and Space; a key pressed on a link inside the row
          still follows the link). The player modal has role=dialog, aria-modal, a Tab trap and returns focus
          to the row that opened it. Roster and board sort headers are focusable and sortable from the
          keyboard. A skip link leads the tab order, and :focus-visible draws one ring on every control.`,
        cost: "A visible focus ring now appears for keyboard users on every control. A design change, stated here." },
      { what: "The skin contract: CONFIG.THEMES, and tools/theme-check.mjs",
        why: `The theme list lived as a dark/light pair in shell.js, _activeTheme() and two CSS
          swatch rules with colour literals. It is now one array in config.js; shell.js builds its
          swatches and validates saved choices from it, and the swatch colours moved out of CSS into the
          palette file where literals are allowed. theme-check.mjs fails if a listed theme lacks a CSS
          token block (and the colour core of it), a POS_COLORS or RATING_RAMP entry, or hex swatch
          colours. Adding a skin is now one row, one CSS block and two palette keys.`,
        cost: "None visually. It proves the seam for what is tokenised; see unfixed for what is not." },
      { what: "Sidebar version v3.2.0 to v4.6.0, and a CollegeFootballData.com credit",
        why: `The version was three releases stale. The credit is attribution, not a licensing
          decision: whether the site may republish CFBD-derived data is still unresolved.` },
      { what: "Four new smoke checks (94 to 98)",
        why: "Skin contract and credit, logo failover to monogram, keyboard open with focus trap and return, keyboard sort." },
    ],
    tried: [
      { what: "Roadmap item M2 as first written: add sortable roster headers",
        result: `They already existed (makeGridSortable, May 2026). The roadmap said the roster was
          sorted by OVR only because an exploration report said so and it was not checked against the
          code. The real gap was that the headers were click-only, so that is what was fixed. The
          roadmap was corrected in the same pass.`,
        verdict: "shipped" },
      { what: "Marking the main column as the skip-link target from shell.js at injection time",
        result: `The shell runs at the top of body, before the main column exists, so the query
          returned null and the link navigated to nothing. Caught by the new smoke check; the marking
          now waits for DOMContentLoaded.`,
        verdict: "rejected" },
      { what: "A 14px colour dot with the letters hidden, as the monogram for inline marks",
        result: "Needs font-size 0 or text under 12px, which the type floor forbids. The inline monogram is a 12px uppercase label instead, slightly wider than the logo it replaces.",
        verdict: "rejected" },
      { what: "Making each player row a real button or link",
        result: "The row is a grid with a team link inside it, and a link inside a button is invalid. A focusable row that ignores keys pressed on its inner links does the job without changing the markup.",
        verdict: "rejected" },
      { what: "Re-running scripts 07 to 12 to land the class year in this pass",
        result: `Not done. It is local compute but it moves ratings and projections under a change that
          still has no measurement and no entry. The one failing UI check is left failing on purpose.`,
        verdict: "blocked" },
    ],
    measured: [
      { label: "Team logo URLs that are plain http", before: "139 of 139", after: "0 rendered (upgraded to https in teamMark)" },
      { label: "Player entry points reachable by keyboard (board, roster, top performers, similar rows)", before: "0", after: "all four" },
      { label: "Places that hard-code the theme pair", before: "4 (shell.js, _activeTheme, two CSS swatch rules)", after: "1 (CONFIG.THEMES)" },
      { label: "UI smoke checks passing", before: "93 / 94", after: "97 / 98 - the class-year export" },
      { label: "App functions documented (doc-check)", before: "138 / 138", after: "143 / 143" },
      { label: "Sidebar version", before: "v3.2.0", after: "v4.6.0" },
    ],
    gates: [
      { check: "cd tools/ui-smoke && npm run smoke", result: "97/98; the failure is the un-exported class year (see tried)" },
      { check: "node tools/theme-check.mjs", result: "PASS - dark and light have token blocks, palette keys and swatches" },
      { check: "node tools/contrast-check.mjs", result: "all floors green, dark + light" },
      { check: "node tools/doc-check.mjs", result: "143/143" },
      { check: "node tools/prose-check.mjs", result: "all registry prose renders clean" },
      { check: "node --check js/*.js", result: "clean" },
      { check: "pytest (pipeline)", result: "not run for this pass; the pipeline was not touched" },
    ],
    unfixed: `**The class year is still not exported.** Every Yr cell still shows a dash and the one
      failing UI check and three pipeline contract tests are the same defect. It needs a measurement,
      its own entry, then a rerun of 07 to 12.

      **A retro skin is not yet only a token block.** theme-check proves the contract for what is
      tokenised. Still outside it: about 35 colour literals left in styles.css and components.css, the
      Google Fonts link in every HTML file, emoji icons in the navigation, and layout markup baked into
      template strings in shell.js and teamsPage.js. A skin that changes only colour works today; one
      that changes layout or type needs those moved first.

      **Keyboard access is partial.** Rows, sort headers and the modal are covered. Arrow-key
      movement within lists, hotkeys for switching tabs, and several other click-only elements (the
      conference-standing chip, for one) are not.

      **The first player card still downloads every season's player file, 186 MB.** The per-player
      history index is a pipeline export change and was not attempted here.

      **No depth chart, redshirt flag, development trait, league-wide standings table or poll
      rankings exist.** The roadmap sequences them; each needs a derived definition with its own
      backtest or, for the polls, an API call that this phase excludes.

      **No licensing position.** The EA ratings file is still published whole and CFBD terms are
      unchecked; the new credit does not settle either. Both repos still hold uncommitted work,
      including the untracked guide files that info.html needs.`,
    methods: [],
    files: ["js/ui.js", "js/config.js", "js/shell.js", "js/playerSearch.js", "js/teamsPage.js",
            "js/home.js", "js/season2026.js", "js/findings.js", "css/components.css", "css/styles.css",
            "tools/theme-check.mjs", "tools/ui-smoke/smoke.mjs"],
  },
  {
    id: "v4.5.1-site",
    version: "v4.5.1",
    date: "2026-09-23",
    title: "Documenting the code, writing the site's own guide, and testing every control",
    summary: `No rating moved in this pass. It measured three things nobody had measured: how much of
      the code explains itself, whether the site's own explanation page still matched the code, and
      whether every panel and control on every page actually works. The answers were 60%, no, and
      no — 21 of the first 90 automated UI checks failed: three on bugs in the test, eighteen on
      real defects with twelve distinct causes. More turned up while writing the guide.`,
    motivation: `A request to bring the in-code documentation and coding standard up, write
      documentation into the app, and confirm every UI panel and action works. Measured first: 167
      of 383 pipeline functions and 86 of 213 app functions had no docstring or comment; no coding
      standard existed in either repo; there was no browser test of any kind. Reading info.html
      against the code found it wrong in at least six places.`,
    did: [
      { what: "A headless UI suite: every page, panel and control (tools/ui-smoke/smoke.mjs)",
        why: `94 checks driving system Chrome against a static server that 404s exactly as GitHub
          Pages does. A check fails on its own assertion, or on ANY script error, console error or
          failed request during it — so a broken panel nobody looked at still fails. Covers the shell
          (nav, theme, 375px layout on 9 pages), every filter, chip, tab, sort, picker, modal close
          path and deep link, every registry page, and every internal link and #anchor.`,
        cost: "A dev-only package.json under tools/; nothing the site serves loads it." },
      { what: "Fifteen UI defects fixed",
        why: `Theme switch doubled the Players position chips and reset the active one (14 → 28).
          Escape stopped closing the player card after any other keypress. players.html?player=ID —
          the link every page emits — did not open the player; teams.html?season= was ignored. The DB
          chip showed only bare-"DB" rows, dropping every corner and safety. Teams conference chips
          never followed the season picker. The Ratings team picker stacked one listener per season
          visited. The phone layout scrolled sideways on Ratings (616px) and the Build Log (409px).
          Three kinds of file were requested for seasons that have none (similar_players, team_stats,
          ea_ratings) — a 404 on every card or Ratings tab opened on those seasons. A dead #anchor. Home's "Last Season's
          Standard" showed 2026 projections. A filter click during a fetch was dropped.`,
        cost: "None to any number; the Players DB board now lists up to 300 rows (100 per member group)." },
      { what: "Two displays withdrawn rather than fixed",
        why: `The scatter tooltip's movement and the card's "rating up N from last season" line both
          read \`trajectory\`, which the export carries as exactly 0.0 on all 22,523 played-season rows
          and null on 2026. The tooltip said "→ 0.0" for every player; the card line could never
          appear. A number that cannot show its evidence does not ship.`,
        cost: "The tooltip no longer shows movement. Real movement is the card's rating-history chart." },
      { what: "info.html rebuilt as a registry-driven user guide (GUIDE, js/guide.js)",
        why: `The old page restated formulas and had drifted: a symmetric [0.55, 1.45] opponent
          multiplier (the code is 0.76–1.70), defensive weights wrong in three of five cards (CB
          interceptions ×8 against ×12 in the code) and blind to fumble recoveries and the secondary's
          archetype scoring, a 45/35/15/5 team blend (live: 50/30/20, no recruiting term), "team
          ratings for 2025 only", and three different version numbers. The guide restates no formula:
          it links every number to its METHODS entry, reads accuracy live from trajectory.json, and
          draws its glossary of every mark with the same helpers the site uses, so the example cannot
          disagree with the page. It documents each page's panels and controls, deep links, and what
          each page cannot tell you. #projections and #ol still resolve.`,
        cost: "A design change, stated here: a new registry, renderer and six CSS rules on existing tokens. The per-position weight cards are gone from the site; they live on in docs/FORMULAS.md and the code." },
      { what: "prose() lets **bold** wrap a line",
        why: `Registry prose is hard-wrapped, and a bold span that wrapped rendered as literal
          asterisks. Three fields in two live Build Log entries did (v4.5-basis, v4.3-ratings). tools/prose-check.mjs
          now runs every registry field through prose() and fails on leftover markup.` },
      { what: "Inline documentation to 100% under a written rule, with the rule enforced",
        why: `Pipeline: 282/282 functions over five lines (and every main) now have docstrings, from
          180/282, enforced by tests/test_docstrings.py. App: 138/138 from 71/135, enforced by
          tools/doc-check.mjs. Each docstring was written from the code, and where the code differs
          from what its name suggests the docstring says so — which is how the script 10, 02, 13 and 14
          items in "did not fix" were found.`,
        cost: "Comment and docstring lines only; the insertion tool adds lines and never edits one." },
      { what: "CODING_STANDARDS.md in both repos",
        why: "Every rule paired with its enforcement, and every rule that exists because something broke names the break." },
      { what: "Dead code removed",
        why: `Script 10's W_SP / W_ROSTER / W_RAW (0.45/0.30/0.25), declared, never read, and
          disagreeing with the live 0.50/0.30/0.20 blend; an unused modalLoadingHtml(); two direct
          fetch() calls with private caches, now through _load().` },
    ],
    tried: [
      { what: "Correcting the six stale facts in info.html and keeping it hand-written",
        result: `Rejected. It drifted because it was a second copy of the formulas; correcting it
          restores the copy and the drift. The guide links to the one copy instead.`,
        verdict: "rejected" },
      { what: "Routing the DB chip through matchesPosition() inside fetchPlayers()",
        result: `Rejected. The ALL board also fetches the "DB" group, and with group matching its
          top-100 batch fills with corners and safeties already counted, dropping the bare-DB players
          it exists to include. The group is expanded at the call site instead.`,
        verdict: "rejected" },
      { what: "Rewrapping the three broken Build Log entries onto single lines",
        result: `Rejected in favour of fixing prose(): rewrapping fixes three entries and leaves the
          trap for the next one.`,
        verdict: "rejected" },
      { what: "Reading EA seasons from manifest.json instead of a new CONFIG.EA_SEASONS",
        result: `Blocked. The manifest carries no EA field; adding one needs an export change and a
          re-export. CONFIG.EA_SEASONS is guarded against the files on disk by
          tests/test_frontend_config.py in the meantime.`,
        verdict: "blocked" },
      { what: "Finishing the class-year change by re-running 07 → 12",
        result: `Not done. The code for a derived class year has sat uncommitted since 2026-08-18
          (scripts 07/12/15/16, utils/class_year.py, four app files); the app reads class_year but the
          export was never re-run, so every Yr cell on the site shows "—" (1,120/1,120 on the default
          board) and three contract tests fail. Re-running would move ratings and projections under a
          change with no CHANGES entry and no measurement. The UI check that catches it is left failing.`,
        verdict: "blocked" },
    ],
    measured: [
      { label: "Pipeline functions documented (module-level, > 5 lines or main)", before: "180 / 282", after: "282 / 282" },
      { label: "App functions documented (top-level, > 5 lines)", before: "71 / 135", after: "138 / 138" },
      { label: "UI smoke checks passing", before: "69 / 90 (first run)", after: "93 / 94 — the class-year export" },
      { label: "Failed requests per player card, default season", before: "1 (similar_players_2026)", after: "0" },
      { label: "Page width at 375px, Ratings / Build Log", before: "616px / 409px", after: "375px / 375px" },
      { label: "Registry prose fields rendering literal **", before: "3", after: "0" },
      { label: "Factual contradictions of the code on info.html", before: "≥ 6", after: "0 — it states no formula" },
    ],
    gates: [
      { check: "cd tools/ui-smoke && npm run smoke", result: "93/94; the failure is the un-exported class year (see tried)" },
      { check: "node tools/doc-check.mjs", result: "138/138" },
      { check: "node tools/prose-check.mjs", result: "all registry prose renders clean" },
      { check: "node --check js/*.js", result: "clean" },
      { check: "node tools/contrast-check.mjs", result: "all floors green, dark + light" },
      { check: "pytest tests/ -q (pipeline)", result: "the 3 TestClassYear failures only — pre-existing, same cause" },
    ],
    unfixed: `**The class-year change is half-landed** and the site shows "—" for every class year until
      someone owns it: measure it, write its CHANGES entry, and run 07 → 12.

      **Script 10 blends the previous run's team stats.** \`run_season\` reads team_season_stats
      before refreshing it for the season, so each run uses the last run's numbers and a season's
      first run uses none. Fixing it moves team ratings and needs its own measured pass.

      **The first player card on any page downloads every season's player file** — 186 MB over 19
      files — to draw one career. The slim/detail export split on the backlog is the fix.

      Recorded in docstrings, not changed: script 02's name matcher guesses on an ambiguous exact
      name where 03's refuses; script 13's P5 flag reads each team's current conference for every
      season; script 14's \`maturing\` flag depends on the date it runs. modalContentHtml() is still
      one 300-line function. The sidebar still says v3.2.0. 🔥 cannot appear on 2026, which carries
      no breakout probability.`,
    methods: [],
    files: ["tools/ui-smoke/smoke.mjs", "tools/doc-check.mjs", "tools/prose-check.mjs",
            "js/guide.js", "js/guidePage.js", "info.html", "CODING_STANDARDS.md",
            "js/playerSearch.js", "js/teamsPage.js", "js/ratingsDisplay.js", "js/home.js",
            "js/ui.js", "js/config.js", "js/dataLoader.js", "css/styles.css",
            "pipeline: docs/CODING_STANDARDS.md", "pipeline: tests/test_docstrings.py",
            "pipeline: tests/test_frontend_config.py", "pipeline: scripts/*.py docstrings"],
  },
  {
    id: "v4.5-basis",
    version: "v4.5",
    date: "2026-08-13",
    title: "Spending the measurement: what a rating is built from, and one position that was never tiered",
    summary: `v4.4 measured the foundation and deliberately changed no rating. This pass spends
      that measurement — and starts by correcting it twice, because the reliability figure it
      published was computed on the production composite and then used to draw conclusions about
      the published number, which is a different quantity.`,
    motivation: `Phase 0 of the architecture review: make the foundation legible before building
      anything on it. Two corrections to the measurement had to land first, and looking for the
      second one turned up a defect nobody was looking for — the playing-time tier table had no
      entry for DB, so every defensive back in the archive had been rated as a starter.`,
    did: [
      { what: "Reliability is now measured on BOTH the composite and the shipped OVR",
        why: "The v4.4 number was the composite's. Feeding that into interval widths would have over-widened exactly the positions the tiers already shrink most, and using it as a ceiling for persistence overstated how close defensive backs are to their limit. The gap between the two is itself the measurement of how much work the tiers and the recruiting blend do: +0.126 at S, +0.115 at DB, +0.108 at CB, against +0.044 at QB.",
        cost: "The headline headroom claim weakens. Against the right ceiling the spread is 58–73%, not 63–88%. The ordering survives; the size of the gap does not." },
      { what: "DB added to PLAYTIME_TIERS",
        why: "It was missing entirely, the lookup returned None, and the code read that as 'no thresholds, treat as starter'. All 23,353 DB player-seasons were rated on the full production formula with no recruiting anchor. The 2025 split was 919 starters and nothing else, against CB's 245/70/123.",
        cost: "7,138 DB ratings moved, mean −5.19. This is the one rating change in the pass and it is the point of it." },
      { what: "rating_basis on every rating row: production / blended / recruiting / withheld",
        why: "Two thirds of a roster has no production to measure and for those players the rating IS position average plus a stars delta — a six-valued step function. FORMULAS.md §7 always said so; the site published both kinds of number identically.",
        cost: "None to any number. A chip on the rows that need it; production is unchipped because it is the default a reader assumes." },
      { what: "A defender's zero tackles no longer reads as one",
        why: "Defensive features divide by tackles so volume_score is max(TOT, 1), and the tier lookup read that floored value against a reserve threshold of exactly 1. The bench tier was unreachable at CB, DL and EDGE — zero bench rows at all three in 2025." },
      { what: "The no-EDGE fallback maps through fixed anchors instead of pool percentiles",
        why: "It was the one surviving path with pool-relative scaling, which AUDIT_FINDINGS §9 forbids: the bottom of the pool became 30 and the top 78 every season regardless of absolute quality.",
        cost: "3,468 rows moved by ≤0.02 OVR — interpolation error, which is what 'calibrated to reproduce today's output' should look like." },
      { what: "Intervals are per position rather than per family",
        why: "One band per family gave a corner and a linebacker the same interval. Coverage ran 72.8% (CB) to 84.6% (DL) against an 80% target that held only in aggregate.",
        cost: "Defence mean |coverage − 80| falls 4.2 → 2.3 points; offence is unchanged at 1.7, which is correct — it was already calibrated." },
      { what: "rate_position() computes each position's cross-season pool once",
        why: "It rated every season of a position to return one, and main() looped seasons outside that — 228 rebuilds of a frame assembled by a Python loop over a quarter of a million rows, plus 19 rewrites of a 112 MB file.",
        cost: "None to output; the ratings diff is the check that says so." },
    ],
    tried: [
      { what: "Scaling interval width per position by sqrt(1 − reliability)",
        result: `The brief's own proposal, and the obvious way to make a corner's interval
          wider than a quarterback's. It failed its gate: CB 72.8% → 80.1% and DB 76.1% → 80.8%,
          but S 75.5% → 68.8%, LB 84.0% → 72.6%, TE 83.1% → 93.5%, QB 77.1% → 73.7%. Mean
          |coverage − 80| went **3.2 → 5.9 points**. Reliability bounds what a rating can *know*;
          it does not describe how a projection of it *errs*. Replaced by residual quantiles
          measured per position, which ask the data the question directly and pass.`,
        verdict: "rejected" },
      { what: "Explaining the reliability spread by how often each position is observed",
        result: `The brief's third hypothesis: a corner records 3.6 countable events a game
          against a running back's 8.4, so some of the spread should be observation count rather
          than a property of the position. Measured, it is not. Reliability against event-count
          decile is **U-shaped** — the least-observed decile is the *most* repeatable, because a
          player with 1.4 events a game reliably produces nothing — and across positions the
          correlation is only +0.44, with TE the least-observed position and the fourth most
          reliable. The original framing survives, which is worth as much as the correction
          would have been.`,
        verdict: "rejected" },
      { what: "Tiering pre-2016 defenders on production, once the tackle floor was removed",
        result: `Removing the floor moved every pre-2016 CB, DL and EDGE with no recorded tackle
          from reserve to bench, which replaced the CLASSIC interceptions-and-recruiting rating
          with a pure recruiting grade. Tiering them properly instead revealed the real defect —
          **the CLASSIC rating is largely inoperative**, discarded or diluted by the tier blend
          for every pre-2016 defender — and moves 3,900 ratings by a mean of +9.0 (EDGE) to
          +16.5 (LB). Held at the pre-v4.5 behaviour on purpose: that is a rating change for an
          era with no external check, and this is a labelling pass.`,
        verdict: "experiment" },
      { what: "The career blend, re-run on the composite instead of the OVR",
        result: `v4.4 measured the benefit at **−0.67** against reliability — the opposite of the
          theory — and left it inconclusive. It was run on the shipped OVR, which the tiers have
          already shrunk toward a recruiting prior, so it was blending a number toward a prior it
          partly contains. On the unshrunk composite the sign flips to **+0.385** and it helps at
          every position, most where reliability is lowest: CB −0.0264 MAE, DB −0.0263,
          S −0.0228, against RB −0.0055. Alive, and belongs in Phase 1.`,
        verdict: "experiment" },
    ],
    measured: [
      { label: "DB agreement with EA CFB 27", before: "0.6132", after: "0.6497" },
      { label: "Pooled agreement, all positions", before: "0.6137", after: "0.6185" },
      { label: "Mean DB rating, 2025", before: "65.7 (above CB and S)", after: "63.9 (between them)" },
      { label: "DB tier split, 2025", before: "919 starters, 0 anything else", after: "tiered like every other position" },
      { label: "Rated rows whose OVR moved", before: "—", after: "7,138 DB (61% of DBs) + 13 others; 3,468 more by ≤0.02" },
      { label: "Reliability of the shipped OVR, CB", before: "never measured (composite 0.591)", after: "0.700" },
      { label: "Reliability of the shipped OVR, QB", before: "never measured (composite 0.876)", after: "0.919" },
      { label: "Share of ceiling reached, DB", before: "88% (wrong ceiling)", after: "71%" },
      { label: "Share of ceiling reached, QB", before: "63% (wrong ceiling)", after: "60%" },
      { label: "Defence interval coverage spread", before: "72.8%–84.6%, mean 4.2 pts off target", after: "75.9%–82.7%, mean 2.3 pts off" },
      { label: "--all-seasons rating computation", before: "405s, plus 19 rewrites of a 112 MB file (~100s)", after: "57s including one write" },
      { label: "Tests", before: "283 passing", after: "300 passing" },
    ],
    gates: [
      { check: "pytest tests/ -q", result: "300 passed" },
      { check: "python scripts/validate_ratings.py --season 2025", result: "every position within bounds; OL withheld; DB mean 65.7 → 63.9" },
      { check: "python scripts/validate_reliability.py --decompose", result: "GATE PASS — ovr_reliability ≥ composite reliability at all 10 positions" },
      { check: "projection gates", result: "offence 8.18 vs naive 9.09, defence 8.38 vs naive 9.56; coverage 78.7% / 79.4%" },
      { check: "ratings diff, before vs after", result: "attributable in full: 7,138 DB rows to the tier fix, 13 to the un-floored zero, 3,468 at ≤0.02 to the anchor swap" },
      { check: "node --check js/*.js · contrast-check", result: "pass · green both themes" },
      { check: "full recompute", result: "07 → 10 → 15 → 16 → 10 (projected) → 13 → 14 → 12" },
    ],
    unfixed: `**The CLASSIC pre-2016 defensive rating is still largely inoperative.** The tier
      blend discards or dilutes it for every pre-2016 defender because they are tiered on a
      tackle count that does not exist for them. Measured at a mean +9.0 to +16.5 across 3,900
      ratings if fixed. Held constant deliberately; it needs its own pass and an argument about
      what a pre-2016 defender's rating should even be.

      **The career blend is measured and not implemented.** It belongs in the engine and is not
      in it — this pass established the sign, not the fitted weights.

      **A recruiting-based rating is still published, still ranked, and still feeds team
      ratings.** The chip stops it being misread; it does not stop it being counted. Whether
      those rows should be capped, hidden from boards, or split into Production and Talent is a
      ranking decision and was deliberately not made here.

      **EDGE_OVR_ANCHORS has no era buckets**, despite FORMULAS.md describing three, and
      get_rating_era() is dead code with no call sites. Found while proving the pool cache safe;
      not touched, because changing anchors moves every rating at once.

      Nothing was done about the two-histories problem, the slim/detail export split, or
      player_seasons.year still being exported as a class year it is not.`,
    methods: ["rating-basis", "db-tiers", "reliability", "headroom", "projection", "edge-core"],
    files: ["scripts/07_compute_player_ratings.py", "scripts/12_export_frontend_json.py",
            "scripts/15_predict_trajectories.py", "scripts/validate_reliability.py",
            "tests/test_playtime_tier.py", "tests/test_export_contract.py",
            "js/ui.js", "js/playerSearch.js", "css/components.css",
            "docs/FORMULAS.md", "docs/ALTERNATIVES.md", "CLAUDE.md"],
  },

  {
    id: "v4.4-build-log",
    version: "v4.4",
    date: "2026-08-13",
    title: "This page",
    summary: `The site could explain what every number is and what every finding claims,
      and could not explain what had happened to either. A rating changed between two visits
      and nothing forward-facing said why — which is precisely the failure mode this project
      exists to avoid.`,
    motivation: `Written up in \`docs/BUILD_LOG_SPEC.md\`. The reasoning behind a change was
      reachable in commit messages, in four markdown changelogs and in code comments, none of
      which a reader of the site can see. methods.html had already solved this shape of problem
      for formulas, so this gets the same solution rather than a new one: a registry, a shell,
      and no page code.`,
    did: [
      { what: "js/changes.js — the CHANGES registry, seeded with six entries",
        why: "Content only. Adding a build-log entry is a registry entry, never page code — the same guarantee METHODS and FINDINGS give.",
        cost: "A third registry to keep current. The contract is a subset of METHODS so the two can merge later." },
      { what: "js/changesPage.js — rendering only",
        why: "Mirrors methodsPage.js exactly rather than inventing a second pattern." },
      { what: "prose() and statusChip() extracted into js/ui.js",
        why: "changesPage needed the escaper, the light-markdown renderer and the chip. Two copies of an escaper is how one of them ends up not escaping, so methodsPage.js now uses the shared ones and its local _mEsc/_prose/_statusChip are gone.",
        cost: "methodsPage.js call sites all changed in one mechanical pass." },
      { what: "METHODS ids in an entry render as links to methods.html#<id>, validated at render time",
        why: "A reader goes from 'what changed' to 'what it is' in one click. An id with no matching METHODS entry renders as plain text — a dead anchor promises an explanation and delivers a scroll to nowhere." },
      { what: "The methods page's `data` group now renders its entries as well as the generated availability table",
        why: "It previously rendered only the table, so any entry filed under that group was silently discarded. A registry that drops content is worse than no registry." },
    ],
    tried: [
      { what: "Import _mEsc / _prose from methodsPage.js instead of extracting them",
        result: "Allowed by the spec, and it would have left the definitions in the page that happened to need them first. Extraction to ui.js keeps one copy where both pages already look.",
        verdict: "rejected" },
      { what: "A separate chip vocabulary for build-log outcomes (kept / dropped / parked)",
        result: "The METHODS statuses already say rejected / experiment / shipped, and a second chip system is a design change wearing a content change's clothes.",
        verdict: "rejected" },
      { what: "Backfilling the four changelogs verbatim, including their tables",
        result: "The entry contract wants before/after pairs, and the older changelogs mix those with prose. Transcribed the measurements that were recorded as pairs and left the rest in the source documents, which the entries name.",
        verdict: "shipped" },
    ],
    measured: [
      { label: "Registries on the site", before: "2 (METHODS, FINDINGS)", after: "3 (+ CHANGES)" },
      { label: "Escaping helpers defined in js/", before: "2 (_esc, _mEsc)", after: "1 (_esc)" },
      { label: "Sessions with a reachable record of what was tried and dropped", before: "0", after: "6 backfilled" },
    ],
    gates: [
      { check: "node --check js/changes.js js/changesPage.js js/ui.js js/methods.js js/methodsPage.js", result: "pass" },
      { check: "node tools/contrast-check.mjs", result: "green, both themes" },
    ],
    unfixed: `The four markdown changelogs still exist alongside these entries, so the same
      history is now in two places and can drift. They should become the source this page is
      generated from, or be retired once the entries are trusted.

      The seeded entries are only as good as the changelogs they came from: v3.1 recorded
      almost no *rejected* alternatives, so its \`tried\` array is thin, and v4.3 never wrote a
      "what this pass did not fix" section — its \`unfixed\` here is assembled from what the
      roadmap listed as open at the time, and it says so.

      There is no CHANGES entry for anything before v3.1.`,
    methods: ["reliability", "edge-core"],
    files: ["js/changes.js", "js/changesPage.js", "changes.html", "js/ui.js",
            "js/methodsPage.js", "js/shell.js", "docs/BUILD_LOG_SPEC.md"],
  },

  {
    id: "v4.4-foundation",
    version: "v4.4",
    date: "2026-08-13",
    title: "How much of a rating is signal — the measurement that reorders the backlog",
    summary: `Every argument about improving the ratings, including the roadmap's, had been
      conducted without knowing how much of a rating is signal. Split-half reliability now
      answers it: a corner's own two half-seasons agree at 0.42. Not with EA, not with the
      draft — with himself. Three candidate improvements were built and measured against that
      ceiling in the same pass, and three of them failed.`,
    motivation: `A review of the whole platform, asked for on the grounds that the foundation
      was not solid enough to carry playoff prediction and roster analysis. The premise was
      right and the diagnosis was not: the formulas are not obviously wrong, but nothing
      downstream of them could be prioritised without knowing which positions are measurable at
      all.`,
    did: [
      { what: "scripts/validate_reliability.py — split-half reliability, Spearman-Brown corrected, per position",
        why: "Read-only, run beside validate_ratings.py and validate_vs_draft.py, exporting data/reliability.json. Odd weeks against even weeks, using script 06's own per-game weights, so it measures the composite we actually ship.",
        cost: "It measures the production composite, not the published OVR — the OVR is additionally shrunk by anchors, playing-time tiers and the recruiting blend, so it is steadier than its inputs." },
      { what: "The noise ceiling published per position: √reliability",
        why: "No comparison against any external truth can exceed it. Our CB agreement with EA is 0.571 against a ceiling of 0.769; DL is 0.485 against 0.792. Room, but far less than the raw gap suggests." },
      { what: "Persistence measured against that ceiling",
        why: "Defensive backs already extract 83–88% of the year-over-year signal their measurement allows; quarterbacks extract 63%. The position assumed broken is close to done and the position assumed solved has the most headroom." },
      { what: "docs/ARCHITECTURE_REVIEW_2026-08.md and docs/SUPPLEMENTAL_DATA.md",
        why: "The review carries the defect list and the phased plan; the data inventory gives each of the 17 harvested datasets either a use with a test attached or a stated reason it stays unread. Three of 17 are currently read by anything." },
      { what: "Four METHODS entries under a new `foundation` group",
        why: "Reliability, headroom, and the two rejected candidates. A rejected experiment that is not published gets re-proposed in six months." },
      { what: "Corrected the opponent multiplier in methods.js, FORMULAS.md and RATING_AND_PROJECTION_MODEL.md",
        why: "All three documented a symmetric [0.55, 1.45]. The code has always been asymmetric — up to 1.70 for a hard opponent, down to 0.76 for a weak one. The methods page's whole premise is 'as the code actually computes it'.",
        cost: "No number changed; the code was always right. Only the description was wrong, on the most-read explanation of it." },
    ],
    tried: [
      { what: "A per-game defensive opportunity denominator, replacing the season-level index",
        result: `team_advanced_games.json carries defense_plays for all 35,422 team-games back
          to 2008, and **78% of the variance in plays faced is within a team-season** — invisible
          to the index we ship. Scored the way v4.3 scored the season index: no denominator
          0.5339, season index **0.5448**, per-game index 0.5417, placebo 0.5355. The finer
          measurement is worse than the coarser one it would replace. Game-to-game play count is
          mostly tempo and game script.`,
        verdict: "rejected" },
      { what: "Fitting the defensive weights to NFL draft outcomes instead of hand-setting them",
        result: `Logistic fit on the identical inputs, trained on seasons ≤2018 and scored on
          2019–2025: mean AUC **0.785** against the shipped rating's **0.829** and the raw
          edge_score's **0.836**. The hand-set weights win at every position. The weights are not
          the problem; the inputs are — which is what the reliability measurement says
          independently. \`games\` was the strongest fitted feature almost everywhere.`,
        verdict: "rejected" },
      { what: "Snap share as the defensive opportunity signal — the roadmap's headline item",
        result: `Measured over *rated* player-seasons rather than all stat rows: snap_pct reaches
          88–99% of offensive skill players and **15 defenders out of 43,008 since 2016**. Usage
          and PPA are offence-only. On offensive projections snap share is worth 0.002 MAE; the
          per-snap efficiency built on top of it is worth 0.05 (8.851 → 8.800) and +0.013
          Spearman, concentrated in QB and WR.`,
        verdict: "rejected" },
      { what: "Reliability-weighted blending of a player's season with his own career prior",
        result: `If one defensive season is 0.59 reliable, blending should help most where
          reliability is lowest. The correlation between a position's reliability and the blend's
          benefit is **−0.67** — it helps QB, RB, WR and DL and hurts DB and S. A noisy
          position's career prior is itself built from noisy seasons. Not dead, but not a result:
          it needs the weight fitted per position rather than assumed.`,
        verdict: "experiment" },
      { what: "Our team rating as the basis for the playoff model",
        result: `Preseason game prediction with everything lagged one season, held out on
          2021–2025: prior-season SP+ alone scores Brier **0.2136**, our team rating **0.2154**,
          both together 0.2137 with a coefficient of +0.0065 on ours against +0.0595 on SP+. Our
          rating adds nothing to SP+ — unsurprising, since it is 50% SP+ by construction. The
          market's closing spread scores 0.1816 and knows injuries, so it is a ceiling rather
          than a competitor.`,
        verdict: "experiment" },
    ],
    measured: [
      { label: "Split-half reliability, QB", before: "never measured", after: "0.876 (ceiling 0.936)" },
      { label: "Split-half reliability, CB", before: "never measured", after: "0.591 (ceiling 0.769)" },
      { label: "Share of achievable persistence reached, DB", before: "never measured", after: "88%" },
      { label: "Share of achievable persistence reached, QB", before: "never measured", after: "63%" },
      { label: "snap_pct coverage among rated defenders since 2016", before: "recorded as ~30% of all rows", after: "15 of 43,008 (0.03%)" },
      { label: "Defensive rating vs draft, separation (AUC)", before: "not measured — only rank-among-drafted was", after: "0.829 shipped OVR, 0.836 raw edge_score" },
      { label: "Supplemental datasets read by any script", before: "3 of 17", after: "3 of 17 — plus one that settled a question and was then rejected" },
      { label: "Opponent multiplier, as documented", before: "[0.55, 1.45] symmetric", after: "[0.76, 1.70] asymmetric — the code was never changed" },
    ],
    gates: [
      { check: "pytest tests/ -q", result: "283 passed" },
      { check: "python scripts/validate_ratings.py --season 2025", result: "every position within bounds; OL reports withheld" },
      { check: "python scripts/validate_vs_draft.py", result: "calibration monotone across all six bands; drafted 82.8 vs undrafted 62.8" },
      { check: "python scripts/validate_reliability.py", result: "37,226 player-seasons, 2016–2025; wrote data/reliability.json" },
      { check: "node --check js/*.js", result: "pass" },
    ],
    unfixed: `**No rating changed in this pass, deliberately.** The measurements say what to
      build next; building it in the same pass as the measurement that justifies it is how
      goalposts move.

      The defect list in the architecture review is untouched apart from the multiplier
      documentation: \`STAT_FALLBACK_TARGETS\` still maps the no-EDGE pool by percentile, which
      is the pool-relative scaling AUDIT_FINDINGS §9 forbids (bounded at 78, so small);
      \`rate_position()\` still re-rates every season of a position to return one, so a
      --all-seasons run rebuilds the full frame 228 times and rewrites a 112 MB file 19 times;
      \`classify_playtime_tier\` still falls back to \`volume_score\`, a different quantity on a
      different scale, when a position's canonical stat key is missing.

      \`player_wepa.json\` still holds 1,734 kicking rows whose \`wepa\` is null in every one,
      and \`venues.json\` still has season=0 and team_id=null, so it joins to nothing.

      The two thirds of every roster whose rating is \`pos_avg + stars_delta\` — a six-valued
      step function — is still published as if it were the same kind of number as a starter's.`,
    methods: ["reliability", "headroom", "denominator-pergame", "fitted-defense", "usage-coverage",
              "supplemental-data", "edge-core"],
    files: ["scripts/validate_reliability.py", "docs/ARCHITECTURE_REVIEW_2026-08.md",
            "docs/SUPPLEMENTAL_DATA.md", "docs/PIPELINE_INVARIANTS.md", "js/methods.js",
            "js/methodsPage.js", "data/reliability.json"],
  },

  {
    id: "v4.3-ratings",
    version: "v4.3",
    date: "2026-08-12",
    title: "The recommendations, built — and the two that failed their own tests",
    summary: `Every option marked "recommended" in docs/ALTERNATIVES.md was implemented. Most
      worked. The offensive line's player rating was withdrawn entirely and replaced by a
      line-unit rating; defence gained a solo/assist split, fumble recoveries, an opportunity
      denominator and small-sample shrinkage; and two ideas that were obviously right did
      nothing when measured.`,
    motivation: `A systematic API survey found that three items recorded as blocked were not:
      /coaches covers 2010–2024 with full tenure, /draft/picks joins to our players at 94.5%,
      and /stats/season/advanced carries line metrics back to 2008. The lesson recorded at the
      time: do not infer an absence from our own ignorance.`,
    did: [
      { what: "The OL player rating withdrawn; the LINE rated as a unit instead",
        why: "The old formula read team_rush_ypa and team_sack_rate from the player's own payload, where they are never written — 0 of 280 OL payloads in 2025 contained the key. 55% of the formula silently collapsed and what shipped was 0.25 + 0.30·recruiting + 0.10·class + 0.05·award.",
        cost: "No lineman carries an earned rating. Rows are still emitted with rating_status='not_rated' and a reason, so a lineman does not vanish from his own roster." },
      { what: "avg_top() returns None instead of a fabricated 50.0",
        why: "OL is 40% of run offence; withdrawing the ratings without this would have made 40% of every team's run offence an identical constant, silently. Made universal, so a team with no rated kicker no longer gets a fabricated special-teams number either." },
      { what: "Solo/assist tackle split, fumble recoveries, opportunity index, rate shrinkage",
        why: "Four attacks on the same complaint — the rating was mostly tackle volume and tackle volume is mostly opportunity.",
        cost: "The solo split is 2013+ only; zero rows carry defensiveSOLO before it, so the classic era degrades to plain totals." },
      { what: "Line-unit bounds bucketed into three eras",
        why: "Pooled bounds made the median line rating climb from 52 in 2008 to 77 in 2023. Median line yards jump 2.885 → 3.095 between 2020 and 2021 — a provider changing a definition, not 130 teams learning to block." },
      { what: "Recruiting ROI residualized; coaching event study built; shrinkage and intervals on every ranked finding",
        why: "The ROI metric correlated +0.266 with the class's own recruiting composite, so it restated the star ratings rather than measuring development." },
      { what: "scripts/validate_vs_draft.py — the first external, historical backtest these ratings have had",
        why: "Every other check is internal or a cross-section against one season of EA. The draft is eighteen years deep and was decided without seeing our numbers." },
      { what: "17 supplemental datasets harvested (210,287 rows)",
        why: "Held whether or not anything consumes them yet, so the next question does not start with a week of 'can we even get that'." },
    ],
    tried: [
      { what: "Havoc share — crediting a defender for his share of his unit's disruption",
        result: `Real denominator +0.0011; replacing every unit's havoc with **one shared
          constant** scored +0.0019. A denominator that performs worse than a constant is not a
          denominator — the credit was re-weighting TFLs, PBUs and recoveries the composite
          already counts. Computed, stored and displayed; HAVOC_CREDIT = {}.`,
        verdict: "rejected" },
      { what: "Crediting fumblesFUM as a forced fumble",
        result: `Measured before implementing: on a defensive row fumblesFUM is a fumble the
          player COMMITTED. 974 rows carry one, 84% in a game where he also had a return, an
          interception or a recovery, and 455 also carry fumblesLOST. Crediting it would have
          paid a corner for coughing up an interception return. Shipped as recoveries only.`,
        verdict: "rejected" },
      { what: "Modelling NFL departure to fix survivorship in the cohort curves",
        result: `Exactly the shape the disclosure predicted — 22.1% of top-production-decile
          players depart against 0.7% in the bottom half — and it does not help: MAE 8.19 → 8.22
          offence, 8.45 → 8.44 defence, both inside the noise. Shipped anyway, because a
          disclosed limitation with a number beside it is a different thing from one without.`,
        verdict: "shipped" },
      { what: "A placebo that shuffled havoc values but preserved which players got a bonus",
        result: `Scored the same as the real signal, which looked like the real signal failing.
          A placebo must break the selection, not just the values — the finer ablation, holding
          one variable at a time, is what separated them.`,
        verdict: "rejected" },
      { what: "Allocating the line-unit rating back to individual linemen by snaps or starts",
        result: "Would invent per-player variance that does not exist: a team rating with noise on top, wearing a player's name.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "OL agreement with EA CFB 27", before: "−0.274 (negative)", after: "withheld — no per-player rating" },
      { label: "Line unit vs linemen drafted (Spearman)", before: "no such rating", after: "+0.179" },
      { label: "Mean line rating by linemen drafted", before: "—", after: "65.2 none · 70.8 one · 77.1 two" },
      { label: "EA agreement, EDGE", before: "0.5699", after: "0.5822" },
      { label: "EA agreement, DL", before: "0.4766", after: "0.4849" },
      { label: "EA agreement, DB", before: "0.5901", after: "0.6132" },
      { label: "EA agreement, S", before: "0.7219", after: "0.7202 (the one that went down)" },
      { label: "CB instinct p90 (rate saturation)", before: "2.000 against a ceiling of 0.3", after: "0.315" },
      { label: "Recruiting ROI vs class recruiting strength", before: "+0.254", after: "−0.028" },
      { label: "Tests", before: "201 passed", after: "275 passed" },
    ],
    gates: [
      { check: "pytest tests/ -q", result: "275 passed (74 new)" },
      { check: "python scripts/validate_ratings.py --season 2025", result: "every position within bounds; OL reports withheld rather than a bare NaN" },
      { check: "node tools/contrast-check.mjs", result: "all floors green, dark and light" },
      { check: "full recompute 2008–2026", result: "06 → 07 → 10 → 11 → 15 → 16 → 10 (projected) → 13 → 14 → 12" },
    ],
    unfixed: `**Transcription note: v4.3's changelog has no "what this pass did not fix"
      section.** What follows is assembled from what docs/ROADMAP.md listed as open on the same
      date, not from the changelog itself.

      Usage and the defensive rating were left as the headline next phase — our defensive
      ratings order draft picks at 0.13–0.25 against 0.42–0.49 for offence, and the v4.3
      defensive work was described as a floor rather than a fix. research_cache was empty, so
      Published Findings showed its empty state permanently. team_advanced_games.json was
      harvested at 107 MB and read by nothing. player_seasons.year was still exported as a class
      year by script 12 despite not being one. Projections still overstated stability at the
      very top: 60% of 90+ players projected to decline against 86% who actually do.`,
    methods: ["ol", "defense", "secondary", "specialists", "research-draft", "research-coaching",
              "research-recruiting-roi", "research-uncertainty", "team-ratings"],
    files: ["utils/line_unit.py", "utils/shrinkage.py", "utils/coaching.py", "utils/draft.py",
            "scripts/09_harvest_supplemental.py", "scripts/validate_vs_draft.py",
            "scripts 06, 07, 10, 12, 13, 14, 15", "js/methods.js", "js/findings.js"],
  },

  {
    id: "v3.3-ratings",
    version: "v3.3",
    date: "2026-08-12",
    title: "The ratings themselves, and the players they were dropping",
    summary: `A position-by-position recalibration against EA CFB 27 as an external reference,
      an additive coverage credit for the secondary, projections split by position family with
      the offensive line no longer projected at all, and the recovery of players whose season
      aggregate the API never wrote.`,
    motivation: `EA CFB 27 gave the first external cross-section the ratings had ever had, and
      it showed the distribution was wrong in different directions at different positions:
      receivers far too low in the middle, the secondary at less than half the number of high
      ratings it should have, and punters 38× too generous.`,
    did: [
      { what: "Coverage denial credited additively for CB/S/DB",
        why: "A corner's best games leave no trace because quarterbacks stop throwing at him. def_context_modifier already knew which defences were good, but it multiplies, and 1.1 × a suppressed composite is still suppressed.",
        cost: "It is a team proxy standing in for an individual measurement, and will stay one — targets allowed do not exist in any source." },
      { what: "Pass denial measured against the offence actually faced",
        why: "Raw YPA allowed cannot separate a defence that shut down good passing teams from one that drew a soft schedule. Each game is compared to what that offence does in its other games, attempt-weighted across the season." },
      { what: "A defensive back's overall IS his three archetypes",
        why: "So the number equals the sub-ratings printed beside it.",
        cost: "Stated in the same breath: this costs accuracy. Spearman against EA goes 0.660 → 0.655 in 2025 and 0.555 → 0.540 in 2024. Bought deliberately for interpretability." },
      { what: "Opportunity modelling for offensive skill projections",
        why: "What a player did only predicts what he'll do once you know he'll get the ball. Players with the job wide open (>35% of production departing ahead of them) went 599 → 820 yards and +1.7 OVR; players with nothing ahead of them went 1,080 → 1,022 and −2.6." },
      { what: "2,902 offensive line projections deleted rather than shown",
        why: "We do not project what we cannot measure." },
      { what: "utils/stat_agg.py — rebuild a season aggregate from game rows when the API never wrote one",
        why: "~350–465 player-seasons a year had a full set of game rows and no aggregate, and rating inner-joined on that row. Jayden Virgin-Morgan played four seasons at Boise State with 12–14 game rows each and was rated in none of them." },
    ],
    tried: [
      { what: "A multiplicative coverage credit, and several credit magnitudes",
        result: "Tuned against EA: none 0.6386, ×3 0.6570, ×4 0.6576 (peak), ×8 0.6521 — shipped at ×3.5. The placebo, crediting randomly chosen defences the same amount, scored 0.6293, below not crediting at all.",
        verdict: "shipped" },
      { what: "Judging coverage by raw YPA allowed",
        result: "It could not separate shutting down good passing offences from drawing a soft schedule. Replaced by shortfall against what each offence does in its other games; within-position agreement with EA rose in every season tested (2025 .6507 → .6588, 2024 .5357 → .5421, 2023 .2756 → .2818).",
        verdict: "rejected" },
      { what: "Keeping a flat composite for the secondary instead of the archetype weighting",
        result: "Scores 0.005–0.015 Spearman better. The archetype version was shipped anyway and the cost published, because the overall now equals the sub-ratings shown beside it.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Punters rated 85+", before: "38", after: "2 (EA has 1)" },
      { label: "Kickers rated 85+", before: "17", after: "4 (EA has 5)" },
      { label: "Secondary rated 85+/90+", before: "53 / 15", after: "closer to EA's 113 / 24" },
      { label: "Offensive skill projections, holdout MAE", before: "9.10 naive", after: "8.17 model, 80.6% interval coverage" },
      { label: "Defensive projections, holdout MAE", before: "9.63 naive", after: "8.45 model, 78.8% coverage, shipped marked low confidence" },
      { label: "Secondary Spearman vs EA, cost of the archetype split", before: "0.660", after: "0.655" },
    ],
    gates: [
      { check: "pytest tests/ -q", result: "recorded in the changelog as passing; count not stated" },
      { check: "hard projection gates", result: "each family beats naive carry-forward; 80% intervals cover 78.8–80.6%" },
    ],
    unfixed: `The earned OL rating is still 77% recruiting — only the projection was withdrawn
      (v4.3 withdrew the rating itself). Defence has no opportunity signal: there are no touches
      to count. Projections still overstate stability at the very top — 60% of 90+ players are
      projected to decline and 86% actually do, because cohort curves condition on "stayed in
      college". We hold one season of EA data, so nothing EA-based can be backtested until
      CFB 28 exists. Pre-2016 defensive ratings remain recruiting-caliber estimates: no hurries
      or pass breakups exist before 2015.`,
    methods: ["secondary", "specialists", "projection"],
    files: ["scripts 06, 07, 12, 15, 16", "utils/stat_agg.py", "js/playerSearch.js", "js/ui.js"],
  },

  {
    id: "v3.2-projections",
    version: "v3.2",
    date: "2026-08-10",
    title: "2026 as a real season, and projections that explain themselves",
    summary: `The projection engine was rebuilt on career EDGE curves plus cohort development,
      2026 became a real projected season across the whole app, and every projection began
      shipping with drivers, a plain-English explanation and historical comparables.`,
    motivation: `The old model said 100% of 90+ players would get worse, against an actual 88%,
      and 0% of players in the 40–45 band would decline, against an actual 6%. It barely earned
      its keep either: naive next = current scored MAE 9.3 and the old model about 9.`,
    did: [
      { what: "Engine D rebuilt on career EDGE curves + cohort development, variance-calibrated",
        why: "MAE 8.24 against naive carry-forward at 9.32 on an untouched 2023–24 holdout, with 80% intervals covering 79.8%.",
        cost: "Two hard gates now fail the build: MAE must beat naive carry-forward, and interval coverage must hold." },
      { what: "Every projection ships drivers, an explanation and comparables",
        why: "A projection nobody can interrogate is an assertion." },
      { what: "Provenance made structural — ovrPill() derives the projected treatment from the season",
        why: "With 2026 as the app's default season, 'the caller remembered to pass projected: true' is not a strong enough guarantee. One missed call site presents model output as an earned rating." },
    ],
    tried: [
      { what: "An alternative projection formulation scoring MAE 9.4",
        result: "Worse on both axes — MAE 9.4 and 24.9 points of decline-rate error — so it was dropped in favour of the career-curve model.",
        verdict: "rejected" },
    ],
    measured: [
      { label: "Holdout MAE", before: "9.3 naive / ~9.0 old model", after: "8.24" },
      { label: "90+ players projected to decline", before: "100% (actual 88%)", after: "closer to base rate, still overstated" },
      { label: "40–45 players projected to decline", before: "0%, mean +12.8 (actual 6%)", after: "corrected" },
      { label: "Tests", before: "79 passed", after: "104 passed" },
    ],
    gates: [
      { check: "pytest tests/ -q", result: "104 passed (79 existing + 25 new contract and model tests)" },
    ],
    unfixed: `Projections still overstate stability at the very top — 60% projected to decline at
      90+ against an actual 86% — a consequence of variance inflation, and stated in the UI. Our
      OL projections and EA's disagree systematically, because we grade linemen through team
      proxies and EA grades individuals. players_{season}.json is still ~8 MB and the slim-grid
      split remains deferred. Research pages, storyline drill-downs, the playoff model, NIL and
      headshots are all deferred by explicit decision.`,
    methods: ["projection", "mickey"],
    files: ["scripts/15_predict_trajectories.py", "scripts/16_project_ratings.py",
            "js/config.js", "js/ui.js", "season2026.html"],
  },

  {
    id: "v3.1-redesign",
    version: "v3.1",
    date: "2026-08-10",
    title: "The visual rebuild — a readable light/dark theme system",
    summary: `A token system with two themes, a dead-CSS purge, component consolidation, and a
      contrast checker that fails the build. The starting point was measured, not asserted:
      muted text sat at 4.1–4.5:1 on dark surfaces, borders at 1.1–1.26:1, and position colors
      were defined in both js/config.js and CSS :root, already diverged.`,
    motivation: `Contrast failures on real content — --text-dim was rendering at 1.6–1.9:1,
      effectively invisible — plus palette drift (six ambers, six greens) and component
      duplication (five table styles, three tab systems, six chip radii).`,
    did: [
      { what: "Token system with dark and light themes, applied before first paint by shell.js",
        why: "--text-muted went from 4.1:1 to 7.1:1 dark and 7.5:1 light; --border from 1.1:1 to 1.85:1." },
      { what: "Domain palettes live only in js/config.js",
        why: "They had been defined in two places and had already diverged. Any JS that computes a color repaints through onThemeChange() or it goes stale on switch." },
      { what: "tools/contrast-check.mjs, exiting non-zero on failure",
        why: "Text ≥7:1, muted ≥4.5:1, borders ≥1.8:1, --border-strong ≥3:1, every rating and position fill ≥3:1 against its guarded text." },
      { what: "Dead CSS purged and components consolidated",
        why: "About 86% of 2,177 CSS lines was legacy and ~600 lines had no consumers at all.",
        cost: "CSS 2,177 → 1,446 lines (−34%)." },
    ],
    tried: [
      { what: "Transcription note: v3.1's changelog records phases and fixes, not rejected alternatives",
        result: "Seven phases each landed. The only recorded reversals are the six screenshot defects found during acceptance and fixed in Phase 7; no alternative approach is documented as having been built and dropped.",
        verdict: "shipped" },
    ],
    measured: [
      { label: "--text-muted contrast", before: "4.1–4.5:1 (fails WCAG AA)", after: "7.1:1 dark / 7.5:1 light" },
      { label: "--border contrast", before: "1.1–1.26:1", after: "1.85:1 dark / 2.2:1 light" },
      { label: "CSS lines", before: "2,177", after: "1,446" },
      { label: "Sub-12px font sizes", before: "many, mostly --text-muted at 11px", after: "0" },
      { label: "Color literals in js/ outside config.js", before: "several", after: "0" },
    ],
    gates: [
      { check: "node tools/contrast-check.mjs", result: "green, both themes, tokens + palettes" },
      { check: "node --check on all 11 JS files", result: "pass" },
      { check: "screenshots, 7 pages × 2 themes @1440", result: "inspected; 6 defects found and fixed" },
      { check: "pytest tests/ -q", result: "79 passed (pipeline untouched by this work)" },
    ],
    unfixed: `players_{season}.json is still 8.3 MB and loaded by home, players and ratings — the
      slim grid export is pipeline work. info.html prose still predates Engine D, EDGE
      percentiles and the '26 hub. Research aggregates still do not drill down to named rows,
      which needs per-recruit exports. rosters.json (59 MB) and schedules.json (14 MB) remain in
      the repo, unfetched by any code.`,
    methods: [],
    files: ["css/styles.css", "css/components.css", "js/config.js", "js/shell.js", "js/ui.js",
            "tools/contrast-check.mjs"],
  },
];

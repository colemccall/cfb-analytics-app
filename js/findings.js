// findings.js — the registry every research page and storyline page is built from.
//
// A "finding" is a claim with evidence behind it. Research findings are
// analyses the pipeline computes; storylines are slices of existing data that
// the home page surfaces one row of. Both are the same shape, so both get a
// real page for free and neither needs bespoke HTML.
//
// Adding a finding = one entry here + one ~30-line HTML shell that calls
// initFinding("<id>"). No new table, chip, heading or filter code.
//
// Entry contract
// ──────────────
//   id          registry key, matches the shell's initFinding() argument
//   kind        "research" | "storyline"   — which index it appears in
//   status      "live" | "upcoming"        — upcoming renders the prose only
//   page        the HTML file that hosts it (used by the indexes to link out)
//   eyebrow     short uppercase label
//   title       the page's h1
//   claim       the standfirst — a claim, not a description
//   question    what the finding actually answers, one line, for the index card
//   load()      → { rows, meta }            — rows drive the table
//   headline(rows, meta) → string|null      — computed stat for the index card
//   stats(rows, meta)    → [{value,label}]  — hero tiles above the table
//   filters, columns, sort, rowClass, maxRows — passed to the shared table
//   method      how it is computed, shown under the table
//   limitations what it cannot see — required; every finding has some
//
// Load order: config.js, shell.js → dataLoader.js, ui.js, dataTable.js,
// playerSearch.js (for the modal), findings.js, findingPage.js.

const PLAYED_SEASON = CONFIG.LAST_PLAYED_SEASON;
const PROJ_SEASON   = CONFIG.CURRENT_SEASON;

const _pct = v => (v == null ? "—" : `${v.toFixed(1)}%`);
const _fx  = (v, n = 1) => (v == null ? "—" : v.toFixed(n));

const FINDINGS = {

  // ── Research: team performance vs recruiting talent (script 13) ──────────
  "team-performance": {
    id: "team-performance",
    kind: "research",
    status: "live",
    page: "research-team-performance.html",
    eyebrow: "TEAM ANALYSIS",
    title: "Who beats the roster they recruited",
    claim: "Recruiting sets a floor, not a ceiling. The gap between what a program signs and " +
           "what it does on the field is the closest thing we have to a coaching measurement.",
    question: "Which programs consistently outperform the talent they sign?",

    async load() {
      const rows = await _load("team_performance.json");
      return { rows: rows || [], meta: {} };
    },
    headline(rows) {
      const r2 = rows.find(r => r.regression_r2 != null)?.regression_r2;
      return r2 != null
        ? `Recruiting talent explains ${Math.round(r2 * 100)}% of team performance. The rest is what we grade.`
        : null;
    },
    stats(rows) {
      const cur = rows.filter(r => r.season === PLAYED_SEASON && r.performance_residual != null);
      if (!cur.length) return [];
      const best = cur.reduce((a, b) => (b.performance_residual > a.performance_residual ? b : a));
      const worst = cur.reduce((a, b) => (b.performance_residual < a.performance_residual ? b : a));
      const r2 = rows.find(r => r.regression_r2 != null)?.regression_r2;
      return [
        { value: `+${_fx(best.performance_residual)}`, label: `${best.school} — most above expectation, ${PLAYED_SEASON}` },
        { value: _fx(worst.performance_residual), label: `${worst.school} — furthest below` },
        { value: r2 != null ? `${Math.round(r2 * 100)}%` : "—", label: "of performance explained by talent alone" },
        { value: rows.length.toLocaleString(), label: "team-seasons graded" },
      ];
    },
    sort: { key: "performance_residual", asc: false },
    maxRows: 300,
    rowClass: r => {
      const v = r.performance_residual;
      return v != null && v > 8 ? "row-over" : v != null && v < -8 ? "row-under" : "";
    },
    filters(rows) {
      const seasons = [...new Set(rows.map(r => r.season))].sort((a, b) => b - a);
      const confs = [...new Set(rows.map(r => r.conference).filter(Boolean))].sort();
      return [
        { id: "season", type: "select", value: String(PLAYED_SEASON),
          options: [{ value: "ALL", label: "All Seasons" }, ...seasons.map(s => ({ value: s, label: s }))] },
        { id: "conf", type: "select", value: "ALL",
          options: [{ value: "ALL", label: "All Conferences" }, ...confs.map(c => ({ value: c, label: c }))] },
      ];
    },
    apply: (rows, v) => rows.filter(r =>
      (v.season === "ALL" || String(r.season) === String(v.season)) &&
      (v.conf === "ALL" || r.conference === v.conf)),
    columns: [
      { key: "school", label: "School", fmt: (v, r) => {
          const link = teamLink(v, { season: r.season });
          return r.talent_imputed
            ? `${link} <span class="badge-imputed" title="Talent estimated from conference median">est</span>`
            : link;
        } },
      { key: "season", label: "Season", num: true },
      { key: "conference", label: "Conf", fmt: v => _esc(v || "—") },
      { key: "talent_normalized", label: "Talent", num: true, fmt: v => _fx(v) },
      { key: "sp_overall", label: "SP+", num: true, fmt: v => _fx(v) },
      { key: "sp_predicted", label: "Expected", num: true, fmt: v => _fx(v) },
      { key: "performance_residual", label: "Residual", num: true,
        title: "Actual SP+ minus expected SP+ from recruiting talent",
        fmt: v => v != null ? deltaChip(v, { title: "SP+ vs talent expectation" }) : "—" },
      { key: "performance_percentile", label: "Pctile", num: true, fmt: v => v != null ? `${v.toFixed(0)}%` : "—" },
      { key: "coaching_change_flag", label: "New HC", fmt: v => v ? "✓" : "" },
    ],
    method: `Actual SP+ is regressed on a 3-year rolling recruiting-talent composite plus a
      conference tier (R² 0.474 over 2,310 team-seasons, residual SD 9.91). The residual —
      actual minus expected — is what the table ranks. A positive residual means the program
      played better than the roster it signed.`,
    limitations: `SP+ already contains the result, so this measures over-performance, not its
      cause. Coaching, development, scheme, health and luck all land in the same residual and
      we cannot separate them here — but we can now test one of them directly: see
      <a href="research-coaching-impact.html">does the coach move the needle</a>. The residual
      is persistent (r = 0.607 year over year), which proves it is real and proves nothing
      about what causes it — talent-proxy error is persistent by team too. With a residual SD
      of 9.9 points, the difference between rank 1 and rank 20 in a single season is mostly
      noise. Teams marked <span class="badge-imputed">est</span> had their talent estimated
      from the conference median because we lack their recruiting data.`,
  },

  // ── Research: the coaching event study (script 13) ───────────────────────
  // This is the test the finding above has needed since it shipped, and it was
  // written down as "blocked" for months because the coaching table was 20
  // hand-seeded rows. It was never blocked — /coaches carries full tenure back
  // to 2008, and nobody had asked.
  "coaching-impact": {
    id: "coaching-impact",
    kind: "research",
    status: "live",
    page: "research-coaching-impact.html",
    eyebrow: "COACHING",
    title: "Does the coach move the needle, or the program?",
    claim: "Beating your recruiting is durable — the same programs do it year after year. The " +
           "obvious explanation is coaching. This tests that directly, by looking at what " +
           "happens to the number when the coach changes, and whether it follows him.",
    question: "When a program changes head coach, does its performance residual change with him?",

    async load() {
      const rows = await _load("coaching_impact.json") || [];
      const summary = rows.find(r => r._summary) || {};
      return { rows: rows.filter(r => !r._summary), meta: summary };
    },
    headline(rows, meta) {
      if (!rows.length) return null;
      if (meta.coach_carryover_r == null) {
        return `${meta.n_events} coaching changes measured against the performance residual.`;
      }
      return `A coach carries about a third of his performance residual to his next job ` +
             `(r = ${meta.coach_carryover_r.toFixed(2)} across ${meta.n_coaches_with_two_stints} ` +
             `coaches with two measurable stints). Not nothing — and not most of it.`;
    },
    stats(rows, meta) {
      if (!rows.length) return [];
      return [
        { value: `${meta.median_step > 0 ? "+" : ""}${_fx(meta.median_step, 1)}`,
          label: `median change in the residual after a new head coach (${meta.n_events} changes)` },
        { value: `${_fx(meta.pct_improved, 0)}%`,
          label: "of coaching changes improved the residual at all" },
        { value: _fx(meta.step_sd, 1),
          label: `spread of those changes, against a residual SD of ${_fx(meta.residual_sd, 1)}` },
        { value: meta.coach_carryover_r != null ? `${meta.coach_carryover_r > 0 ? "+" : ""}${meta.coach_carryover_r.toFixed(2)}` : "—",
          label: "correlation between a coach's first job and his second" },
      ];
    },
    sort: { key: "step", asc: false },
    maxRows: 300,
    rowClass: r => (r.step > 8 ? "row-over" : r.step < -8 ? "row-under" : ""),
    filters(rows) {
      const seasons = [...new Set(rows.map(r => r.change_season))].sort((a, b) => b - a);
      return [
        { id: "season", type: "select", value: "ALL",
          options: [{ value: "ALL", label: "All Changes" }, ...seasons.map(s => ({ value: s, label: s }))] },
        { id: "minSeasons", type: "number", label: "Min seasons each side:", value: 2, min: 2, max: 8 },
      ];
    },
    apply: (rows, v) => rows.filter(r =>
      (v.season === "ALL" || String(r.change_season) === String(v.season)) &&
      Math.min(r.seasons_before, r.seasons_after) >= (v.minSeasons || 2)),
    columns: [
      { key: "school", label: "School", fmt: (v, r) => teamLink(v, { season: r.change_season }) },
      { key: "change_season", label: "Season", num: true },
      { key: "outgoing", label: "Outgoing", fmt: v => _esc(v || "—") },
      { key: "incoming", label: "Incoming", fmt: v => _esc(v || "—") },
      { key: "residual_before", label: "Before", num: true, fmt: v => _fx(v) },
      { key: "residual_after", label: "After", num: true, fmt: v => _fx(v) },
      { key: "step", label: "Change", num: true,
        title: "Mean residual under the new coach minus mean under the old one",
        fmt: v => v != null ? deltaChip(v, { title: "SP+ residual, before vs after" }) : "—" },
      { key: "seasons_before", label: "Yrs before", num: true },
      { key: "seasons_after", label: "Yrs after", num: true },
    ],
    method: `Head coach of record for a team-season is whoever coached the most games, from the
      2,584 coach-seasons on file (2008–2026). Consecutive stints of at least two rated seasons
      each are compared on their mean performance residual. The carry-over figure takes every
      coach with two such stints at different schools and correlates the first with the second.`,
    limitations: `This is not a causal estimate for any single hire. Programs fire coaches after
      bad seasons, so the "before" is selected for being low and mean reversion alone predicts
      improvement — which makes the negative median genuinely surprising and worth treating
      cautiously rather than as proof that firing coaches backfires. A new coach also inherits
      the previous staff's roster for two or three years, so the early residual is not really
      his. Interim coaches who never coached a plurality of a season are invisible. And the
      spread of the changes is about the same as the residual's own SD, which is the honest
      summary: at the level of one hire, this measurement cannot tell you much.`,
  },

  // ── Research: recruiting class ROI (script 14) ───────────────────────────
  "recruiting-roi": {
    id: "recruiting-roi",
    kind: "research",
    status: "live",
    page: "research-recruiting-roi.html",
    eyebrow: "RECRUITING",
    title: "What recruiting classes actually became",
    claim: "A signing-day ranking is a prediction. This grades the result — but a raw hit rate " +
           "just restates the rankings, so the number that leads here is how far each class " +
           "outran what players with those exact rankings normally become.",
    question: "Which programs develop recruits beyond their ranking, and which just sign good ones?",

    async load() {
      const rows = await _load("recruiting_roi.json");
      return { rows: rows || [], meta: {} };
    },
    headline(rows) {
      if (!rows.length) return null;
      const best = rows
        .filter(r => !r.maturing && (r.n_rated || 0) >= 10 && r.ovr_over_expected_shrunk != null)
        .reduce((a, b) => (!a || b.ovr_over_expected_shrunk > a.ovr_over_expected_shrunk ? b : a), null);
      if (!best) {
        return `${rows.length.toLocaleString()} recruiting classes graded on what their players actually became.`;
      }
      return `${best.school}'s ${best.recruit_year} class beat its own recruiting rankings by ` +
             `${best.ovr_over_expected_shrunk.toFixed(1)} rating points a player — the largest ` +
             `development edge in ${rows.length.toLocaleString()} graded classes.`;
    },
    stats(rows) {
      const mature = rows.filter(r => !r.maturing && (r.n_rated || 0) >= 10
                                      && r.ovr_over_expected_shrunk != null);
      if (!mature.length) return [];
      const best = mature.reduce((a, b) =>
        (b.ovr_over_expected_shrunk > a.ovr_over_expected_shrunk ? b : a));
      const worst = mature.reduce((a, b) =>
        (b.ovr_over_expected_shrunk < a.ovr_over_expected_shrunk ? b : a));
      return [
        { value: _fx(best.ovr_over_expected_shrunk, 1),
          label: `${best.school} ${best.recruit_year} — most development above expectation` },
        { value: _fx(worst.ovr_over_expected_shrunk, 1),
          label: `${worst.school} ${worst.recruit_year} — least` },
        { value: "−0.03",
          label: "correlation between the development score and class recruiting strength" },
        { value: "+0.25",
          label: "…what the raw hit rate correlates at. That gap is the whole point." },
      ];
    },
    sort: { key: "ovr_over_expected_shrunk", asc: false },
    maxRows: 300,
    filters(rows) {
      const confs = [...new Set(rows.map(r => r.conference).filter(Boolean))].sort();
      const years = [...new Set(rows.map(r => r.recruit_year))].sort((a, b) => b - a);
      return [
        { id: "conf", type: "select", value: "ALL",
          options: [{ value: "ALL", label: "All Conferences" }, ...confs.map(c => ({ value: c, label: c }))] },
        { id: "year", type: "select", value: "ALL",
          options: [{ value: "ALL", label: "All Classes" }, ...years.map(y => ({ value: y, label: y }))] },
        { id: "minClass", type: "number", label: "Min class size:", value: 10, min: 1, max: 50 },
      ];
    },
    apply: (rows, v) => rows.filter(r =>
      (v.conf === "ALL" || r.conference === v.conf) &&
      (v.year === "ALL" || String(r.recruit_year) === String(v.year)) &&
      (r.n_recruits || 0) >= (v.minClass || 1)),
    columns: [
      { key: "school", label: "School", fmt: (v, r) => teamLink(v, { season: r.recruit_year }) },
      { key: "recruit_year", label: "Class", num: true, fmt: (v, r) => r.maturing
          ? `${v} <span class="badge-maturing" title="Class still developing (< 3 seasons)">dev</span>` : String(v) },
      { key: "conference", label: "Conf", fmt: v => _esc(v || "—") },
      { key: "n_recruits", label: "Recruits", num: true },
      { key: "ovr_over_expected_shrunk", label: "Dev +/−", num: true,
        title: "Mean peak rating above what recruits with these exact rankings normally reach. " +
               "Shrunk toward zero for small classes; the range is 80%.",
        fmt: (v, r) => v == null ? "—"
          : `<strong>${v > 0 ? "+" : ""}${v.toFixed(1)}</strong>` +
            (r.ovr_over_expected_low != null
              ? ` <span class="text-muted" style="font-size:.85em">${r.ovr_over_expected_low.toFixed(1)} to ${r.ovr_over_expected_high.toFixed(1)}</span>`
              : "") },
      { key: "hits_over_expected", label: "Hits +/−", num: true,
        title: "Contributors above the number expected from this class's recruiting profile",
        fmt: v => v == null ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(1)}` },
      { key: "hit_rate_pct", label: "Hit%", num: true,
        title: "Raw: contributors as a share of recruits who ever got a rating. " +
               "Correlates +0.25 with class recruiting strength, so read it as recruiting.",
        fmt: v => _hitCell(v) },
      { key: "expected_hit_rate_pct", label: "Exp Hit%", num: true,
        title: "What this class's recruiting profile predicted",
        fmt: v => v != null ? _pct(v) : "—" },
      { key: "avg_peak_ovr", label: "Avg Peak", num: true, fmt: v => _fx(v) },
      { key: "n_bluechip", label: "BC", num: true, title: "4★+ recruits in the class" },
      { key: "avg_stars", label: "Avg ★", num: true, fmt: v => _fx(v, 2) },
    ],
    method: `A "hit" is a recruit who reached a peak overall rating of 75 or better in any season.
      <strong>Dev +/−</strong> is the number to read: expected peak rating is fitted per RECRUIT
      from his own 247Sports composite over all 37,462 graded-and-rated recruits in the archive,
      and the class is scored on the average residual. Expected hit rate comes from the observed
      rate within composite bands — 27.9% below 0.80 rising to 61.9% above 0.97. Both are shrunk
      toward the population with a prior worth 25 recruits, so a five-man class cannot top the
      table on one lucky signee, and the 80% range is shown beside the value. Classes with fewer
      than three development seasons are marked
      <span class="badge-maturing">dev</span> — they are not finished.`,
    limitations: `The raw hit rate correlates +0.25 with the class's own recruiting composite —
      it substantially restates the star ratings, which is why it no longer leads. The
      residualized version correlates −0.03, so it has genuinely removed recruiting, but
      "development" is still the residual of a weak model: peak rating on composite explains only
      6% of the variance between recruits, so most of what is left is the player, not the
      program. Peak OVR ≥ 75 is a threshold, not a truth: a 74 and a 76 are not different players.
      Transfers out still count toward the class that signed them, so this measures the board,
      not the roster. Offensive linemen have no rating at all from v4.3 and are absent from every
      denominator here.`,
  },

  // ── Research: the projection model itself (script 15) ────────────────────
  "breakout": {
    id: "breakout",
    kind: "research",
    status: "live",
    page: "research-breakout.html",
    eyebrow: "PROJECTION MODEL",
    title: "Who beats their cohort next season",
    claim: "Every player is projected against what players like him — same position, same " +
           "class year, same production level — historically did next. Beating that baseline " +
           "is a real claim. Beating your own last season is mostly just being bad last season.",
    question: "Which players are projected to outperform their development cohort?",

    async load() {
      const { rows, meta } = await fetchTrajectory();
      return { rows, meta };
    },
    headline(rows, meta) {
      if (!rows.length) return null;
      const n = rows.filter(r => r.trajectory_label === "breakout").length;
      const gain = meta.naive_mae && meta.model_mae
        ? ` The model beats a naive carry-forward by ${(meta.naive_mae - meta.model_mae).toFixed(1)} OVR.` : "";
      return `${n} players projected to beat their cohort, each with the reason in plain English.${gain}`;
    },
    stats(rows, meta) {
      if (!rows.length) return [];
      const c = rows.reduce((a, r) => (a[r.trajectory_label] = (a[r.trajectory_label] || 0) + 1, a), {});
      return [
        { value: String(c.breakout || 0), label: "projected to beat their cohort" },
        { value: String(c.bounceback || 0), label: "returning from a season cut short" },
        { value: String(c.decline || 0), label: "projected to fall short of it" },
        { value: meta.model_mae ? `±${meta.model_mae}` : "—", label: `typical error, vs ±${meta.naive_mae ?? "—"} for assuming no change` },
        { value: meta.interval_coverage_pct ? `${meta.interval_coverage_pct}%` : "—", label: "of outcomes inside the published 80% range" },
      ];
    },
    sort: { key: "vs_cohort", asc: false },
    maxRows: 300,
    filters(rows) {
      const pos = [...new Set(rows.map(r => r.position_group).filter(Boolean))].sort();
      return [
        // Defaults to offensive skill on purpose. Sorted by vs-cohort across all
        // positions, the top of this table fills with low-confidence defensive
        // calls whose underlying ratings we already know need rework — which
        // makes the whole list look unreliable. The filter is right there for
        // anyone who wants them.
        { id: "family", type: "select", value: "offense",
          options: [{ value: "offense", label: "Offensive skill (modelled on opportunity)" },
                    { value: "defense", label: "Defense (low confidence)" },
                    { value: "ALL", label: "Every position" }] },
        { id: "pos", type: "select", value: "ALL",
          options: [{ value: "ALL", label: "All Positions" }, ...pos.map(p => ({ value: p, label: p }))] },
        { id: "label", type: "select", value: "ALL",
          options: [{ value: "ALL", label: "All Calls" }, { value: "breakout", label: "Breakout" },
                    { value: "bounceback", label: "Bounceback" },
                    { value: "steady", label: "Steady" }, { value: "decline", label: "Decline" }] },
        { id: "minOvr", type: "number", label: `Min ${PLAYED_SEASON} OVR:`, value: 0, min: 0, max: 99 },
      ];
    },
    apply: (rows, v) => rows.filter(r =>
      (v.family === "ALL" || r.family === v.family) &&
      (v.pos === "ALL" || matchesPosition(r.position_group, v.pos)) &&
      (v.label === "ALL" || r.trajectory_label === v.label) &&
      (r.current_ovr || 0) >= (v.minOvr || 0)),
    columns: [
      { key: "name", label: "Player", fmt: (v, r) => playerLink(r.player_id, v, { season: PROJ_SEASON }) },
      { key: "position_group", label: "Pos", fmt: v => posBadge(v) },
      { key: "class_year", label: "Yr", num: true, fmt: v => v != null ? String(v) : "—" },
      { key: "current_ovr", label: `${PLAYED_SEASON}`, num: true,
        title: "Earned rating last season",
        fmt: v => ovrPill(v, { label: `Earned OVR, ${PLAYED_SEASON}` }) },
      { key: "predicted_ovr", label: `${PROJ_SEASON} Proj`, num: true,
        fmt: v => ovrPill(v, { label: `Projected ${PROJ_SEASON} OVR`, projected: true }) },
      { key: "proj_low", label: "Range", num: true, sortVal: (v, r) => r.proj_high - r.proj_low,
        title: "80% of outcomes land in this range", fmt: (v, r) => projRange(v, r.proj_high) },
      { key: "cohort_expected", label: "Cohort", num: true,
        title: "What players at his position, class year and production level typically reach",
        fmt: v => _fx(v) },
      { key: "vs_cohort", label: "vs Cohort", num: true,
        title: "Projection minus cohort expectation — the actual claim",
        fmt: v => v != null ? deltaChip(v, { title: "Projected OVR vs cohort expectation" }) : "—" },
      { key: "trajectory_label", label: "Call", fmt: v => _callCell(v) },
      { key: "confidence", label: "Confidence", fmt: v => confidenceChip(v) },
      { key: "shap_top_feature", label: "Top Driver", fmt: v => _esc(v || "—") },
    ],
    method: `Two models, because two position families have very different evidence behind them.
      <strong>Offensive skill</strong> (QB/RB/WR/TE) gets the full treatment: a career curve built
      from EDGE percentiles within each season and position, cohort development curves, and —
      the part that actually moves a projection — the <em>opportunity</em> in front of him:
      depth-chart rank on next season's roster, his share of his position room's production, and
      how much production is departing ahead of him. <strong>Defense</strong> gets the career
      curve and cohort only; there is no meaningful notion of touches or depth chart, so those
      projections are marked low confidence. Both are variance-inflated 50% toward the realised
      distribution. Click any player for drivers, reasoning and historical comparables.`,
    limitations: `<strong>Offensive linemen are neither rated nor projected.</strong> No
      individual blocking data exists in any public source. The rating that used to be here was a
      recruiting ranking plus a constant — it correlated 0.877 with the recruiting composite and
      scored −0.274 against EA's ordering — and it was withdrawn in v4.3 rather than projected
      forward. The line is rated as a unit on each team page instead. Defensive and special-teams
      projections are published but marked low confidence: their underlying ratings need reworking
      before the projections can be trusted. These curves are also built only from players who
      <em>have</em> a next season — the best leave for the NFL, so the record overstates elite
      decline and the top of the scale reads slightly optimistic. Injuries are invisible to us.`,
  },

  // ── Storyline: hidden gems ───────────────────────────────────────────────
  "hidden-gems": {
    id: "hidden-gems",
    kind: "storyline",
    status: "live",
    page: "story-hidden-gems.html",
    eyebrow: "HIDDEN GEMS",
    title: "The recruits nobody wanted",
    claim: "Two stars or fewer coming out of high school, and a rating that says starter. " +
           "This is the list the whole platform exists to produce.",
    question: "Which lightly-recruited players turned into real contributors?",

    async load() {
      const all = await fetchSeasonPlayers(PLAYED_SEASON);
      // The base rate, which this finding shipped without. Selecting on the
      // outcome and never saying how many players were in the pool means a
      // reader cannot tell whether the list is remarkable or arithmetic: if 5%
      // of two-stars and 35% of five-stars reach 70, the list is exactly what
      // you would expect and the headline was overselling it.
      const rate = (min, max) => {
        const pool = all.filter(p => (p.stars || 0) >= min && (p.stars || 0) <= max);
        const hits = pool.filter(p => (p.overall_rating || 0) >= 70);
        return { n: pool.length, hits: hits.length,
                 pct: pool.length ? (100 * hits.length / pool.length) : null };
      };
      return {
        rows: all.filter(p => (p.stars || 0) >= 1 && p.stars <= 2 && (p.overall_rating || 0) >= 70),
        meta: {
          season: PLAYED_SEASON,
          low:  rate(1, 2),   // the players this finding is about
          mid:  rate(3, 3),
          high: rate(4, 5),   // what a blue-chip does with the same threshold
        },
      };
    },
    headline(rows, meta) {
      if (!rows.length) return null;
      const lo = meta?.low, hi = meta?.high;
      if (!lo || !hi || lo.pct == null || hi.pct == null) {
        return `${rows.length} players rated 70+ in ${PLAYED_SEASON} came out of two-star-or-lower classes.`;
      }
      return `${rows.length} two-star-or-lower recruits reached a 70 rating in ${PLAYED_SEASON} — ` +
             `${lo.pct.toFixed(0)}% of the ${lo.n} in that pool, against ${hi.pct.toFixed(0)}% of blue-chips.`;
    },
    stats(rows, meta) {
      if (!rows.length) return [];
      const top = rows.reduce((a, b) => (b.overall_rating > a.overall_rating ? b : a));
      const lo = meta?.low, mid = meta?.mid, hi = meta?.high;
      const pct = (x) => (x && x.pct != null ? `${x.pct.toFixed(0)}%` : "—");
      return [
        { value: pct(lo),  label: `of ${lo ? lo.n : 0} two-star-or-lower recruits reached 70+` },
        { value: pct(mid), label: `of three-stars did — the middle of the distribution` },
        { value: pct(hi),  label: `of four- and five-stars did. The gap is what stars buy.` },
        { value: `${Math.round(top.overall_rating)}`, label: `${top.name} — highest-rated of the two-stars` },
      ];
    },
    sort: { key: "overall_rating", asc: false },
    maxRows: 300,
    filters(rows) {
      const pos = [...new Set(rows.map(r => r.position_group).filter(Boolean))].sort();
      const confs = [...new Set(rows.map(r => r.conference).filter(Boolean))].sort();
      return [
        { id: "pos", type: "select", value: "ALL",
          options: [{ value: "ALL", label: "All Positions" }, ...pos.map(p => ({ value: p, label: p }))] },
        { id: "conf", type: "select", value: "ALL",
          options: [{ value: "ALL", label: "All Conferences" }, ...confs.map(c => ({ value: c, label: c }))] },
        { id: "minOvr", type: "number", label: "Min OVR:", value: 70, min: 40, max: 99 },
      ];
    },
    apply: (rows, v) => rows.filter(r =>
      (v.pos === "ALL" || matchesPosition(r.position_group, v.pos)) &&
      (v.conf === "ALL" || r.conference === v.conf) &&
      (r.overall_rating || 0) >= (v.minOvr || 0)),
    columns: [
      { key: "name", label: "Player", fmt: (v, r) => playerLink(r.id, v, { season: r.season }) },
      { key: "position_group", label: "Pos", fmt: v => posBadge(v) },
      { key: "team", label: "Team", fmt: (v, r) => teamLink(v, { season: r.season }) },
      { key: "conference", label: "Conf", fmt: v => _esc(v || "—") },
      { key: "stars", label: "Recruit", fmt: v => starsHtml(v) },
      { key: "composite_score", label: "Composite", num: true, fmt: v => v != null ? v.toFixed(4) : "—" },
      { key: "overall_rating", label: "OVR", num: true,
        fmt: (v, r) => ovrPill(v, { label: `Overall rating, ${r.season}`, season: r.season }) },
      // Deliberately not raw EDGE: it is position-scaled by construction (a QB
      // accumulates ~1,500 where a safety accumulates ~25), so showing it in a
      // mixed-position table invites a comparison that is not valid.
      { key: "recruit_year", label: "Class", num: true, fmt: v => v != null ? String(v) : "—" },
      { key: "year", label: "Yr", num: true, fmt: v => v != null ? String(v) : "—" },
    ],
    method: `Every rated player from the ${PLAYED_SEASON} season whose recruiting profile was
      one or two stars, ranked by what they actually produced. Recruiting stars come from the
      247Sports composite; the rating comes from opponent-adjusted per-game production. The
      three percentages above are the base rates — the share of EVERY recruit at that star
      level who reached 70 — so the list can be read against what is normal rather than in
      isolation.`,
    limitations: `This selects on the outcome. Without the base rates beside it the list would
      be unreadable: a long list of successful two-stars proves nothing if two-stars succeed
      at the same rate as everyone else. They do not — but the gap, not the list length, is
      the finding. Unrated recruits (walk-ons, JUCO arrivals, international players) have no
      star rating and are excluded rather than counted as zero-star, which drops the most
      extreme version of the story this finding is about. Some two-star ratings are thin
      coverage of a player nobody evaluated, not a scouting miss. And it is a single season:
      a player who peaked in 2021 is invisible here.`,
  },

  // ── Storyline: team movement ─────────────────────────────────────────────
  "team-movement": {
    id: "team-movement",
    kind: "storyline",
    status: "live",
    page: "story-team-movement.html",
    eyebrow: "RISING AND SLIDING",
    title: `Every program's move into ${PROJ_SEASON}`,
    claim: `Projected ${PROJ_SEASON} team rating against what each program actually earned in ` +
           `${PLAYED_SEASON}. Movement here is roster turnover made visible — who left, who ` +
           `arrived, and who is projected to develop.`,
    question: "Which programs gain and lose the most from roster turnover?",

    async load() {
      const [history, teams] = await Promise.all([_load("team_history.json"), fetchTeamsById()]);
      const rows = [];
      for (const [tid, seasons] of Object.entries(history || {})) {
        const now  = (seasons || []).find(r => r.season === PROJ_SEASON && r.overall_rating != null);
        const then = (seasons || []).find(r => r.season === PLAYED_SEASON && r.overall_rating != null);
        const team = teams[tid];
        if (now && then && team) {
          rows.push({
            school: team.school, team, team_id: team.id,
            conference: now.conference || then.conference || team.conference,
            then: then.overall_rating, now: now.overall_rating,
            delta: now.overall_rating - then.overall_rating,
          });
        }
      }
      return { rows, meta: {} };
    },
    headline(rows) {
      if (!rows.length) return null;
      const up = rows.reduce((a, b) => (b.delta > a.delta ? b : a));
      return `${up.school} gains the most going into ${PROJ_SEASON} — ${up.delta > 0 ? "+" : ""}${up.delta.toFixed(1)} team OVR.`;
    },
    stats(rows) {
      if (!rows.length) return [];
      const up = rows.reduce((a, b) => (b.delta > a.delta ? b : a));
      const down = rows.reduce((a, b) => (b.delta < a.delta ? b : a));
      const risers = rows.filter(r => r.delta > 0).length;
      return [
        { value: `+${_fx(up.delta)}`, label: `${up.school} — biggest projected gain` },
        { value: _fx(down.delta), label: `${down.school} — biggest projected drop` },
        { value: String(risers), label: `programs projected up of ${rows.length}` },
        { value: _fx(rows.reduce((s, r) => s + Math.abs(r.delta), 0) / rows.length), label: "average absolute move" },
      ];
    },
    sort: { key: "delta", asc: false },
    maxRows: 200,
    filters(rows) {
      const confs = [...new Set(rows.map(r => r.conference).filter(Boolean))].sort();
      return [
        { id: "conf", type: "select", value: "ALL",
          options: [{ value: "ALL", label: "All Conferences" }, ...confs.map(c => ({ value: c, label: c }))] },
        { id: "dir", type: "select", value: "ALL",
          options: [{ value: "ALL", label: "Up and down" }, { value: "up", label: "Rising only" },
                    { value: "down", label: "Sliding only" }] },
      ];
    },
    apply: (rows, v) => rows.filter(r =>
      (v.conf === "ALL" || r.conference === v.conf) &&
      (v.dir === "ALL" || (v.dir === "up" ? r.delta > 0 : r.delta < 0))),
    rowClass: r => (r.delta >= 8 ? "row-over" : r.delta <= -8 ? "row-under" : ""),
    columns: [
      { key: "school", label: "Team", fmt: (v, r) => `
          ${teamMark(r.team)}
          ${teamLink(v, { season: PROJ_SEASON })}` },
      { key: "conference", label: "Conf", fmt: v => _esc(v || "—") },
      { key: "then", label: `${PLAYED_SEASON} actual`, num: true,
        fmt: v => ovrPill(v, { label: `Earned team OVR, ${PLAYED_SEASON}` }) },
      { key: "now", label: `${PROJ_SEASON} proj`, num: true,
        fmt: v => ovrPill(v, { label: `Projected team OVR, ${PROJ_SEASON}`, season: PROJ_SEASON }) },
      { key: "delta", label: "Change", num: true,
        fmt: v => deltaChip(v, { title: `Projected ${PROJ_SEASON} vs actual ${PLAYED_SEASON}` }) },
    ],
    method: `Projected team rating is built from each roster's projected players weighted by
      position, then compared to the rating the program earned last season. Because the
      projected number has no results in it, this is a statement about the roster, not a
      prediction of record.`,
    limitations: `A team rating built from a roster cannot see coaching changes, scheme fit,
      or a transfer portal cycle that is still moving. Large swings often reflect a graduating
      class rather than anything about the program.`,
  },

  // ── Research: the 2026 preseason scorecard (script 23, v4.35) ────────────
  "preseason-scorecard": {
    id: "preseason-scorecard",
    kind: "research",
    status: "live",
    page: "research-preseason-scorecard.html",
    eyebrow: "SCORECARD",
    title: `How the ${PROJ_SEASON} preseason projections did`,
    claim: `Every ${PROJ_SEASON} player with a preseason projection and a rating to date, scored. The projection beats carrying ` +
           `last year's rating forward at every position, and shuffling it among similar players makes it worse, so it knows ` +
           `something about each player. It reads about four points low, but much of that is the in-season rating running high, and ` +
           `its 80% range caught 75%, not 80%.`,
    question: `Were the ${PROJ_SEASON} preseason projections better than carrying ${PROJ_SEASON - 1} forward?`,

    async load() {
      const d = await _load("projection_scorecard.json");
      if (!d) return { rows: [], meta: {} };
      const tag = (slice, list, key, label) => (list || []).map(r => ({ ...r, slice, label: label ? label(r[key]) : r[key] }));
      const SOURCE = { engine_d: "Returning player (model)", recruiting: "Newcomer (recruiting)", carry: "Carried forward (no model)" };
      const rows = [
        { ...d.overall, slice: "group", label: "All players" },
        ...tag("group", d.by_group, "group"),
        ...tag("source", d.by_source, "source", s => SOURCE[s] || s),
        ...tag("games", d.by_games, "games", g => `${g} games`),
      ];
      return { rows, meta: d };
    },
    headline(rows, meta) {
      const o = meta.overall;
      return o ? `Projection error ${_fx(o.proj_mae_prev, 2)} against ${_fx(o.naive_mae, 2)} for carrying last year forward.` : null;
    },
    stats(rows, meta) {
      const o = meta.overall, p = meta.placebo;
      if (!o) return [];
      return [
        { value: _fx(o.proj_mae_prev, 2), label: `projection error (points), ${o.n_prev.toLocaleString()} players with a ${PROJ_SEASON - 1} rating` },
        { value: _fx(o.naive_mae, 2), label: `carrying ${PROJ_SEASON - 1} forward, same players` },
        { value: _fx(p.mae_mean, 2), label: `projections shuffled among similar players (${p.draws} draws, range ${_fx(p.mae_p05, 2)} to ${_fx(p.mae_p95, 2)})` },
        { value: _pct(o.coverage80), label: `inside the 80% range (target 80%); bias ${o.bias > 0 ? "+" : ""}${_fx(o.bias, 2)}` },
      ];
    },
    sort: { key: "n", asc: false },
    maxRows: 40,
    filters: [
      { id: "slice", type: "select", value: "group",
        options: [{ value: "group", label: "By position group" }, { value: "source", label: "By projection source" }, { value: "games", label: "By games played" }] },
    ],
    apply: (rows, v) => rows.filter(r => r.slice === v.slice),
    rowClass: r => (r.coverage80 != null && r.coverage80 < 70 ? "row-under" : ""),
    columns: [
      { key: "label", label: "Players", fmt: v => _esc(v || "—") },
      { key: "n", label: "Scored", num: true, fmt: v => (v == null ? "—" : v.toLocaleString()) },
      { key: "proj_mae", label: "Error, all", num: true, fmt: v => _fx(v, 2) },
      { key: "proj_mae_prev", label: "Error, returning", num: true, fmt: v => _fx(v, 2) },
      { key: "naive_mae", label: "Carry-forward", num: true, fmt: v => _fx(v, 2) },
      { key: "bias", label: "Bias", num: true, fmt: v => (v == null ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(2)}`) },
      { key: "coverage80", label: "In 80% range", num: true, fmt: v => _pct(v) },
    ],
    method: `Error is the mean absolute difference, in rating points, between the preseason projection and the rating to date.
      "Error, returning" and "Carry-forward" are measured on the same players, those with a rating last season, so the two are
      comparable; newcomers have no carry-forward and appear only in "Error, all". Bias is projection minus rating to date: negative
      means the projection was low. The placebo shuffles the projections among players of the same position group and projection
      source 200 times; it keeps each group's spread of projections and breaks which player got which. Computed by
      <code>scripts/23_projection_scorecard.py</code> from the published <code>players_${PROJ_SEASON}.json</code>.`,
    limitations: `The season is not over: the rating to date is a part-season rating, scaled by the in-season curve, and it includes
      the bowls played so far. That target runs high: returning players rated on production both years gained +2.64, +2.71 and
      +3.16 points in the finished 2023, 2024 and 2025 seasons, against +5.32 so far in 2026 (3,576 players). The bias also grows
      with games played (-1.30 for 1-5 games, -5.71 for 6-9, -6.16 for 10 or more), which is what a part-season scale would do. So
      most of the four-point negative bias is probably the target, not the projection; the rerun on finished 2026 ratings, after the
      title game, settles it. Error and coverage carry the same caveat. Only players with a rating to date are scored, so a
      projected player who never got on the field leaves no result and the sample leans toward players who played. Kickers and punters (46% and 44% inside the range) and
      players whose projection was carried forward with no model (44%) are where the range is most wrong.`,
  },

  // ── Upcoming — framework in place, analysis not built yet ────────────────
  "transfer-roi": {
    id: "transfer-roi",
    kind: "research",
    status: "live",
    page: "research-transfer-roi.html",
    eyebrow: "TRANSFER PORTAL",
    title: "What a portal move does to a rating",
    claim: "A player who moves from a Group of Five school to a power-conference one loses about four and a half rating points " +
           "in his first season, against players of his rating who stayed. Moves within a level cost nothing. He gets about " +
           "one and a half back in his second season. Which programs pick transfers well, the data cannot say.",
    question: "What happens to a player's rating when he moves up a level, and who picks transfers well?",

    async load() {
      const d = await _load("transfer_level_change.json");
      if (!d) return { rows: [], meta: {} };
      const NAME = { "G5→P4": "Group of Five to power", "P4→P4": "Power to power", "P4→G5": "Power to Group of Five", "G5→G5": "Group of Five to Group of Five" };
      const rows = [
        ...d.by_move.map(r => ({ ...r, slice: "move", label: NAME[r.move] || r.move })),
        ...d.g5p4_by_group.map(r => ({ ...r, slice: "group", label: `${r.group}, Group of Five to power` })),
        ...d.g5p4_by_year.map(r => ({ ...r, slice: "year", label: `${r.year}, Group of Five to power` })),
        ...d.programs.map(r => ({ slice: "program", label: r.team, team_id: r.team_id, n: r.n, residual: r.shrunk, low: r.low, high: r.high })),
      ];
      return { rows, meta: d };
    },
    headline(rows, meta) {
      const up = (meta.by_move || []).find(m => m.move === "G5→P4");
      return up ? `Moving up a level costs ${_fx(Math.abs(up.residual))} rating points in year one, against players who stayed.` : null;
    },
    stats(rows, meta) {
      const m = Object.fromEntries((meta.by_move || []).map(r => [r.move, r]));
      if (!m["G5→P4"]) return [];
      const p = meta.placebo, progs = meta.programs || [];
      return [
        { value: _fx(m["G5→P4"].residual), label: `Group of Five to power, year one, against matched stayers (${m["G5→P4"].n} players)` },
        { value: _fx(m["G5→G5"].residual), label: `Group of Five to Group of Five, the same comparison (${m["G5→G5"].n})` },
        { value: _fx(meta.gap_g5p4_vs_g5g5), label: `the gap; shuffled destinations give ${_fx(p.gap_mean)} (range ${_fx(p.gap_p05)} to ${_fx(p.gap_p95)})` },
        { value: `${progs.filter(r => r.low > 0).length} / ${progs.filter(r => r.high < 0).length}`, label: `of ${progs.length} programs clearly above / below; chance alone puts about ${Math.round(progs.length / 10)} on each side` },
      ];
    },
    sort: { key: "n", asc: false },
    maxRows: 150,
    filters: [
      { id: "slice", type: "select", value: "move",
        options: [{ value: "move", label: "By move" }, { value: "group", label: "Moving up, by position" }, { value: "year", label: "Moving up, by year" },
                  { value: "program", label: "By destination program" }] },
    ],
    apply: (rows, v) => rows.filter(r => r.slice === v.slice),
    rowClass: r => (r.slice === "program" ? (r.low > 0 ? "row-over" : r.high < 0 ? "row-under" : "") : ""),
    columns: [
      { key: "label", label: "Transfers", fmt: v => _esc(v || "—") },
      { key: "n", label: "Players", num: true, fmt: v => (v == null ? "—" : v.toLocaleString()) },
      { key: "before", label: "Before", num: true, fmt: v => _fx(v) },
      { key: "after", label: "After", num: true, fmt: v => _fx(v) },
      { key: "change", label: "Change", num: true, fmt: v => (v == null ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(1)}`) },
      { key: "residual", label: "Vs stayers", num: true, fmt: (v, r) => (v == null ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(1)}${r.low != null ? ` <small>(${r.low.toFixed(1)} to ${r.high.toFixed(1)})</small>` : ""}`) },
      { key: "y2_residual", label: "Year 2 vs stayers", num: true, fmt: (v, r) => (v == null ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(1)} <small>(${r.n_y2})</small>`) },
      { key: "no_after", label: "No rating after", num: true, fmt: v => (v == null ? "—" : String(v)) },
    ],
    method: `Every transfer from 2021 to 2025 with an earned rating the season before the move (at the old school) and the season
      after (at the new one). Each is compared with players who stayed: the same season, the same level at the start (power or
      Group of Five), the same position group and the same 5-point rating band the year before. "Vs stayers" is the transfer's change
      minus their mean change. Power means the SEC, Big Ten, Big 12, ACC and Notre Dame, plus the Pac-12 through 2023. The placebo
      shuffles the destination level among transfers who started at the same level in the same year, 200 times. A program is scored
      against moves like its own (a player's result minus the mean for his move type), shrunk toward the average, with an 80% range;
      only programs with 12 or more scored moves are listed. Computed by <code>scripts/24_portal_level_change.py</code>.`,
    limitations: `A transfer who never earned a rating again leaves no "after"; the count is in the last column and is not small
      (95 moving up). So the result describes players who got on the field. The ratings already adjust for opponents, so the drop
      on moving up says either that the adjustment does not fully carry a Group of Five player's production to a power schedule, or
      that he plays a smaller part on a deeper roster; this page cannot tell which. Year two is a smaller group (124 moving up), the
      players who stayed a second season. Programs: at most 39 moves each, and the spread of program results is no wider than chance.`,
  },

  "player-development": {
    id: "player-development",
    kind: "research",
    status: "upcoming",
    page: "research-player-development.html",
    eyebrow: "DEVELOPMENT",
    title: "Who develops players",
    claim: "Expected outcome from a player's entry profile against what he actually became — " +
           "aggregated by program, this is development separated from acquisition.",
    question: "Which programs make players better than their recruiting profile predicted?",
    plan: `The cohort development curves built for the projection model already answer this at
      the player level. Aggregating each player's actual-minus-cohort residual by program gives
      a development score that is independent of who they signed. Boise State 2010–2011 is the
      calibration case.`,
    limitations: `Development and opportunity are hard to separate: a player at a weaker program
      may post better numbers because he plays more, not because he improved more. Any honest
      version has to adjust for snap share and opponent quality.`,
  },

  "roster-composition": {
    id: "roster-composition",
    kind: "research",
    status: "upcoming",
    page: "research-roster-composition.html",
    eyebrow: "ROSTER BUILDING",
    title: "Recruit, buy, or develop",
    claim: "Winning rosters get built three ways. This measures which mix actually correlates " +
           "with beating your talent expectation.",
    question: "Does how you build a roster predict whether you beat expectations?",
    plan: `Regress the team-performance residual (already computed) on each roster's acquisition
      mix — share of production from high-school recruits, portal additions, and in-house
      development. Needs <code>roster_composition.py</code>; all three inputs already exist.`,
    limitations: `Acquisition mix is endogenous — programs that cannot recruit turn to the
      portal, so mix partly reflects the constraint rather than a strategy. Correlation here
      will not be causation and the write-up must say so.`,
  },
};

// ── Shared cell formatters ─────────────────────────────────────────────────

function _hitCell(v) {
  if (v == null) return "—";
  const c = v >= 50 ? "var(--positive)" : v <= 20 ? "var(--negative)" : "var(--text)";
  return `<span style="color:${c};font-weight:600">${v.toFixed(1)}%</span>`;
}

// Breakout table cell: the call a projection made (breakout / bounceback /
// steady / decline) as a colour-coded label.
function _callCell(v) {
  // Bounceback is its own call, not a flavour of breakout: the player is
  // returning to a level he already posted before a season cut short, which is a
  // different and better-supported claim than breaking new ground.
  const colors = { breakout: "var(--positive)", bounceback: "var(--positive)",
                   decline: "var(--negative)", steady: "var(--text-muted)" };
  return `<span style="color:${colors[v] || "var(--text)"};font-weight:600;text-transform:capitalize">${_esc(v || "—")}</span>`;
}

// Findings of one kind, in registry order.
function findingsOfKind(kind) {
  return Object.values(FINDINGS).filter(f => f.kind === kind);
}

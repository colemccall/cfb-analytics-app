// methods.js — the registry behind methods.html.
//
// This page publishes how every number on the platform is computed, what is
// wrong with it, and what we could do instead. It exists because the reasoning
// was previously only in the code and in four markdown files, which meant the
// site asserted numbers it never justified.
//
// It is deliberately technical and deliberately long. There is one reader, and
// the point is that a claim here can be checked rather than believed.
//
// Entry contract — a superset of findings.js, so the two can still converge:
//   id           registry key + anchor
//   group        which section it renders under
//   title        heading
//   summary      one paragraph: what this number is
//   inputs       [{ name, source, coverage }] — what goes in, and from where
//   formula      code block, as the code actually computes it (not as intended)
//   reality      optional — what the code does when it differs from the formula
//   why          the reasoning: why this shape and not another
//   evidence     [{ label, value }] measured facts, with numbers
//   limits       what this number cannot support, stated plainly
//   alternatives [{ label, basis, status, note }] — status drives the chip
//   changelog    [{ version, change }] — what moved and when
//   source       where to read more
//
// Everything here is mirrored in the pipeline's docs/: FORMULAS.md,
// ALTERNATIVES.md, HOW_PROJECTIONS_WORK.md, RESEARCH_METHODS.md. When those
// change, change this.
//
// Rating version v4.3 (Aug 2026). What moved:
//   · the OL player rating was withdrawn and replaced by a line-UNIT rating
//   · defence got a solo/assist split, fumble recoveries, and an opportunity
//     denominator; havoc share was built, failed its ablation, and is published
//     without being scored
//   · small-sample rate features are shrunk toward the position mean
//   · recruiting ROI is residualized, so it stops measuring recruiting
//   · the coaching event study exists, because /coaches was never blocked

const METHOD_GROUPS = [
  { id: "ratings",     label: "Player ratings" },
  { id: "foundation",  label: "How much of a rating is signal" },
  { id: "projections", label: "Projections" },
  { id: "team",        label: "Team ratings" },
  { id: "research",    label: "Research findings" },
  { id: "data",        label: "What data exists" },
];

// The chip vocabulary used by `alternatives` here and by `tried` in the CHANGES
// registry now lives in js/ui.js as STATUS_CHIP_LABEL / statusChip(), because two
// registries render it and two copies would drift. One chip system, per
// docs/BUILD_LOG_SPEC.md.

const METHODS = [
  // ── Player ratings ────────────────────────────────────────────────────────
  {
    id: "edge-core",
    group: "ratings",
    title: "The EDGE score, and why anchors are absolute",
    summary: `Every rated position runs the same two stages: a per-game box-score composite
      multiplied by an opponent adjustment, summed across the season and divided by the square
      root of games played; then a fixed piecewise-linear map from that score to a 30–99 rating.
      The anchors are frozen. If nobody reaches the top anchor in a season, nobody gets a 99 —
      which is what makes a 2012 rating comparable to a 2025 one.`,
    inputs: [
      { name: "Per-game box scores", source: "/games/players via data/raw/stats.json", coverage: "2008–2026" },
      { name: "Opponent SP+ (offense and defense split)", source: "/ratings/sp", coverage: "2008–2026" },
      { name: "Games played", source: "derived from game rows", coverage: "2008–2026" },
    ],
    formula: `per game:  stat_composite × opponent_multiplier
season:    Σ(per-game) / √(games_played)          = edge_score
rating:    edge_score → OVR via fixed position anchors (per era bucket)

opponent_multiplier, from the opponent's SP+ on the relevant side, z clipped to ±2:
    z ≥ 0 (hard opponent):  1 + z × 0.35     up to 1.70
    z < 0 (weak opponent):  1 + z × 0.12     down to 0.76`,
    reality: `This page and three pipeline documents described the multiplier as a symmetric
[0.55, 1.45] until August 2026. The code has always been ASYMMETRIC: a hard opponent is worth
up to 1.70x, a weak one costs as little as 0.76x. Beating a top defence is rewarded roughly
three times as hard as beating a bad one is punished — which is the intended behaviour, and
was simply never what the documentation said. Corrected here, in docs/FORMULAS.md and in
docs/RATING_AND_PROJECTION_MODEL.md on 2026-08-13.`,
    why: `Two decisions do most of the work here.

√games rather than ÷games: a player who dominated four games has shown something a full-season
average would erase, but he has not shown as much as someone who did it for twelve. The square
root sits between "total" and "per game" and is the standard way to say that.

Absolute anchors rather than percentiles of the season: percentile scaling guarantees somebody
rates 99 every year regardless of whether anyone deserved it, and destroys cross-era
comparability. This is the single most important structural decision in the ratings and it is
the one most often proposed to be reversed.`,
    evidence: [
      { label: "Era buckets", value: "modern 2018+, transition 2013–17, classic 2008–12" },
      { label: "Classic-era defensive thresholds", value: "75% of modern (no hurries or PBUs before 2015)" },
      { label: "Raw EDGE is not cross-position comparable", value: "QB ≈ 1,600 vs CB ≈ 20 — boards show percentile within position" },
      { label: "External check, added v4.3", value: "drafted players average a peak rating of 82.8 against 62.8 for undrafted — a 20-point gap over 42,453 players" },
    ],
    limits: `Box-score production is the only per-player signal college football publishes, so
      everything a box score cannot see is invisible here: blocking, route running, gap
      discipline, communication. The opponent adjustment is schedule quality, not matchup
      quality — it knows a corner faced Ohio State, not that he was on the field for the
      touchdown.`,
    alternatives: [
      { label: "Pool-relative scaling (percentile of the season)", basis: "Would guarantee a 99 every year",
        status: "rejected", note: "Destroys cross-era comparability. This is the decision the anchor design exists to prevent." },
    ],
    source: "docs/FORMULAS.md §0–1",
  },

  {
    id: "ol",
    group: "ratings",
    title: "Offensive line — the player rating is withdrawn",
    summary: `There is no individual offensive-line data anywhere in the API: no pancakes, no
      sacks allowed per player, no pressures allowed. The rating that used to appear here was
      computed correctly from inputs that did not exist — two of its five terms read keys that
      were never written into the payload it read them from. What actually shipped was a
      recruiting rank plus a constant. It is gone. In its place is a rating of the LINE, from
      five standard metrics that do exist.`,
    inputs: [
      { name: "lineYards, stuffRate, powerSuccess, secondLevelYards", source: "/stats/season/advanced", coverage: "2008–2025, all 2,295 FBS team-seasons" },
      { name: "Sacks allowed per dropback", source: "/stats/season `sacksOpponent`", coverage: "2016–2025" },
    ],
    formula: `WITHDRAWN (v4.3):
  composite_OL = 0.30·N(team_rush_ypa) + 0.25·N(team_sack_rate_inv)
               + 0.30·N(recruit_composite) + 0.10·N(experience) + 0.05·N(award_tier)

REPLACED BY a unit rating, attached to the team-season:
  composite = 0.30·N(line_yards)     + 0.25·N(sack_rate_allowed, inverted)
            + 0.20·N(stuff_rate, inverted) + 0.15·N(power_success)
            + 0.10·N(second_level_yards)
  rating    = interp(composite, [(0,30) (0.15,42) (0.30,52) (0.45,62)
                                 (0.55,70) (0.70,80) (0.85,89) (1.00,95)])

Bounds are per ERA (classic 2008–13, transition 2014–20, modern 2021+).
Missing inputs renormalise the remaining weights — never contribute a zero.`,
    reality: `Why the old one had to go. team_rush_ypa and team_sack_rate are absent from every
OL payload, so:
  N(team_rush_ypa)      = clip((0 − 3)/3)      = 0      → contributed nothing, ever
  N(team_sack_rate_inv) = clip((1 − 0.5)/0.48) = 1.0    → a flat 0.25 for every lineman

live formula = 0.25 + 0.30·N(recruiting) + 0.10·N(experience) + 0.05·N(award)
max attainable = 0.65 → exactly the 88 anchor. The "88 cap" was arithmetic, not policy.`,
    why: `Withdrawing a number is a real cost — a lineman's page now has a blank where his
teammates have a rating — so it needs to be worth it. Three measurements say it was.

The old rating correlated 0.877 with the recruiting composite, when every other position sits
under 9%. Twenty percent of rated linemen landed on exactly 80.0, because the only varying term
saturated. And its rank agreement with EA CFB 27 was NEGATIVE: −0.274, meaning it ordered
linemen slightly worse than random against an independent scouting opinion.

The replacement is not a smaller version of the same claim. It is a different claim, at the
level the data supports: this is how well the line blocked, not which lineman was good.
Allocating it back to individuals by snaps was considered and rejected — that would invent
per-player variance that does not exist and would look exactly like a measurement.

The era bucketing is a fix for a bug this rating shipped with for one run. Pooling all eighteen
seasons produced a median line rating of 52 in 2008 rising to 77 in 2023, which is not
improvement — median line yards jump from 2.885 to 3.095 between 2020 and 2021 and stuff rate
drops from 0.199 to 0.165 in the same step. That is a provider changing a formula, not 130
teams simultaneously learning to block.`,
    evidence: [
      { label: "OL payloads containing team_rush_ypa", value: "0 of 280 (2025)" },
      { label: "Old rating's correlation with recruiting", value: "r = 0.877 — every other position is under 9%" },
      { label: "Rated linemen landing on exactly 80.0", value: "59 of 293 (20%)" },
      { label: "Old rating's agreement with EA CFB 27", value: "−0.274 — negative" },
      { label: "Linemen rated at all, before", value: "280 of 2,952 (9%) — only those who happened to record a tackle" },
      { label: "New: line rating vs linemen drafted", value: "+0.179 Spearman; mean rating 65.2 with none drafted, 70.8 with one, 77.1 with two" },
      { label: "Era drift, before and after bucketing", value: "median 52 (2008) → 77 (2023) pooled; 61–73 with no trend after" },
      { label: "Coverage", value: "2,295 team-seasons, every FBS team 2008–2025" },
    ],
    limits: `This is a team number and must never be read as a player one — that confusion is
      exactly what withdrawing the player rating was meant to end. It also cannot separate the
      line from what happens around it: a sack is a quarterback holding the ball as often as it
      is a lineman losing a rep, and line yards depend on the back. Pass protection is 25% of
      the composite and only exists from 2016. An unplayed season gets no line rating at all,
      because these are measurements of games that have not happened.`,
    alternatives: [
      { label: "Line-unit rating from advanced stats", basis: "lineYards, stuffRate, powerSuccess, secondLevelYards, sack rate allowed",
        status: "shipped", note: "v4.3. Validated against draft outcomes at +0.179, replacing a rating that scored −0.274 against EA." },
      { label: "Draft outcome as external validation", basis: "/draft/picks, 4,010 players matched at 83.7%",
        status: "shipped", note: "v4.3. Not a rating — the only independent check on OL that will ever exist." },
      { label: "EA blocking composite, 2026 only, labelled", basis: "1,278 of 1,534 linemen matched; passBlock vs runBlock correlate 0.53",
        status: "rejected", note: "One season, not backfillable, cannot be backtested by construction. Closed on 2026-10-27 when the EA data was removed from the project (see ea-removed)." },
      { label: "Allocate the unit rating to players by snaps or starts", basis: "unit × share",
        status: "rejected", note: "Invents per-player variance that does not exist." },
      { label: "Keep one OL overall with the team stats joined properly", basis: "team_season_stats.json",
        status: "rejected", note: "It would still be unit quality × recruiting wearing a player's name." },
      { label: "Individual blocking grades", basis: "—",
        status: "blocked", note: "No pancakes, sacks allowed or pressures allowed exist anywhere in the API. Verified by full key scan." },
    ],
    changelog: [
      { version: "v4.3", change: "Player rating withdrawn; line-unit rating shipped; era-bucketed bounds after a 25-point drift was found in the first run." },
      { version: "v4.2", change: "Recalibrated against EA; the collapse was documented but the rating still shipped." },
    ],
    source: "docs/FORMULAS.md §2 · docs/ALTERNATIVES.md §A · utils/line_unit.py",
  },

  {
    id: "defense",
    group: "ratings",
    title: "Defense — giving a tackle a denominator",
    summary: `Every defensive position is a hand-weighted sum of box-score counters, and the
      biggest of them, tackles, is close to the opposite of a quality measure: it is driven by
      snaps played, by how often the opponent runs at you, and by how long your defence is on
      the field. A defence that gets off the field denies its own players the statistic we
      reward them for. v4.3 attacks that from three directions and rejects a fourth.`,
    inputs: [
      { name: "defensiveTOT / SOLO / TFL / SACKS / PD / QB HUR", source: "data/raw/stats.json", coverage: "SOLO from 2013; hurries and PBUs from 2015" },
      { name: "fumblesREC", source: "data/raw/stats.json", coverage: "8,495 nonzero defensive game rows" },
      { name: "Defensive plays faced", source: "/stats/season/advanced `defense.plays`", coverage: "2008–2025" },
      { name: "Unit havoc, front seven vs DB", source: "/stats/season/advanced `defense.havoc`", coverage: "2008–2025" },
    ],
    formula: `tackle credit  = (SOLO × 1.25 + ASSISTED × 0.65) × position_weight     [2013+]
                 = TOT × position_weight                              [pre-2013]

composite      = tackle_credit + sacks·w + TFL·w + hurries·w + PBU·w
                 + INT·w + fumble_recoveries·w
                 all × opportunity_index

opportunity_index = clip(median_plays_per_game / this_defence's, 0.85, 1.20)

CB:  coverage = INT×4.0 + PBU×2.0        LB:  tackling = TOT×0.5 + TFL×2.0
     instinct = shrunk_rate(INT+PBU, TOT)     instinct = shrunk_rate(INT+PBU+TFL, TOT)

shrunk_rate(events, tackles) = (events + 12·position_prior) / (tackles + 12)`,
    why: `**Solo versus assisted.** A solo tackle is a play the defender made; an assist is a
play he was near. The multipliers are calibrated to be near-neutral in aggregate — solo tackles
are 56.4% of all recorded tackles, so 0.564 × 1.25 + 0.436 × 0.65 = 0.988 and the average
defender's credit does not move, only the mix. The split cannot be applied before 2013 because
defensiveSOLO does not exist there; the code asks the data rather than hardcoding a year, so a
season that stops publishing it degrades to plain totals instead of silently reading every
tackle as an assist.

**Fumble recoveries, and a trap.** A recovery is a takeaway and was simply not counted. But
\`fumblesFUM\` is NOT the forced fumble it looks like — on a defensive row it is a fumble the
player COMMITTED. Only 974 defensive game rows carry one, 84% of them in a game where the player
also had a return, an interception or a recovery, and 455 of the 974 also carry \`fumblesLOST\`.
Crediting it would have paid a corner for coughing up an interception return. Forced fumbles are
not published per player anywhere.

**The opportunity denominator.** Counting stats accrued against fewer plays represent more per
snap. It is deliberately a gentle clipped correction rather than a straight rate: dividing
outright would make snaps-faced the dominant term, and plays faced is not purely a defensive
virtue — a fast-tempo offence puts its own defence back on the field.

**Small-sample shrinkage.** \`instinct = (INT + PBU) / max(TOT, 1)\` gave a player with one
tackle and one breakup a perfect 1.0. Thirty percent of rated defenders have five or fewer
tackles, so this was not an edge case: 5,848 player-seasons posted a ratio of 1.0 or better
against a normalisation ceiling of 0.3, which means the feature was a constant for most of the
pool rather than a measurement.`,
    evidence: [
      { label: "Correlation of tackles with final OVR", value: "0.70–0.82 at every position before v4.3" },
      { label: "Solo split, aggregate neutrality", value: "0.564 × 1.25 + 0.436 × 0.65 = 0.988" },
      { label: "Solo coverage", value: "80.6% of tackle rows from 2013; zero before it. 8,359 of 8,590 games have some players with solos and some without, so a zero means 'all assisted', not 'not recorded'." },
      { label: "fumblesFUM is not forced fumbles", value: "974 rows, 84% in games where the player also had a return/INT/recovery, 455 also carrying fumblesLOST" },
      { label: "Shrinkage, CB instinct before → after", value: "p90 2.000 → 0.315, p99 5.000 → 0.546, max 11.0 → 1.01" },
      { label: "Players who had a 'perfect' ratio", value: "5,848 player-seasons at 1.0 or above, against a ceiling of 0.3" },
      { label: "Opportunity index: real vs placebo", value: "+0.0085 mean Spearman gain vs EA; the same values shuffled across teams score −0.0025 — below doing nothing" },
      { label: "Net effect on EA agreement, 2025", value: "EDGE 0.570→0.582, DL 0.477→0.485, LB 0.638→0.640, CB 0.565→0.571, DB 0.590→0.613, S 0.722→0.720" },
    ],
    limits: `Even with a denominator, a tackle count is still mostly opportunity, and none of
      this reaches the things that would actually settle it. Missed tackles are not published
      anywhere. Per-play tackle attribution does not exist — /plays/stats defines a Tackle type
      and returns zero records of it across 2014, 2019 and 2024. Coverage snaps and targets
      allowed do not exist; Target is attributed to the receiver and only on incompletions. The
      corner rating is therefore bounded no matter what we do, and coverage denial is a team
      proxy standing in for an individual measurement.`,
    alternatives: [
      { label: "Split solo from assisted tackles", basis: "defensiveSOLO, on disk, 2013+",
        status: "shipped", note: "v4.3. Calibrated to be aggregate-neutral so it re-weights rather than inflates." },
      { label: "Credit fumble recoveries", basis: "fumblesREC",
        status: "shipped", note: "v4.3. fumblesFUM deliberately excluded — it is a fumble the defender committed." },
      { label: "Opportunity denominator (defensive plays faced)", basis: "/stats/season/advanced defense.plays, 2008+",
        status: "shipped", note: "v4.3. Passes the placebo test: shuffled values score below not doing it at all." },
      { label: "Shrink small-sample rate features", basis: "12 pseudo-tackles at the position's pooled rate",
        status: "shipped", note: "v4.3. Bounds re-derived afterwards; the old ones had stopped discriminating." },
      { label: "Havoc share — player disruption ÷ unit havoc", basis: "havoc.frontSeven / havoc.db",
        status: "rejected", note: "Built, measured, and rejected on its own evidence. Replacing each unit's havoc with one shared constant scored BETTER (+0.0019) than the real denominator (+0.0011), which means the credit was re-weighting tackles for loss and passes defensed — stats the composite already counts — not measuring share of a unit. It is computed and published as a descriptive field, and scored at zero." },
      { label: "Leverage-weight sacks, INTs and PBUs by game situation", basis: "/plays/stats carries down, distance, field position and score per event",
        status: "experiment", note: "Needs a ~2,450-call harvest. Earn it first." },
      { label: "Per-snap rates", basis: "snap_pct — zero before 2013, ~2,500 players/yr after",
        status: "experiment", note: "The next phase. Needs an explicit 'unknown' branch, never a zero." },
      { label: "Missed tackles, coverage snaps, targets allowed", basis: "—",
        status: "blocked", note: "None exist. Verified across three eras." },
    ],
    changelog: [
      { version: "v4.3", change: "Solo/assist split, fumble recoveries, opportunity denominator, rate shrinkage. Havoc share built and rejected." },
      { version: "v4.2", change: "Coverage denial measured against the offence actually faced; secondary archetypes." },
    ],
    source: "docs/FORMULAS.md §3 · docs/ALTERNATIVES.md §B",
  },

  {
    id: "secondary",
    group: "ratings",
    title: "The secondary — the overall is the three archetypes",
    summary: `A defensive back's rating is literally the three sub-scores printed beside it,
      weighted by position. That costs a little accuracy against EA and buys a number that
      explains itself. Coverage denial is credited additively, because the multiplicative
      context modifier that preceded it could not survive the suppression it was correcting.`,
    inputs: [
      { name: "INT, PBU, defensive TD, fumble recoveries", source: "box scores", coverage: "PBU from 2015" },
      { name: "Team pass-denial credit", source: "derived: shortfall vs each offence's own season rate", coverage: "2008–2025" },
      { name: "Playing-time rank within the secondary", source: "derived from tackle volume", coverage: "2008–2025" },
    ],
    formula: `ball_hawk   = INT×12.0 + PBU×3.5 + defTD×8.0 + fumble_rec×6.0
run_support = tackle_credit(0.6) + TFL×4.0 + sacks×6.0 + hurries×1.5
coverage    = playing-time share × team pass-denial credit   (no box-score input)

CB 0.40 coverage / 0.40 ball hawk / 0.20 run support
S  0.20 / 0.30 / 0.50          DB 0.33 / 0.33 / 0.33

ARCHETYPE_SCALE = { ball_hawk 13.4, coverage 8.5, run_support 14.8 }`,
    why: `A shutdown corner's counting stats are low BECAUSE he covers — quarterbacks throw
elsewhere. The context modifier that preceded this knew which defences were good but multiplied,
and 1.1 × a suppressed composite is still suppressed. Credit has to be additive to survive the
suppression it is correcting.

Making the overall equal the three archetypes costs about 0.005 Spearman against EA versus a
flat composite. That was bought deliberately: the number on the card equals the bars beneath it,
so a lockdown corner is not read as a failed ball hawk.

ARCHETYPE_SCALE puts the three on one 0–10 axis and must be re-measured whenever their inputs
change. It was re-measured for v4.3 after fumble recoveries entered ball hawk: 12.9 → 13.4.
Stale constants once left coverage capped at 7.1 while run support reached 20, so coverage could
not win a comparison it was designed to be able to win.`,
    evidence: [
      { label: "Cost of the archetype split vs a flat composite", value: "Spearman vs EA 0.660 → 0.655 (2025); accepted deliberately" },
      { label: "Coverage credit, tuned", value: "none 0.6386 → ×4 peak 0.6576; placebo crediting random defences 0.6293 — below crediting nobody" },
      { label: "Denial measured against the offence faced", value: "2025 .6507→.6588, 2024 .5357→.5421, 2023 .2756→.2818" },
      { label: "ARCHETYPE_SCALE re-measured for v4.3", value: "ball hawk 12.9 → 13.4 after fumble recoveries; run support unmoved at 14.8, confirming the tackle changes were aggregate-neutral" },
      { label: "Generic 'DB' in the source data", value: "1,397 of 2,889 secondary players (48%) — upstream, not our parsing" },
    ],
    limits: `Coverage is the one archetype with no box-score input at all — it is playing time
      multiplied by a team-level denial signal, which means two corners on the same defence with
      the same playing time get the same coverage score. There is no defender-side coverage data
      to do better with. And 48% of the secondary is labelled only "DB" by the source, so nearly
      half of these players get the even-thirds weighting rather than the one their actual job
      deserves.`,
    alternatives: [
      { label: "Group CB/S/DB behind one filter, keep three badges", basis: "UI only",
        status: "shipped", note: "v4.3. CONFIG.POSITIONS omitted DB entirely, so 1,397 players were invisible to every position filter — a live bug, not a grouping preference." },
      { label: "Resolve generic DB → CB/S using EA position", basis: "matched players only",
        status: "rejected", note: "Exact where it applied, but 2026 only. Closed on 2026-10-27 when the EA data was removed (see ea-removed)." },
      { label: "Infer CB vs S from box-score behaviour", basis: "high INT+PBU, low tackles ⇒ corner",
        status: "rejected", note: "Circular — it assigns the archetype using the statistics the archetype then judges." },
    ],
    source: "docs/FORMULAS.md §3",
  },

  {
    id: "specialists",
    group: "ratings",
    title: "Kickers and punters",
    summary: `Specialists occupy a narrow band by design — their impact range is genuinely
      smaller than a skill player's. v4.2 pulled them down hard after a punter outranked the
      receivers on his own team page. v4.3 finally fixed the gate that had been crying wolf
      about it ever since.`,
    formula: `K   0.50 fg_pct + 0.25 fg_long + 0.15 xp_pct + 0.10 volume
P   0.55 avg_yards + 0.30 inside_20_pct + 0.15 volume     → ceiling 90`,
    why: `The distribution gate for K and P was inherited from the pre-v4.2 distribution it was
supposed to judge — mean 55–70, p90 65–79. v4.2 deliberately pulled specialists down, so the gate
warned on every single run, which is the same as not having a gate at all.

It was deliberately NOT fixed in the same change that shipped the ratings it judges; that is how
goalposts move. v4.3 is that separate change. The new bounds are derived from the stated design —
a specialist's band is narrower than a skill player's and the ceiling is ~88–90 — and the old
failure still fails: 24% of punters at 85+ puts p90 near 88, well outside the new ceiling of 82.`,
    evidence: [
      { label: "Before v4.2", value: "17 kickers and 38 punters at 85+, against EA's 5 and 1" },
      { label: "After", value: "4 and 2" },
      { label: "Old gate", value: "mean 55–70, p90 65–79, p99 70–79 — warned on every run" },
      { label: "New gate", value: "mean 46–64, p90 70–82, p99 78–90. 2025 K: mean 51.1, p90 74.6, p99 85.2 — passes" },
    ],
    limits: `Field goal percentage is heavily confounded by attempt distance and by which kicks
      a coach chooses to attempt, and we have neither. A kicker on a bad team attempts longer
      field goals and rates worse for it.`,
    alternatives: [
      { label: "Re-derive the K/P distribution bounds from the intended design", basis: "nothing new",
        status: "shipped", note: "v4.3, as its own change rather than alongside the ratings they judge." },
      { label: "Weight field goals by attempt distance", basis: "/plays or per-kick data",
        status: "experiment", note: "The real fix for the biggest confound. Needs a play-level harvest." },
    ],
    source: "docs/FORMULAS.md §5",
  },

  {
    id: "rating-basis",
    group: "ratings",
    title: "What a rating is built from, and why a backup's 54 is not a starter's 54",
    summary: `Two thirds of any roster has no production worth measuring. For those players
      the rating is not a measurement at all — it is the position average shifted by recruiting
      stars, a six-valued step function. That has always been true and always been documented;
      what was missing is that the site published both kinds of number identically, so a reader
      could not tell which one he was looking at.`,
    inputs: [
      { name: "The playing-time tier", source: "PLAYTIME_TIERS, script 07", coverage: "every rated player-season" },
      { name: "Which code path produced the value", source: "tracked as it is produced, not inferred afterwards", coverage: "every rated player-season" },
    ],
    formula: `production   the formula ran on real production          70,718 rows
blended      formula and recruiting mixed (role 75/25,      4,456 rows
             reserve 40/60, or the backup efficiency blend)
recruiting   the number IS position_avg + stars_delta      29,427 rows
withheld     OL — no individual data exists at all         47,958 rows`,
    reality: `The counts above are v4.5's. v4.20's low-game rule blends one or two games with the recruiting prior and labels the row
blended, where before it was tiered bench and labelled recruiting. Over 2008-2025 the export now holds 70,719 production, 23,479
blended (22.4% of 104,601 rated), 10,403 recruiting (9.9%) and 45,056 withheld rows. Since 2016, a recruiting-based row is one with
no game (97.7-100% of them); the contract test checks that, and the non-production share, instead of a 5% floor on recruiting alone
that the rule took 2025 under (4.7%).`,
    why: `This is the same category error as the offensive-line rating, differing only in
degree. There the number was 77% recruiting and was withdrawn; here it is 100% recruiting for
the bench tier and the honest fix is smaller, because the number is not *wrong* — a 3-star
backup probably is around the position average minus fifteen. It is just not the same claim as
"this linebacker made 94 tackles and graded out at 78".

Derived from the tier that already existed rather than newly computed, so it adds a name for
something the pipeline already knew and could not say. The chip appears only on the rows that
need it: \`production\` is the default a reader assumes, and a chip on all 12,000 of them would
be noise — the same rule the projection badge follows.`,
    evidence: [
      { label: "Rows that are pure recruiting", value: "29,427 of 105,174 rated (28%) — and 47,958 more are withheld outright" },
      { label: "By position, share recruiting-based", value: "TE 38%, WR 30%, K 44%, QB 26%, LB 23%, DB 22%, CB 22%" },
      { label: "Cost", value: "none — no OVR moved. This is a labelling change and the ratings diff was checked to confirm it." },
    ],
    limits: `A label is not a correction. A recruiting-based rating is still published, still
      ranks in leaderboards, and still feeds team ratings — the chip only stops it being read
      as something it is not. Whether those rows should be capped, hidden from boards, or
      published as a separate "Talent" number beside "Production" is a design decision with its
      own arguments, and deliberately not made here: burying a ranking change inside a
      labelling change is how one gets shipped without being argued.`,
    alternatives: [
      { label: "Publish Production and Talent as two separate numbers", basis: "the same tier data",
        status: "experiment", note: "The model doc's Option 3, and the natural end point. Worth the UI cost only once the two signals are shown to be distinct." },
      { label: "Cap or hide recruiting-based ratings on leaderboards", basis: "nothing new",
        status: "experiment", note: "A ranking change, not a labelling one. Separate argument, separate pass." },
    ],
    changelog: [
      { version: "v4.5", change: "Added to every rating row, exported, chipped in the UI, and asserted by four tests in the contract suite." },
      { version: "v4.49", change: "Counts restated after v4.20's low-game rule (reality). The contract test's 5% recruiting floor, failing since v4.20 with nothing broken, became checks on the non-production share and on what each label is built from." },
    ],
    source: "docs/FORMULAS.md §4",
  },

  {
    id: "db-tiers",
    group: "ratings",
    title: "Every defensive back was a starter, because of a missing table entry",
    summary: `The playing-time tier table had no entry for DB. The lookup returned nothing,
      the code read that as "no thresholds, treat as a starter", and all 23,353 DB
      player-seasons in the archive were rated on the full production formula with no
      recruiting anchor — however little any of them played.`,
    inputs: [
      { name: "PLAYTIME_TIERS", source: "script 07", coverage: "12 of the 13 rated positions until v4.5" },
      { name: "EA CFB 27, as the external check (data removed 2026-10-27)", source: "was data/raw/ea_ratings.json", coverage: "592 matched DBs" },
    ],
    formula: `before   PLAYTIME_TIERS["DB"] -> None -> "starter", for everyone
after    starter >= 15 tackles, role >= 7, reserve >= 1, else bench

thresholds sit between CB (10/5/1) and S (20/10/2) because DB is the API's
own generic label for both, and its tackle distribution sits between them:
2025 p50 14 against CB 13 and S 14; p75 35 against 28 and 41`,
    why: `The tell was visible in the distribution all along and nobody had looked for it: the
2025 DB tier split was 919 starters and nothing else, against CB's 245 starters, 70 role, 123
reserve. DB also carried the highest mean rating of any defensive position (65.7 against CB's
62.6 and S's 62.9), which is not what one expects from the group the API labels generically —
it is what one expects when a third of a position is being rated as though it started.`,
    evidence: [
      { label: "Ratings moved", value: "7,138 of 11,676 DB rows (61%), mean −5.19" },
      { label: "Agreement with EA CFB 27", value: "0.6132 → 0.6497, the largest single-position gain in any recent pass" },
      { label: "Mean DB rating, 2025", value: "65.7 → 63.9, now between CB 62.6 and S 62.9 instead of above both" },
      { label: "Pooled agreement across all positions", value: "0.6137 → 0.6185" },
      { label: "Where it came from", value: "a lookup table, not a formula change or any tuning" },
    ],
    limits: `This corrects who is rated on production, not how well the production is measured.
      DB reliability is 0.723 on the published number — still among the lowest on the board —
      and the archetype weighting it inherits is an even-thirds split chosen because the group
      is genuinely mixed, not because that split was measured to be right.`,
    alternatives: [
      { label: "Resolve DB into CB or S per player, using EA's position", basis: "ea_ratings.json, 2026 only (removed 2026-10-27)",
        status: "rejected", note: "Exact where it applied, but one season only. Closed when the EA data was removed (see ea-removed)." },
      { label: "Infer CB or S from box-score behaviour", basis: "on disk",
        status: "rejected", note: "Circular — it would assign the archetype using the same statistics the archetype then judges." },
    ],
    changelog: [
      { version: "v4.5", change: "DB added to PLAYTIME_TIERS; test_every_rated_position_has_tiers stops the next position group inheriting the same hole." },
    ],
    source: "docs/FORMULAS.md §4",
  },

  // ── How much of a rating is signal ────────────────────────────────────────
  {
    id: "system-spec",
    group: "foundation",
    title: "The ratings spec: what the system is, who set each part, what has been measured, and what is still wrong",
    summary: `One entry for the whole system. Every number on the site is built from box scores and scores only: no SP+, poll, betting line or video-game rating goes into any of them. The score-to-rating map is fixed, so a 2012 number and a 2025 number mean the same thing. A rating carries what it is built from (production, blended, recruiting, withheld), a projected number says it is projected, and the three settings the data did not choose are labelled as the owner's. The long version, with the generated constants table and the validator commands, is the pipeline's docs/RATINGS_SPEC.md; this entry and that file change together.`,
    inputs: [
      { name: "Games and box scores", source: "the CollegeFootballData API through a response cache into data/raw (scripts 01 to 05, 09, 01b)", coverage: "2008 to 2026; individual defensive statistics from 2016" },
      { name: "Recruiting grades", source: "data/raw, the 247 composite by way of the API", coverage: "used only where production is thin (the basis says so) and in the roster reading" },
      { name: "The owner's settings", source: "OPP_FCS_MULT 0.85, the quarterback composite's weights, the headline's 1/6, 1/6, 2/3", coverage: "labelled \"owner\" in the spec's constants table" },
      { name: "References, never inputs", source: "SP+ (a column beside the team rating), the committee's seed and the closing spread (baselines in the marker test)", coverage: "2024 and 2025 for the marker test" },
    ],
    formula: `player   EDGE = sum over games of (position composite x opponent multiplier) / sqrt(games)
         rating = EDGE_OVR_ANCHORS[position](EDGE)                     30-99, frozen, absolute
         basis  = production | blended (role, reserve, one game, or two in a finished season) | recruiting (bench) | withheld (OL)
in play  rating = a + b x anchored( EDGE_raw x sqrt(12 / his games) )   (a, b) per family and games played
team     headline = 1/6 roster + 1/6 stats (schedule-adjusted) + 2/3 results
         power    = 0.98 x (rating - mean) + results part;  rating part = 0 while a season is being played
weekly   week N = 06 -> 07 -> 10 rerun on regular-season games through N, in a private copy, offline
project  Engine D: career curve + cohort + (offense) opportunity; gated on beating carry-forward and 80% coverage`,
    reality: `**What the spec found when it was written (v4.25.1).** Writing the marker test turned up two defects in the 2024 and 2025 replays. First, a finished season's postseason was visible to every week. Postseason games are numbered weeks 1 to 5 again; the builder blanked later weeks by number and kept them, and script 10 solves the results reading from every scored game it is given. Second, four 2025 lower-division games stored as regular-season week 1 and dated in December made every 2025 snapshot look like a played season, so 2025's replayed power had its rating part on and no part-season shrink. Both are fixed and the replays rebuilt; the numbers are in the evidence below and in the weekly-progression entry.
      The Methods entry for projections still quotes MAE 8.22 against 9.10; trajectory.json now reports 8.11 against 9.02 (offense) and 8.49 against 9.63 (defense). That entry is listed in the spec's outstanding issues, not fixed here.`,
    why: `The owner asked for one place that says what these ratings are and why, written from the evidence rather than from memory: the principles, the parts and their constants, who set each one, what has been measured, what failed, and what is still open. A spec typed by hand drifts from the code (the registry once said a weight was 1.0 while the code had 1.5), so the constants table in it is generated from the code and a test fails when they differ. 2024 and 2025 are the two seasons that look most like football now, so the spec tests the system against them with only what was known when the playoff field was picked.`,
    evidence: [
      { label: "Player ratings, 2025", value: "11,321 rated; at 85+ and 90+: QB 40 / 6, RB 24 / 7, WR 80 / 11, TE 17 / 3, EDGE 33 / 15, DL 42 / 11, LB 58 / 15, CB 19 / 6, S 30 / 8, DB 67 / 22" },
      { label: "Share of the measurable year-to-year signal the shipped rating captures (2016 to 2025)", value: "QB 0.607, RB 0.635, WR 0.611, TE 0.665, EDGE 0.763, DL 0.703, LB 0.660, CB 0.712, S 0.597, DB 0.728" },
      { label: "Drafted share by rating band, highest first", value: "64.1%, 30.0%, 12.6%, 4.8%, 3.3%, 1.8%: monotone; the line-unit rating against draft outcomes, Spearman +0.174" },
      { label: "Projections against carrying last season forward (held out on 2023 and 2024)", value: "offense MAE 8.11 against 9.02, 80% intervals cover 78.6% (n 2,124); defense 8.49 against 9.63, 77.0% (n 4,259)" },
      { label: "What each team reading predicts about next season's points strength", value: "roster 0.623, stats 0.686, results 0.731, the shipped headline 0.724; on a season in progress roster and stats add 0.000 beyond the points so far plus last season" },
      { label: "The postseason in the opponent solve (next-season winner accuracy at postseason weight 0 / 0.5 / 1 / 2, seven season pairs 2016-2025)", value: "0.669 / 0.670 / 0.671 / 0.674; margin MAE 14.17 / 14.14 / 14.13 / 14.14: a small, steady gain, half a point from none to double; it stays at 1.0 unless the owner decides otherwise" },
      { label: "How much the postseason moves a finished season's points strength, 2024 / 2025", value: "mean 0.98 / 0.76 points a game; 37 / 22 teams move five or more places; Ohio State was 6th on its 2024 regular season and 1st once its four playoff wins count (+5.16); Indiana 1st either way in 2025" },
      { label: "Pre-playoff markers: the committee's 12 in each reading's top 12 on the week-15 snapshot, 2024 / 2025", value: "headline 8 / 8, power 8 / 8, results 7 / 8, stats 7 / 8, roster 4 / 8; the record 11 / 11 (its top 12 holds 15 and 16 teams, ties included); last season 6 / 7; a random 12 holds 1.1" },
      { label: "Pre-playoff markers: the 22 playoff games, did the higher-rated team win", value: "headline 17 (P = 0.013 against ratings dealt to the wrong teams), results 16, power 15, stats 15, roster 13; last season's rating 17, the closing spread 16, the committee's seed 9, the record 7 of 18. On the leaky replays the headline had 21 and results 21; power, which never read the postseason, had 15 both times" },
      { label: "Pre-playoff markers: bowls and margins", value: "stats 43 of 70 and the closing spread 43; headline 39, power 38, results 38 of 69, roster 28 of 68. Our power margin on neutral sites: RMSE 15.7 (playoff, n 14) and 14.2 (bowls, n 68) against the spread's 14.6 and 12.7" },
    ],
    limits: `**The spec describes; it is not a proof.** Each claim in it is copied from a validator's output or a Build Log entry, and is only as good as that validator. The marker test is two seasons (24 selected teams, 22 playoff games), so its intervals are wide and a two-game difference between readings means nothing.
      **The constants table is guarded, the prose is not.** A test fails when a constant changes without the table, but nothing checks that a sentence still describes the code; the projection entry's stale accuracy is an example.
      **The owner's three settings were not chosen by the data** and the spec does not claim they were: the FCS weight (the data say 0.88 raw, 0.95 FBS-adjusted), the quarterback weights, and the headline's weights.`,
    alternatives: [
      { label: "A hand-written explanation page", basis: "info.html, until v4.5.1", status: "rejected", note: "It had drifted from the code in at least six places; the GUIDE now restates no formula, and this entry's constants come from the code." },
      { label: "Make the marker test a gate now", basis: "it is the closest thing to an outside check of the team readings", status: "blocked", note: "The owner's decision (question 3 in the spec). It would be added in a release of its own, never the one it first judges." },
    ],
    changelog: [
      { version: "v4.25.1", change: "Added: this entry, docs/RATINGS_SPEC.md, the generated constants table (scripts/spec_constants.py, tests/test_ratings_spec.py) and the pre-playoff marker test." },
    ],
    source: "cfb-analytics-pipeline/docs/RATINGS_SPEC.md · docs/PLAYOFF_MARKERS_2024_2025.md · scripts/spec_constants.py · scripts/validate_playoff_markers.py",
  },
  {
    id: "reliability",
    group: "foundation",
    title: "How much of a rating is signal, and how much is one season of luck",
    summary: `Everything downstream of a rating is bounded by a number that had never been
      measured here: how well a rating agrees with itself. Build each player's season twice —
      from his odd-numbered weeks and his even-numbered weeks — and correlate the halves. A
      corner's two halves agree at 0.42. Not with EA, not with the draft; with himself.`,
    inputs: [
      { name: "Per-game box scores, split by week parity", source: "data/raw/stats.json", coverage: "2016–2025, 37,226 player-seasons" },
      { name: "The same per-game weights the EDGE score uses", source: "scripts/06_compute_edge_scores.py", coverage: "all rated positions" },
      { name: "Script 07's own mapping, for the published-number figure", source: "imported, not reimplemented", coverage: "anchors, games confidence, tier blend" },
    ],
    formula: `half A = mean composite over odd weeks      half B = mean composite over even weeks
r_half  = spearman(A, B)
reliability   = 2·r_half / (1 + r_half)        (Spearman-Brown, corrects to full length)
noise ceiling = √reliability                   (the highest correlation this measurement
                                                could have with ANY perfect truth)

TWO quantities, and they answer different questions (v4.5):
  composite   can a player at this position be measured at all
  ovr         how repeatable is the number printed on the card — the same halves
              carried through the anchors, the games-confidence damping and the
              playing-time tier blend`,
    reality: `Reliability is REPEATABILITY, not truth. Blending a production number toward a
recruiting grade — a constant that does not vary between halves — makes it more repeatable
without making it more true. A rating that is 100% recruiting has reliability 1.0 and no
information about the season it claims to describe. That is why bench-tier rows, whose OVR is
a constant by construction, are excluded from the OVR figure rather than allowed to inflate
it, and why the tier mix is published beside it.`,
    why: `A projection cannot track next season better than the rating tracks its own other
half, and a formula whose inputs disagree with themselves cannot be repaired by re-weighting
them. Three separate v4.3 and v4.4 experiments discovered this the expensive way — havoc
share, a per-game opportunity denominator, and a fitted defensive model all failed, and all
three failed for the same reason nobody had measured.

The number also separates two things that look identical on a player card. A low reliability
means either the player genuinely varies week to week — real, and the rating should be humble
about him — or the inputs are too thin to measure anyone at that position. Both say widen the
interval rather than add machinery, but only the second is a defect we could ever fix, and
fixing it needs a new measurement rather than a new formula.`,
    evidence: [
      { label: "QB", value: "composite 0.876 → OVR 0.919 · ceiling 0.959 (n=1,697)" },
      { label: "RB", value: "composite 0.883 → OVR 0.931 · ceiling 0.965 (n=4,056)" },
      { label: "WR", value: "composite 0.840 → OVR 0.908 · ceiling 0.953 (n=5,883)" },
      { label: "LB", value: "composite 0.786 → OVR 0.853 · ceiling 0.923 (n=6,410)" },
      { label: "TE", value: "composite 0.750 → OVR 0.827 · ceiling 0.910 (n=1,594)" },
      { label: "S", value: "composite 0.684 → OVR 0.810 · ceiling 0.900 (n=2,590)" },
      { label: "EDGE", value: "composite 0.648 → OVR 0.709 · ceiling 0.842 (n=1,981)" },
      { label: "DL", value: "composite 0.627 → OVR 0.700 · ceiling 0.837 (n=6,187)" },
      { label: "DB", value: "composite 0.609 → OVR 0.723 · ceiling 0.851 (n=4,755)" },
      { label: "CB", value: "composite 0.591 → OVR 0.700 · ceiling 0.837 (n=2,073)" },
      { label: "The gap is largest where the measurement is worst", value: "S +0.126, DB +0.115, CB +0.108 against QB +0.044 and RB +0.048 — the tiers and the recruiting blend do most of their work exactly where production is least measurable" },
      { label: "What the ceiling explains", value: "our CB agreement with EA is 0.571 against a composite ceiling of 0.769; DL is 0.485 against 0.792" },
      { label: "Gate", value: "ovr_reliability ≥ composite reliability at every position — if the blend ever reduced repeatability it would mean the shrinkage is not doing what the model doc claims" },
    ],
    limits: `Two halves of one season are not two independent samples of the same player — an
      injury, a coordinator change or a quarterback change lands in one half and not the other.
      That makes the number conservative rather than inflated.

      Neither figure is an error bar for an individual. They are position-level statements
      about how much a rating repeats, and a specific player can be measured far better or
      worse than his position's average.

      **Use the right one.** The composite figure answers "can this position be measured";
      the OVR figure answers "how steady is what we publish". v4.4 used the composite figure
      for a conclusion about the published number and overstated it — see the headroom entry.`,
    changelog: [
      { version: "v4.4", change: "Measured for the first time; scripts/validate_reliability.py, exported to data/reliability.json" },
      { version: "v4.5", change: "Both quantities measured, not just the composite. The gap between them is the shrinkage, and it is largest at CB, DB and S — the positions v4.4 drew its conclusions about." },
    ],
    source: "docs/ARCHITECTURE_REVIEW_2026-08.md §1",
  },

  {
    id: "headroom",
    group: "foundation",
    title: "Where the remaining accuracy actually is",
    summary: `Put each position's year-over-year persistence beside its own noise ceiling and
      the queue inverts: corners and edge rushers already extract about 70% of the signal their
      measurement allows, quarterbacks and receivers about 60%. The position assumed broken is
      nearer its limit than the position assumed solved — though by less than this entry
      claimed in v4.4, for a reason worth reading.`,
    inputs: [
      { name: "Year-over-year rank persistence of the shipped OVR", source: "data/computed/ratings.json", coverage: "2008–2025, 54,199 season pairs" },
      { name: "OVR noise ceiling per position", source: "scripts/validate_reliability.py", coverage: "2016–2025" },
    ],
    formula: `share of ceiling reached = spearman(OVR_t, OVR_t+1) / ovr_reliability(position)`,
    reality: `v4.4 divided by the COMPOSITE's reliability instead — a ceiling measured on the
unshrunk production number, applied to a persistence measured on the published one. Because the
tiers and the recruiting blend shrink hardest exactly where production is least measurable, that
overstated how close the defensive backs were to their limit and understated everyone else. It
is the same mistake in reverse that the interval work then made: a bound on one quantity is not
a bound on a different one, however closely related they sound.

Corrected below. The ordering survived the correction; the size of the gap did not.`,
    why: `A position near 1.0 is already measured as well as this data allows: its remaining
unpredictability is measurement noise, not player change, and no feature will recover it. A
position well below 1.0 is genuinely changing year to year in ways the model has not learned,
which is what modelling is for.

This is why the defensive rating is not the next phase despite being the weakest number on
the site, and why per-snap efficiency for quarterbacks and receivers is.`,
    evidence: [
      { label: "EDGE", value: "persistence 0.516 of a 0.709 ceiling — 73% extracted (v4.4 said 80%)" },
      { label: "DB", value: "0.515 of 0.723 — 71% (v4.4 said 88%)" },
      { label: "CB", value: "0.491 of 0.700 — 70% (v4.4 said 83%)" },
      { label: "DL", value: "0.473 of 0.700 — 68%" },
      { label: "TE", value: "0.548 of 0.827 — 66%" },
      { label: "LB", value: "0.550 of 0.853 — 64%" },
      { label: "RB", value: "0.587 of 0.931 — 63%" },
      { label: "WR", value: "0.551 of 0.908 — 61%" },
      { label: "QB", value: "0.555 of 0.919 — 60%" },
      { label: "S", value: "0.473 of 0.810 — 58%, the largest headroom on the platform" },
    ],
    limits: `Persistence is not accuracy. A position could be perfectly measured and genuinely
      volatile, and would look identical to one that is badly measured and stable. The ratio
      says where modelling can still win, not how good any individual number is.

      The spread across positions is now 58–73%, not 63–88%. That is a much weaker claim than
      v4.4 made, and it should be read as "defence is somewhat nearer its ceiling" rather than
      "defence is nearly done".`,
    alternatives: [
      { label: "Explain the position spread by observation count instead", basis: "events per game, computed per player-season",
        status: "rejected", note: "Tested in v4.5. Reliability against event-count decile is U-shaped, not increasing — the least-observed decile is the MOST repeatable, because a player with 1.4 events a game reliably produces nothing. Across positions the correlation is only +0.44, and TE has the fewest events of any position (2.0/game) with the fourth-highest reliability. Observation count does not explain the spread; it is a property of what each position's stats measure." },
    ],
    source: "docs/ARCHITECTURE_REVIEW_2026-08.md §1",
  },

  {
    id: "denominator-pergame",
    group: "foundation",
    title: "A per-game denominator for defence — built, measured, rejected",
    summary: `A tackle count is mostly opportunity, and the opportunity index we ship is one
      clipped number per team-season. Per-game defensive play counts exist for all 35,422
      team-games back to 2008, and 78% of the variance in plays faced is invisible to a
      season-level index. The finer measurement turned out to be worse than the coarser one.`,
    inputs: [
      { name: "Defensive plays faced, per team-game", source: "data/raw/team_advanced_games.json", coverage: "2008–2025, 35,422 team-games, complete" },
      { name: "Per-game defensive box scores", source: "data/raw/stats.json", coverage: "2024–2025 for this test" },
      { name: "EA CFB 27, as the external reference (data removed 2026-10-27)", source: "was data/raw/ea_ratings.json", coverage: "one season" },
    ],
    formula: `shipped   idx_season × Σ c_g / √G      one index per team-season
proposed  Σ (c_g × idx_g) / √G        the index applied inside the sum
where     idx = clip(median_plays_per_game / plays_faced, 0.85, 1.20)`,
    evidence: [
      { label: "No denominator at all", value: "mean within-position Spearman vs EA 0.5339" },
      { label: "Season index (what ships)", value: "0.5448 — +0.0109" },
      { label: "Per-game index (proposed)", value: "0.5417 — +0.0078, worse than the coarser version" },
      { label: "Placebo, plays shuffled across teams", value: "0.5355 — +0.0016" },
      { label: "Why it fails", value: "game-to-game play count is mostly tempo and game script; the season average is the part that carries information" },
    ],
    limits: `EA is a season-level scouting opinion, so a per-game re-weighting is being judged
      by something that cannot see games. That caveat cuts both ways and it is why the result
      is reported as "did not clear the bar we set for the season index", not as proof the idea
      is worthless.`,
    alternatives: [
      { label: "Keep the season index", basis: "nothing new", status: "shipped", note: "It is the better of the two by its own test." },
      { label: "Slim team_advanced_games.json to the columns a consumer names", basis: "110 MB on disk", status: "recommended", note: "It earned its size by settling this question. It does not need to keep it." },
    ],
    source: "docs/SUPPLEMENTAL_DATA.md",
  },

  {
    id: "fitted-defense",
    group: "foundation",
    title: "Fitting the defensive weights to the draft — measured worse than hand-setting them",
    summary: `The defensive multipliers (sacks 7.0, hurries 2.5, tackles 0.3 …) were chosen by
      hand and have never been fitted to anything. The NFL draft is eighteen years deep and was
      decided without seeing our numbers, so we fitted a model on the identical inputs and
      scored it out of sample. The hand-set weights won at every position.`,
    inputs: [
      { name: "Defensive season box scores", source: "data/raw/stats.json", coverage: "2013–2025, 34,157 player-seasons with ≥3 games" },
      { name: "Draft outcome within three seasons", source: "/draft/picks", coverage: "4,858 picks, 4,010 joined to our players" },
    ],
    formula: `train  logistic( per-game rates + games )  on seasons ≤ 2018
test   AUC on 2019–2025, against the shipped rating on the same held-out rows`,
    evidence: [
      { label: "Fitted model", value: "mean AUC 0.785" },
      { label: "Shipped OVR", value: "mean AUC 0.829" },
      { label: "Raw edge_score", value: "mean AUC 0.836 — the best of the three" },
      { label: "Biggest gap", value: "CB 0.745 fitted vs 0.833 edge_score" },
      { label: "Strongest fitted feature", value: "games played, at almost every position — availability is most of what the draft rewards" },
      { label: "The conclusion", value: "the weights are not the problem; the inputs are — which is what the reliability measurement says independently" },
    ],
    limits: `Two different draft numbers get quoted about defence and they support opposite
      conclusions, so both belong here. Rank agreement AMONG DRAFTED PLAYERS is 0.13–0.25 for
      defence against 0.42–0.49 for offence — that is the harsh one, and it is real. Separating
      drafted from undrafted is AUC 0.83 — that is the plain question, and the defensive rating
      answers it well.`,
    source: "docs/ARCHITECTURE_REVIEW_2026-08.md §2b",
  },

  {
    id: "usage-coverage",
    group: "foundation",
    title: "Snap share — it does not exist for defence, and it barely moves projections",
    summary: `Snap share was the headline of the roadmap, on the grounds that a rating cannot
      tell "improved" from "played more" and that this matters most for defenders. Measured over
      rated players rather than over all stat rows, snap share reaches 88–99% of offensive
      skill players and 15 defenders in a decade.`,
    inputs: [
      { name: "snap_pct, snap_pct_pass, snap_pct_rush, ppa", source: "inside the season_aggregate stats payload", coverage: "2013+, offence only" },
      { name: "Team offensive plays, to turn a share into snaps", source: "data/raw/team_advanced_season.json", coverage: "2008–2025" },
    ],
    formula: `predict next season's OVR, offensive skill, train ≤2020, test 2021–24
same 11,342 player-season pairs for every variant`,
    evidence: [
      { label: "Coverage, QB", value: "94–99% of rated player-seasons, every season 2013+" },
      { label: "Coverage, RB / WR / TE", value: "88–96% / 87–93% / 81–93%" },
      { label: "Coverage, all defence since 2016", value: "15 rows out of 43,008 — 0.03%" },
      { label: "This season's OVR alone", value: "MAE 8.851 · Spearman 0.512" },
      { label: "+ snap share", value: "MAE 8.853 · Spearman 0.518 — snap share alone buys nothing" },
      { label: "+ per-snap efficiency", value: "MAE 8.813 · Spearman 0.521" },
      { label: "+ both", value: "MAE 8.800 · Spearman 0.524 — QB −0.19 MAE, WR −0.14, RB −0.03, TE +0.18" },
    ],
    limits: `The 29.8% coverage figure previously recorded counts every stat row on disk, most
      of which belong to players nobody rates. Neither number is wrong; they answer different
      questions, and only the coverage among RATED players tells you whether a feature can be
      used.`,
    alternatives: [
      { label: "Per-snap efficiency as a published sub-rating, beside the OVR", basis: "snap_pct, 2013+ offence",
        status: "recommended", note: "Small, replicated at QB and WR, and honest about what it measures. Absent before 2013 — marked missing, never zero." },
      { label: "Snap share folded into the OVR", basis: "same", status: "rejected", note: "Worth 0.002 MAE. It would change every offensive number for nothing." },
      { label: "Snap share for the defensive rating", basis: "does not exist", status: "blocked", note: "15 defenders carry it in ten seasons." },
    ],
    source: "docs/ARCHITECTURE_REVIEW_2026-08.md §2c",
  },

  // ── Projections ───────────────────────────────────────────────────────────
  {
    id: "live-season",
    group: "projections",
    title: "Ratings for a season in progress: the level he has played at, believed by the games he has played",
    summary: `Once games are played, 2026 stops being only a projection and is not yet a finished season.
      The "Earned to date" section of the '26 page rates every team and every player with enough games on
      what has happened so far. EDGE divides a season's weighted production by the square root of games
      played, so the same per-game output scores lower after eight games than after twelve; the rescale
      multiplies each team's EDGE by the square root of (games scheduled / games completed). The result is
      provisional, lives in its own file, and never enters the engine the projections are trained on.`,
    inputs: [
      { name: "Per-game player stats, 2026", source: "data/raw/stats.json (script 01, refreshed with CFB_REFRESH_YEARS=2026)", coverage: "35,182 game rows for 8,076 players, weeks 1 to 8" },
      { name: "SP+ and team stats, 2026", source: "CFBD, fetched fresh by scripts 06 and 10", coverage: "138 teams" },
      { name: "Advanced season stats, 2026", source: "script 09, team_advanced_season", coverage: "138 teams" },
      { name: "Preseason projection", source: "script 16's engine=\"projected\" rows", coverage: "4,340 of the 5,468 rated players have one to compare with" },
    ],
    formula: `EDGE_level  = EDGE_raw x sqrt(12 / n)        n = the games HE has played (what a 12-game season at his level scores)
rating      = a + b x edge_to_ovr(EDGE_level)   (a, b) = PART_SEASON_CURVE[position family, n]: b = 0.30 to 0.91, smaller the fewer games and the noisier the position; n of 8 or more uses the 8-9 line
nothing in it reads how many games his TEAM has played: a game he sat out changes neither his EDGE nor his curve
games damp (script 07): none in a season in progress (the curve is its sample-size rule); finished seasons keep confidence = max(0.25, games/8)
stats_measured_live = stats_measured x r_team
rating       = the ordinary chain (06 -> 07 -> 10) on those numbers, in a private data copy
published    = players with a production or blended rating (>= 3 games with a countable stat)
               + every team, as of the last completed week`,
    reality: `**v4.24 replaced the v4.20 rule.** Until then a part-season EDGE was multiplied by sqrt(team games scheduled / completed) and a calibration by the share of his team's games he played, so a player lost rating for every game he missed: Dante Moore went from 85.6 to 72.9 over four games he did not play. Measured on 2021 to 2025 (86,717 player-cuts), that availability term predicted nothing about how a player played afterwards (at 75% of team games or fewer it was no better than a placebo that dealt the share to other players). The rating is now the level he has played at, through a line fitted for each position family and each count of games he has played. A finished season is not changed: its EDGE is still sum / sqrt(games), so a player who finishes with four games is rated lower than the same player was in season (see limits). The curve applies to every player of a season in progress with three or more games and an EDGE score. The first version of this rule stopped short: two volume tests built for a full season (a count of counted stat events, 20 for a DL, and the playing-time tier) stood in front of it and sent 35% of such players to a stat-only fallback or a recruiting blend (in 2026, 11.5 points under their curve rating on average). Both are skipped in a season in progress. On a replay of 2025 the change moves 19.5% of part-time player-cuts and cuts their error against the level they went on to play at from 15.84 to 10.01 (placebo, with the changes dealt to other players: 10.19 against 8.98 for no change); the cost is that players who then play below a 60 level are overrated (bias +13.2).
      Nothing is written to ratings.json, team_ratings.json or player_edge.json. Script 17 copies
      data/raw and data/computed to a temporary folder, points the store at it (CFB_DATA_DIR) and runs the
      chain there. Script 15 trains on engine="edge", so a part-season row written there would have been
      read as a finished season. The playing-time tier thresholds are full-season totals and are NOT
      rescaled, which is why more players land on a recruiting basis (below).`,
    why: `The correction was measured before it was used. 2025 is a finished season, so it can be cut at
week 8 (the median team had played 7 of 12 games) and compared with how it ended. Without a correction, a
part-season rating makes every player look worse than he will end up; with the square-root rescale the bias
is mostly gone and a small overshoot remains. Script 17 runs in a private copy for the same reason the
back-test does: provisional numbers must not be able to leak into anything that trains on history.`,
    evidence: [
      { label: "Back-test, 2025 cut after week 8: final EDGE / unscaled week-8 EDGE, median", value: "1.277 (range 1.218 to 1.326 by position): an unscaled part-season runs about 28% low" },
      { label: "Same, after the sqrt(r) rescale (the rule before v4.16)", value: "0.933 (range 0.896 to 0.976): the rescaled value runs about 7% above where the player ends up" },
      { label: "v4.16 rule: shrink w = g/(g+0.5) toward the position's mean final EDGE last season, then x 0.707 / 0.849 / 0.953 / 0.979 by share of the team's completed games played (<=0.5 / <=0.75 / <=0.9 / above)", value: "2025 week 8 final/paced 0.983; across 2022-2025 and four cuts (69,948 player-seasons, leave-one-season-out) median error 5.48 / 4.07 / 2.96 / 2.10 against 6.02 / 4.46 / 3.36 / 2.43, unbiased in every share bucket. The old rule ran 14% high for players with under half their team's games" },
      { label: "Week-8 rank vs final rank, Spearman by position", value: "CB 0.857, DL 0.865, TE 0.873, EDGE 0.892, DB 0.893, WR 0.910, LB 0.911, RB 0.916, S 0.917, QB 0.949" },
      { label: "Players with a valid EDGE at the cut vs at the end, 2025", value: "4,912 vs 5,896: 984 (17%) cannot be rated yet at week 8" },
      { label: "Live 2026", value: "2,321 of 3,681 regular-season games complete, through week 8; median pace factor 1.714; 5,468 players rated (5,349 production, 119 blended) of 16,882 on rosters; 138 teams" },
      { label: "Production-basis mean, 2026 vs 2025", value: "RB 67.9 vs 67.8, TE 67.4 vs 66.7, WR 71.2 vs 70.1, QB 72.3 vs 69.7, LB 67.9 vs 67.4, DL 65.7 vs 66.2; p90 runs 1.4 to 2.6 lower" },
      { label: "Share of players on a recruiting basis, 2026 vs 2025", value: "TE 43% vs 31%, WR 38% vs 33%, LB 29% vs 22%, QB 32% vs 28%, RB 31% vs 25%: players with under 3 games have no EDGE yet" },
      { label: "Games the data cannot count", value: "30 FBS-team games in 2026 (25 teams), 40 in 2025, have no score for the opponent (almost all non-FBS); they count as neither a win nor a loss, so a record can be a game short" },
      { label: "Script 07 distribution check, 2026", value: "warns on RB p90 (77.7), TE mean (57.5) and TE p90 (73.9): the recruiting-basis share above, informational and non-blocking by design" },
      { label: "Top five teams to date", value: "LSU 92.4, Indiana 92.3, Notre Dame 91.7, Ohio State 91.6, Georgia 91.5; Miami, the preseason first at 93.5, is 7-0 and rated 90.6" },
    ],
    limits: `**v4.24: the curve lowers the top of a short sample, and a finished season is not curved.** A player whose level rates 85 or more plays on average 3.6 points lower in his remaining games (1.8 lower than the final rating as defined before v4.24), so a high performer's in-season rating sits below the rating a finished season gives the same per-game level. A player who misses games is no longer lowered for it in season, but a finished season still rates by sum / sqrt(games), so his final rating can fall below his in-season one. The curve was fitted on part-season cuts at weeks 4 to 10, has no line for a player with ten or more games (the 8-9 line is used), and none for kickers, punters or linemen. The owner chose to show a backup or an injured player playing well on a small sample without a separate label. **v4.34: in bowl season a live run counts the bowls and the playoff everywhere, by the owner's decision.** Bowl box scores are player game rows, bowl scores are in the opponent strengths and the results reading, and the stats half adds the postseason box scores (utils/opponent_strength.LIVE_COUNTS_POSTSEASON). The weekly replay does not, so the week-15 row of a bowl team or player differs from the live number by its bowl game. The line unit reads /stats/season/advanced as fetched, which can hold bowls played after a --through cutoff. (v4.33.1 had read the regular season only, apart from the earned order; that rule is kept behind the switch.) **v4.34.2: a bowl or playoff game has a game grade, and its rating is the current one.** Script 17 grades each scored postseason game by the replay's formulas (utils/game_grades.py), with the opponent's strength from the live solve, postseason included. A player is graded only for a postseason game with a box-score line while he holds a rating. The rating beside a POST row is the to-date rating after every game so far, shown only on the latest postseason game: an earlier bowl or playoff game has no rating of its own on file, because the replay has no postseason weeks.
      **(superseded in v4.24) the v4.20 pace step, kept for the record:** it was a scale, refit without the pull toward the position mean. Measured on 2021-2025 (86,707 player-cuts): MAE 4.789 rating points against 4.866, but a 7-game player rated 85 or more finishes 1.60 points
      lower on average than the scale says (0.59 with the pull) and one under 60 finishes 4.65 higher (4.21). Position and cut week add under 0.02 of MAE and are not in it. scripts/validate_pace_scale.py reproduces the table.
      **The games damp reads the share of team games in a season in progress** (it used raw games out of 8, which damped a full-time starter at week 8 to 0.875 and cost a team with a bye); finished seasons keep the raw count.
      Deleting it was measured and rejected: for finished-season players with 3-7 games it helps below a rating of 55 and over-penalises 70 and above. The live opponent map was empty until v4.20 (see the opponent-strength entry).

      **Provisional, and back-tested on one season.** The 7% overshoot and the rank agreements come
      from 2025 cut at week 8; a second cut season would say whether they are stable. The rescale is not
      damped to remove the overshoot, because tuning it to one season is how a constant goes stale.

      **A part-season is a small sample.** A player at three games clears the bar for a production rating on three
      games (two since v4.27). The rank agreements above are for players who clear it at week 8; the 17% who do not were absent, not rated low,
      until v4.19 gave one- and two-game players a small, capped rating of their own (see the low-game entry).

      **Team ratings move on schedule as well as players.** A team's rating blends this season's SP+ with
      its roster's ratings, so a team can rise because it beat good teams.

      **Not a projection of the rest of the season.** It rates what has happened. Nothing here updates the
      preseason projections, which still ignore every game played, injury and transfer after August.

      **Tier thresholds are untouched.** The playing-time tiers are full-season totals (PLAYTIME_TIERS is
      frozen), so part-season volume pushes some players from a production to a recruiting basis. The
      basis chip says so; the effect is measured above and not corrected.

      **Records can be a game short** for the 30 games with no opponent score, and independents are
      derived from the schedule. Conference records read the data's conference-game flag (through power_games, 2016 on;
      v4.33.1), so a conference championship or a second meeting outside the league schedule is not a conference game.
      Before 2016 a conference game is still any game against an FBS team in the same conference.`,
    alternatives: [
      { label: "Rate the level he played at, through a curve by games played (PART_SEASON_CURVE)", basis: "scripts/validate_part_time_rating.py, 2021-2025, four cuts, leave-one-season-out, scored on how he plays afterwards", status: "shipped (v4.24)", note: "Mean absolute error against his later level, 50-75% of team games: 10.79 today, 10.03 level only, 9.09 shrunk by reliability, 8.80 the curve. Cost: the top of a short sample is lowered (85+ players play 3.6 lower afterwards)." },
      { label: "Keep the availability term (sqrt of his share of the team's games, v4.20)", basis: "same", status: "rejected", note: "No better than a placebo that deals the share to other players at 75% of team games or fewer (10.79 against 10.58 at 50-75%); it measures how often a player plays, not how well." },
      { label: "Rate the level with no sample-size adjustment", basis: "same", status: "rejected", note: "Better than the availability term but 1.2 points worse than the curve at 50-75% of team games, and unbiased only on average." },
      { label: "Shrink the level toward the position mean by the position's reliability R(n)", basis: "same", status: "rejected", note: "Close to the curve on error (9.09 against 8.80 at 50-75%) but biased high for small samples (+3.9); the fitted curve is the same idea with the slope learned instead of assumed." },
      { label: "Refit the scale without the shrink (a pure games scale)", basis: "scripts/validate_pace_scale.py, 2021-2025, four cuts", status: "superseded (v4.20 shipped it)", note: "MAE 4.866 -> 4.789; top tier 1.0 point more generous. The owner asked for a scale, not a shrink." },
      { label: "Per-position and per-cut-week calibration constants", basis: "same", status: "rejected", note: "MAE 4.827 / 4.786 / 4.775 against 4.789 for the share of games alone." },
      { label: "Delete the games damp in script 07", basis: "finished seasons 2016-2024, next-season rating", status: "rejected", note: "It helps below 55 and hurts at 70 and above; kept for finished seasons and made share-based in a season in progress." },
      { label: "Write the part-season ratings into the normal edge engine", basis: "simplest", status: "rejected", note: "Script 15 trains career curves on engine=edge. A 2026 row built from eight games would have been read as a finished season." },
      { label: "No correction: rate the games played as they stand", basis: "back-test", status: "rejected", note: "Final EDGE is 1.277x the week-8 value at the median, so every player would look about 28% worse than he ends up." },
      { label: "Damp the rescale to remove the 7% overshoot", basis: "four back-tested seasons (2022-2025), cuts at weeks 4, 6, 8, 10", status: "shipped", note: "v4.16: a light shrink toward the position mean plus a calibration by share of team games played. Median error 6.02/4.46/3.36/2.43 -> 5.48/4.07/2.96/2.10 EDGE points; 2025 week-8 final/paced 0.933 -> 0.983." },
      { label: "Shrink the paced EDGE toward last season's EDGE", basis: "same four seasons", status: "rejected", note: "No better than the position mean (3.10 vs 2.97 at week 8) and equal to a placebo that shuffles last season across players." },
      { label: "Per-position calibration constants", basis: "same four seasons", status: "rejected", note: "2.97 vs 2.99 at week 8: the share of games played explains the bias, position does not." },
      { label: "Scale the playing-time tier thresholds by pace", basis: "PLAYTIME_TIERS is frozen", status: "experiment", note: "Would move more players onto a production basis. A change to a frozen constant needs its own written case." },
      { label: "Fold the games played into the preseason projections", basis: "script 16", status: "experiment", note: "A different model from this one; not attempted." },
    ],
    changelog: [
      { version: "v4.34.2", change: "POST rows get a game grade from script 17 (shared formulas, utils/game_grades.py) and the to-date rating beside the latest one; the team table counts the bowl result in the record." },
      { version: "v4.34", change: "The owner reversed v4.33.1 the same day: a live run counts its bowls and playoff games in the player and team ratings. 01b fetches the postseason box scores; script 06 rates them as game rows; the opponent strengths, the results reading and the stats half count them. One switch, LIVE_COUNTS_POSTSEASON, holds both rules." },
      { version: "v4.33.1", change: "A live run (--in-progress) reads regular-season games everywhere but the earned order: script 06's player opponent solve, script 10's schedule adjustment and results reading, and, once a bowl is scored, a stats half summed from regular-season box scores instead of /stats/season. Bowls had moved live stats by up to 2.94, results by 1.68 and players by 1.2. The line unit still counts them (see limits)." },
      { version: "v4.24", change: "The pace step and the share-based games damp are replaced by the level he has played at and PART_SEASON_CURVE; sacks and tackles for loss are read as decimals (half a sack was 0); the live file is labelled through the last complete week." },
      { version: "v4.8", change: "Script 17, the --in-progress and --through-week options on script 06, validate_pace.py, the CFB_DATA_DIR and CFB_REFRESH_YEARS switches, and the Earned to date section." },
      { version: "v4.22", change: "The live records read games through fill_shutouts (shutout wins were missing from them); weekly snapshots of the same chain are in weekly-progression." },
      { version: "v4.20", change: "The pace step is a scale refit without the pull toward the position mean; the games damp reads the share of team games in a season in progress; the live opponent map is no longer empty." },
    ],
    source: "scripts/17_live_season.py · scripts/validate_pace.py · scripts/validate_pace_scale.py · changes.html#v4.8-live-and-retro",
  },

  {
    id: "projection",
    group: "projections",
    title: "How a projection is built, and what MAE means",
    summary: `Five stages: a career becomes a curve of percentiles, the curve becomes ~30 shape
      numbers, a cohort baseline says what similar players did next, a model predicts, and its
      spread is stretched halfway back toward reality. MAE — mean absolute error — is the average
      miss with the signs dropped. Ours is 8.22 for offence. The only number that makes that
      meaningful is the dumb baseline: assuming every player repeats last season scores 9.10.
      The model is worth about one rating point over guessing "no change".`,
    inputs: [
      { name: "Career EDGE percentile path", source: "computed from ratings history", coverage: "2008–2025" },
      { name: "Cohort development curves", source: "position × class year × production decile", coverage: "2008–2022 training window" },
      { name: "NFL departure rate per cohort", source: "/draft/picks, 4,010 players matched", coverage: "2008–2026" },
      { name: "Opportunity features (offensive skill only)", source: "depth chart, vacated production", coverage: "2014+" },
    ],
    formula: `1  career curve    each season → percentile within its own (season, position)
2  shape features  ~30 numbers, computed twice: raw path, and healthy seasons only
3  cohort baseline what players at the same position/class/decile actually did next
4  model           XGBoost → next OVR, then  mu + k·(pred − mu),  k = 1 + 0.5·(real_sd/pred_sd − 1)
5  interval        10th/90th percentile of validation residuals, bucketed by predicted OVR`,
    why: `**What MAE is, plainly.** Take every prediction, subtract what actually happened, drop
the minus signs, average them. "MAE 8.22" means the typical projection misses by about eight
rating points. That number is meaningless on its own — it is only informative against a dumb
baseline, and assuming every player simply repeats last season scores 9.10. So the model is
worth about one point over guessing "no change". Say that out loud, because 8.22 looks precise
and ±8 OVR is not.

**Why the spread is stretched.** A model trained to minimise error naturally under-predicts
extremes — it hedges toward the mean, because hedging is how you minimise average error. That
makes the projected distribution too narrow: it was 70–78% of the real spread. VARIANCE_LAMBDA
= 0.5 stretches it halfway back. Halfway rather than all the way is a deliberate compromise:
going further would calibrate the distribution and make the point estimates worse.

**Survivorship, now measured.** The cohort curves are built only from players who had a next
season, which silently means players who did not leave for the NFL. v4.3 measures that with
draft data and feeds it as a feature: 22.1% of top-production-decile players depart, against
0.7% in the bottom half. It does not improve MAE — 8.19 to 8.22 on offence, 8.45 to 8.44 on
defence, both inside the noise — but it replaces a disclosed limitation with a measured one, and
it lets the model see how selected its own training population is.`,
    evidence: [
      { label: "Offence", value: "naive 9.10 → model 8.22, interval coverage 80.5%, spread 77% of reality" },
      { label: "Defence", value: "naive 9.62 → model 8.44, coverage 79.4%, spread 70%" },
      { label: "NFL departure by production decile", value: "22.1% in the top decile against 0.7% in the bottom half; 3.8% overall" },
      { label: "Departure feature's effect on accuracy", value: "MAE 8.19 → 8.22 offence, 8.45 → 8.44 defence — no improvement, kept for honesty about survivorship" },
      { label: "Consequence of half-stretching the spread", value: "decline is under-called at every level — 66% projected to decline at 90+, against 81% historically" },
      { label: "Interrupted careers are treated more generously, not less", value: "mean projected change +6.06 vs +3.55 for clean careers" },
      { label: "OL", value: "not projected at all — 2,902 rows carry no rating of ours (provenance not_projected); until 2026-10-27 they also carried EA's opinion" },
      { label: "Movers, provisional (v4.52): the 2026 projection against 2026 ratings to date, 6+ games", value: "844 who changed schools: model 6.76, carry-forward 8.93; 1,899 who stayed: 6.55 against 9.56. Intervals over-cover (87.6% and 90.7%) and the projection runs 2.1 to 2.7 low; ratings to date are not final, so scripts/validate_projection_movers.py --final repeats it after the season closes" },
      { label: "Movers, final (v4.54): the 2026 projection against 2026 rated as a finished season (games through Dec 27), 6+ games", value: "2,743 players: model 7.96, carry-forward 9.76, 80% coverage 79.8%. 844 who changed schools: 8.60 against 10.10, coverage 74.5% (under, by 5.5 points); 1,899 who stayed: 7.67 against 9.61, coverage 82.1%. The provisional figures above were against ratings to date, which run 2.8 higher on average" },
      { label: "The 2027 projection (v4.54), from 2026 rated as a finished season", value: "5,904 players; the held-out 2023-24 gate: offence 8.08 against carry-forward 9.05 (coverage 78.8%), defence 8.51 against 9.62 (77.9%). 931 of the 1,164 rated 2027 portal entrants have one; the rest are linemen, kickers, punters or careers too short" },
    ],
    limits: `The model does not know who a player played FOR, that he transferred, or where he
      transferred to. It knows who he played AGAINST, because EDGE is opponent-adjusted per game.
      Projections overstate stability at the very top: 60% of 90+ players are projected to
      decline and 86% actually do. Defensive projections ship marked low confidence and that
      label is doing real work.`,
    alternatives: [
      { label: "Model NFL departure explicitly", basis: "/draft/picks, 2008–2026, 83.7% id match",
        status: "shipped", note: "v4.3. Measured at last: 22.1% of top-decile players leave. Does not improve MAE; kept because a disclosed limitation with a number beside it is a different thing from one without." },
      { label: "Feed the raw-minus-healthy acceleration gap explicitly", basis: "the gap is the interruption signal",
        status: "experiment", note: "Would target the Jaden Mickey case directly." },
      { label: "Replace direction-blind consistency with a monotonicity measure", basis: "a steady climber currently scores as volatile as an oscillator",
        status: "experiment" },
      { label: "Career-context features: own-program strength, transfer flag, destination minus origin", basis: "/ratings/* and transfers.json",
        status: "experiment", note: "The model currently has no idea who a player played for, or that he moved." },
      { label: "Raise VARIANCE_LAMBDA toward 1.0", basis: "would match the real spread",
        status: "experiment", note: "A genuine trade: calibration improves, MAE worsens, intervals need re-deriving." },
      { label: "Residual quantiles per position, not per family", basis: "validation residuals already on hand",
        status: "shipped", note: "v4.5. One band per family meant a corner and a linebacker got the same interval: coverage ran 72.8% (CB) to 84.6% (DL) against an 80% target that only held in aggregate. Per position, defence's mean |coverage − 80| falls 4.2 → 2.3 points and CB lands at 80.4%. Falls back to the family band below 60 rows in a cell." },
      { label: "Scale interval width by position reliability instead", basis: "sqrt(1 − reliability), from validate_reliability.py",
        status: "rejected", note: "The obvious way to do the above, and it failed: CB 72.8 → 80.1 and DB 76.1 → 80.8, but S 75.5 → 68.8, LB 84.0 → 72.6, TE 83.1 → 93.5. Mean |coverage − 80| went 3.2 → 5.9 points. Reliability bounds what a rating can KNOW; it does not describe how a projection of it ERRS." },
      { label: "Blend a season with the player's own career, weighted by reliability", basis: "the composite, not the shipped OVR",
        status: "recommended", note: "v4.4 tested this on the OVR — already shrunk toward a recruiting prior — and measured the benefit at −0.67 against reliability, the opposite of the theory. On the unshrunk composite the sign flips to +0.385 and it helps most where reliability is lowest: CB −0.026 MAE, DB −0.026, S −0.023, against QB −0.006. Not yet in the engine." },
    ],
    changelog: [
      { version: "v4.5", change: "Intervals are per position rather than per family; the reliability-scaled version was built first and rejected on coverage." },
      { version: "v4.52", change: "A transfer-only check (scripts/validate_projection_movers.py), the gate the portal Board's 2027 projection must pass; provisional on ratings to date. Season-close order in docs/RUNBOOK_SEASON_CLOSE.md." },
      { version: "v4.54", change: "2026 rated as a finished season in the store (scripts 06, 07, 10, 11, games through Dec 27); the 2027 projection run from it and shown on the Portal and the Board. The movers check on those ratings passes (8.60 against 10.10); its 80% intervals cover 74.5% for movers." },
    ],
    source: "docs/HOW_PROJECTIONS_WORK.md",
  },

  {
    id: "mickey",
    group: "projections",
    title: "Worked example — why an 85 senior projects to 74",
    summary: `Jaden Mickey played three seasons at Notre Dame and one at Boise State, where he
      posted a career year at the 93rd percentile. The model projects him down. The reason is
      arithmetic, not judgement, and it is the clearest illustration of what the engine can and
      cannot see.`,
    formula: `percentile path   10.3 → 58.2 → 15.6* → 92.8        (* 3 games — interrupted)

raw acceleration       changes +47.9, −42.6, +77.2  →  ≈ +120
healthy-only           changes +47.9, +34.6         →  ≈ −13

drivers   pct_accel −3.65 · ovr +2.34 · cohort_next +1.66 · n_seasons +0.97`,
    why: `Acceleration is a second difference, so a single missing season poisons it twice. The
2024 injury digs a false trough; climbing out of it registers as a violent spike; and the model
has learned, correctly in general, that spikes regress.

Script 15 already flags interrupted seasons and computes every shape feature twice — raw and
healthy-only — precisely so the model can learn which to trust. Both are fed rather than the
healthy one replacing the raw one, because the GAP between them is itself the signal. For Mickey
that gap is enormous (+120 against −13) and the model still leans on the raw path.

This has not been fixed, deliberately. There are two problems pulling in opposite directions:
this individual artifact, and a systemic one where the predicted spread is compressed to 70–77%
of reality so decline is under-called everywhere. Anything that makes Mickey look better by
making the engine more optimistic makes the larger problem worse.`,
    evidence: [
      { label: "The missed season digs a false trough", value: "climbing out of it registers as a spike, and the model has learned that spikes regress" },
      { label: "How rare his interval is", value: "0.6% of all projections rule out repeating last season; 29.6% of players at 90+ do" },
      { label: "What the model does not know", value: "that he transferred, who he played for, or that Boise State is where he broke out" },
      { label: "What it does know", value: "who he played against — EDGE is opponent-adjusted per game, so the 92.8 is not schedule inflation" },
      { label: "He is a tail case, not the rule", value: "interrupted careers average +6.06 projected change against +3.55 for clean ones" },
    ],
    limits: `One player is an anecdote. The reason this one is published is that it is a clean
      illustration of a mechanism, not evidence that the engine is biased against injured
      players — measured across all 658 interrupted careers, it is measurably generous to them.`,
    alternatives: [],
    source: "docs/HOW_PROJECTIONS_WORK.md",
  },

  {
    id: "game-probability",
    group: "team",
    title: "Game win probability: the chance the home team wins, from what was known before kickoff",
    summary: `The chance each side wins a game, from public results alone, backtested game by game against the betting market. Before each
      week the points-above-average solve (the one behind the results reading and the game grades) is re-run on that season's games played
      before the week, with last season's final solve as the prior. Two strength gaps and a home flag go through a five-coefficient logistic
      fitted on 2014-2020 and scored, without refitting, on 2021-2025. On 3,972 FBS games it scores a Brier of 0.186 against 0.243 for "the home team always wins" and 0.177 for
      the closing spread: about 0.009 behind the market from public results. In bowls and the playoff it has no skill: 0.248 against
      0.249 for a coin flip, while the market scores 0.220. Research only: no page shows these numbers yet.`,
    inputs: [
      { name: "Games", source: "data/raw/games.json via fill_shutouts; both teams FBS for scoring, every game in the solves", coverage: "2013-2026" },
      { name: "Closing spreads", source: "data/raw/betting_lines.json: consensus, else the median across providers", coverage: "3,737 of 3,972 test games" },
      { name: "CFBD pregame win probability", source: "data/raw/pregame_wp.json, as published", coverage: "the same 3,737" },
    ],
    formula: `strength(team, before week w) = off + dfn from utils/opponent_strength.solve on the season's games with week index < w
                                 (postseason games sit after the last regular week)
gap_cur   = strength(home) - strength(away), this season, before the week      (0 in week 1)
gap_prior = the same from last season's final solve
t         = min(weeks played before the game, 10) / 10
logit P(home wins) = 0.27978*home + 0.08738*gap_prior + 0.03687*gap_cur
                     -0.06587*gap_prior*t +0.06796*gap_cur*t          (home = 0 at a neutral site)
market    = sigmoid(-0.11628*spread), the one parameter fitted on 2014-2020
scripts/25_game_probability.py; coefficients fitted on 5,208 games 2014-2020, scored on 3,972 games 2021-2025`,
    reality: `As stated: the code computes what the formula says. The prior fades as the season goes: last season's gap counts
      0.08738 a point in week 1 and 0.0215 once ten weeks are played, while this season's rises from 0.03687 to 0.1048.`,
    why: `A single strength gap through a logistic is the smallest model that can be scored honestly, and it reuses the solve the site already
      publishes. Every number in it was known before kickoff, which the end-of-season power rating cannot claim.`,
    evidence: [
      { label: "Model, 2021-2025, 3,972 FBS games", value: "Brier 0.1863 · log loss 0.548 · 70.6% right" },
      { label: "Home team always (dumb baseline)", value: "Brier 0.2425 · 58.4% right" },
      { label: "Placebo, refit on gaps shuffled within the week", value: "Brier 0.2400: falls to the home baseline (gate: within 0.005)" },
      { label: "Placebo, real fit on shuffled gaps", value: "Brier 0.2970: worse than the baseline, as real signal on the wrong games must be" },
      { label: "Same 3,737 games: model / market / CFBD pregame WP", value: "Brier 0.1854 / 0.1769 / 0.1768; 70.7% / 72.8% / 72.8% right" },
      { label: "Calibration, worst bin with 50+ games", value: "6.0 points (0.1-0.2: predicted 15.3%, observed 21.3%, 235 games). Gate ±5: FAILED by 1.0. The market misses it too: 5.2 points" },
      { label: "By season (model / home)", value: "2021 0.189/0.243 · 2022 0.195/0.243 · 2023 0.179/0.244 · 2024 0.192/0.242 · 2025 0.178/0.241" },
      { label: "Bowls and playoff, 214 games: model / home / market", value: "Brier 0.248 / 0.249 / 0.220; 57.5% / 50.9% / 64.5% right" },
      { label: "Postseason, leave-one-season-out 2021-2025: model recalibrated on bowls", value: "Brier 0.2401 (the regular-season fit is overconfident in bowls)" },
      { label: "  + portal entrants rated 70+ who entered before the bowl (transfers.json portal_date)", value: "Brier 0.2379" },
      { label: "  + coaching change (coaches.json: two head coaches in the season, or a new one the next)", value: "Brier 0.2381" },
      { label: "  + players drafted in rounds 1-3 the next spring (opt-out proxy, hindsight)", value: "Brier 0.2459, worse" },
      { label: "  + all three / all three shuffled within season (placebo)", value: "Brier 0.2434 / 0.2516" },
      { label: "Availability (script 26), bowls 2016-2025 without 2022, 349 games: recalibrated model", value: "Brier 0.2444 (2021+: 0.2407); market 0.2228 (2021+: 0.2230)" },
      { label: "  + regulars absent from the bowl who had declared for the draft or entered the portal before it (count)", value: "Brier 0.2369 (2021+: 0.2285)" },
      { label: "  + that and a late coaching change", value: "Brier 0.2341 (2021+: 0.2211, level with the market); gain 0.0103, 95% bootstrap -0.0009 to 0.0218" },
      { label: "  + absences counting portal entries 1-60 days after the bowl too, and a late coaching change", value: "Brier 0.2329 (2021+: 0.2197, below the market's 0.2230); gain 0.0116, 95% bootstrap 0.0003 to 0.0230, more hindsight" },
      { label: "  + final pre-bowl AP rank / placebo (absences and AP shuffled within season)", value: "Brier 0.2446 / 0.2454" },
    ],
    limits: `**No skill in the postseason.** In 214 bowl and playoff games the model is a coin flip (Brier 0.248 against 0.249) while
      the market reaches 0.220. Who was missing explains most of that gap, but only when read from the bowl's box score after the game. Opt-outs, transfers, coaching changes and motivation are not in public results. So it cannot support
      playoff or bracket odds, and none are published. It knows nothing of injuries, weather, rest or line movement, and every
      FCS opponent is one pooled team. Calibration misses its ±5 gate by 1.0 point in one bin, with about 2.6 points of noise at that bin's size.
      The market is better on every measure and is shown as the ceiling, not a target. Week 1 rests on last season alone.`,
    alternatives: [
      { label: "One-parameter logistic on the end-of-season power gap", basis: "power_games", status: "rejected", note: "Leaks: a season's final power includes the game being predicted. Not scored, by construction." },
      { label: "Playoff and bracket odds from this model (Monte Carlo)", basis: "game probabilities", status: "blocked", note: "Postseason Brier 0.248 against a coin flip's 0.249. A bracket built on it would be noise with percentages. Needs a postseason signal first. Measured with what is on disk: portal entries before the bowl and coaching changes each gain about 0.002 over a recalibrated model (0.2401 to 0.238; 214 games, inside the noise). The draft-based opt-out proxy hurts. The market sits at 0.220. Availability (script 26) then closed most of the gap, as an upper bound: absences read from the bowl's own box score bring 2021+ bowls to 0.221 against the market's 0.223, but the interval on the gain includes zero and the absences are not known before kickoff. Bracket odds need a pregame opt-out list that reproduces it." },
      { label: "Postseason features from data on disk (portal entries, coaching change, next draft)", basis: "transfers.json portal_date 2021+, coaches.json, draft_picks.json", status: "rejected", note: "Best single feature 0.2379 against 0.2401 recalibrated, placebo 0.2516; all three together 0.2434 (overfit on 214 games). scripts/research/post_features.py" },
      { label: "Market spread as an input", basis: "betting_lines.json", status: "rejected", note: "It would make the model a copy of the market. The market stays the benchmark." },
    ],
    changelog: [
      { version: "v4.36", change: "New: the game model, backtested 2021-2025 against home-always, the market and CFBD's pregame WP, with two placebos. Research only." },
    ],
    source: "scripts/25_game_probability.py; data/game_probability_backtest.json; tests/test_game_probability.py",
  },

  {
    id: "conference-strength",
    group: "team",
    title: "Strength of conference: how good each conference is, its records against power and Group of Six teams, and its bowls",
    summary: `Each conference's strength in points per game against an average FBS team, the mean of its members' strengths from the same
      points-above-average solve the results reading, the game grades and the game model use. Beside it: the members' mean team rating,
      the record against power teams (SEC, Big Ten, Big 12, ACC and Notre Dame) and against the rest of FBS, and the bowl record. It is
      kept for every completed week and today, so a past week can be compared with now. Shuffling which teams belong to which conference
      shrinks the spread between conferences from 11.0 to 3.9 points a game, so the order is real. But across 393 bowls between two
      conferences (2016-2025), the stronger conference won 50.6%: strength describes a conference's members and does not pick a bowl.`,
    inputs: [
      { name: "Games", source: "data/raw/games.json via fill_shutouts: every scored game of the season, FCS opponents pooled as one team", coverage: "every season 2008-2026 (v4.57); the backtest 2016-2025, written in the latest season's file only" },
      { name: "Conferences", source: "utils/game_grades.conf_lookup (the season's membership, realignment overrides included), limited since v4.57 to the teams team_records.json classes as FBS that season; Independents solved but not ranked", coverage: "every FBS team" },
      { name: "Team ratings", source: "weekly_teams_{season}.json (each week) and live_{season}.json (today); a finished season's from team_ratings/{season}.json (v4.57)", coverage: "today: every season; weeks: 2024-2026" },
      { name: "National rank (the Teams view)", source: "the app's menuTeamRank: the order Rankings shows", coverage: "every season" },
    ],
    formula: `strength(conference, through week w) = mean over its FBS members of (off + dfn) from utils/opponent_strength.solve
                                         on the season's regular-season games through week w (today: every game, bowls included)
80% range (today only) = 10th to 90th percentile of strength over 200 resamples of the games, each re-solved
rating     = mean of the members' team ratings at the same point
vs P4      = record in games against SEC, Big Ten, Big 12, ACC teams and Notre Dame (utils/results_rating.power_teams), outside the conference
vs G6      = record against every other FBS team outside the conference
bowls      = record in postseason games against another conference
A tie counts in no column. A league with one FBS team (Idaho, listed under the Big Sky) is left out, and so are Independents (v4.57).
Members are the season's FBS teams only (team_records.json classification == fbs, v4.57).
scripts/27_conference_strength.py -> data/conference_strength_{season}.json, and conference_history.json: each season's "today" row
(rank, strength, 80% range, rating, teams, that season's name), a renamed league continuing its predecessor's row (Pac-10 -> Pac-12,
Big East -> American Athletic).
Teams view (app): each member at menuTeamRank; counts in the top 10, 25 and 50 and the median rank per conference.`,
    reality: `As stated. The solve has a term for each conference, so strength is what the solve gives each member, conference term included,
      averaged. Week snapshots use regular-season games only; "today" is the only snapshot with postseason games.`,
    why: `A conference is as strong as its teams measure, so the conference number reuses the team solve rather than inventing a second
      model. What links one conference to another is the games between them: 24 to 48 per conference this season, so the 80% range is
      shown beside today's number, and the records are listed game by game on the head-to-head panel.`,
    evidence: [
      { label: "Placebo: conference membership shuffled across FBS teams (sizes kept), re-solved, 20 draws", value: "spread (SD) of conference strength 3.9 points a game (max 6.7) against the real 11.0" },
      { label: "Backtest, 393 bowls between two conferences 2016-2025, leave one season out", value: "stronger conference won 50.6%; Brier: coin 0.250, conference gap alone 0.2508, team gap alone 0.2455, team + conference gap 0.2450" },
      { label: "2026 after week 15 → today (25 FBS bowl and playoff games)", value: "order unchanged. Mountain West −9.9 → −8.5 (bowls 4-0); Pac-12 −3.2 → −2.7 (2-3); Sun Belt −8.1 → −7.8 (5-1); C-USA −11.3 → −12.7 (0-5)" },
      { label: "Pac-12 against the Mountain West, 2026", value: "Pac-12 3-1: Colorado State 35-13 Wyoming, Fresno State 26-10 at San José State, Oregon State 33-7 at UTEP; UNLV 47-25 San Diego State (bowl)" },
      { label: "Conference ranked #1, 2008-2026 (v4.57)", value: "SEC 12 of 19 seasons, Big 12 4, Pac-12 2, Big Ten 1" },
      { label: "2020, when most leagues played conference games only", value: "median 80% range 13.4 points wide, against 4.9 in the other 18 seasons" },
      { label: "2026 Teams view: the shape behind the order", value: "SEC 4 in the top 10, 9 in the top 25, median rank 25; Big Ten 1, 7, median 40; ACC 2 in the top 10 but 2 in the top 25, median 65" },
      { label: "Pac-12 / Mountain West today: strength and 80% range", value: "−2.7 (−6.5 to +0.4) / −8.5 (−10.7 to −5.5): the ranges nearly touch. Against power teams: 0-14 / 1-9" },
    ],
    limits: `**It does not predict bowls.** The conference gap scores 0.2508 against a coin's 0.250 over 393 bowls, and adds 0.0005 to the two
      teams' own strengths. A 4-0 bowl season moves a conference about a point and a half, because each game counts only as far as its
      margin was a surprise given how good both teams were. Conferences are tied together only by the games between them: the Pac-12 has 30 and
      the Mountain West 35 this season, against 48 for the Big Ten, which is why their ranges are wide. Week snapshots carry no range: the
      resampling is run for today only. Strength is from results alone: margin and opponent, nothing about rosters (the rating column carries
      that). Head-to-head records can turn on two or three games. **Across seasons it is relative:** each season is measured against that
      season's average FBS team, so the By year view compares a conference with its own era, not one year's quality with another's. 2020's
      ranges are about three times as wide as the others. Before 2021 the games file holds fewer FCS games, so a conference's record against
      FCS is thinner there. Week snapshots before 2024 have no rating column (no weekly replay). The Teams view uses the site's rank, not
      the strength solve, so a team's dot and its conference's strength can disagree.`,
    alternatives: [
      { label: "Bowl record as the measure of a conference", basis: "postseason results", status: "rejected", note: "Bowls are matched to be close, so a record over 3-6 games is mostly noise: the stronger conference by the regular season won 50.6% of 393 bowls. It is shown as a column, not used as the score." },
      { label: "Mean team rating as the score", basis: "team ratings", status: "rejected", note: "The rating reads rosters and stats too, so a conference could rank high on talent it has not shown in games against outsiders. Shown beside the strength for comparison; this season it puts the conferences in the same order." },
      { label: "Win percentage against outsiders", basis: "records", status: "rejected", note: "Ignores who was played and by how much: a 12-0 record against FCS teams would read as perfect. The records are shown, split by opponent tier, instead." },
    ],
    changelog: [
      { version: "v4.37", change: "New: conference strength by week, records against power and Group of Six teams, bowls, head to head; the Conferences page." },
      { version: "v4.57", change: "Every season 2008-2026; Independents no longer ranked; members limited to that season's FBS teams; the Teams and By year views." },
    ],
    source: "scripts/27_conference_strength.py; data/conference_strength_{season}.json; data/conference_history.json; tests/test_conference_strength.py; scripts/research/conf_placebo.py",
  },

  // ── Team ratings ──────────────────────────────────────────────────────────
  {
    id: "team-ratings",
    group: "team",
    title: "Team ratings: built from that season's own players, team stats and results",
    summary: `A team's rating for any season is built from three things that season produced: its players'
      ratings (the roster, scored by starters and depth), its own team stats, and the points it has scored and allowed
      against the opponents it played (results), weighted one sixth, one sixth and two thirds. SP+ is not an input; it is published beside the rating as a
      reference, and no preseason or last-season number is an input either. The same formula rates a played season, a season in progress
      (on the games played so far) and, with no stats or results, a projected one. Offense and defense are the same three readings split into their
      offensive and defensive halves. Until v4.20 the headline was 0.60 roster + 0.40 stats and used no result; until v4.11 it was half SP+.`,
    formula: `overall = 1/6 roster + 1/6 team stats + 2/3 results     (renormalised when one is absent; a team needs a roster or a stats reading to be rated)
roster  = roster_to_ovr(slot score)                             (about 1.33 team points per player point near 74)
slot    = sum over groups of weight x group score,  group score = 0.85 x mean(starters) + 0.15 x mean(depth)
          group     starters  depth     weight   share of the final score
          QB        1         QB 2       .139     2.3%
          RB        2         RB 3-4     .091     1.5%
          WR        5         WR 6-8     .087     1.5%
          TE        1         TE 2-4     .029     0.5%
          OL        line unit (one number, not five slots)   .101     1.7%
          DL+EDGE   4         5-7        .131     2.2%
          LB        4         5-7        .144     2.4%
          DB (CB+S+DB) 6      7-10       .252     4.2%
          K         1                    .012     0.2%
          P         1                    .015     0.3%     (the roster is 16.7% of the headline)
          a missing player is skipped, a group nobody is rated in drops out and the weights renormalise; every rated player counts
stats   = 0.50 offense + 0.50 defense (yards, 3rd down, havoc) + a turnover-margin adjustment                      16.7% of the final score
          offense += 1.57 x (mean defense of the opponents faced), defense += 1.57 x (mean offense faced)
          season in progress: stats half and line unit = league mean + w x (reading - league mean), w = [g/(g+8)] / [12/20], 1 from g = 12
results = SP_OVERALL_ANCHORS( opponent-adjusted points scored + points prevented per game, against an average FBS team )   66.7% of the final score
offense = 1/6 roster_to_ovr(0.50 pass_off + 0.50 run_off) + 1/6 team-stat offense + 2/3 results offense
defense = 1/6 roster_to_ovr(0.55 pass_def + 0.45 run_def) + 1/6 team-stat defense + 2/3 results defense
power   = rating part (0.60 roster + 0.40 stats, the old two-reading "play" rating) + conference part + results part

Every term renormalises out when absent. avg_top() returns None, never 50.`,
    reality: `A team with no roster rating and no team stats for the season gets no row; SP+ alone no longer
      rates it (2 team-seasons in the archive lost their row). For a projected season there are no stats, so
      overall, offense and defense come from the projected roster alone and differ from each other. The
      stored per-game team stats are now refreshed BEFORE the rating reads them (the order was reversed
      until v4.11, so a season's first run blended none); on the 2,309 stored team-seasons the refresh
      changed nothing. For a played season the team stats include the postseason (CFBD's season aggregate covers both: in
      2025, 74 of 74 teams that played a bowl or playoff game have a games count equal to all their games); the roster
      half reads regular-season game production only.

      **The stats half is adjusted for the schedule (v4.18).** Each team's schedule is the mean defense and the mean
      offense of the opponents it played, from the same strengths that adjust the player ratings (a non-FBS
      opponent is the pooled FCS team), centred so an average schedule moves nothing; the offense half moves by 1.57
      OVR points per point per game of tougher defenses faced and the defense half by the same for offenses faced.
      A team with no scored game has no schedule and is not adjusted. Script 10 now publishes, inside sub_ratings, the roster
      half, the stats half as shipped, the same stats unadjusted, the schedule itself and the part-season weight, so the rating can show its parts.

      **Part-season readings are shrunk (v4.18).** In a season still being played the stats half and the line unit keep w of their
      distance from the league mean, w = 0.78 after 7 games, 0.56 after 4, 1.0 from 12. A finished season is never shrunk.

      **The weights are results 2/3, roster 1/6, stats 1/6 (v4.21), the owner's setting.** The roster and stats readings add nothing to prediction beyond the results (see the evidence), and they correlate 0.85 with each other and 0.94 (stats) with results;
      the box score is yards that do not always become points (Kansas State +133 yards a game but +12 points; Nebraska's and Kansas State's numbers were built in three easy early games). They stay in the headline so the rating still says what a team is made of.

      **The roster is scored by starters and depth, and the headline reads results (v4.20).** The slot score has named starters and depth for every
      position group (table in the formula), the line unit is one of its groups, kickers and punters are light (together 2.7% of the roster weight),
      and every rated player counts. The position-weighted composite no longer enters the roster reading (it still drives the pass/run bars and
      special teams). The results reading is the team's points strength to date from our own opponent strengths (utils/opponent_strength.team_strength),
      and it carries half the headline. A team with games but no roster rating and no stats still gets no row. Power keeps its rating part as the old
      roster-and-stats blend ("play" rating) so results are not counted twice. The headline of finished seasons moved with this: 2,309 team-seasons
      by -3.80 on average (an average team is 72.7 on the results anchors and 79.0 on the roster ones), order kept at Spearman 0.887.

      **Why the group weights look the way they do.** SLOT_WEIGHTS are half the weights fitted by non-negative least squares of the team's points
      strength on the group scores and half one weight per starter slot. The fit alone gives the defensive backs 0.296, the quarterback 0.243 and the
      receivers 0: a DB rating carries the most team-quality information per point and a WR rating overlaps the QB's. That is information, not how
      much a position matters in football, which is why the mix is shown with its cost and the alternatives are listed.`,
    why: `The owner's rule: each season's team rating should come from that year's player ratings and stats.
      SP+ is a model we did not build, and a rating anchored to it cannot be explained from the roster and the
      box score. The cost was measured before the change and is not small, so it is stated here instead of
      assumed away. The roster component carries the schedule, because the player ratings are
      opponent-adjusted per game. The team stats were opponent-blind until v4.18 and are now adjusted for the schedule faced.

      \`avg_top()\` used to return a hard-coded 50.0 for a position with nobody rated. That was a trap
      rather than a default: an empty position became an average position. So avg_top returns None and the
      weights renormalise across whatever is present, for every position. The OL term is replaced by the
      line-unit rating, a more honest input than the average of five recruiting ranks.`,
    evidence: [
      { label: "v4.16 slot score vs the top-22 mean (Spearman with season scoring margin, leave-one-season-out, 1,261 team-seasons)", value: "roster alone 0.764 vs 0.735 (pure fit 0.771, hand-picked weights 0.710); blended with team stats 0.879 vs 0.872. Depth terms add 0.001; the placebo (slot ratings shuffled across teams) 0.03" },
      { label: "Fit to what the team did that season (Spearman vs mean scoring margin, 2016-2025, n = 1,255 team-seasons)", value: "old blend (0.5 SP+, 0.3 roster, 0.2 stats) 0.884; new (0.6 roster, 0.4 stats) 0.880; roster alone 0.785; team stats alone 0.875; SP+ alone 0.844" },
      { label: "Prediction of the NEXT season's margin (n = 1,118)", value: "old blend 0.545; new 0.518; last season's own margin carried forward 0.529. The new rating is 0.011 below the dumb baseline here; the old one was 0.016 above it. This is the cost of removing SP+." },
      { label: "Placebo: roster ratings shuffled across teams within a season", value: "same-season fit falls from 0.880 to 0.659 and next-season from 0.518 to 0.400, so the roster signal is real, not a re-weighting of what the stats already say" },
      { label: "Offense vs points scored per game (2016-2025)", value: "SP+ offense 0.847; new offense 0.806; roster offense alone 0.697; team-stat offense alone 0.840" },
      { label: "Defense vs points allowed per game (2016-2025)", value: "SP+ defense 0.857; new defense 0.827; roster defense alone 0.697; team-stat defense alone 0.822" },
      { label: "What moved", value: "2,309 played team-seasons: mean change +1.5 points, sd 4.1, largest 11.9; 2 team-seasons lost their row; sp_overall, sp_offense and sp_defense are unchanged" },
      { label: "2026 to date, through week 8, vs scoring margin (n = 135)", value: "0.792 (0.809 before); live offense 0.640 and defense 0.593 against points for and against" },
      { label: "2026 preseason, offense = defense = overall", value: "138 of 138 teams before; 0 of 138 now" },
      { label: "v4.18, the defect: stats half on [own points strength, schedule faced], z-scored within the season, 1,310 team-seasons 2015-2025", value: "schedule coefficient -0.51 on offense (t = -32) and -0.52 on defense (t = -29), own strength +1.05; a Power-4 team faced defenses 5.6 points per game tougher than a Group-of-6 team (sd 3.3)" },
      { label: "v4.18, the coefficient (OVR points per point per game of schedule)", value: "offense 1.56, defense 1.68, leaving each season out 1.52-1.71, pooled 1.62; shipped 1.57" },
      { label: "v4.18, prior-season quality predicting every later game (week 9+), 2016-2025, leave-one-season-out: winner / margin error", value: "raw stats 62.7% / 15.13 (power 71.6% / 13.24); adjusted 62.7% / 15.02 (71.5% / 13.22); placebo, schedules dealt to the wrong teams, 62.5% / 15.22; roster half alone 61.9% / 15.42" },
      { label: "v4.18, Power-4 minus Group-of-6 in the headline", value: "3.63 rating points (0.64 sd) before, 7.09 (1.06 sd) after; our own points strength implies 7.55" },
      { label: "v4.18, 2026 through week 8, Group-of-6 and independent teams in the top 25 / top 40 by rating", value: "7 / 10 before, 1 / 3 after; Power-4 minus the rest 3.68 -> 7.13 points" },
      { label: "v4.18, 2026 through week 8, rank by rating before -> after (reported, not tuned to)", value: "Kentucky 62 -> 40, Liberty 20 -> 49, Boise State 10 -> 24, New Mexico 19 -> 43, Nebraska 3 -> 6, Kansas State 7 -> 10, Alabama 31 -> 11, Texas 30 -> 9; LSU 1 -> 1 (89.0 -> 92.0)" },
      { label: "v4.18, how far an early reading persists: slope of the rest of the season on the first 7 games, 2016-2025", value: "0.47 mean over success rate, PPA and line yards, offense and defense (0.39-0.53); points for 0.52, against 0.49; at 4 games 0.41, at 9 games 0.44" },
      { label: "v4.18, does the position-weighted roster half earn its 40% (finals 2016-2025, Spearman with scoring margin)", value: "slot score alone 0.806; with the weighted half 0.817; without its line unit 0.801; without special teams 0.818; weighted half dealt to wrong teams 0.782" },
      { label: "v4.18, Kansas State through week 8 of 2026: where its rating comes from", value: "starters (slot) 21st of 138; position-weighted half 2nd (line unit 87.1, special teams 84.8); third-down rate 54.5% over 7 games graded 93, sacks plus tackles for loss graded 95" },
      { label: "v4.18, 2026 rank by rating before the schedule adjustment / after it / after the shrink", value: "Kansas State 7 / 10 / 11, Nebraska 3 / 6 / 7, Kentucky 62 / 40 / 38, Liberty 20 / 49 / 50; Power-4 minus the rest 3.68 / 7.13 / 5.98; non-Power-4 teams in the top 25 7 / 1 / 1" },
      { label: "v4.20, roster layouts and group weights (1,309 team-seasons 2016-2025; Spearman with the same season's / the next season's points strength)", value: "layout and weights through v4.19 0.876 / 0.646; v4.20 layout fitted 0.881 / 0.657 (leave-one-season-out 0.878); football prior 0.745 / 0.554; equal per starter 0.742 / 0.560; fitted + equal (shipped) 0.834 / 0.624; fitted + prior 0.834 / 0.617; team stats alone 0.937 / 0.686" },
      { label: "v4.20, starter share and rating floor (fitted weights)", value: "share 0.80 / 0.85 / 0.90: 0.880 / 0.881 / 0.881; floor 0 / 40 / 55: 0.881 / 0.881 / 0.880" },
      { label: "v4.20, the position-weighted half beside the slot score (it counts the line unit again)", value: "slot score alone 0.834 / 0.623, weighted half alone 0.762 / 0.563, 60/40 mix 0.815 / 0.607" },
      { label: "v4.20, each reading's Spearman with the NEXT season's points strength (1,306 team-seasons)", value: "roster 0.623, stats 0.686, results 0.731; old 60/40 blend 0.670; equal thirds 0.707; shipped 0.30 / 0.20 / 0.50 0.716; non-negative least squares leaving each season out 0.729 (all-seasons weights roster 0.06, stats 0, results 0.94); the readings correlate 0.85 (roster, stats), 0.84 (roster, results), 0.94 (stats, results)" },
      { label: "v4.20, a season in progress: strength AFTER the cut on [results so far, last season's roster, last season's strength], cuts after weeks 4 / 6 / 8 / 10", value: "R2 results alone 0.50 / 0.53 / 0.51 / 0.49; last season's roster alone 0.37 / 0.34 / 0.31 / 0.29; all three 0.58 / 0.57 / 0.54 / 0.52; results share of the weights 0.52 / 0.62 / 0.61 / 0.64" },
      { label: "v4.20, power backtest and rating-alone backtest (validate_rankings.py)", value: "power 71.3% / 13.27 -> 71.5% / 13.24; last season's rating alone 63.2% / 15.11 -> 64.5% / 14.81" },
      { label: "v4.20, 2026 through week 8: overall rank (roster / stats / results rank), before -> after", value: "Kansas State 11 -> 27 (6 / 11 / 40), Nebraska 7 -> 17 (9 / 8 / 26), Kentucky 40 -> 24 (10 / 55 / 20), Boise State 23 -> 44, LSU 1 -> 1; power ranks 58, 19, 14, 17, 2; the headline correlates 0.987 with points strength" },
      { label: "v4.21, each reading's Spearman with the NEXT season's points strength (1,306 team-seasons), shipped blend", value: "roster 0.623, stats 0.686, results 0.731; the old 60/40 blend 0.671; 1/6, 1/6, 2/3 0.724; best on a grid (all results) 0.731" },
      { label: "v4.21, held-out R2 of the strength after the cut on last season's strength / points so far / both / both + the stats half built from per-game box scores, cuts after weeks 6 / 8 / 10, 2017-2025", value: "0.451 / 0.441 / 0.399; 0.565 / 0.557 / 0.510; 0.591 / 0.586 / 0.536; 0.591 / 0.586 / 0.536" },
      { label: "v4.21, the same with a cut-time roster reading (2021-2025 cut runs)", value: "0.580 / 0.580 / 0.559 for points + last season on 2021-2025 (n = 661 per cut); + the stats half -0.001 / 0.000 / 0.000; + the cut roster +0.001 / -0.001 / -0.002 (--cut-roster)" },
      { label: "v4.21, box score against scoreboard, 2026 through week 8: points margin per game (rank of 139) / yardage margin per game (rank)", value: "Kansas State +11.7 (35) / +133 (17); Nebraska +20.1 (10) / +159 (11); LSU +24.1 (6) / +252 (2); Kentucky +8.1 (55) / +24 (75)" },
      { label: "v4.21, Kansas State and Nebraska by stretch", value: "Kansas State +35 points and 491 yards a game against Nicholls, Washington State and Tulane, then -6 (398 gained, 397 allowed) against the next four; Nebraska +35 and 521 yards against Ohio, Bowling Green and North Dakota, then +9 (362, 306)" },
      { label: "v4.21, a stats half from per-game box scores with game-by-game opponent adjustment", value: "held-out R2 0.435 against 0.500 for the shipped style at the week-8 cut; Kansas State 15th, Nebraska 3rd, LSU 1st on it" },
      { label: "v4.21, live 2026 headline rank before the weights -> after: LSU / Nebraska / Kentucky / Kansas State / Boise State", value: "1 / 17 / 24 / 27 / 44 -> 1 / 18 / 26 / 31 / 49 (power 2 / 19 / 14 / 58 / 17, unchanged)" },
      { label: "The trap", value: "avg_top() returned a hard-coded 50.0 when a position had no rated players; with OL withdrawn that makes 40% of run offence an identical constant" },
      { label: "Line ratings computed", value: "2,295 team-seasons, 2008-2025, median 61-73 per season with no era trend; none for an unplayed season" },
    ],
    limits: `**Forward prediction is weaker without SP+.** On the next season's margin the new rating scores
      0.518 against 0.545 and sits below carrying last year's margin forward (0.529). It describes a season
      well (0.880) and predicts the next less well. A preseason rating that also looked at last year's team
      result would likely help; that is a separate, unbuilt and untested change.

      **Offense and defense are less sharp than SP+'s** (0.806 and 0.827 against 0.847 and 0.857).

      **The roster is only as good as the player ratings,** weakest in the defensive front seven and
      without any offensive-line player rating. The team stats are adjusted for the schedule only through points-based strengths (below). The 60/40 weights were
      chosen once and not tuned to the outcome used to judge them.

      **A season in progress is provisional** and a part-season sample.

      **The player ratings no longer use SP+ either:** since v4.17 their opponent adjustment is our own
      opponent strength (see that entry).

      **The schedule adjustment is linear and large at the ends:** a team that played mostly FCS and weak opponents
      moves by up to 21 OVR points (schedules run from -13 to +8 points per game across 2008-2026, few teams at the ends).
      **The strengths are made from points,** so the stats half now depends on the results of its opponents' games,
      including the games against that team; the test shows no accuracy cost, not that this is zero.
      **A season in progress** has 7 or 8 games of schedule and takes the coefficient fitted on whole seasons. Per-game team yards and third downs ARE on file in the API cache (/games/teams, 2014-2026; this entry said they were not until v4.21), so the stats half can be backtested at a cut: adding it to points so far and last season adds 0.000 of held-out R2 at weeks 6, 8 and 10.
      **The part-season shrink was calibrated on a stand-in** (per-game efficiency, line-yard and points data) before that was noticed and has not been re-fitted on the published stats half. It also pulls the
      Power-4 over Group-of-6 gap in 2026 from 7.13 to 5.98 rating points, since level is part of what an early reading overstates.
      **Kansas State and Nebraska stay in the top 11 through week 8:** Kansas State's starters rank 21st but its position-weighted half
      ranks 2nd (line unit 87, special teams 85). The line unit's spread across teams is 15 points and special teams' 7.5, against 2-5 for each player
      term; whether they belong at that scale in a part season is open.

      **v4.21: the headline is two thirds results.** It describes what a team has done more than what it is made of, and the stats half is 0.94 correlated with the results
      reading, so the two are partly the same information. The weights are the owner's setting (results 2/3, roster 1/6, stats 1/6), checked by a gate (each of roster and stats at least 0.1, within 0.02 of the best next-season
      Spearman); the best blend on a grid is all results (0.731 against 0.724). Boise State (49th, power 17th) and Nebraska above Kentucky are the cases the results reading's conference level leaves; the level is on for the 2026 Pac-12, a new league. The level of finished seasons fell by 3.8 on average. The conference gap in the
      2026 headline (SEC, Big Ten, Big 12, ACC minus the rest) is 11.6 points against about 7.5 that games implied in the v4.18 measure, so it may over-separate. The roster
      reading at week 8 cannot be backtested (no historical cut ratings) and the weights come from finished seasons. The explainable group weights cost 0.047 of same-season fit against the pure fit.`,
    alternatives: [
      { label: "Keep SP+ in the headline (0.5 / 0.3 / 0.2)", basis: "the previous formula",
        status: "rejected", note: "Fits and predicts better (0.884 and 0.545 against 0.880 and 0.518) but is half an outside number; the owner chose the explainable rating. The cost is stated above." },
      { label: "Rebuild preseason offense and defense from the position sub-ratings alone", basis: "points per game, weeks 1-8 of 2026",
        status: "rejected", note: "Spearman 0.364 against 0.360 for the overall repeated; the old preseason split carried no information. Superseded: the split now uses the roster's offensive and defensive halves directly." },
      { label: "Drop the position-weighted half, or its line unit, from the roster half", basis: "finals 2016-2025, Spearman with scoring margin",
        status: "shipped (v4.20)", note: "Rejected in v4.18 (0.806 without the weighted half against 0.817 with both) when the line unit lived only inside it. In v4.20 the line unit is a group of its own in the slot score, so the weighted half counts it again and the slot score alone scores 0.834 against 0.815 for the mix." },
      { label: "Replace the stats half with our own points strength", basis: "scripts/validate_stats_schedule.py",
        status: "superseded (v4.20)", note: "Rejected in v4.18 because it would put results in a rating that power adds again. v4.20 keeps the stats half and adds results as a third reading, and gives power the old roster-and-stats rating as its rating part so nothing is counted twice." },
      { label: "A headline that is results alone", basis: "scripts/validate_team_overall.py",
        status: "rejected", note: "Best next-season Spearman (0.731), but the rating would stop showing the roster and the box score and would duplicate power." },
      { label: "A stats half rebuilt from per-game box scores, each game adjusted for its opponent", basis: "scripts/validate_team_overall.py (Part 3 helpers)", status: "rejected", note: "Held-out R2 0.435 against 0.500 for the shipped style at the week-8 cut, and Kansas State, Nebraska and LSU stay 15th, 3rd and 1st on it: a conversion gap, not a schedule artefact." },
      { label: "The v4.20 rule that every reading keeps at least 0.2", basis: "v4.20", status: "replaced", note: "Replaced by the owner's 2/3, 1/6, 1/6 with a floor of 0.1; the data do not ask for a floor (the best blend is all results)." },
      { label: "Football-prior or equal-per-starter group weights alone", basis: "scripts/validate_team_roster.py",
        status: "rejected", note: "0.745 and 0.742 against 0.881 for the fitted weights, same season. The shipped half-and-half scores 0.834." },
      { label: "Weight the adjusted stats half 0.5 or 0.6 instead of 0.4", basis: "scripts/validate_stats_schedule.py",
        status: "rejected", note: "62.8% / 14.98 and 63.3% / 14.97, gaps 7.87 and 8.65: a gain inside noise, and the 60/40 weights are not tuned to the outcome used to judge them." },
      { label: "Substitute the line-unit rating for the OL term", basis: "/stats/season/advanced",
        status: "shipped", note: "v4.3. More honest than averaging five recruiting ranks." },
      { label: "Renormalise instead of defaulting to 50", basis: "nothing new",
        status: "shipped", note: "v4.3, and now universal rather than an OL special case." },
    ],
    changelog: [{ version: "v4.11", change: "SP+ removed from the headline and from offense and defense; team stats refreshed before they are read; preseason offense and defense now differ." },
                { version: "v4.16", change: "The flat top-22 mean is replaced by a slot score: starters and depth of every position group, weighted by a fitted-then-shrunk set of weights. Offensive line unchanged (line unit inside the position-weighted half)." },
                { version: "v4.18", change: "The stats half is adjusted for the schedule faced (1.57 OVR per point per game, from our own opponent strengths); the roster half, the stats half, the schedule and the part-season weight are published in sub_ratings. Part-season readings of a season in progress are shrunk toward the league mean (0.78 at 7 games)." },
                { version: "v4.20", change: "The roster is scored by named starters and depth (line unit as a group, kickers light) and the position-weighted half leaves the roster reading; a results reading (opponent-adjusted points) is added, so the headline is 0.30 roster + 0.20 stats + 0.50 results; power keeps the old roster-and-stats blend as its rating part. results_half, results_points and play_rating are published in sub_ratings." },
                { version: "v4.21", change: "The headline weights are results 2/3, roster 1/6, stats 1/6 (the owner's setting). The live file carries the three readings for the Compare screen." }],
    source: "scripts/10_compute_team_ratings.py (compute_team_splits, group_scores, slot_score, build_schedule_map, build_strength_map) · utils/opponent_strength.py (schedule_faced, team_strength) · scripts/validate_team_roster.py · scripts/validate_team_overall.py · scripts/validate_stats_schedule.py · scripts/validate_early_reliability.py · tests/test_schedule_adjust.py · tests/test_team_ratings.py · tests/test_slots_and_pace.py · docs/FORMULAS.md §6",
  },

  {
    id: "opponent-strength",
    group: "ratings",
    title: "Opponent strength: how good the opponent was, from our own results",
    summary: `Every game a player played is scaled by how good the opponent was on the side he faced: the opposing
      defense for an offensive player, the opposing offense for a defender. Until v4.17 that was SP+. It
      is now an offense rating and a defense rating for every team, solved from the season's own
      results, with a conference level underneath. A game against a non-FBS opponent counts at a fixed 0.85.
      Nothing outside goes in, and no player rating goes in either, so the player ratings can use it
      without a loop.`,
    inputs: [
      { name: "Games", source: "games.json: one missing score is a shutout (0)", coverage: "2008-2026, postseason included" },
      { name: "Conference of each team each season", source: "team_records.json", coverage: "FBS teams by season" },
    ],
    formula: `points(team i vs opponent j) = mu + off_i + dfn_j + home
  one row per team per game
off_i = conference offense level + team deviation
dfn_j = conference defense level + team deviation
  ridge: team 3, conference 0.5 (in games of prior)
weights: postseason 1.0, cross-conference 1.5
z = strength / (sd across FBS teams), per side
multiplier = 1 + 0.35 z  for z >= 0
           = 1 + 0.12 z  for z < 0
  z clipped to +-2
non-FBS opponent: a fixed 0.85, every position, both sides of the ball
a season with no team_records yet (one in progress): conferences from the teams table`,
    reality: `The strengths are put on the SP+-like scale the multiplier read before (mean 27, one standard deviation
      7.02) so the multiplier and the frozen anchors are unchanged. An opponent that is not an FBS team
      of ours is the pooled FCS team (about 24 points per game below an FBS average), not an average
      team as before. For a season in progress the strengths come from the games so far.
      **Fixed in v4.20: a season in progress had no opponent adjustment at all.** team_records is harvested after a season, so build_opponent_map(2026) returned
      an empty map and every live game got a multiplier of 1.0 (Kenny Minchey recomputed at 1.0 matches the live file, 80.2; with the map his Alabama, LSU, Oklahoma and Texas
      A&M games count 1.53 to 1.63 and he rates 84.8). It now falls back to the teams table's conferences when a season has no records at all; a finished season is untouched.
      **An FCS game counts at a flat 0.85,** the owner's setting (it was the pooled FCS team through the FBS curve, about 0.76, and 1.0 in the broken live run). Measured on
      157,491 offensive player-games 2016-2025, the same players score 1.13 times as much against FCS as against FBS opponents (QB 1.10, RB 1.24, WR 1.10, TE 1.07; a relabelling placebo
      gives 1.003); that equalises at 0.88, or 0.95 once the FBS games carry their own multiplier, so 0.85 is harsher than the data ask for. scripts/validate_fcs_weight.py reproduces it.
      **The cross-conference weight in the code is 1.5, not the 1.0 this entry gave until v4.18.** The grid
      below scored 1.0 best (70.0% against 69.6% at 1.5, a difference inside noise); 1.5 is what ran for the
      player ratings and what still runs. Moving it changes every player rating, so it is left for its own pass.`,
    why: `The owner ruled out SP+ and said strength of schedule and conference should be our own. SP+ was also
      soft on weak opponents and left FCS games at 1.00. The settings were chosen by prediction, not by
      how a conference ought to look.`,
    evidence: [
      { label: "Weeks 1-8 strengths predicting every later regular-season FBS game, 2016-2025 (no 2020), calibrated leave-one-season-out, 36 settings", value: "winner 69.5-70.0%, margin error 12.97-13.53; power (with the rating prior) 70.6%; the differences among settings are within noise" },
      { label: "Conference level (ridge 0.1 to none)", value: "70.0% at ridge 3, 69.9% with none: a conference level adds nothing to prediction once team deviations are free, so it is kept weak (0.5)" },
      { label: "Weight on cross-conference games", value: "70.0% at 1.0, 69.6% at 1.5, 68.8% at 2.5: more weight does not help; 1.0 scored best and 1.5 is what ships (see reality)" },
      { label: "Season s strengths predicting season s+1, with the postseason at weight 0 / 0.5 / 1 / 2", value: "66.3% / 66.3% / 66.5% / 66.6%, margin error 13.83 / 13.79 / 13.78 / 13.79: a small, steady gain, so 1.0" },
      { label: "Player ratings recomputed 2022-2025 under each k pair: next-season Spearman of the team roster", value: "SP+ 0.441; own 0.35/0.12 0.440; 0.35/0.25 0.424; 0.30/0.30 0.418; 0.45/0.35 0.401" },
      { label: "Power-4 minus Group-of-6, top-22 roster rating, 2025", value: "3.68 before, 4.37 after; the games imply about 7.8" },
      { label: "Reproduction", value: "validate_opponent_strength.py prints the grid and the postseason table; the k comparison reruns scripts 06 and 07 with the CFB_OPP_K environment variables" },
    ],
    limits: `**The 0.85 FCS weight is a setting, not a measurement,** and it is applied to defense on offensive evidence only. **It changes finished seasons** (about 0.76 before). **It matches SP+ for prediction, not more.** It removes the outside number and the FCS-as-average error;
      it did not close the Power-4 versus Group-of-6 gap (4.4 of about 7.8 rating points). **Points are
      noisy early:** at week 8 a team has about 8 games, so in-progress strengths lean on the ridge and
      the conference level. **Points include garbage time.** **The postseason is thin:** opt-outs make a
      bowl roster differ from the season roster; its weight is the best of four tried, not a measured
      truth. **The pooled FCS team is one number for very different programs.** **No home advantage by
      team, no weather, no injuries.**`,
    alternatives: [
      { label: "SP+ as the opponent factor", basis: "the previous rule", status: "replaced", note: "Equal in prediction (0.441 against 0.440); outside number; FCS at 1.00." },
      { label: "Harsher penalty for weak opponents (k_lo 0.25-0.35)", basis: "reruns of 06 and 07, 2022-2025", status: "rejected", note: "Gap 4.4-5.5 points but the next-season fit falls to 0.424-0.401." },
      { label: "A larger cross-conference weight", basis: "weeks 1-8 backtest", status: "rejected", note: "68.8% at 2.5 against 70.0% at 1.0." },
      { label: "Betting lines as an input or a scorer", basis: "the owner's rule", status: "rejected", note: "Matching the market is not the goal; lines were used only to confirm that a missing score is 0." },
    ],
    changelog: [{ version: "v4.17", change: "Added: our own opponent strength replaces SP+ in script 06." },
                { version: "v4.20", change: "Fixed: a season in progress had an empty opponent map (multiplier 1.0 for every game). A non-FBS opponent now counts at a flat 0.85." }],
    source: "utils/opponent_strength.py · scripts/06_compute_edge_scores.py (build_opponent_map) · scripts/validate_opponent_strength.py",
  },

  {
    id: "low-game-players",
    group: "ratings",
    title: "Players with one game (two in a finished season): a small, capped rating; two games in a season being played: his own play",
    summary: `A production rating needs three productive games. A player with one or two (a rotation player, or one who was hurt) used to be
      rated from his recruiting grade alone, so a good stretch counted for nothing. He now gets a rating built from the recruiting grade
      and his stretch, weighted by how few games it was and how busy he was, and capped well below a star. Nothing is labelled provisional
      on his card; the card says how many games the number is built on.

      **Since v4.27, in a season being played, two games are enough for a rating from his own play.** The owner's rule, after Boise State's Max Cutforth went 24 of 32 for 448 yards and 7 touchdowns in two games and published at 43.8. He is rated like a three-game player: his per-game level through the anchors, then the three-game line of the part-season curve. One game, and two games in a finished season, stay on the rule below.`,
    inputs: [
      { name: "EDGE score for the games he has", source: "player_edge.json, field edge_all (script 06 keeps it where edge_score is withheld)", coverage: "2008-2026, players with one or two productive games" },
      { name: "Recruiting-based starting rating", source: "position average plus a step for his stars (the existing fallback)", coverage: "every player" },
    ],
    formula: `R_edge = edge_to_ovr(edge_all)                      the full-season anchors on sum / sqrt(games): the game count is in the number
rating = prior + w x (R_edge - mean R_edge of low-game players at his position and games), then 30 <= rating <= 72
w = 0.115 (1 game, quiet)  0.175 (1 game, busy)  0.173 (2 games, quiet)  0.209 (2 games, busy)      busy = 4 or more counted events
prior = position average + step for stars (unchanged); basis = blended

two games, season in progress (v4.27):
level  = edge_to_ovr(edge_all x sqrt(12 / 2))              his per-game level, as for three games or more
rating = a + b x level        (a, b) = PART_SEASON_CURVE[position family, 3 games]; basis = production`,
    reality: `A typical low-game player stays where he was, because the deviation is measured from his peers' mean. A stretch 20 points
      above them moves him 2.3 to 4.2 points; the largest move in the archive is 9.6. Players with three games or more are untouched (0 of 132,504 other
      player-seasons moved). The tier blend that used to follow (a bench-tier player went back to recruiting alone) is skipped for these players,
      or it would have taken the stretch out again. In a season in progress the rating is not rescaled to full-season pace: it is the same small adjustment.`,
    why: `The owner asked for players who shone in few moments to count, without overrating them and with a ceiling. How much a short stretch
      is worth was measured instead of assumed: the next season's earned rating is the only outside check on a few-game sample.`,
    evidence: [
      { label: "Low-game player-seasons 2016-2025 with an EDGE score / with an earned rating the next season", value: "16,583 / 5,621" },
      { label: "Slope of next season's earned rating on R_edge (both against position-season means)", value: "0.139 with one game, 0.197 with two; 0.085, 0.155, 0.157, 0.194 across quartiles of counted events" },
      { label: "Placebo: R_edge shuffled within position and season", value: "slope 0.011, against 0.167" },
      { label: "Leave-one-season-out margin error against the next season's rating", value: "8.550 with no stretch information, 8.444 with one weight, 8.443 with the four cells: the cells add nothing over one weight" },
      { label: "Recruiting stars, once the stretch is in", value: "coefficient -0.056: they add nothing to a next-season prediction for these players" },
      { label: "Who changed", value: "20,055 player-seasons 2008-2025, every one a low-game player; median change -0.4, 95th percentile +2.8, maximum +9.6 (the cap is 72); 19,030 moved from a recruiting to a blended basis" },
      { label: "2026 through week 8", value: "5,468 -> 7,583 rated players: 2,115 newly rated (1,326 with one game, 789 with two), mean 47.9, highest 69.4, 529 at 55 or more; 118 already rated on one or two games moved by up to 5.3" },
      { label: "Effect on team ratings, 2026", value: "111 of 138 teams moved, mean +0.05, largest 1.27; Kansas State 84.51 -> 84.46, Nebraska 85.23 -> 85.30" },
      { label: "Projection gates after the retrain", value: "offense 8.18 against naive 9.08, coverage 79.0%; defense 8.39 against 9.58, 76.8%: both as before" },
      { label: "Reproduction", value: "validate_low_game_weights.py prints the slopes, the cross-validation and the placebo; explore_low_game_players.py is the earlier survey" },
      { label: "v4.27: two games, against how he went on to play (mean error and bias), 2024-2025, 3,115 player-cuts with 3 or more later games", value: "the low-game rule 17.49 (bias -14.56); the three-game line 9.86 (+0.99); a line fitted for two games 9.91 (-0.25); the position's mean 10.92; the levels dealt to other players 11.27" },
      { label: "v4.27: the same, by recruiting grade", value: "no recruiting grade on file (817): the rule 27.13 (bias -27.09), the line 9.94. A grade on file (2,298): the rule 14.06 (-10.10), the line 9.83" },
      { label: "v4.27: by position family, the rule against the line", value: "DB 18.64 / 11.70; DL and EDGE 17.22 / 10.25; LB 16.81 / 10.11; QB 15.83 / 10.52; RB 14.38 / 9.05; WR and TE 18.54 / 7.25" },
      { label: "v4.27: the jump at his third game (5,672 player-cuts)", value: "mean size 15.75 under the rule, largest 45.3; 2.29 under the line, largest 22.8" },
      { label: "v4.27: at the top end, every season 2021-2025", value: "rated 80 or more by the line: 145 of 6,890 (2.1%), and they then played 4.77 below it; rated 85 or more: 20, 4.37 below. For the fitted two-game line: 15 at 80 or more, 0.72 above" },
    ],
    limits: `**A two-game rating is scored only on players who kept playing.** 11,531 of the 18,421 two-game player-cuts of 2021-2025 have fewer than 3 games left, and nothing can say what they would have done. Under the v4.27 line they publish at a mean of 63.6 against 49.7 under the rule: about 14 points higher. That is the rule's cost, and it is the survivor problem the "Publish the next-season prediction" alternative below was rejected for, in a milder form: a player with a level under 50 goes from 47.1 to 56.8.

      **It runs a little hot at the top:** a player the line rates 80 or more then plays 4.8 lower, against 3.6 for the curve at 3 games or more.

      **A short stretch is weak evidence:** the slope is 0.15 to 0.21, so even a very good stretch moves a player a few points and the cap rarely binds.
      **The outcome is next season's earned rating, which only exists for the 34% who go on to earn one:** the weights come from survivors and may understate or overstate those who never play again.
      **The four weights are a monotone summary, not extra precision.** **Snaps are not used:** snap counts cover too few defenders (15 of 43,008 since 2016), so volume is counted events.
      **The level is still the recruiting grade,** which carries no information for these players once the stretch is known (coefficient -0.056); it is kept so a typical low-game player does not move.
      **A player with no recruiting grade still starts near 40 on the rule:** a missing grade is read as zero stars, 33 points below the position average. Under the rule that now applies only to one game and to finished seasons, but it is the same defect, and "missing means unknown" says it should not be there. Listed in v4.24 and still not fixed.
      **Quality of the opponent is in the score, garbage time is not removed.** **Pre-2016 defenders have no per-game rows and are unchanged.**`,
    alternatives: [
      { label: "v4.27: a line fitted for two games", basis: "validate_two_game_rating.py", status: "rejected", note: "9.91 against 9.86 for the three-game line, with a slope of 0.17 to 0.45 against 0.30 to 0.58, so how he played would count for less, and six more constants. Its bias is better (-0.25 against +0.99, and it does not run hot at the top), so this was a judgement: the owner asked for a rating based on performance. Max Cutforth would be about 75.6 instead of about 82.8." },
      { label: "v4.27: his own level, believed entirely", basis: "validate_two_game_rating.py", status: "rejected", note: "12.95, bias -4.78; it misses by 7 more on a level under 60 and runs 7.9 hot at 75 and up." },
      { label: "v4.27: keep the rule and replace a missing recruiting grade with a position average", basis: "next-season earned ratings, 1,197 players with no grade", status: "blocked", note: "Those players were rated 35.5 and earned 66.7 the next year; recruited players went 54.4 to 63.9 (the gap 21.7, shuffled 0.4). Correcting the level cuts their miss from 31.2 to 6.2. The owner chose the performance rating instead for two games, so this stands only for one game and finished seasons." },
      { label: "Rate a one- or two-game player by the full-season formula alone", basis: "R_edge", status: "rejected", note: "R_edge averages 39.6 against a recruiting prior of 48.2: the sqrt(games) in the score already counts a short stretch as small, and the formula alone is a worse level than the prior." },
      { label: "Predict next season's rating directly and publish that", basis: "the next-season calibration", status: "rejected", note: "Survivors average 64; publishing it would give a typical bench player a starter's number." },
      { label: "A hard ceiling at a lower value, or none", basis: "estimate distribution", status: "shipped at 72", note: "The top 5% by estimate went on to rate 67.6 on average (90th percentile 80.8): 72 is a cap that rarely binds and never makes a star of a few games." },
      { label: "Label the rating provisional", basis: "the owner", status: "rejected", note: "The owner asked that it not be labelled; the card states the game count instead." },
    ],
    changelog: [
      { version: "v4.27", change: "In a season being played, two games are rated on his own play through the three-game line. One game, and two in a finished season, stay on this rule." },
      { version: "v4.19", change: "Added: players with one or two productive games are rated from their stretch and the recruiting prior, weighted by games and counted events, capped at 72." },
    ],
    source: "scripts/07_compute_player_ratings.py (low_game_rating, two_game_rating) · scripts/06_compute_edge_scores.py (edge_all) · scripts/validate_low_game_weights.py · scripts/validate_two_game_rating.py · tests/test_low_game_ratings.py · tests/test_two_game_rating.py",
  },

  {
    id: "qb-composite",
    group: "ratings",
    title: "Quarterbacks: half volume, half efficiency, with accuracy and turnover-heavy games counted",
    summary: `A quarterback's game score was yards plus 25 per touchdown minus 20 per interception, so a 400-yard game from 55 attempts beat a 280-yard game from 25 that
      moved the ball better. The score is now half that volume score and half the same score restated at the median 28 attempts, which rewards a passer who
      does more with each throw without making the median passer move. The blend was chosen on held-out data, not on any player.`,
    inputs: [
      { name: "Per-game passing line", source: "data/raw/stats.json, game_aggregate rows: passing C/ATT, yards, touchdowns, interceptions, rushing yards and touchdowns", coverage: "2008-2026 for every QB with a game row" },
      { name: "Opponent defense strength", source: "utils/opponent_strength.py", coverage: "multiplies each game after the composite" },
    ],
    formula: `V       = 1.05 passing yards + 0.6 rushing yards + 25 passing TD + 18 rushing TD - 20 interceptions     (the volume score; v4.21 tilt, was 1.0 / 0.7 / 25 / 20 / -20)
A       = V + 5 x (completions - season rate x attempts) - 30 x max(interceptions - passing TD, 0), floored at 0     (v4.28)
          season rate = completions / attempts over that season's QB games of 10+ attempts (0.593 to 0.631 by season)
A_norm  = A / max(attempts, 10) x 28
game score = 0.5 A + 0.5 A_norm          (the game counts only when V > 0, as before; other positions are untouched)
EDGE    = sum(game score x opponent multiplier) / sqrt(games)   then the frozen QB anchors`,
    reality: `**v4.28:** the accuracy and turnover terms moved 96.3% of QB player-seasons 2008-2025: mean -0.81, 5th percentile -2.78, 95th +0.26, range -9.2 (Arkelon Hall 2009) to +6.9. QBs at 90+ in 2019 / 2022 / 2024 / 2025: 10 / 9 / 6 / 6 -> 10 / 9 / 7 / 7; at 85+ 39 / 40 / 38 / 40 -> 33 / 37 / 35 / 37. No other position moved by more than 0.09 (pool rounding). A game whose new score falls below 0 is floored at 0 and still counts. The game grade's scale compresses near the top, so a high-volume game with one excess interception and high accuracy barely moves (Sam Leavitt at Alabama 96.1 -> 96.0); a turnover-heavy one does (Louisiana Tech 86.1 -> 82.8).
      The reference of 28 is the median attempts in a QB game, so a typical passer's score does not move and the frozen EDGE_OVR_ANCHORS still apply. The floor of 10 attempts keeps a three-throw
      relief appearance from being multiplied into a star turn. Every QB in every season is recomputed: 98% of QB player-seasons move (mean +0.65, 5th percentile -2.25, 95th +4.56, range -8.8 to +14.9), and
      QBs rated 90+ went 12 to 6 in 2022 and 6 to 4 in 2025 (7 to 7 in 2019). In week 8 of 2026 Mensah (10.5 yards per attempt) rates 91.0, Madsen (14 TD, 0 INT, 7.6 yards per attempt) 82.2, Minchey 86.2, Atkinson 87.5;
      the blend, the opponent map and the pace scale all moved these, and the entry on live ratings and the Build Log v4.20 separate them.`,
    why: `The owner asked that efficiency and impact count for more than volume for a quarterback. The test is whether they predict his offense's later points beyond what volume does. 824 QB-seasons 2017-2025, features from the games through week 8,
      outcome his offense's points over expectation (points scored plus the opponent's defensive strength) after week 8, last season's team offense as the control, leave-one-season-out.`,
    evidence: [
      { label: "Held-out R2, control + volume / control + efficiency / both (with the v4.21 tilt)", value: "0.3750 / 0.3813 / 0.3921; efficiency alone 0.2015 against volume alone 0.1782 (v4.20, before the tilt: 0.3766 / 0.3813 / 0.3927; 0.1813)" },
      { label: "Blend of the volume score with the same score at 28 attempts (lambda 0 / 0.25 / 0.5 / 0.75 / 1), with the tilt", value: "0.3750 / 0.3899 / 0.3983 / 0.3943 / 0.3804 (before the tilt 0.3766 / 0.3905 / 0.3970 / 0.3916 / 0.3776)" },
      { label: "Placebo: attempts shuffled across games within a season, at lambda 0.5", value: "0.3597, below the 0.3750 of volume alone, so the gain is the attempts, not the arithmetic" },
      { label: "Interception weight x1.5 / x2 / x3 at the shipped blend", value: "0.3994 / 0.4000 / 0.3994: no better than 0.3983, left at -20" },
      { label: "The game grade's own test (v4.27.4): same-game R2 of his offense's points over expectation that day, 15,785 games 2016-2025, interception weight x0 / x1 / x1.5 / x2 / x2.25 (ANY/A's -45) / x3", value: "0.3528 / 0.3657 / 0.3659 / 0.3627 / 0.3600 / 0.3487; picks shuffled across games, x2.25: 0.3444. Blend lambda 0 / 0.25 / 0.5 / 0.75 / 1: 0.2734 / 0.3295 / 0.3657 / 0.3659 / 0.3322" },
      { label: "One interception priced from the same game's points (passing yards, season fixed effects)", value: "-27.6 yards (seasons -20 to -34) against the shipped -19.0 and ANY/A's -45" },
      { label: "What an interception costs in the published 2026 game grade (1,402 QB games, 10+ attempts)", value: "1.78 grade points, the same as 20.4 passing yards: the grade carries the weight unchanged. A passing yard is 0.087 points, so 380 yards is about 33" },
      { label: "v4.21 tilt: a rushing yard against a passing yard on his offense's later points, leaving each season out", value: "0.68 (0.32 to 1.35 across seasons) against 0.70 before and 0.57 now; the owner's judgement, not a fit; held-out R2 0.3983 against 0.3970, so no accuracy cost" },
      { label: "v4.21 tilt: QB player-seasons moved 2008-2025", value: "6,201 of 6,317: mean +0.51, 5th percentile +0.03, 95th +1.06, range -3.8 to +8.6; QBs at 90+ 2019 / 2022 / 2025: 7 / 6 / 4 -> 10 / 9 / 6" },
      { label: "Points over expectation while he played (impact), alone / with the control", value: "0.4687 / 0.4979: the strongest predictor, and the team's offense, not his" },
      { label: "Live 2026 QB distribution, 85+ and 90+ share and spread, against the 2025 final", value: "16.6% / 2.1% / 11.9 against 13.2% / 1.3% / 11.5" },
      { label: "v4.28 shipped score (accuracy + turnover-heavy terms, floored), 15,737 counted games 2016-2025", value: "same-game R2 0.3707 against 0.3651 before; later-game 0.3990 against 0.3983; 300+ yard, 3+ interception, at most one touchdown games at the 33.2nd percentile (48.5th before) against their offenses' 35.4th" },
      { label: "v4.28 cost and checks", value: "agreement with NFL draft order, QB: 0.4493 -> 0.4429. Year-over-year persistence 0.556 -> 0.559 (share of ceiling 0.607 -> 0.609). Projection gates: offense 8.08 against naive 9.05, coverage 78.7%; defense 8.51 against 9.62, 77.9%" },
      { label: "Reproduction", value: "scripts/validate_qb_composite.py" },
    ],
    limits: `**The gain is small:** 0.020 of held-out R2. **It moves every QB in every season,** and lowers the high-volume ones (QBs at 90+ fell in 2022 and 2025). **The outcome is a team result** (his offense's points), so the test cannot separate
      the quarterback from his line and receivers; that is also why points scored while he played are not an input. **The blend is one number (0.5)** fitted on five seasons of one outcome. **Rushing is scaled with passing,** so a
      running quarterback's rush yards are restated at 28 attempts too. **Madsen and Minchey rise, but not to 83-87 on efficiency alone:** Madsen's 7.6 yards per attempt ranks 68th of 169 QBs; his 14:0 touchdown-to-interception line is real and the score values it
      little. **RB, WR, TE and defense scores are not changed** and have not been tested for the same question.`,
    alternatives: [
      { label: "Add points scored while the QB played (impact) to the score", basis: "validate_qb_composite.py", status: "rejected", note: "Predicts best (0.4687 alone) but is the team's offense; it would turn QB ratings into team ratings and make the roster reading partly a result." },
      { label: "Double or triple the interception weight", basis: "same", status: "rejected", note: "0.3985 and 0.3978 against 0.3970: nothing." },
      { label: "Charge -45 per interception in the game grade (ANY/A), v4.27.4", basis: "the same-game test", status: "rejected", note: "Raised by the owner (Sam Leavitt, 0 TD and 1 INT at Alabama graded 96.1). It describes the day worse, 0.3600 against 0.3657, and predicts later games no better. A 3-interception game would fall about 6 grade points; what lifts such games is passing volume, which the blend already weighs at its best value." },
      { label: "Charge -30 per interception (x1.5), v4.27.4", basis: "both tests", status: "rejected", note: "0.3659 against 0.3657 on the same game and 0.3994 against 0.3983 later: inside the noise, and about 2.7 grade points on a 3-interception game. Close to the fitted price (-27.6), so it is the setting to take if the weight is ever reopened." },
      { label: "All efficiency (lambda 1)", basis: "same", status: "rejected", note: "0.3776, no better than volume alone (0.3766); a half blend beats both." },
      { label: "Volume only (before)", basis: "the previous score", status: "replaced", note: "0.3766." },
      { label: "Weight a rushing yard at its held-out value (about 0.68 of a passing yard) or leave 0.70", basis: "validate_qb_composite.py", status: "rejected", note: "The estimate is noisy (0.32 to 1.35 by season); the owner's tilt (1.05 and 0.6) is small and costs no accuracy, so it ships as a judgement." },
    ],
    changelog: [{ version: "v4.20", change: "Added: a QB game score is half the volume score and half the same score at the median attempts (floored at 10)." },
                { version: "v4.28.1", change: "A season of counted games whose every score floored at 0 is rated at the bottom (MIN_COUNTED_EDGE), not read as missing: one 2020 QB 62.65 recruiting -> 55.25 production; three 2026 backups rated again." },
                { version: "v4.28", change: "Accuracy (5 per completion over the season's rate) and turnover-heavy games (30 per interception beyond passing TD) enter the score before the blend; floored at 0. Owner's request; measured on both tests." },
                { version: "v4.21", change: "Minor tilt toward passing volume: passing yards 1.05 (was 1.0), rushing yards 0.6 (0.7), rushing touchdowns 18 (20)." }],
    source: "scripts/06_compute_edge_scores.py (_off_stat_composite, QB_EFFICIENCY_BLEND) · scripts/validate_qb_composite.py · tests/test_player_inputs_v420.py",
  },

  {
    id: "earned-ranking",
    group: "team",
    title: "Earned: the order Rankings opens on, with wins and losses counted first",
    summary: `Power says how good a team is, and it rewards margin, so in 2026 through week 10 it had two-loss Alabama first, ahead of the Georgia
      team that beat it, and three-loss LSU seventh. The owner's objection was not that power predicts badly: it was that a ranking should not read
      that way. Earned is a second number beside power that answers a different question, what the team has done. Every game is worth 12 for a win or minus 12
      for a loss, plus the margin up to 7, and all games are solved at once against the opponents played. Since v4.29 a conference championship, bowl or playoff game counts as one and a half
      games, and power-conference teams carry the gap their results have shown over the rest. Nothing about a team's players or last season goes in.
      Rankings opens on it. Power, the games-only method and the rating are one chip away, and no rating changed.`,
    inputs: [
      { name: "Games", source: "data/raw/games.json, regular season, bowls and playoff, both teams FBS", coverage: "2008-2026; 2026 through week 14" },
    ],
    formula: `value(game)  = clip(margin, +-7) + 12 if won, - 12 if lost            (from the team's side; a tie is 0)
earned       = ridge solution over all teams and games at once, with a home edge        (lambda = 2)
             = utils/results_rating.power_components with every rating part 0, cap 7, bonus 12
weight(game) = 1.5 for a conference championship, bowl or playoff game, else 1
power gap    = one more unknown: power-conference teams against the rest   (lambda = 75), centred so an average team is 0
earned_pre   = the same without the bowls and the playoff: what the playoff picture seeds by
shown        = from week 8 of a season being played
a team with no FBS game has no number, not a zero`,
    reality: `The solve is power's own solve with different constants and no rating part, in every season, finished or not. Script 10 writes earned_rating beside power_rating; script 17 carries it to the live file and script 17b to each replayed week; script 12 exports it and each game's earned_value for the panel. A preseason list has no results, so it does not offer the chip. The panel shows every game's value and where the opponent stands in this same order.`,
    why: `A ranking is read as a verdict on what a team has done, and a number that predicts the next game well is not that verdict. Changing power to fit the verdict would have cost it accuracy and hidden the disagreement, so the two are published side by side. The constants are a judgement about what the order should reward, and they are labelled as that: see limits.`,
    evidence: [
      { label: "Higher-ranked team won, every later regular-season FBS game, 2016-2025 without 2020: after week 8 (2,912 games)", value: "power 69.99%, earned 68.27%; always the home team 57.35%; better record, with a fitted home edge, 67.17%" },
      { label: "The same, after week 10 (1,922 games)", value: "power 72.01%, earned 69.30%; always the home team 58.01%; better record, with a fitted home edge, 68.94%" },
      { label: "Mean miss of a margin fitted to the number, leave one season out", value: "after week 8 13.49 for power, 13.99 for earned; after week 10 13.21 and 13.76" },
      { label: "How the order behaves, per season at week 10, 9 seasons", value: "two-loss teams in the top 5: power 0.4, earned 0.0. Three-loss teams in the top 15: 1.4 and 0.2. Teams from outside the big conferences in the top 15: 1.6 and 2.3. Pairs in the top 25 ranked against their own head-to-head result: 6.9 and 5.8" },
      { label: "2026 through week 10, power to earned", value: "Alabama 1 to 6, LSU 7 to 19, Liberty 13 to 25, New Mexico 15 to 17, Boise State 9 to 8; 46 of 138 teams move 10 or more places; 21 of the top 25 are shared" },
      { label: "The committee's 12 in each order's top 12 (a reference, never an input)", value: "2024 and 2025: power 8 and 8, earned 10 and 9" },
      { label: "Does the loss column predict later games beyond points? Margin on the power gap, home and the loss difference", value: "each extra loss is worth +1.83 points after week 8 and +1.54 after week 10 (shuffled -0.01, sd 0.16): at equal power, the team with more losses did better afterwards, so power already counts a loss for more than it predicts" },
      { label: "A team ranked above one that beat it, top 25: the later error of the winner minus the loser's", value: "after week 8, 43 pairs, -0.86 (s.e. 1.66, sign-flip placebo p = 0.61); after week 10, 62 pairs, -2.34 (s.e. 1.76, p = 0.21). No sign the head-to-head winner was underrated; too few pairs to rule out a small effect" },
      { label: "v4.29: the power gap and the 1.5 weight", value: "later games after week 10, 70.70% to 70.80%; the national champion first in 12 of 12 final orders, 2014-2025, against 6 of 12 (scripts/validate_earned_big_games.py)" },
      { label: "Reproduction", value: "python scripts/validate_earned_ranking.py prints every number above and the 108-setting sweep" },
    ],
    limits: `**The two constants were searched for an answer.** The owner set four conditions on 2026 through week 10: Alabama outside the top 5, LSU outside the top 15, Liberty and New Mexico outside the top 15. 43 of 108 settings of cap and bonus meet them, every one with a cap of 7 or lower, and cap 7, bonus 12 has the lowest average miss among the settings near the best hit rate. So its fit to 2026 is evidence of nothing. What can be read is the backtest above and how the order behaves in other seasons.

      **It predicts worse than power, by 2.7 points of winners after week 10.** That is why it does not replace power.

      **It is close and it moves.** Alabama is 6th by 0.05 points behind Georgia, so one result can flip it, and under the same constants through week 9 Alabama was 12th and LSU 9th. Oregon, 6-3, is 15th.

      **Head-to-head is not a rule here.** A win over a team counts through the solve, not as a tie-break, so a team can still sit above one that beat it: 5.8 pairs a season in the top 25 (9 in 2026 through week 10, against 11 on power), and Alabama sits above Tennessee.

      **Teams from outside the big conferences rise a little** (2.3 in the top 15 a season against 1.6), because a margin that counts less gives a strong schedule less room to show itself.

      **The gap and the 1.5 (v4.29) are judgements too.** They were set for the owner's view of Boise State in 2026 and of what a title game is worth. All power conferences share one gap, so the SEC and the ACC are treated alike. The numbers above that compare earned with power are from v4.27, before both.`,
    alternatives: [
      { label: "Change power's own constants to these", basis: "the same backtest", status: "rejected", note: "Winners 72.0% to 69.3% after week 10 and 46 teams moved 10 or more places. A separate number gives the order the owner wanted and costs power nothing." },
      { label: "Win bonus 14, cap 28", basis: "the sweep", status: "rejected", note: "71.5% after week 10; Alabama 3rd and LSU 9th: does not meet the conditions." },
      { label: "Cap 14, bonus 14", basis: "the sweep", status: "rejected", note: "70.0%; Alabama 4th and LSU 15th: does not meet them." },
      { label: "Wins and losses only (cap 0), opponents kept", basis: "the sweep", status: "rejected", note: "68.6%, Alabama 6th and LSU 20th. It meets the conditions but throws away margin altogether for 0.7 points fewer winners than cap 7, bonus 12." },
      { label: "Fewest losses first, power within", basis: "the same backtest", status: "rejected", note: "69.7%, Alabama 12th and LSU 33rd, with 8-1 Liberty and New Mexico above Alabama: it ignores who the losses and wins came against." },
      { label: "Cap blowouts in the results reading at 21 or 28", basis: "scored on later games", status: "rejected", note: "Mean miss 13.07 rises to 13.13 and 13.21 after week 10, and LSU stays 2nd on the headline." },
      { label: "Turn the conference level off in the results reading", basis: "scored on later games and on 366 postseason cross-conference games", status: "rejected", note: "Moves LSU to 4th and Alabama to 5th on the headline at no measured cost (72.2% against 71.8%, miss 13.09 against 13.07), but it was declined in v4.21 as too large a change, and the league level holds up: SEC teams beat their number by 1.6 in bowls (s.e. 1.8) and the league is 28-2 outside conference in 2026." },
      { label: "A conference term in the earned solve (ridge 8), v4.27.4", basis: "scripts/validate_earned_variants.py", status: "experiment", note: "Winners after week 10, 2016-2025: 71.01% against 70.70%. 2026 through week 11: Boise State 8th to 15th, Texas Tech 12th to 10th, Wake Forest 13th to 12th, Indiana 10th to 11th, and the SEC back up (LSU 26th to 18th, Florida 22nd to 16th, Ole Miss 25th to 17th). The SEC went 28-2 against other FBS conferences and the Pac-12 9-16; without the term every team is shrunk toward average, which under-credits a schedule in the first and over-credits one in the second. The owner decides: it moves the ranking toward the owner's view of Boise State and away from the owner's view of the SEC." },
      { label: "Margin cap 14 in the earned order (with or without the conference term), v4.27.4", basis: "same", status: "experiment", note: "The best backtest of the variants: 71.64% (mean miss 13.51; 13.47 with the term). Boise State 9th (16th with the term); LSU 17th (12th with the term), which breaks the v4.27 condition that LSU stay outside the top 15." },
      { label: "Count FCS games (one pooled FCS team), more or less shrinkage, win bonus 8 or 16, v4.27.4", basis: "same", status: "rejected", note: "70.54% to 70.96% against 70.70%, and Boise State stays 7th to 9th: none answers the question that prompted it." },
      { label: "A level for every conference (ridge 25), v4.29", basis: "scripts/validate_earned_conference.py", status: "rejected", note: "Texas at 10-3 rises to 3rd and LSU at 7-5 to 24th; 3.4 places off the committee in 2026 against 2.2 for the single gap. The owner chose the gap." },
      { label: "A head-to-head tie-break", basis: "the later-game test above", status: "rejected", note: "No predictive signal to justify it (-2.34, p = 0.21). Not built; the owner may want it as a presentation rule regardless." },
    ],
    changelog: [{ version: "v4.30", change: "No change to the number. What If solves the same order in the browser with changed scores; it turns itself off if it stops matching the published one." },
      { version: "v4.29", change: "A measured power-conference gap; title, bowl and playoff games count 1.5 times; shown from week 8." },
      { version: "v4.27", change: "Added: the earned order, the default on Rankings, beside power. No rating moved." }],
    source: "utils/results_rating.py (earned_ratings, EARNED_CAP, EARNED_BONUS) · scripts/10_compute_team_ratings.py (attach_power) · scripts/17_live_season.py · scripts/17b_weekly_progression.py · scripts/12_export_frontend_json.py · js/menuWeekly.js · js/menuScreensLeague.js (menuEarnedPanel) · js/menuWhatIf.js (the same solve in the browser) · scripts/validate_earned_ranking.py · tests/test_earned_ranking.py",
  },

  {
    id: "power-rating",
    group: "team",
    title: "Power: how good a team is (our rating, then what the team has done)",
    summary: `The team rating says how good a team's players and stats are. It never looks at a scoreboard, so
      ranked alone it put LSU first with two losses and Kansas State eighth at 3-3. Power, one chip over on Rankings since v4.27 (the screen opens on the earned order), has
      two parts that add: a RATING part (what the rating says the team should do) and a RESULTS part (how much better or
      worse it has actually played than that). Both are in points per game above an average FBS team. Nothing
      external goes in: no SP+, no strength of schedule, no strength of record. The schedule enters only through
      our own ratings of the opponents, and a win over a team our ratings call weak earns little while a loss to a
      team they call strong costs little. The Rankings screen shows the two parts and every game behind the second.`,
    inputs: [
      { name: "Team rating", source: "script 10 (the season's own roster ratings and team stats)", coverage: "every rated team-season; for a season in progress, the rating to date" },
      { name: "Games", source: "data/raw/games.json, regular season, both teams FBS (bowls and the playoff are listed beside power and not counted)", coverage: "2008-2026; 2026 through week 12" },
    ],
    formula: `rating part  = 0.98 * (team rating - mean team rating)     [0 for every team while the season is being played, v4.22]
value(game)  = clip(margin, +-28) + 8 if won, - 8 if lost            (from the team's side)
expected     = (rating part - opponent's rating part) +- home edge
results part = ridge-shrunk average of (value - expected) over the team's games        (lambda = 2)
power        = rating part + results part                              (points per game vs an average team)`,
    reality: `The results part is solved for all teams together (a ridge regression), so an opponent's own results
      move what its games are worth, but the per-game table on the Rankings screen is computed from the ratings
      alone, so its OVER values average to roughly the results part, not exactly. **A season being played (v4.22) is ranked on the games alone by default, and v4.23 puts a method button on Rankings:** Games only, Rating + games (the rating part, 0.98 points per point of the roster-and-stats play rating, plus the results part solved against it; script 10 publishes it as power_blend) and Rating (the headline). A played season offers Power and Rating. The first is what is described next: script 10 passes the same quality to every team, so the rating part is 0.00 for all 138 teams and power equals the results part. A finished season keeps the rating part. A conference part exists in the code
      and is switched off (see limits). A projected season has no games and is ranked on the rating part alone.`,
    why: `A ranking has to answer both how good a team is and what it has done, and the two must be read against
      each other: a result means something only against what the teams were expected to do. So each team starts from its
      rating and its results move it up or down by how much they beat or missed that. Starting from the rating (rather than
      from zero) is what stops a team in a weak conference from being credited as if its opponents were average. The win bonus
      is what makes a win or a loss stand for something beyond the score, and its cost is measured. Every constant comes
      from one backtest (below) and is reproduced by scripts/validate_rankings.py.`,
    evidence: [
      { label: "Winner picked correctly on every later FBS game after a week-8 cut, 2016-2025 (not 2020), n = 2,781, calibrated leave-one-season-out", value: "home team always 56.8%; our rating alone 62.5%; power 70.7%" },
      { label: "Margin error (mean absolute points)", value: "always the average 15.75; rating alone 14.80; power 13.12" },
      { label: "Placebo: the results parts dealt to the wrong teams", value: "57.7% and 15.68: worse than the rating alone, so the results part is real signal, not re-weighting" },
      { label: "The win bonus", value: "with it 70.7% and 13.12; without it 70.0% and 13.03. It buys 0.7 points of winner accuracy for 0.09 points of margin error" },
      { label: "The conference level (measured from out-of-conference games)", value: "with it 70.8% and 13.06; without it 70.7% and 13.12: a gain of 0.1 point, too small to carry a visible effect. In 2026 it would add +9.7 to every SEC team and -6.5 to every MAC team on 8 weeks of data. It is switched off." },
      { label: "Why a weak conference's teams can still rank high: our player ratings under-separate levels", value: "2016-2025: Power-4 teams' roster ratings average 87.2 and Group-of-6 teams' 83.4, a gap of 3.8 rating points, which at 0.98 points per rating point is 3.7 points a game; the games say the gap is 7.7 points a game. The rating separates the levels by about half of what results do." },
      { label: "Liberty, 2026 through week 8", value: "rating 83.3 (34th); results +9.2 from beating Ball State by 36, Sam Houston by 32, Kennesaw State by 28 and others whose ratings (71 to 77) are close to its own, so those wins read as large over-performance; power 22nd" },
      { label: "2026 through week 8", value: "LSU rating rank 1, power rank 3 (rating +12.7, results +9.3); Kansas State rating rank 8, power rank 62 (results -7.4: 4-3 with losses by 5, 19 and 11)" },
      { label: "Reproduction", value: "python scripts/validate_rankings.py refits the rating slope and exits 1 if it drifts more than 10% from BETA" },
      { label: "v4.22: the rating part removed while a season is played. Week-8 cut, 2016-2025 without 2020, 2,858 later FBS games, calibrated leave-one-season-out", value: "last season's rating as the prior 71.5% and MAE 13.24; flat prior (games alone) 71.2% and 13.44; placebo with the results dealt to the wrong teams 59.9% / 15.96 and 57.4% / 16.24; home team always 57.0%; always the average margin MAE 16.24. The cost of dropping the prior is 0.3 points of winner accuracy and 0.20 points of margin error." },
      { label: "v4.23: how the three live methods differ, 2026 through week 9, 138 teams", value: "rank correlation (Spearman): games and rating + games 0.984, games and rating 0.866, rating + games and rating 0.933; 29 teams are 10 or more places apart between games and rating + games, 74 between games and the rating. Boise State 10th by games, 18th by rating + games, 47th by the rating; Kansas State 74th, 58th, 31st. The rating + games method is not backtested with the play rating as its prior (only last season's rating was: 71.5% against 71.2% for games alone)." },
      { label: "v4.22: 2026 through week 9, power rank before and after (138 teams)", value: "Spearman 0.984 between the two orders, 29 teams move 10 or more places. LSU 2 to 2, Alabama 3 to 4, Boise State 18 to 10, Kansas State 58 to 74, South Carolina 28 to 38, Oregon 27 to 30, Kentucky 15 to 21, Nevada 85 to 69, Fresno State 81 to 65." },
    ],
    limits: `**Not a resume.** Power credits margin as well as winning, so a team that wins big can rank above an
      unbeaten team that wins close. The win bonus makes every win and loss count; it does not put an unbeaten
      record first. The earned order (v4.27) is the number for that question.

      **The rating under-separates competition levels** (3.7 against 7.7 points a game, above). The player ratings'
      opponent adjustment scales each game by how good the opponent's defense or offense is (script 06, still using SP+), and
      that adjustment is too soft for weak opponents (a floor of 0.76 against a bonus up to 1.70). The result is that
      Group-of-6 players are rated closer to Power-4 players than their results justify, which is why a team like Liberty
      rates 34th. Power's results part corrects for it only partly. Fixing it means changing the player ratings' opponent
      adjustment, which needs its own measured pass and is not done.

      **The weights come from one back-test** whose quality input was last season's rating. A season in progress now uses no
      rating part at all (v4.22), which is not what the back-test fitted: the slope and the ridge strength were fitted with a
      prior, and a flat-prior refit was not done. The measured cost of the swap is 0.3 points of winner accuracy.

      **Games alone is thin early.** After four games a team's power is four games of margin; it is not the stable reading of a
      full season, and nothing in the table says how thin. The ridge (lambda 2) is the only brake.

      **Early in a season results are thin.** The ridge keeps a team near its rating after a few games.

      **Only games between two FBS teams count.**

      **The postseason is not counted.** Bowls and the playoff appear in each team's game table marked POST, apart from the games that add up to the results part, with the same value and expected columns. Measured, they add nothing yet: with a season's bowls and playoff in, its power predicts the next season's games 65.8% / 14.03 against 66.3% / 14.06 without (2016-2024, 4,971 games); the postseason is 5.2% of FBS-vs-FBS games and 16.7% of cross-conference ones. And a season's regular-season results predict its bowl games worse than its rating does (59.8% against 66.0%, 485 games). Opt-outs and portal departures are the likely reason; that is not tested.

      **Power rewards margin and rating more than a resume would.** Power is a prediction-shaped number. A sweep of the margin cap, the win bonus and the prior's weight (60 settings, 2016-2025) moved winner accuracy only between 67.6% and 70.7%, so the choice among them is a judgement about what the ranking is for. In 2026 through week 8, LSU is 3rd on a rating part of +12.7 and a results part of +9.3; Kentucky is 23rd on +1.1 and +12.3, with the head-to-head win over LSU. Kentucky's results part is already above LSU's; the gap is the team rating (91.9, 1st, against 80.1, 61st).`,
    alternatives: [
      { label: "Rank by the team rating alone", basis: "the previous rule", status: "rejected", note: "It ignores every result; LSU first with two losses, Kansas State eighth at 3-3." },
      { label: "Results from zero, no rating prior (an opponent-adjusted margin rating)", basis: "the same back-test", status: "shipped", note: "Rejected for a finished season at 70.4% and 13.37 against 70.7% and 13.12, and still not used there. Shipped in v4.22 for a season being played, the owner's rule being that last season's rating and the preseason never enter a live number: re-measured on the current data it is 71.2% and 13.44 against 71.5% and 13.24 with last season's rating. It credits a weak conference's wins as if its opponents were average; that is its cost." },
      { label: "Add a measured conference level", basis: "out-of-conference results", status: "rejected", note: "A gain of 0.1 point, and on 8 weeks it would add 9.7 points to every SEC team on thin data. Left in the code, switched off." },
      { label: "Add SP+, strength of schedule or strength of record", basis: "the owner's rule", status: "rejected", note: "Excluded by choice: they are outside numbers, and the owner suspects they inflate the SEC and Big Ten. (Our measurements say the opposite problem exists: our own ratings under-separate levels.)" },
      { label: "Rank by win-loss record", basis: "wins first", status: "rejected", note: "Not built or backtested. A near win/loss margin cap of 7 scored 69.1% against 70.0% at a cap of 28." },
    ],
    changelog: [
      { version: "v4.27", change: "No change to power. Rankings now opens on the earned order and offers power one chip over." },
      { version: "v4.23", change: "Rankings gains a method button (games only, rating + games, rating) and a week selector; script 10 publishes power_blend for a season in progress." },
      { version: "v4.28.3", change: "The live scripts tell script 10 the season is being played (--in-progress), so the live list stays on games alone after the conference championships. No number changed." },
      { version: "v4.22", change: "A season being played ranks on its games alone: the rating part is 0 for every team. Finished seasons unchanged." },
      { version: "v4.14", change: "Postseason games listed apart in the per-game table, shown and not counted." },
      { version: "v4.12", change: "Added: power from the rating plus a results rating, used by Rankings, the ticker, the hub and the playoff picture." },
      { version: "v4.13", change: "Rebuilt on the rating as a prior with a win bonus and a per-game explanation; conference level measured and switched off." },
    ],
    source: "utils/results_rating.py · scripts/validate_rankings.py · scripts/10_compute_team_ratings.py (attach_power) · scripts/12_export_frontend_json.py (export_power_games)",
  },
  {
    id: "weekly-progression",
    group: "team",
    title: "Week by week: the rating after each completed week, each week's game graded, a team's units, a player's game log, and rankings at any week",
    summary: `A team or player card for the season being played shows how the number stood after every completed week, with that week's single game graded on the same scale. The team page also shows the team's units week by week (offense, defense, the three readings and each position group), the player card has a Games tab with his box score for every game, and Rankings can be read as it stood after any completed week.
      Each week is the live chain run again as the season stood then: the games after that week are removed, and nothing later can reach back. Two things are shown for every week: the running
      rating (the headline for a team, the earned rating for a player) and the one game played that week, as a grade. The running number is the one the rest of the site shows, at an earlier date;
      the grade is a separate, noisier reading of a single game. Both are provisional in the same way live ratings are, and neither uses last season, the preseason, or any outside number.`,
    inputs: [
      { name: "Games with scores, regular season, weeks up to N", source: "data/raw/games.json read through fill_shutouts", coverage: "2026, weeks 1 to 12 on file; 2024 and 2025 replayed, weeks 1 to 15" },
      { name: "Per-game player stats up to week N", source: "data/raw/stats.json game_aggregate rows (script 06 --through-week)", coverage: "2024, 2025, 2026" },
      { name: "Per-game player box scores, every game", source: "data/raw/stats.json game_aggregate rows, exported by script 12 as gamelog_{season}_{team_id}.json", coverage: "2026 through week 12: 138 team files, 8,562 players, 51,914 player-games" },
      { name: "Per-game team box scores up to week N", source: "the API cache of /games/teams, summed by utils/box_scores.py (script 10 --through-week)", coverage: "2026 weeks 1 to 12, 138 FBS teams" },
    ],
    formula: `after week N:   run 06 (in progress, through N) -> 07 -> 10 (through N) on the games of weeks 1..N
team rating   = 1/6 roster + 1/6 stats + 2/3 results                     (the live headline, built from weeks 1..N)
team game grade   = results_to_ovr( clip(margin, +-28) - home edge (home) / + home edge (away) + opponent strength after week N )
player rating = the live earned rating after week N                       (the level he has played at, through PART_SEASON_CURVE for three or more games; see live-season)
player game grade = edge_to_ovr( sqrt(12) x the game's adjusted score, position )     (one game read as a 12-game season)`,
    reality: `**v4.25.1: a finished season's postseason was in every week, and 2025 looked finished.** Postseason games are numbered weeks 1 to 5 again, and the builder blanked later games by week number, so every bowl and playoff score stayed in every snapshot of 2024 and 2025; script 10 solves the results reading and the schedule map from every scored game it is given. Scrambling the 2025 postseason moved the week-5 headline of 136 of 136 teams (largest 6.10 points) and the week-15 headline of 135 (4.22). A snapshot now blanks every game that is not regular season, a finished season never reads its season totals (they include the postseason), and the game shown for a week is a regular-season game: the same check moves 0 teams at weeks 5 and 15 of both seasons. Separately, four 2025 lower-division games stored as week 1 and dated in December made every 2025 snapshot look like a played season, so power carried its rating part and the part-season shrink was off; season_in_progress now counts games with an FBS team only (minimum 5), which changes no finished season and leaves 2024's replay identical field for field. Rebuilt, 2025's power at week 1 correlates 0.35 with the headline holding the record fixed (it was 0.85; 2024 is 0.37), and its stats half at week 1 moved by 6.68 points on average as the shrink came back. Player ratings moved only at week 15, where the old snapshot had read the season totals (which include the postseason): 3,795 of 7,655 (2024) and 3,773 of 7,917 (2025), mean 0.23 points, mean signed −0.01.
      **v4.24: a week's snapshot now sees only its own weeks, and 2024 and 2025 are replayed.** Until then the builder removed the scores of later games and left the stats whole, so script 07 read full-season totals into every earlier week (at week 1, 595 players held a production-basis rating with no game through that week; now 10, all kickers and punters). A week now holds only games through it; season totals keep only usage, PPA and award fields; the season's finished ratings are cleared from the working copy; and only weeks at least 90% complete are built. A placebo that scrambles everything after week 3 moves 0 of 6,553 earned ratings (scripts/validate_snapshot_invariance.py). 2024 and 2025 are replayed with today's method, weeks 1 to 15, labelled so: week 16 holds only the service-academy game and has no cached team box score. A replayed week's power is games-only, as for any season in progress.
      The stats half for week N is the sum of the per-game box scores of weeks 1 to N, which equals /stats/season exactly (55 of 55 statistics shared by the two sources, all 138 FBS teams, 0 mismatches).
      The offensive-line unit is NOT in the weekly team numbers: it comes from /stats/season/advanced, which has no weekly version, so the roster reading of every weekly team number leaves it out and renormalises.
      For the latest week this is the only difference from the live headline: mean 0.31 and largest 1.06 rating points over 138 teams (week 10; Old Dominion, whose line unit pulls its roster reading down 6.3 points). Players have no such difference: all 7,794 rated players match the live file exactly.
      A game's grade uses the opponent strengths as they stood after that week's games (the same ridge solve as the results reading) and is not revised later.
      The units are the position-group scores the roster reading is made of (starters plus depth, player scale), published by script 10 as roster_groups; offense and defense are the rating's two halves. The game log keeps each game's stat blob as stored: a stat the box score does not list is absent, a listed 0 is a 0.
      Rankings by week read the weekly file for an earlier week and the live file for the current one; the method (games only, rating + games, rating) picks which number sorts the list.`,
    why: `The owner wanted to see how a team or player got to the number, week by week, and to grade each week along the way. Re-running the chain per week, rather than slicing the final numbers, is the only way a week's number can honestly be
      "what the model said then": the pace scale, the opponent map, the pool averages and the results solve all depend on how many games were played. The grade is kept apart from the running number because one game is a different kind of evidence.`,
    evidence: [
      { label: "Summed box scores against /stats/season, 2026 through week 9", value: "55 of 55 shared statistics, 138 teams: 0 differences above 0.5 (tests/test_weekly_progression.py)" },
      { label: "Latest week against the live file (week 10)", value: "7,794 players compared, largest rating difference 0.0; 138 teams, headline difference mean 0.31, largest 1.06 (the line unit)" },
      { label: "How fast the ranking settles: headline rank after week N against after week 9, 138 teams (Spearman)", value: "week 1 0.838, week 2 0.912, week 3 0.930, week 4 0.965, week 5 0.979, week 6 0.987, week 7 0.994, week 8 0.998" },
      { label: "Winner of every later FBS game (home edge added), by the rating after week N, 2026 weeks 2 to 9, 1,645 picks pooled (a game is counted once for each earlier week)", value: "headline 62.2%, power 60.5%, home team always 58.7%, placebo with the ratings dealt to the wrong teams 54.3%. Real, small and thin: this season has too few later games to support more." },
      { label: "Does a single game's grade carry signal into the next game?", value: "player: correlation between a grade and the same player's next grade 0.366 over 24,405 consecutive pairs, placebo 0.001; team: 0.317 over 829 pairs, placebo 0.087" },
      { label: "How noisy is one game?", value: "the standard deviation of a player's game grade is 18.2 rating points; the week-to-week change in his running rating is 5.3" },
      { label: "Replay: rating after week 5 against after week 15, Spearman, 2024 / 2025 (last season carried forward in brackets; rebuilt replays, v4.25.1)", value: "QB 0.837 / 0.877 (0.513 / 0.631); RB 0.855 / 0.829 (0.575 / 0.412); WR/TE 0.792 / 0.768 (0.473 / 0.490); DL/EDGE 0.758 / 0.764 (0.478 / 0.414); LB 0.824 / 0.824 (0.485 / 0.475); DB 0.812 / 0.803 (0.475 / 0.484)" },
      { label: "Replay: winner of every FBS-vs-FBS game in weeks 6 to 15 by the power after the week before, 2024 / 2025 (rebuilt replays, v4.25.1)", value: "69.9% of 495 / 70.2% of 503 (2025 was 70.0% with the rating part on); placebo with powers dealt to other teams 48.7% / 44.5%; always the home team 57.8% / 57.1%; better record so far 63.9% / 66.4%" },
      { label: "Rebuilding the weekly line unit from per-game advanced rates (2025 as a test)", value: "correlation with the season values 0.98 (line yards), 0.98 (stuff rate), 0.98 (second level) and 0.78 (power success): close, not equal, so it was not used" },
    ],
    limits: `**The weekly team numbers leave out the offensive-line unit** (up to about 1.1 rating points at the latest week), so the last point of a team's line can differ slightly from the number shown elsewhere.

      **A game grade is one game.** It swings far more than the running number (18.2 against 5.3 points for players) and a team's grade is capped at a 28-point margin, so a 60-point win grades like a 28-point one. The home edge used is power's (5.7 points in 2026), not a separate estimate for the headline scale.

      **Grades use that week's opponent strengths and are never revised,** so the same game graded today with nine weeks of data could differ.

      **Early weeks are thin.** After week 1 the ranking agrees with week 9 at Spearman 0.84; a player's first game is rated by the low-game rule (capped at 72) and his second by the three-game line (v4.27). Players with no rating that week have no row, and a grade exists only for a player who holds a rating that week.

      **The accuracy evidence is one season and in-sample.** The picks above beat the home-team baseline by 3.5 points and the placebo by 7.9, on overlapping games from one year; the validated claim for rating-based prediction is the 2016 to 2025 backtest under Power.

      **The early roster readings are held down by the low-game cap** (a player with one game is capped at 72), so a unit rising over the first weeks is partly that cap lifting; a position group also moves when a player is hurt or leaves.

      **The rating + games ranking method is not validated** with the play rating as its prior; only the last-season-prior version is (see Power).

      **An earlier week of the Rankings has no per-game table** (that table is built from today's games). Game logs exist for 2026 only; the weekly files exist for 2024, 2025 and 2026.

      **2024 and 2025 are replays, not what was published at the time.** They are today's method run on the regular season through week 15 (week 16 holds only Army–Navy, and Montana State–Idaho in 2024, and has no cached team box score), so a replayed week says what this model would have said then, not what any page said. A team without a roster or stats reading in a week has no row for it.

      **The replays have been wrong twice and rebuilt twice** (v4.24: full-season stat totals in early weeks; v4.25.1: the postseason in every week, and 2025's snapshots treated as a played season). The checks that caught the second are listed above; a third channel no check covers would not be caught.`,
    alternatives: [
      { label: "Slice the final ratings by week (no re-run)", basis: "cheapest", status: "rejected", note: "Final numbers contain games after the week, so a week's number would not be what was known then." },
      { label: "A backfill of 2024 and 2025 by week", basis: "the owner's markers", status: "shipped", note: "v4.24 replayed both seasons, weeks 1 to 15; v4.25.1 rebuilt them after the postseason was found in every week. The pre-playoff marker test (system-spec) reads their week-15 snapshot." },
      { label: "Rebuild the weekly line unit from per-game advanced rates", basis: "2025 test", status: "rejected", note: "Correlates 0.78 to 0.98 with the season values, not equal; no 2026 per-game advanced file is on disk." },
      { label: "Re-grade every game with the latest opponent strengths", basis: "stability", status: "experiment", note: "Would make a game's grade fixed and reproducible from final data; the shipped version shows what the model said that week." },
      { label: "Player game grades for everyone who played", basis: "completeness", status: "rejected", note: "A walk-on with one counted play would get a grade; only players holding a rating that week have one." },
    ],
    changelog: [
      { version: "v4.25.1", change: "Fixed: a finished season's postseason was in every week of its replay (blanked by type now, not by week number), and 2025's snapshots were treated as a played season (season_in_progress counts FBS games only). 2024 and 2025 replays rebuilt; the week's game shown is a regular-season game." },
      { version: "v4.24", change: "Fixed: a week's snapshot read full-season stat totals. Added: 2024 and 2025 replayed by week, Rankings by week from week 5." },
      { version: "v4.23", change: "Added: the rating on the chart and a change column, a team's units by week, the player card's Games tab (script 12 game logs), and Rankings by method and by week." },
      { version: "v4.22", change: "Added: weekly team and player files, the Week by week panels on the team page and the player card, and the trend chart." },
    ],
    source: "scripts/17b_weekly_progression.py · utils/box_scores.py · scripts/06_compute_edge_scores.py (--through-week, save_game_scores) · scripts/10_compute_team_ratings.py (--through-week, roster_groups, power_blend) · scripts/12_export_frontend_json.py (export_game_logs) · js/menuWeekly.js · js/ui.js (trendChart)",
  },

  // ── Research ──────────────────────────────────────────────────────────────
  {
    id: "research-team-performance",
    group: "research",
    title: "Who beats the roster they recruited",
    summary: `A two-variable least-squares fit of SP+ on recruiting talent and conference tier;
      the residual is what the page calls beating your recruiting. The residual is real and
      durable — but durable is not the same as coaching, and v4.3 finally tests that directly.`,
    formula: `SP+ ≈ β₁·talent + β₂·is_p5 + c        R² = 0.474,  residual SD = 9.91
performance_residual = actual SP+ − predicted SP+

Each residual is then shrunk toward the population mean with n = 1, and ships
with an 80% interval — one season of SP+ is one noisy observation.`,
    why: `The residual persists year over year at r = 0.607, which proves it is real and proves
nothing about what causes it. Scheme, development pipelines, portal usage and systematic error
in the talent proxy are all persistent by team too.

The decisive test is a coaching-change event study, and it was recorded as blocked for months
because the local coaching table held 20 hand-seeded rows. It was never blocked — /coaches
carries full tenure back to 2008 and nobody had asked. That is now its own finding.`,
    evidence: [
      { label: "Year-over-year persistence", value: "r = 0.607 at t+1, 0.280 at t+3 — so not noise" },
      { label: "But persistence does not identify coaching", value: "scheme, development pipelines, portal usage and systematic error in the talent proxy are all persistent by team" },
      { label: "Residual SD", value: "9.91 SP+ points over 2,310 team-seasons — the top of a single-season ranking is substantially noise" },
      { label: "Previously blocked", value: "the coaching table was 20 seeded rows" },
      { label: "No longer blocked", value: "/coaches covers 2008–2026 with 2,584 coach-seasons, matching our schools at 100%" },
    ],
    limits: `SP+ already contains the result, so this measures over-performance, not its cause.
      With a residual SD of 9.9 points, the difference between rank 1 and rank 20 in a single
      season is mostly noise — which is why every row now ships with an interval.`,
    alternatives: [
      { label: "Coaching-change event study", basis: "/coaches", status: "shipped", note: "v4.3 — see the next entry." },
      { label: "Empirical-Bayes shrinkage plus a displayed interval", basis: "utils/shrinkage.py",
        status: "shipped", note: "v4.3, applied to every ranked finding." },
      { label: "Add returning production and prior-year SP+ as covariates", basis: "/player/returning, confirmed 2016+, now harvested",
        status: "experiment", note: "Separates 'beat your talent' from 'beat your talent this year, with an experienced roster'." },
    ],
    source: "docs/RESEARCH_METHODS.md §1",
  },

  {
    id: "research-coaching",
    group: "research",
    title: "Does the coach move the needle, or the program?",
    summary: `The test the finding above has needed since it shipped. If beating your recruiting
      is coaching, the number should step when the coach changes and travel with him to his next
      job. It does travel — about a third of it.`,
    inputs: [
      { name: "Head coach of record per team-season", source: "/coaches, plurality of games", coverage: "2,584 coach-seasons, 2008–2026" },
      { name: "Performance residual", source: "script 13", coverage: "2,310 team-seasons" },
    ],
    formula: `head coach of record = whoever coached the most games that season
stint                = consecutive seasons, same coach, same school
step                 = mean residual under the new coach − mean under the old
carry-over           = corr(a coach's first stint residual, his second)

Both stints need >= 2 rated seasons.`,
    why: `A coaching change is the closest thing to a natural experiment available. Persistence
tells you the residual is a property of something; only a change tells you of what.

Plurality of games decides the coach of record so a two-game interim does not displace the man
who coached the other ten. A gap in the record breaks a stint, because a coach who returns to a
school after ten years away is two stints and averaging across the gap would blur the very
transition being measured. And the first season on record is never a change, or every team in
2008 gets flagged.`,
    evidence: [
      { label: "Coaching changes measured", value: "303, each with at least two rated seasons on both sides" },
      { label: "Median step", value: "−1.89 SP+ points. Only 40.6% of changes improved the residual at all." },
      { label: "Spread of the steps", value: "SD 9.15, against a residual SD of 9.82 — at the level of one hire this cannot tell you much" },
      { label: "Coach carry-over", value: "r = +0.343 across 101 coaches with two measurable stints at different schools" },
    ],
    limits: `Not a causal estimate for any single hire. Programs fire coaches after bad seasons,
      so the "before" is selected for being low and mean reversion alone predicts improvement —
      which makes the negative median genuinely surprising and a reason for caution, not a proof
      that firing coaches backfires. A new coach also inherits the previous staff's roster for
      two or three years, so his early residual is not really his. Interim coaches who never
      coached a plurality are invisible.`,
    alternatives: [
      { label: "Coordinator-level changes", basis: "/coaches is head coaches only",
        status: "blocked", note: "The seed CSV had OC/DC rows; the API does not." },
      { label: "Control for inherited roster with returning production", basis: "/player/returning, harvested 2014+",
        status: "experiment", note: "Would separate 'the new coach is better' from 'the new coach inherited more'." },
    ],
    source: "docs/RESEARCH_METHODS.md §1 · scripts/13_team_performance_evaluator.py",
  },

  {
    id: "research-recruiting-roi",
    group: "research",
    title: "What recruiting classes actually became",
    summary: `The page claimed hit rate separated programs that recruit well from programs that
      develop well. Measured, it did not — it tracked recruiting. v4.3 residualizes it per
      recruit, which is script 13's trick one level down, and the link to recruiting drops from
      +0.25 to −0.03.`,
    inputs: [
      { name: "247Sports composite per recruit", source: "/recruiting/players", coverage: "64,906 graded recruits" },
      { name: "Peak earned OVR per player", source: "our ratings, engine=edge", coverage: "37,462 recruits who were both graded and rated" },
    ],
    formula: `expected peak OVR = 54.60 × composite + 21.32     (n = 37,462, R² = 0.063)
development       = mean(actual peak − expected peak) over the class's rated recruits

expected hit rate: observed rate within composite bands
  < 0.80  27.9%     0.85–0.89  34.6%     0.93–0.97  51.1%
  0.80–0.85  30.8%  0.89–0.93  39.6%     > 0.97     61.9%

Both shrunk toward the population with a prior worth 25 recruits.`,
    why: `A raw hit rate answers "did this class produce contributors", which is mostly a
question about who signed the best players. Expected peak OVR is therefore fitted per RECRUIT
from his own composite, and the class is scored on the average residual: a program that turns
three-stars into 80s scores well, one that turns five-stars into 80s does not.

Banding rather than a logistic fit for the hit rate, deliberately: the bands are wide enough to
be stable at thousands of recruits each, and a table can be printed and argued with, which a
fitted coefficient cannot.

Shrinkage matters more here than anywhere else on the site. Classes are small, so one player
moves a raw rate by several points, and there are 2,700 of them ranked.`,
    evidence: [
      { label: "The problem, measured", value: "raw hit rate correlates +0.266 with the class's own recruiting composite (+0.328 on the all-recruits denominator)" },
      { label: "Weak third of classes vs strong third", value: "28.8% vs 39.0% hit rate — better classes hit more often" },
      { label: "After residualizing", value: "correlation with class recruiting strength falls from +0.254 to −0.028" },
      { label: "Population hit rate", value: "34.0% of rated recruits reach a peak OVR of 75" },
      { label: "Classes graded", value: "2,700, each with an 80% interval on its development score" },
      { label: "A hypothesis that turned out wrong", value: "I expected weak programs to look better because their recruits play sooner. The data says the opposite." },
    ],
    limits: `"Development" is the residual of a weak model — peak rating on composite explains
      only 6% of the variance between recruits, so most of what is left is the player, not the
      program. Peak OVR ≥ 75 is a threshold, not a truth: a 74 and a 76 are not different
      players. Transfers out still count toward the class that signed them, so this measures the
      board, not the roster. peak_ovr reads the future, so recent classes are censored and
      flagged. And offensive linemen have no rating at all from v4.3, so they are absent from
      every denominator here.`,
    alternatives: [
      { label: "Residualize per recruit, then aggregate", basis: "expected peak OVR from his own composite",
        status: "shipped", note: "v4.3. Decorrelated from recruiting, which was the whole point." },
      { label: "Empirical-Bayes shrinkage with intervals", basis: "utils/shrinkage.py, prior worth 25 recruits",
        status: "shipped", note: "v4.3." },
      { label: "Draft picks per class as an alternative outcome", basis: "/draft/picks, now harvested",
        status: "experiment", note: "An outcome nobody in this pipeline chose, which is its appeal." },
    ],
    source: "docs/RESEARCH_METHODS.md §2",
  },

  {
    id: "research-draft",
    group: "research",
    title: "Do the players we rate highly get drafted?",
    summary: `The first independent, historical, backtestable check these ratings have ever had.
      Eighteen years deep, decided by people spending real money, and made without seeing our
      numbers. It is the answer to the fair objection that EA CFB 27 is one season and therefore
      never a backtest.`,
    inputs: [
      { name: "NFL draft picks with college athlete id", source: "/draft/picks", coverage: "4,858 picks 2008–2026; 4,010 join to our players (83.7%)" },
      { name: "Peak earned OVR per player", source: "our ratings, engine=edge", coverage: "42,453 rated players" },
    ],
    formula: `calibration     P(drafted | peak OVR band)
discrimination  Spearman(peak OVR, −draft position) within each position
gap             mean peak OVR drafted − mean peak OVR undrafted`,
    why: `Every other check on these ratings is either internal (distribution shape) or a
cross-section against a single season of EA. The draft is neither. It is also the only check
available for the line-unit rating, whose entire justification is that no individual measurement
exists — so "does a better-rated line put more linemen in the draft" is the one external
question it can be asked.`,
    evidence: [
      { label: "Drafted vs undrafted", value: "mean peak OVR 82.8 against 62.8 — a 20-point gap" },
      { label: "Calibration is monotone", value: "90+ → 66.4% drafted · 85–89 → 31.3% · 80–84 → 13.5% · 75–79 → 5.2% · 70–74 → 3.9% · under 70 → 1.8%" },
      { label: "Agreement with draft order, offence", value: "QB 0.47 · RB 0.49 · WR 0.42 · TE 0.42" },
      { label: "Agreement with draft order, defence", value: "DB 0.25 · CB 0.24 · S 0.18 · EDGE 0.18 · LB 0.18 · DL 0.13 — markedly weaker, consistent with everything else we know about the defensive ratings" },
      { label: "Line-unit rating vs linemen drafted", value: "+0.179; mean line rating 65.2 with none drafted, 70.8 with one, 77.1 with two" },
    ],
    limits: `The draft is not ground truth. It is another opinion, with its own biases —
      measurables, position scarcity, injury history, the combine — and a receiver we rate 92
      who goes undrafted may be right about the player. Draft position is also heavily
      influenced by things a college box score cannot contain. The defensive numbers being
      weaker than the offensive ones is consistent with a real weakness in our defensive
      ratings, but it is also consistent with the draft being harder to predict on defence.`,
    alternatives: [
      { label: "Validate ratings against NFL draft outcomes", basis: "/draft/picks",
        status: "shipped", note: "v4.3. Backtestable across eighteen seasons, unlike anything EA-based." },
      { label: "Use preDraftGrade rather than draft position", basis: "/draft/picks carries it",
        status: "experiment", note: "Grade is a scouting opinion formed before the draft-day noise of team need and trades." },
    ],
    source: "scripts/validate_vs_draft.py",
  },

  {
    id: "research-gems",
    group: "research",
    title: "Hidden gems — now with a denominator",
    summary: `Filtered to two-star-or-lower recruits rated 70+. It was selection on the outcome
      with no base rate: we showed the 2★ players who succeeded and never said how many there
      were, so a reader could not tell whether the list was remarkable or arithmetic. It now
      ships the base rates beside it.`,
    formula: `rows = players with stars ∈ [1,2] and overall_rating >= 70
base rates = share of ALL recruits at each star level reaching 70+,
             computed over the same season and the same rated population`,
    why: `A long list of successful two-stars proves nothing if two-stars succeed at the same
rate as everyone else. The gap between the rates, not the length of the list, is the finding.
Publishing the list without the denominator was the single most misleading thing on the research
page — and the cheapest to fix.`,
    evidence: [
      { label: "The defect", value: "no base rate shown — if 5% of 2★ and 35% of 5★ recruits reach 70, the list is expected" },
      { label: "Unrated recruits excluded", value: "stars >= 1 drops walk-ons and JUCO arrivals — the most extreme version of the story the finding is about" },
      { label: "Single season", value: "a player who peaked in 2021 is invisible" },
    ],
    limits: `Still selection on the outcome — the base rates make it readable, not causal. Some
      two-star ratings are thin coverage of a player nobody evaluated rather than a scouting
      miss, and there is no way to tell those apart from here.`,
    alternatives: [
      { label: "Express against expectation and show the base rate", basis: "same inputs",
        status: "shipped", note: "v4.3." },
    ],
    source: "docs/RESEARCH_METHODS.md §4",
  },

  {
    id: "research-uncertainty",
    group: "research",
    title: "Every finding is a ranking, and now they carry uncertainty",
    summary: `This was the defect shared by all of them. Rank 2,310 noisy things and the top of
      the list is selected substantially for noise — the team at number one is disproportionately
      likely to be there because it got lucky. One shared helper now shrinks every ranked
      finding toward its population and ships an 80% interval.`,
    formula: `continuous:  w = τ² / (τ² + σ²/n),   value = w·observed + (1−w)·population_mean
proportion:  Beta-binomial with a prior worth 25 trials
interval:    ±1.2816 × posterior SE  (80%, matched to the projection bands)`,
    why: `The weight is the textbook one: how much a team's own number counts depends on how
much genuinely varies between teams (τ) against how noisy one observation is (σ). When a team
has one season of evidence and seasons are noisy, the estimate barely moves off the population
mean — which is the honest statement, not a defect.

Matching the interval to the projection engine's 80% bands was deliberate. Two different
confidence levels in the same product mean the reader has to remember which is which.`,
    evidence: [
      { label: "Residual SD", value: "9.91 SP+ points" },
      { label: "Rows ranked", value: "2,310 team-seasons and 2,700 recruiting classes" },
      { label: "Applied to", value: "team performance residuals, recruiting-ROI hit rates, and class development scores" },
    ],
    limits: `Shrinkage makes a leaderboard honest, not right. It cannot recover information that
      was never there — a five-recruit class simply does not support a ranking, and the correct
      output for it is "indistinguishable from average", which is what it now gets.`,
    alternatives: [
      { label: "Empirical-Bayes shrinkage plus a displayed interval on every ranked finding", basis: "one shared helper",
        status: "shipped", note: "v4.3, utils/shrinkage.py." },
    ],
    source: "docs/RESEARCH_METHODS.md · utils/shrinkage.py",
  },

  // ── What data exists ──────────────────────────────────────────────────────
  {
    id: "three-ratings",
    group: "projections",
    title: "Three ratings on a 2026 player: last season, the projection, and earned to date",
    summary: `A 2026 player card and roster row carries three numbers side by side, and they are never merged.
      2025 is what he earned over a finished season. PROJ is the preseason model's guess for 2026, made before a
      game was played, with an 80% range. TO DATE is what he has earned in the 2026 games so far, rescaled to
      full-season pace (see the live-season entry). They measure different things over different amounts of
      football, so the site shows the three and the gaps between them, and never an average. When a number does
      not exist, the cell says why instead of leaving a dash.`,
    inputs: [
      { name: "2025 earned rating", source: "ratings.json, engine=edge, season 2025, joined by player_id", coverage: "players with a rated 2025 FBS season; a transfer keeps his rating, and the better row is used if he had two teams" },
      { name: "2026 preseason projection", source: "script 16, engine=projected", coverage: "unchanged by this pass" },
      { name: "2026 earned to date", source: "script 17's live_roster_2026.json (computed) and live_2026.json (app)", coverage: "5,468 of 16,882 rostered player-seasons, through week 8" },
    ],
    formula: `rating_prev  = ratings[engine=edge, season=2025, player_id]          (null + status when absent)
rating_proj  = the existing 2026 projection                           (unchanged)
live_rating  = script 17 chain on 2026 games, pace-rescaled           (null + status unless "rated")
live_status  in { rated, too_few_games, no_games, not_rated }
rating_prev_status in { rated, not_rated, unrated, no_season }
change chips = proj - prev, live - proj                               (shown only when both sides exist)`,
    reality: `Every roster player gets a live_status, not only the rated ones, so a row can say "2 games, not yet
      rated" or "no games" rather than being absent. The reconciliation is exact and is a contract test:
      5,468 rated + 2,115 too_few_games + 6,108 no_games + 3,191 not_rated (offensive line) = 16,882. 259 of the
      rated players have no known game count, which the card shows as unknown rather than zero. The export
      widened players_2026.json by 1,199 rows (to 13,354): anyone with a live or 2025 rating but no projection
      is listed, with provenance "not_projected".`,
    why: `The owner asked for exactly this: last season, the projection and the in-progress number together on
      every 2026 card and roster. The risk was that putting three numbers in one row invites a reader to average
      them or read one as a correction of another. So each has its own visual kind (plain pill, hatched
      projection pill, accent-underlined to-date pill), its own caption, and the change chips say what each
      gap is a gap between. The grid keeps the three as columns and moves the projection's range into the
      card, because eleven columns would not otherwise fit.`,
    evidence: [
      { label: "Roster reconciliation, 2026", value: "5,468 rated + 2,115 too_few_games (1 to 2 games) + 6,108 no_games + 3,191 not_rated (OL) = 16,882" },
      { label: "Isolation of the export", value: "65 files byte-identical; 38 player and roster files differ only by class_year added, year removed, the new fields and +1,199 rows in players_2026; ratings_by_position differ only year to class_year; team_ratings.json only gained live_* fields. No existing rating value changed." },
      { label: "A large disagreement, shown as it is", value: "Trey'Dez Green reads 91 in 2025, 97 projected (+6.7, range 87 to 99) and 77 to date over 4 games (-20.8): the three can disagree widely and the card does not reconcile them" },
      { label: "Contract tests", value: "TestThreeRatings: fields present, status vocabularies closed, a number only where the status says so, counts reconcile with live_2026.json, played seasons gain no live or previous fields" },
    ],
    limits: `**The three are not on the same footing.** 2025 is a full season, PROJ is a model's guess with an 80%
      interval, and TO DATE is a part-season rescaled by a constant back-tested on one season (about 7% high).
      A fall from PROJ to TO DATE is not by itself evidence the projection was wrong.

      **No number for players without the underlying data.** A player new to FBS in 2026 has no 2025 rating; a
      player with no productive game has no to-date rating (one game earns a small, capped one since v4.19; two games a rating from his own play since v4.27); offensive linemen have none of the three,
      because the OL player rating is withdrawn. The cell states which.

      **259 rated players have no known game count.** The card shows "unknown", not a number.

      **The rating-history chart still shows only the projection point for 2026,** not a to-date marker.`,
    alternatives: [
      { label: "One blended 2026 number (projection updated by games played)", basis: "a Bayesian update of the projection on the to-date rating", status: "rejected", note: "Not built or measured. It would hide exactly the disagreement the owner wanted to see, and no backtest of such a blend exists for a half season." },
      { label: "Show the to-date number only for players with 3+ games and leave the rest blank", basis: "the original live_2026.json, 5,468 players", status: "rejected", note: "A blank cannot say whether the player has not played, has played twice, or is unrated by design. The status field can." },
    ],
    changelog: [{ version: "v4.9", change: "Three ratings on every 2026 player; roster export widened to all 16,882 player-seasons; class year landed." }],
    source: "scripts/17_live_season.py · scripts/12_export_frontend_json.py (season_trio) · tests/test_export_contract.py (TestThreeRatings)",
  },
  {
    id: "recruiting-class-rank",
    group: "data",
    title: "Recruiting class rank: the average composite of a team's best 15 recruits",
    summary: `The menu's Recruiting screen ranks each team's recruiting class and lists the top 400 prospects by
      national rank. The class rank is deliberately simple: teams are ordered by the average composite score of
      their best 15 matched commits, and a team with fewer than 15 matched commits is left unranked. It
      summarises the data we hold. It is not a reproduction of any published class ranking.`,
    inputs: [
      { name: "Recruits", source: "data/raw recruiting (script 02), class years 2020 to 2026", coverage: "2026: 3,987 recruits harvested, 3,279 matched to a player record" },
      { name: "Players and rosters", source: "raw players and player_seasons", coverage: "name, hometown state, and the position group of a roster he later appears on" },
    ],
    formula: `matched      = recruits whose player_id exists in the players table
top_avg      = mean(composite of the team's best 15 matched commits)   (null if fewer than 15)
class_rank   = rank of top_avg, descending, among teams with a top_avg
prospects    = matched recruits sorted by national_rank, first 400`,
    why: `A ranking has to be something the page can show its working for. Average of the best 15 is checkable
      against the rows beside it, ignores a long tail of low-rated signees that inflates a count-based ranking,
      and needs no weights. Teams with fewer than 15 matched commits are unranked because an average of a few
      players is not comparable with an average of fifteen.`,
    evidence: [
      { label: "2026 class", value: "3,279 matched recruits; 139 teams with a commit; 115 ranked; top five Oregon, USC, Texas, Alabama, Ohio State" },
      { label: "Position coverage of the top 400", value: "0 null positions in 2024 and 2026 after the roster position-group fallback (392 of 400 before it)" },
      { label: "File integrity", value: "0 NaN tokens; contract tests: class ranks run 1..n, only full classes are ranked, a missing composite is null and never 0, prospects are in national-rank order" },
    ],
    limits: `**Only matched recruits are listed.** About 80% of a class matches a player record; the rest are absent
      from the board and from the averages, not zero. A team whose recruits match poorly can drop out of the
      ranking for that reason alone.

      **Not an external ranking.** It will not agree with a published class ranking, which weights commits and
      star counts differently, and it is not meant to.

      **No 2027 class.** The data stops at the class entering in the latest harvested season.

      **A recruit who has not signed shows no team.** Positions come from the players table or, failing that,
      the roster group he later appears in; a recruit with neither shows a dash.`,
    alternatives: [
      { label: "Rank by the sum of all commits' composite", basis: "total class points", status: "rejected", note: "Rewards class size over quality; a 30-man class outranks a 20-man class with better players." },
      { label: "Rank by average star rating", basis: "mean stars", status: "rejected", note: "Stars are five coarse buckets; the composite score separates a high four-star from a low one." },
    ],
    changelog: [{ version: "v4.9", change: "Recruiting export (script 18) and the menu's Recruiting screen." }],
    source: "scripts/18_export_recruiting.py · tests/test_export_contract.py (TestRecruitingBoard)",
  },
  {
    id: "depth-chart-2027",
    group: "data",
    title: "The 2027 depth chart: the 2026 roster as it stands, without portal entrants and fifth-years, with the incoming class",
    summary: `A team's Depth Chart stepped to 2027 (v4.56, owner 2026-12-30). It starts from the 2026 roster and removes everyone in the 2027
      portal and everyone who has finished a fifth year or more, who are assumed to be leaving. Fourth-years stay and are marked "may not
      be back". Transfers committed to the school and its incoming 2027 class are added; a recruit has no rating. Each group is ordered by
      the 2027 projection where there is one, else the 2026 rating to date, then everyone without a number by recruiting grade. It is
      meant to look thin: it is the roster before graduation, the draft and the rest of the portal are known.`,
    inputs: [
      { name: "2026 roster", source: "data/rosters/2026/{team_id}.json: class year, live rating, recruiting grade", coverage: "every FBS team" },
      { name: "Portal entries and commits", source: "data/offseason_2027.json pool (script 28): from_team_id, to_team_id, also_ids", coverage: "2,939 entries on 2026-12-30; 4 committed" },
      { name: "Incoming class", source: "data/offseason_2027.json class.teams (script 28)", coverage: "2,775 recruits listed under 138 schools" },
      { name: "Projections", source: "data/projections_2027/{team_id}.json (script 28, from script 15's trajectory.json)", coverage: "players script 15 projects: no linemen, kickers or punters" },
    ],
    formula: `back      = roster - portal entrants (by id, also_ids, else name) - {class_year >= 5}
flagged   = back with class_year == 4                              ("may not be back")
candidate = back with class_year 3 or 4 and live 2026 rating > 85  ("draft or transfer candidate"; replaces the fourth-year mark, v4.58)
arriving  = portal entries with to_team_id == team  +  class.teams[team].players
group     = DEPTH_SLOTS_MENU unit; recruit position OT/IOL -> OL, others as listed; ATH and LS: no group
order     = projection 2027 if any, else live 2026 rating, best first; then the rest by composite grade, then stars
class shown = 2027's (2026 class year + 1; FR for a recruit)`,
    reality: `As stated. The fifth-year rule is the owner's, not a measurement: the pipeline's return rates (2023-2026 rosters, script 28; v4.59 corrected a label that said 2016-2025) say
      42.8% of fifth-years and 23.1% of sixth-years were on some roster the next season, and 63.9% of fourth-years, so the rule removes some
      players who will be back and keeps some who will not. Class year itself is a floor when it comes from a player's first FBS season
      (too young 23.9% of the time it can be checked). A transfer's number is his 2027 projection, else his 2026 rating at his old school.`,
    why: `The owner asked for a 2027 chart that is honest about being thin. Removing only portal entrants (the 2027 Roster's rule) leaves every
      senior on it; removing every fourth-year as well would drop 64% who return. The fifth-year line is where the return rate falls below
      a half, and the flag says the rest.`,
    alternatives: [
      { label: "Remove fourth-years too", status: "rejected", note: "63.9% of fourth-years were back the next season" },
      { label: "Keep everyone not in the portal (the 2027 Roster's rule)", status: "rejected", note: "a chart full of players who have used their eligibility; the owner asked for them removed" },
      { label: "Order recruits among the rated players by a grade-to-rating map", status: "rejected", note: "no measured map from a recruiting grade to a first-season rating ships; recruits are listed after every rated player" },
    ],
    evidence: [
      { label: "Boise State, 2026-12-30", value: "114 on the 2026 roster: 20 in the portal, 14 fifth-year or more removed, 81 back (with 4th-years flagged), 16 recruits arriving" },
      { label: "Return rate by class year, 2023-2026 rosters (each season to the next)", value: "FR 77.5%, SO 77.0%, JR 75.3%, SR 63.9%, 5th 42.8%, 6th 23.1%" },
      { label: "Draft-eligible (3rd/4th year) and rated above 85, next season, 2021-2025 (scripts/research/draft_candidate_outcomes.py)", value: "n=1,178: back 46.7%, drafted 28.3%, transferred 12.6%, gone with no recorded pick 12.5%; below 85: back 59.1%, drafted 1.7%" },
      { label: "Candidates on 2026 rosters", value: "138 draft-eligible players rated above 85 to date (68 of them fourth-years)" },
    ],
    limits: `**A candidate is a coin flip, not a departure:** 46.7% of past candidates were back. Draft links cover 84.4% of picks (v4.59; the
      2021-2025 outcome figures did not move with the extra links, which are mostly older drafts), so some of the 12.5% "gone" were drafted unlinked. Class year from a first FBS season is a floor, so some eligible players read as too young. The
      85 is on the 2026 rating to date, which runs about 2.8 above the same season rated as finished. **Not an official depth chart and not a 2027 roster.** No source holds depth data; the order is the ratings'. Graduation, the
      draft, players who quit and the rest of the portal window are not known, so the chart is thinner than the team will be in places
      and fuller in others. The fifth-year rule is an assumption. Recruits and offensive linemen have no number and are ordered by
      recruiting grade only. A recruit listed as an athlete or long snapper is not placed in a group (the page counts them). Portal
      commitments are only those CFBD records (4 on 2026-12-30).`,
    changelog: [
      { version: "v4.56", change: "Added: the Depth Chart steps to 2027." },
      { version: "v4.58", change: "Draft-eligible players rated above 85 marked as draft or transfer candidates." },
      { version: "v4.59", change: "The 2027 Roster uses the same rules: fifth-years and older counted apart as assumed leaving, fourth-years and candidates marked. Return-rate period corrected to 2023-2026 rosters." },
    ],
  },
  {
    id: "offseason-2027",
    group: "data",
    title: "The 2027 offseason file: the transfer portal linked to 2026 rosters, and the 2027 high school class",
    summary: `The 2027 cycle's first data, in one file (data/offseason_2027.json, script 28). The transfer portal pool: every entry CFBD
      lists for 2027 (2,814 on 2026-12-29), each FBS entrant matched to the row he had on his school's 2026 roster, so his 2026 rating to date
      comes with him. The 2027 high school class: 3,437 recruits, the 2,820 committed to FBS schools grouped by school and ranked on the same
      best-15 rule as the 2026 classes. And per team: roster size, how many have entered the portal, how many have committed in, and the
      class. Nothing in the file is a 2027 rating or projection: those come after the title game, once a transfer term has passed its backtest.`,
    inputs: [
      { name: "Portal", source: "CFBD /player/portal?year=2027, through utils/api_client (cached); the raw rows frozen daily to data/raw/portal_2027/{date}.json, never rewritten", coverage: "2,814 entries; 2,556 dated in December 2026" },
      { name: "2026 rosters", source: "data/rosters/2026/{team_id}.json (the app export; rosters_2026.json until v4.44): player_id, name, position group, class year, live_rating, live_status", coverage: "every FBS team" },
      { name: "2027 class", source: "CFBD /recruiting/players?year=2027", coverage: "3,437 recruits, 3,234 committed (2,820 to FBS schools)" },
      { name: "Return rates", source: "rosters_2023 to rosters_2026: who on one season's roster is on any FBS roster the next", coverage: "47,735 player-seasons" },
    ],
    formula: `origin    = the entry's origin school -> an FBS team_id, else "fcs" (not matched; 941 entries)
link      = the origin team's 2026 roster only, by folded name (lower case, accents, punctuation and Jr./II/III removed):
            one exact match -> linked; else difflib.get_close_matches(cutoff 0.86) with one candidate -> linked ("close");
            two or more rows with that name -> (v4.46) if they share a position group (ATH matches any), one player held twice:
              link the row with the most 2026 games, then the only one with stars or rating_prev ("duplicate"); the other rows' ids
              go in also_ids; still tied, or different groups -> "ambiguous", not linked; none -> "none"
rating_2026 = live_rating when live_status == "rated", else null   (never a projection, never a recruiting-basis number)
career      = (v4.50) every season 2020-2025 with a row for his player_id in players_slim_{season}.json, oldest first:
              [season, overall_rating, team_abbr, games_played, rating_basis]; seasons before 2020 are dropped (no 2026 player has one)
class rank  = mean composite of the school's best 15 committed recruits; under 15 commits -> unranked
return_rate(class year y) = share of players in year y on one roster who are on any FBS roster the next season, 2023-24 to 2025-26
scripts/28_offseason_2027.py -> data/offseason_2027.json (1.2 MB; 133 KB gzipped)`,
    reality: `As stated. A name is looked for on the origin school's roster only, so a player listed under a school he never played for is not
      linked rather than linked to someone else. The 2027 class is not matched to player records (none exist before a player's first season),
      so its rank uses every committed recruit, where the 2026 class rank uses matched recruits only. Where it shows (v4.45): the 2027 step of
      the season stepper on Recruiting › Portal (every entry, best 2026 rating first), Classes and Prospects, a team's Overview (its
      outlook) and Roster in Dynasty, and the landing page. Each screen lists and counts the file's rows; none computes a number of its
      own. The Roster's "back" is the 2026 roster minus the team's portal entries and their also_ids (v4.46), so both copies of a player
      held twice drop off; the one entry still ambiguous is matched there by name.`,
    why: `The portal window opens in early January 2027 and many players have announced already (owner, 2026-12-29). The first thing a reader can use is who has left and what he
      was rated, which needs only a correct link, not a model. Linking to the origin roster alone trades a few misses for no false links: a
      false link would put another player's rating on an entrant.`,
    evidence: [
      { label: "Entries from FBS schools linked to their 2026 roster row", value: "1,824 of 1,873 (97.4%) since v4.46: 1,811 exact, 6 duplicate, 7 close, 1 ambiguous, 48 none (v4.38: 1,818, 7 ambiguous)" },
      { label: "Duplicate links (v4.46), read by hand", value: "6 of 6 link the copy holding the 2026 games or, with none, the recruiting history; the games sat on the newer id in 3 of the 5 with games (Zion Jones, Marcel Williams, Nick Brown), so 'prefer the returning id' would have linked the empty copy. Still ambiguous: Keno Jones (Troy), neither copy with games or history" },
      { label: "Close links, read by hand", value: "7 of 7 correct (spelling variants such as \"Cam Netwon\" for Cam Newton)" },
      { label: "Ambiguous names, read by hand", value: "7 of 7 are one player listed twice on one 2026 roster under two player_ids, a roster data issue, so none is guessed" },
      { label: "FCS origins, read by hand", value: "941 of 941 are FCS schools" },
      { label: "Entrants with a 2026 rating to date", value: "1,098; the rest played too little to be rated, or are offensive linemen (not rated)" },
      { label: "Return rate by class year, 2023-26", value: "year 1 77.5%, 2 77.0%, 3 75.3%, 4 63.9%, 5 42.8%, 6 23.1%" },
    ],
    limits: `**Not a 2027 number of any kind.** Every rating is 2026's to date, and a player who moves will play a new role on a new team: the one
      measured adjustment so far is G5 to P4, about −4.5 in year one. **The pool is entrants only**: it does not know who will turn pro, graduate
      or quit, and class year cannot stand in for that (43% of fifth-years and 64% of fourth-years were back on a roster). **Commitments lag**: 4
      of 2,814 had a destination on 2026-12-29, before the window opened. CFBD adds and dates entries on its own schedule, so the counts move
      daily and the frozen snapshots are the record. The class rank is the site's own summary, not a published ranking. FCS entrants are listed
      but carry no rating.`,
    alternatives: [
      { label: "Infer departures from class year (seniors and fifth-years leave)", basis: "rosters 2023-2026", status: "rejected", note: "42.8% of fifth-year and 63.9% of fourth-year players were on an FBS roster the next season, so a class-year rule would wrongly remove about half of them. Only confirmed portal entries count as leaving." },
      { label: "Link a portal name against every 2026 roster", basis: "the 2027 pool", status: "rejected", note: "Common names appear on several rosters, and a wrong link puts another player's rating on an entrant. The origin school's roster alone links 97.1% with no false link found in the hand check." },
    ],
    changelog: [{ version: "v4.38", change: "New: the 2027 portal pool, the 2027 class and per-team offseason counts." },
                { version: "v4.46", change: "A name held twice on one roster is linked when both rows share a position group (6 of 7); also_ids lists the other copies; --offline rebuilds from the newest frozen day." },
                { version: "v4.51", change: "Recruiting › Board reads this file: per school, back / left / in by position, and a level move per player (Power, Group of Five, FCS: the earned rating's two tiers, identical to SEC, Big Ten, Big 12, ACC and Notre Dame in 2026, 68 teams). Script 28 now always skips the API cache for the cycle: a second day's run had returned the first day's rows." },
                { version: "v4.50", change: "Each linked entry carries career, its earlier seasons 2020-2025 (1,119 of 1,824 have one; 1.74 seasons each); the Portal's Earlier column shows the last three. One pre-2020 clash dropped: an FAU player id with 2016-2019 and 2024-2025 rows." }],
    source: "scripts/28_offseason_2027.py; data/offseason_2027.json; data/raw/portal_2027/; tests/test_offseason_2027.py",
  },
  {
    id: "team-game-extras",
    group: "data",
    title: "Polls, betting lines, weather, coaches, expected wins, returning production, the NFL draft, WEPA and where players come from",
    summary: `Data that sat on disk and showed nowhere, now on the screens where a reader would look for it (v4.46, script 29). None of it is a
      rating and none of it enters one: each is the source's number, joined to our team and game ids and shown with its source. Polls on
      Season › Rankings › Polls (AP and Coaches every week 2008-2026, the committee's from 2014) and on a team's Overview and History. A
      game's line, total, cover and weather on its page and the schedule's side panel. The head coach, his season at the school and his
      record there on a team's Overview and History. Expected wins and returning production on the Overview. Every NFL draft pick 2008-2026
      on the player card and the team's History. A player's WEPA and success rates on his card, 2014-2025. Where a season's players come
      from, by home state, on Season › Players › Where They're From and under each roster.`,
    inputs: [
      { name: "Polls", source: "data/raw/rankings.json (CFBD /rankings)", coverage: "AP and Coaches 2008-2026 every week; Playoff committee 2014-2026" },
      { name: "Lines", source: "data/raw/betting_lines.json (CFBD /lines)", coverage: "2013-2025: about 830-944 games a season (2020: 567); 2026: 53 games" },
      { name: "Weather", source: "data/raw/game_weather.json (CFBD /games/weather)", coverage: "713-942 games a season through 2025; none for 2026" },
      { name: "Coaches", source: "data/raw/coaches.json (CFBD /coaches)", coverage: "head coaches only, every FBS season" },
      { name: "Expected wins, returning production, against the spread", source: "team_records, returning_production, team_ats (raw)", coverage: "expected wins every season; returning production 2014-2026; ATS 2019-2025" },
      { name: "NFL draft", source: "data/raw/draft_picks.json (CFBD /draft/picks)", coverage: "4,858 picks 2008-2026; 4,099 (84.4%) linked to a player: 4,010 by athlete id, 89 by name on his school's roster (v4.59)" },
      { name: "WEPA and success", source: "player_wepa, player_success (raw)", coverage: "2014-2025; 1,504-2,420 players a season" },
      { name: "Home state", source: "data/rosters/{season}/{team_id}.json (hometown_state)", coverage: "every season; 2025: 368 players with no state, 94 from outside the 50 states" },
    ],
    formula: `line (a team's side) = home_spread from the first provider present in: consensus, ESPN Bet, DraftKings, Bovada, William Hill (NJ),
                       teamrankings, numberfire; negated for the away team. covered = margin + line > 0; push at 0
coach          = the head coach CFBD lists for (team, season); season_n = seasons at this school through this one; record = wins-losses there
                 through this season; "also" names a second coach in a split season
AP final       = the last AP poll of the season (postseason if present, else the last week); best = highest rank that season
returning      = CFBD percent of last season's PPA and usage that returns, shown as is
draft          = every pick (year, round, pick, overall, NFL team, position); a team's History counts picks in year season+1
map            = per home state: players on the season's rosters, the rated ones' mean, 90+, four- and five-star recruits, the best 8;
                 a state's mean is shaded only over 20 or more rated players
scripts/29_export_extras.py -> team_extras/{season}.json, team_extras/by_team.json, draft.json, player_extras/{season}.json, maps/{season}.json`,
    reality: `As stated. Lines and weather are kept only for games in the app's schedule file, keyed by its game id. A pick links by the raw row's athlete id; since v4.59 a pick
      without a usable id falls back to its name on its school's roster in either of the two seasons before the draft, only when exactly one
      player matches and he holds no pick of his own (89 picks). The 759 still unlinked are counted in a team's History but cannot open a card:
      252 were drafted in 2008 (last college season before the archive), 284 came from schools outside FBS, 218 have no roster match (2008-2009
      rosters hold mostly players with stats, so linemen are missing), 4 match more than one player and 1 matches a player who already holds a pick. The map counts the
      roster files, so it shows the same players the roster screens do, and a player listed twice on one roster (a data issue named in
      offseason-2027) is counted twice.`,
    why: `The owner asked for "all the data files that allow me to dive deep into the weeds". These were the largest pieces already harvested and
      not shown. The Polls tab had said polls were not on disk; they were. Each piece goes where the question it answers is asked, not on a
      new page: a line belongs on the game, a pick on the player.`,
    evidence: [
      { label: "2025 AP final, #1", value: "Indiana, 16-0" },
      { label: "Lines on games in the schedule files", value: "2013-2025: 567-944 a season; 2026: 53" },
      { label: "Draft picks linked to a player", value: "4,099 of 4,858 (84.4%; was 4,010, 82.5%, before v4.59's name fallback); Ashton Jeanty: 2025, round 1, pick 6, Las Vegas" },
      { label: "Name fallback, precision", value: "on the 3,909 picks the athlete id links (with a school, drafted 2009+), the name match names the same player 3,904 times (99.9%), another player 5 times" },
      { label: "Files", value: "team_extras 2.0 MB over 19 seasons (2025: 135 KB), player_extras 1.4 MB, draft.json 432 KB, maps 388 KB" },
    ],
    limits: `**Market and poll numbers are references, never targets** (the standing rule for any outside rating): none enters a rating, a rank or a
      projection. **2026 is thin**: 53 games with a line, no weather, no against-the-spread record. **Coaches are head coaches only**; coordinators
      are not in the source. **The map is by state, not town**: no coordinates exist for hometowns, and a state's mean says nothing about a
      state's talent beyond the rated players who happen to be on FBS rosters. **WEPA and success stop at 2025** and are the source's
      measures, not ours; they are shown beside our rating, not reconciled with it.`,
    alternatives: [
      { label: "Hometown dots on a drawn US map", basis: "roster hometown fields", status: "rejected", note: "Hometowns are city and state names without coordinates; a map from a downloaded outline would place dots it cannot locate. The tile map shows what the data supports." },
      { label: "Shade a state's mean over every rated player it has", basis: "2025 map", status: "rejected", note: "North Dakota's 5 rated players topped the map at 72; 20 rated players is the floor for shading." },
      { label: "A new page per data source (Lines, Weather, Draft)", basis: "design", status: "rejected", note: "Each answers a question asked on an existing screen; a page per source would add the hand-offs v4.45 removed." },
    ],
    changelog: [{ version: "v4.59", change: "Draft picks with no usable athlete id fall back to a unique name match on the school's roster: 4,010 -> 4,099 linked." },
      { version: "v4.46", change: "New: polls, lines, weather, coaches, expected wins, returning production, the draft, WEPA and success, the home-state map." }],
    source: "scripts/29_export_extras.py; data/team_extras/, data/player_extras/, data/maps/, data/draft.json",
  },
  {
    id: "nil-reference",
    group: "research",
    title: "Pay reference: what players at a position and level were paid in 2026, from the College Sports Commission",
    summary: `The Demand tooltip on the Portal and the Board adds one sentence: what players at his position were paid in revenue share in
      2026 at the level he most likely lands, Power or Group of Five. It is the middle half of those paid anything, from the College
      Sports Commission's public report. It is a cohort's range, never his price: the report names no athlete, school or deal, so no
      per-player figure can be built from it or checked against it.`,
    inputs: [
      { label: "School Revenue Share Compensation Report (CAPS)", source: "collegesportscommission.org, read in a browser 2026-12-30 (the page draws its tables with JavaScript and offers no file); frozen in data/raw/nil/csc_football_2026-12-30.json", coverage: "football payments made or scheduled 2026-01-01 to 2026-12-31; 12 position groups x A4 / non-A4 FBS / FCS, with and without unpaid players; 10th to 90th percentiles; a percentile is withheld for a small cohort" },
      { label: "NIL Go Payments Compensation Report", source: "the same site, same day", coverage: "football third-party NIL deals cleared 2026-01-01 to 2026-11-30, full contracted amounts, same groups; stored, not shown" },
      { label: "His most likely landing level", source: "portal demand (script 30)", coverage: "Power if P(Power) >= P(Group of Five), else Group of Five" },
    ],
    formula: `position  = ours -> CSC: QB Quarterback, RB Running Back, WR Wide Receiver, TE Tight End, OL Offensive Lineman,
            DL and EDGE Defensive Lineman, LB Linebacker, CB S DB Defensive Back, K Kicker, P Punter
level     = A4 if P(Power) >= P(Group of Five) else G5
shown     = revenue_share[position][level].without_zero: p25 - p75, and p50
scripts/31_nil_reference.py -> data/nil_reference.json (9.6 KB)`,
    reality: `As stated. CSC's A4 is the ACC, Big Ten, Big 12 and SEC; our Power level also counts Notre Dame, which CSC's report does not
      place. The NIL Go figures are in the file and on no screen: they are contracted totals over deals of different lengths, so a
      range of them mixes one-year and multi-year money.`,
    why: `Owner, 2026-12-29: NIL budgets and estimates of what each portal player is seeking. Owner, 2026-12-30: "try all the sources you
      have, except on3, but get what you can". This is the only source of actual payments by position and level we found; the
      per-player version it seems to invite is not buildable (below).`,
    evidence: [
      { label: "Power vs Group of Five, revenue share, paid players, median", value: "quarterbacks $200,000 (n=263) against $47,000 (n=188); defensive linemen $155,500 (910) against $28,000 (633); defensive backs $114,000 (1,170) against $24,000 (776)" },
      { label: "Share of rostered players paid any revenue share", value: "A4 quarterbacks 263 of 370 (71%); non-A4 FBS 188 of 326 (58%); FCS 74 of 502 (15%)" },
      { label: "Top of the market, A4 quarterbacks paid", value: "90th percentile $1,637,000; cleared NIL deals for A4 quarterbacks, 90th percentile $1,052,428 (n=207)" },
    ],
    alternatives: [
      { label: "A per-player estimate of what he is seeking", status: "rejected", note: "No per-player payments exist in any source we hold, so it could not be tested, and a number that cannot show its evidence does not ship. Demand (where players like him landed) is the tested stand-in." },
      { label: "On3 NIL valuations", status: "rejected", note: "Owner, 2026-12-30: excluded. Its terms page also refused an automated read." },
      { label: "Knight-Newhouse school finances, as each school's budget", status: "rejected", note: "Its raw download requires a registration form with personal details (the owner's step, not ours), its terms allow non-commercial use with credit, and its latest year (fiscal 2025) predates revenue sharing: FBS public schools reported $52.93M of it in total. Revisit with fiscal 2026." },
      { label: "The revenue-sharing cap as each school's budget", status: "rejected", note: "About $20.5M for 2025-26 is a ceiling for every school's athletics, not what any school spends on football; it would show the same number on 136 boards." },
    ],
    limits: `**Not his price, and not a school's budget.** It is what everyone at his position and level was paid; two players at the same
      position differ by more than the range. **Revenue share only on screen**; NIL deals are stored but not shown. **A snapshot**: the
      report "may be updated", and the file is the tables as read on 2026-12-30. **CSC's positions are what schools reported**: an EDGE a
      school lists as a linebacker is in CSC's linebacker cohort, and we map every EDGE to defensive line. **Notre Dame** is Power for
      us and unplaced in CSC's A4. **Never in a rating** (standing decision).`,
    changelog: [
      { version: "v4.54", change: "Added: the CSC football tables frozen, parsed by script 31, one sentence in the Demand tooltip." },
    ],
    source: "cfb-analytics-pipeline/docs/FORMULAS.md",
  },
  {
    id: "portal-demand",
    group: "research",
    title: "Portal demand: the chance a portal entrant lands at a Power school, tested on two cycles it never saw",
    summary: `Recruiting › Board shows, for each ${CONFIG.CURRENT_SEASON + 1} entrant linked to a ${CONFIG.CURRENT_SEASON} roster, the chance he lands at a Power school. It is read
      from where every 2021-2026 entrant like him landed: a multinomial logistic regression on his production, his recruiting, his
      position and the level he left. It is a reading of the market, not a price and not a rating: it says how likely the Power
      schools are to take him, which is the expectation a school builds against. Before use it was trained on 2021-2024 and scored on
      2025 and 2026; it beat every baseline on both.`,
    inputs: [
      { name: "Transfers", source: "data/raw/transfers.json (CFBD /player/portal), 2021-2026", coverage: "9,870 entrants from FBS schools with a roster row the season before" },
      { name: "Ratings, games, rating basis, class year", source: "the app's slim season files (players_slim_{season}.json)", coverage: "the season before he entered; earlier seasons for his peak" },
      { name: "Recruiting", source: "data/raw/recruiting.json (247Sports via CFBD), 2005-2026", coverage: "stars, composite and class year by player id; a missing row is its own flag" },
      { name: "2027 entrants", source: "data/offseason_2027.json (script 28): 2026 games and career; since v4.55 his 2026 rating and basis from the finished ratings store (engine edge), else his live rating to date", coverage: "1,928 of 2,939 entries; 1,201 read on the finished 2026 rating, 727 with none; 1,010 not linked to a 2026 roster get no reading" },
    ],
    formula: `landed  = P4 | G5 | none          (his FBS destination's level the season he arrived; none = no FBS destination)
          none, but back on his own roster the next season -> withdrew, left out (22 to 238 a cycle)
          none, but on another FBS roster the next season  -> that school's level (18 to 87 a cycle)
inputs  = origin P4, rating, rating built from his own games, games, best earlier rating, stars, composite,
          years since his class, class year, rating x origin P4, stars x origin P4, position group
          each numeric input has a missing flag; missing is 0 with the flag set, never a fabricated value
P       = softmax(standardized inputs . W)   multinomial logistic regression, C = 1
P'(k)   = P(k) . share_latest(k) / share_train(k), renormalized   (label shift to the latest finished cycle)
test    : fit 2021-2024, shift to 2024's shares, score 2025 and 2026; gate = lower log loss than every baseline on both
shipped : fit 2021-2026, shift to 2026's shares, read the 2027 entrants
driver  = production if setting his production inputs to unknown moves P(Power) more than setting his pedigree inputs to
          unknown, else pedigree; unproven when he has neither a rating nor games
scripts/30_portal_demand.py -> data/portal_demand_2027.json`,
    reality: `As stated. A 2027 entrant's rating is his 2026 rated as a finished season and "built from his own games" is that rating's basis,
      the same as the history's inputs (v4.55). Before v4.55 it was his live 2026 rating to date, with 3 or more games standing in for the
      basis; the live rating runs 3.48 higher for the 1,164 entrants rated both ways, and the history never saw a live rating. A player the
      finished run does not rate falls back to the live reading. The slim 2026 file holds the preseason projection and is not used for him. The Board shows P(Power) only; the full distribution and the driver are in the cell's tooltip.`,
    why: `Owner, 2026-12-29: estimate what every player in the portal is seeking, "remembering that certain players will have much higher
      expectations", from more than ratings: recruitment, previous school, moving up or down, playing time. Asking price has no ground truth
      and no NIL source is approved; where entrants landed is on disk for six cycles, so demand is measured as that (plan §2a).`,
    evidence: [
      { label: "Finished against live 2026 inputs for the 2027 entrants (v4.55; the out-of-sample gate does not change, its cycles use finished ratings already)", value: "rank correlation of P(Power) 0.966; mean P(Power) 52.4% live, 49.7% finished (-2.7 points); 21.0% of readings move more than 5 points; 38 entrants with no live rating gain one" },
      { label: "Out of sample, 2025 (2,246 entrants)", value: "log loss 0.891 against 0.947 for rating and origin, 0.995 for rating alone, 1.059 for same level as he left; accuracy 58.2% against 54.6%" },
      { label: "Out of sample, 2026 (2,336 entrants)", value: "log loss 0.911 against 0.971, 0.994 and 1.059; accuracy 56.7% against 53.4%" },
      { label: "Placebo: production shuffled across players (whole block, missing flags included), 20 draws", value: "log loss 1.035 (2025) and 1.025 (2026): worse than the rating-and-origin baseline. Production does the work" },
      { label: "Placebo: pedigree (stars, composite, class year) shuffled, 20 draws", value: "log loss 0.903 and 0.924, against 0.891 and 0.911 real: pedigree adds a little, and it is real" },
      { label: "The refit one cycle early (2021-2025, shifted to 2025, read 2026)", value: "log loss 0.886, accuracy 57.6%; P(Power) 6.7 points low on average, no FBS school 6.0 points high" },
      { label: "Calibration of P(Power), 2026 rehearsal, five equal bins", value: "0.12 / 0.28 / 0.44 / 0.61 / 0.82 predicted against 0.21 / 0.37 / 0.49 / 0.65 / 0.89 landed: ordered correctly, low throughout" },
      { label: "Largest inputs toward Power (standardized coefficients)", value: "rating 0.48, games 0.43, games missing −0.32, origin Power 0.30, composite 0.24, stars × origin Power 0.20" },
    ],
    limits: `**Low, and by more each cycle.** More entrants land somewhere every year (no FBS school: 38% of 2021's entrants, 17% of 2026's);
      the label shift takes out about a third of that, and the 2026 rehearsal still ran 6.7 points low on P(Power). Read it as an order
      of who is wanted, with the level slightly understated. **Not a price**: two players at 80% may command very different money; no NIL
      figure is used or estimated. **Landing is not fit**: a Power school taking him says nothing of whether he plays there; Portal
      Results covers that. **Unproven entrants** (765 of 1,928, no rating and no games in 2026) are read from recruiting, origin and
      position only. **Not linked, no reading**: 1,010 entries, mostly FCS players. **Withdrawals are left out** of the test, so a
      reading assumes he stays in the portal. Offensive linemen have no rating; their reading leans on games, recruiting and position.`,
    alternatives: [
      { label: "Train only on the last two or three cycles", basis: "rehearsals 2025 and 2026", status: "rejected", note: "0.002 to 0.010 lower log loss, but chosen by looking at the test cycles themselves; all cycles kept" },
      { label: "No label shift", basis: "the same tests", status: "rejected", note: "log loss 0.899 / 0.927 against 0.891 / 0.911, and a larger bias; the gate passes either way, so the shift does not move it" },
      { label: "Take a missing destination as 'none' as recorded", basis: "9,870 entrants", status: "rejected", note: "508 withdrawals (back on their own roster) and 271 unrecorded FBS landings were mislabelled; fixing them took log loss from 0.943 / 0.979 to 0.899 / 0.927 before the shift" },
    ],
    changelog: [{ version: "v4.52", change: "New: demand for the 2027 entrants on Recruiting › Board, its out-of-sample test, two placebos and the published misses (in the file's meta)." }],
    source: "scripts/30_portal_demand.py; data/portal_demand_2027.json; tests/test_portal_demand.py",
  },
  {
    id: "portal-results",
    group: "research",
    title: "Portal Results: each portal class judged one season later, against players who stayed",
    summary: `Recruiting › Portal Results lists, for each portal class from 2021 to 2025, who beat what was expected of him and who fell short, and
      who never earned a rating at his new school. A mover's expectation is his rating the season before plus how much matched players
      who stayed changed; his result is his rating at the new school minus that. It is the same residual the transfer-level finding
      averages (scripts/24), shown one player at a time, with nothing new fitted.`,
    inputs: [
      { name: "Earned ratings", source: "the edge engine, seasons through 2025, projected rows excluded", coverage: "the season before the move and the season of it" },
      { name: "Transfers", source: "data/raw/transfers.json (CFBD /player/portal)", coverage: "2021-2025: 3,354 scored, 479 with no rating after" },
      { version: "v4.55", change: "2027 entrants read on their finished 2026 rating and its basis, the scale the model was trained and tested on. The cost: P(Power) reads 2.7 points lower on average, on top of the 6.7-point low bias the 2026 rehearsal measured on finished inputs." },
    ],
    formula: `expected = before + mean(change of players who stayed: same season, level (power or not), position group, 5-point band of before)
           cell needs 5 or more stayers, else the mover is not judged
result   = after - expected        (after = his rating at the new school, the season he arrived)
lost     = a mover rated before but with no rating at the new school that season (listed, not judged)
scripts/24_portal_level_change.py -> data/portal_outcomes.json`,
    reality: `As stated; the per-player residual is the one the transfer_level_change summaries average, and that file is byte-identical in content
      to before this export was added. The screen shows the first 100 rows of each view.`,
    why: `Owner, 2026-12-29: "look at each season's transfer portal, looking to see who panned out and who did not, especially based on previous
      year's output or expectations". Previous output is the before rating; the expectation is what players like him did anyway, so a G5
      star stepping up a level is not called a bust for the step every such player takes.`,
    evidence: [
      { label: "Dumb baseline (root CLAUDE.md §1.3)", value: "expected misses the after rating by 9.63 points on average; carrying the before rating forward misses by 10.55" },
      { label: "Does a result persist? (945 movers with a second season)", value: "correlation of result with the next season's residual −0.151; shuffled pairing, 500 draws: −0.058 to 0.051" },
      { label: "Big results reverse in part", value: "169 who beat expectations by 12+ changed −1.08 against stayers the next season; 120 who fell 12+ short changed +1.80" },
      { label: "Spread of results", value: "standard deviation 12.06 points; 31.7% of movers land 12 or more from expected" },
    ],
    limits: `**One player's result is mostly noise.** The spread is 12 points, and big results partly reverse the next season, which is what
      measurement noise in a single season's rating does; the list says who surprised, not who was misjudged. **Survivorship**: only
      movers with a rating on both sides are judged; the 479 with no rating at the new school are listed separately, and that is where most
      misses are. **Ratings are the site's own**: a mover who changed position or role is judged against stayers of his old group. **2026's
      class waits** for its season to be judged. Offensive linemen are not rated, so not judged.`,
    alternatives: [
      { label: "Judge against carry-forward (before = expected)", basis: "3,354 movers 2021-2025", status: "rejected", note: "MAE 10.55 against 9.63 for the stayer-matched expectation, and it credits every P4 to G5 mover for the level drop." },
    ],
    changelog: [{ version: "v4.46", change: "New: per-player portal results 2021-2025, the carry-forward baseline and the persistence check." }],
    source: "scripts/24_portal_level_change.py; data/portal_outcomes.json",
  },
  {
    id: "ea-removed",
    group: "data",
    title: "EA CFB 27 ratings were removed from the project",
    summary: `Until 2026-10-27 the project held one season of EA Sports College Football 27 ratings:
      9,013 players with 54 attributes each, scraped from EA's ratings site. They were published whole,
      shown beside our projections, used as the yardstick for the v4.2 to v4.5 recalibrations, and, in
      one place nobody had listed, used as a last-resort projection for 273 players. All of that is gone.
      The earlier entries on this page that quote agreement with EA are measurements that were true when
      made; they can no longer be reproduced.`,
    inputs: [
      { name: "Removed: EA CFB 27 overalls and attributes", source: "was data/raw/ea_ratings.json and data/ea_ratings_2026.json", coverage: "9,013 players, one season, 81.6% matched to our ids" },
      { name: "Removed: script 08, the harvester", source: "was scripts/08_harvest_ea_cfb27_ratings.py", coverage: "—" },
    ],
    why: `Removed at the owner's request. The facts that bear on it: the ratings were scraped from
EA's site, not licensed, and were being republished in full. The cost is real and is stated below:
the only per-position cross-section the ratings had is gone.

One consequence was not anticipated. EA's overall had been the fourth and last source in the 2026
projection chain, "only when we have nothing", for 273 players with no signal of ours. Those
projections fed the team ratings. So the rule that EA "never supplies a number" was false in one
place, and removing the data fixed a contradiction as well as a dependency.`,
    evidence: [
      { label: "How the effect was isolated", value: "The export was re-run on an unmodified copy of the last commit first: 124 of 125 files reproduced exactly (the other was a timestamp). Only then was the EA code removed and the chain re-run." },
      { label: "Player and roster files, every season 2008 to 2026", value: "Only the ea_ovr field removed; no other value changed, except 2026" },
      { label: "2026 players with an EA-sourced projection", value: "273 (52 DL, 39 WR, 31 LB, 28 TE, 24 DB, 21 CB, 14 RB, 14 P and others). They now have no projected rating; 12,428 projected rows became 12,155" },
      { label: "Source mix, 2026 projection", value: "engine_d 3,987, carry 1,818, recruiting 3,448, excluded OL 2,902 (all unchanged); ea_cfb27 273 to 0; no signal 2,743 to 3,016" },
      { label: "Projected team rating, 2026", value: "93 of the 138 teams changed; mean change −0.91, largest −4.17, none above +0.16" },
      { label: "Projected Top 25, 2026", value: "Colorado out, Vanderbilt in; Oregon and Texas A&M swap eighth and ninth; the top seven are unchanged" },
      { label: "Projection distribution gate", value: "Passed: projected spread 77% of last season's earned spread, inside the 60 to 140% band" },
    ],
    limits: `**The ratings lost their only per-position outside check.** Agreement with EA was the
      sole cross-section of the whole distribution; what remains is the NFL draft backtest (separation
      at AUC 0.83, which says nothing about who is too generous at a position), split-half reliability,
      and the internal distribution report. Nothing now says whether, say, running backs are rated too
      low against anyone's opinion but our own.

      The 273 players are not rated higher or lower; they are unrated. Most are JUCO arrivals and
      reserves with no production, and for them the roster shows a dash where it showed EA's number.

      Figures quoted from the EA era in other entries (0.6497 for defensive backs, 0.5822 for EDGE, the
      Spearman cost of the archetype split) are historical and cannot be re-run. The raw data is kept
      outside the repos in the portfolio archive, which is not a licence to use it.`,
    alternatives: [
      { label: "Keep the data privately for validation only, publish nothing", basis: "the archived copy", status: "rejected", note: "The owner chose removal. Recoverable from the archive if that changes." },
      { label: "Keep EA as the last-resort projection source", basis: "273 players", status: "rejected", note: "It contradicted the standing rule that EA never supplies a number, and it fed team ratings." },
      { label: "Replace the validator with a different outside check", basis: "none identified", status: "experiment", note: "The draft backtest is the closest thing and answers a different question. A per-position check would need a new outside source." },
    ],
    changelog: [
      { version: "v4.7", change: "EA CFB 27 data, UI, story page and projection fallback removed; the Proj column on a projected season now shows the model's own 80% interval." },
    ],
    source: "changes.html#v4.7-ea-removed",
  },

  {
    id: "data-flow",
    group: "data",
    title: "From the API to a page: where every number comes from, and what checks each step",
    summary: `Every number on the site travels the same path: the CollegeFootballData API, a response cache, the raw tables, the rating scripts, the app's JSON files, and a page. This entry draws that path and names, at each step, what can go wrong and which check catches it. The longer version, with the commands, is the pipeline's docs/DATA_FLOW.md.`,
    inputs: [
      { name: "The API", source: "api.collegefootballdata.com; the key is the CFB_API_KEY environment variable (a gitignored .env), never in a repository", coverage: "2008 to 2026" },
      { name: "A response cache", source: "utils/api_client.py, .cache/ (no expiry; CFB_REFRESH_YEARS bypasses it for a season)", coverage: "8,500+ responses" },
      { name: "Raw tables", source: "data/raw/*.json written by scripts 01 to 05, 09 and 01b through utils/store.py, the only persistence layer", coverage: "games, players, per-game and per-season stats, recruiting, transfers, team tables" },
      { name: "Computed tables", source: "data/computed/*.json written by scripts 06, 07, 10, 11, 13 to 16; live and weekly files by scripts 17 and 17b", coverage: "ratings (one row per player-season per engine), team ratings, projections" },
      { name: "The app's JSON", source: "cfb-analytics-app/data/*.json written by script 12 (and 18), the only seam between the two repositories", coverage: "about 1,320 files, 600 MB" },
    ],
    formula: `API -> .cache -> data/raw -> 06 EDGE -> 07 player ratings -> 10 team ratings -> (11, 15, 16, 13, 14) -> data/computed -> 12 export -> cfb-analytics-app/data -> js/dataLoader.js -> menu.html
a season being played:  01b (newest week + season totals) -> 17 (live_{season}) and 17b (weekly_*_{season}), both in a private copy of the data
after the export:       21 -> data/exports/v1 (the sibling apps' contract)   22 -> data/snapshots/{season}-wk{NN}-{release} (write-once)`,
    reality: `Two rules hold the path together. Only utils/store.py reads and writes data/raw and data/computed, and only js/dataLoader.js fetches in the app. A season being played is rated in a private copy (CFB_DATA_DIR), so a part-season row can never reach the files the projection model trains on.
      The week-by-week files were, until v4.24, not strictly "as of week N": the season totals the rating script reads came from the whole season (see the Build Log, v4.24). Until v4.25.1 a finished season's postseason was also in every week, because postseason games are numbered weeks 1 to 5 again and later games were blanked by week number (see weekly-progression).`,
    why: `The site asserts numbers; a reader should be able to ask where one came from and get an answer that names a file. The path is also the list of places a number can be wrong, and each has one check: a staged refresh is validated before it is merged (validate_week_ingest.py), a week-N snapshot is checked to see nothing after week N (validate_snapshot_invariance.py), the export is checked at the seam (tests/test_export_contract.py), and a missing number is drawn as a dash, never a zero.`,
    evidence: [
      { label: "Requests to add the newest week (v4.24)", value: "12, against about 400 for a season re-harvest; merged twice with identical file hashes" },
      { label: "Where the path leaked (v4.24)", value: "a week-N snapshot read full-season totals: 4,283 of 8,170 week-3 ratings moved when later data was scrambled; the games-played counts themselves were right in every week checked (weeks 3, 6, 9)" },
      { label: "Where the path leaked again (v4.25.1)", value: "a finished season's postseason in every week-N snapshot: scrambling the 2025 postseason moved the headline of 136 of 136 teams at week 5 (largest 6.10 points) and 135 at week 15 (4.22); after the fix 0 of 136 at both (validate_snapshot_invariance.py check (c))" },
      { label: "Two outputs after the export (v4.26)", value: "data/exports/v1: 139 teams and 16,882 players, every null carrying one of 9 reason codes (tests/test_export_contract_v1.py); data/snapshots: one write-once snapshot per completed week, re-hashed before every new one, a run that changes nothing refused (tests/test_snapshots.py)" },
    ],
    limits: `**This is the intended path, not a proof of it.** The checks above cover the seams measured so far; the persistence layer is bypassed by several scripts that write their own files, and no merge in the pipeline asserts its keys are unique.
      **Raw data and the cache are not in version control** (only the app's JSON is), so a bad refresh cannot be undone by git; copy data/raw and data/computed aside first.
      **Frozen snapshots begin at 2026 week 9** (v4.26); what the site showed before that is only in the app repository's git history. **The export contract is a view of the published files,** so it is exactly as right as they are, and nothing on this site reads it.`,
    alternatives: [
      { label: "A database", basis: "the project ran on Supabase until August 2026", status: "rejected", note: "Local JSON is enough for one author and removes the only credential other than the API key." },
      { label: "Generate this entry from the code", basis: "keep docs from drifting", status: "experiment", note: "Not attempted; the entry and docs/DATA_FLOW.md are two copies to keep in step." },
    ],
    changelog: [
      { version: "v4.26", change: "Added: the export contract for sibling apps (script 21, data/exports/v1) and frozen weekly snapshots (script 22, data/snapshots, docs/SNAPSHOTS.md)." },
      { version: "v4.25.1", change: "The snapshot check gained (c), a finished season's postseason scrambled; the leak it found is fixed." },
      { version: "v4.24", change: "Added: this entry and docs/DATA_FLOW.md; the staged in-season refresh (script 01b) and its two validators." },
    ],
    source: "cfb-analytics-pipeline/docs/DATA_FLOW.md · docs/SNAPSHOTS.md · utils/store.py · utils/api_client.py · scripts/01b_refresh_in_season.py · scripts/12_export_frontend_json.py · scripts/21_export_contract.py · scripts/22_freeze_snapshot.py · js/dataLoader.js",
  },
  {
    id: "supplemental-data",
    group: "data",
    title: "Seventeen datasets were harvested. Three are read by anything.",
    summary: `The v4.3 harvest took everything the API survey found, on the principle that the
      next question should not begin with a week of "can we even get that". A year later the
      fair question is the opposite one: what is actually reading it? Three of seventeen. The
      rest are inventoried here with either a use and the test it must pass, or a stated reason
      they stay unread.`,
    inputs: [
      { name: "In use: team_advanced_season", source: "the opportunity index and the whole line-unit rating", coverage: "2,295 team-seasons, 2008–2025" },
      { name: "In use: coaches", source: "the coaching event study", coverage: "2,584 coach-seasons, 2008–2026" },
      { name: "In use: draft_picks", source: "external validation and departure modelling", coverage: "4,858 picks, 83.7% joined" },
      { name: "Unread: betting_lines, pregame_wp", source: "the playoff model's benchmarks", coverage: "38,396 games with a spread 2013+; 10,126 win probabilities 2014+" },
      { name: "Unread: returning_production", source: "the covariate the team-performance residual is missing", coverage: "1,691 team-seasons, 2014+" },
      { name: "Unread: player_success, player_wepa", source: "per-player play counts and opponent-adjusted EPA", coverage: "offence only; 65.7% and 99.9% join rates" },
      { name: "Unread: team_records, team_talent, team_ratings_external, game_weather, team_ats, team_havoc_games, venues, cfp_participants", source: "team and game level", coverage: "see the inventory" },
    ],
    why: `The shape of the gap matters more than its size. The unread datasets are almost all
**team-and-game level**, which is the playoff model's raw material rather than the player
rating's. The two player-level supplements are thin and offence-only: player_success carries
passing and rushing plays with no receiving equivalent, and of player_wepa's 9,044 rows the
1,734 kicking ones have a null value in every single one.

That is why the adoption order below starts with a finding that already exists rather than a
new one. returning_production makes the team-performance residual answer a sharper question;
betting_lines and pregame_wp fix the playoff model's target before the model exists, which is
the only order in which a benchmark means anything.

**Nothing on that list changes a player's OVR**, and that is deliberate. After the reliability
measurement, the case for adding inputs to the defensive rating is weak and the case for adding
context to the team and game models is strong.`,
    evidence: [
      { label: "player_success vs our offensive rating", value: "Spearman 0.84 (QB) and 0.87 (RB) with raw PLAY COUNT; 0.52 and 0.30 with success rate — the rating is substantially a volume measure" },
      { label: "player_wepa join rate", value: "99.9% of 7,846 player-seasons — but usable only for QB passing (2,322) and RB rushing (4,988)" },
      { label: "returning production vs next-season SP+ change", value: "−0.136, which reads backwards until you see the confound: good teams lose more players to the NFL" },
      { label: "returning production in a preseason game model", value: "AUC 0.706 → 0.710 and accuracy 65.0% → 66.6%, with Brier flat — it sharpens the ordering without improving calibration" },
      { label: "Elo vs our team rating", value: "0.914, against SP+'s 0.939 — Elo mostly confirms our team rating is a re-expression of SP+" },
      { label: "cfp_participants", value: "24 rows, 2024–2025 only. This is the playoff model's ground truth and it is two seasons deep." },
      { label: "Datasets read by any script", value: "3 of 17" },
    ],
    limits: `An inventory is not an adoption plan and does not pretend to be one: every candidate
      here carries a test it has not yet passed. Two entries are broken as harvested rather than
      merely unused — player_wepa's kicking rows are null throughout, and venues has season=0
      and team_id=null so it joins to nothing — and neither should be counted as data we hold
      until re-harvested.`,
    alternatives: [
      { label: "returning_production as a covariate in the team-performance residual", basis: "on disk, 2014+",
        status: "recommended", note: "Test: does residual SD fall below 9.82, and does the residual's year-over-year persistence of 0.607 drop — which would mean it was partly capturing roster continuity all along?" },
      { label: "betting_lines + pregame_wp as a benchmark harness", basis: "on disk, 2013+",
        status: "recommended", note: "Built BEFORE the playoff model, so the target is fixed before the result is seen. Preseason Brier to beat: 0.2136. Market ceiling: 0.1816." },
      { label: "team_records as the Monte Carlo sanity check", basis: "6,773 team-seasons",
        status: "recommended", note: "Simulated win totals must track expectedWins at r > 0.9 or the simulation is wrong before a bracket is ever built." },
      { label: "player_success / player_wepa as published cross-checks on the offensive rating", basis: "offence only, 2014+",
        status: "experiment", note: "An independent check, never an input. Two models sharing no code agreeing is worth more than either agreeing with itself." },
      { label: "team_talent instead of our hand-rolled recruiting aggregate", basis: "2,278 team-seasons, 2015+",
        status: "experiment", note: "Robustness check on the finding most exposed to 'you are just restating recruiting'." },
      { label: "game_weather as a game-model covariate", basis: "24,001 games",
        status: "experiment", note: "Also the third confound on kicker ratings, after distance and attempt selection. Only if the game model asks for it." },
      { label: "team_advanced_games as a per-game defensive denominator", basis: "35,422 team-games",
        status: "rejected", note: "Measured worse than the season index it would replace. See the foundation section." },
      { label: "team_havoc_games", basis: "22,876 team-games",
        status: "rejected", note: "Superseded by team_advanced_games for coverage, and havoc share itself scored zero in v4.3." },
    ],
    source: "docs/SUPPLEMENTAL_DATA.md",
  },
];

// menuOffseason.js — the next season's offseason, as it happens (v4.42, hub plan phase 5): Recruiting › {next} Portal and
// {next} Class, and a team's {next} Outlook in Dynasty.
//
// All three read offseason_{next}.json (pipeline script 28: the portal entries linked to this season's rosters, and the incoming
// high school class). Every rating on them is this season's rating to date, drawn as a to-date pill, because nothing for next
// season has been earned or projected: there is no {next} projection yet (docs/PLAN_2027_OFFSEASON.md, items 1 and 3 first, each
// with its backtest). A player with no rating (an FCS or unlinked entrant) shows a dash, never a zero. The file is frozen daily
// from the raw portal pull, so a re-run of script 28 is what moves these screens.
//
// The season stepper does not apply: these screens are about the season after the current one, always.
//
// Must never contain: fetch calls other than through dataLoader.js; a number this file computes that the export does not hold,
// except counts and filters of the rows it lists.
//
// Load order: after menuScreensLeague.js (menuTeamById) and menuChrome.js (menuGo), before menuApps.js.

const MENU_NEXT = CONFIG.CURRENT_SEASON + 1;
let _menuPoolQuery = "";

// The offseason file, or null; one request however many screens ask.
let _menuOffseason = null;
function menuOffseason() {
  if (!_menuOffseason) _menuOffseason = fetchOffseason(MENU_NEXT).catch(() => null);
  return _menuOffseason;
}

// A to-date rating as the site draws one, or a dash with the reason: no 2026 rating means an FCS player, an unlinked name or a
// player who did not play enough to be rated.
function menuPoolPill(x) {
  if (x.rating_2026 == null) return '<span class="trio-na" title="No rating this season: an FCS or unlinked player, or too few games to rate">—</span>';
  return livePill({ live_rating: x.rating_2026, live_games: x.games_2026, live_through_week: _menuPoolWeek ?? "the latest" });
}
let _menuPoolWeek = null;

const MENU_PROJ_LABEL = { breakout: "a breakout", decline: "a decline", steady: "steady", bounceback: "a return to an earlier peak" };   // v4.54

// v4.54: his projection for the coming season (script 15 from the finished 2026, carried on his portal row by script 28 as
// [predicted, low, high, from_rating, label, confidence]), drawn as a projected rating. Script 15 projects no lineman, kicker or
// punter, and nobody without a rated 2026; the dash says which. The tooltip carries the 80% range, the rating it starts from
// (his 2026 computed as a finished season, which can differ from the rating to date beside it) and that the move is not modelled.
function menuProjCell(x) {
  const r = x.proj;
  if (!r) {
    const why = ["OL", "K", "P"].includes(x.position_group) ? "No projection: the model projects no linemen, kickers or punters"
      : x.rating_2026 == null ? `No projection: no ${CONFIG.CURRENT_SEASON} rating to project from` : "No projection: too little career to project from";
    return `<span class="m-rating m-proj27"><span class="trio-na" title="${_esc(why)}">—</span></span>`;
  }
  const [v, lo, hi, from, label, conf] = r;
  const tip = `${MENU_NEXT} projection ${Math.round(v)}${lo != null ? `, 80% range ${Math.round(lo)}-${Math.round(hi)}` : ""}${label ? `: ${MENU_PROJ_LABEL[label] || label}` : ""}`
    + `${conf ? `, ${conf} confidence` : ""}. From his ${CONFIG.CURRENT_SEASON} rated as a finished season (${Math.round(from)}). Where he goes next is not in it.`;
  return `<span class="m-rating m-proj27">${ovrPill(v, { season: MENU_NEXT, label: tip })}</span>`;
}       // the week this season's ratings run through, for the pill's tooltip; set by each screen's render

// "Dec 28" from "2026-12-28", without a time zone shift.
function menuPoolDate(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  return y ? new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "—";
}

const MENU_CAREER_SHOWN = 5;      // v4.51: the earlier seasons a portal row shows

// v4.50: his earlier seasons before the current one (script 28's career: [season, rating, team_abbr, games, basis], 2020 on).
// v4.51: up to the five most recent, each a rating badge with its year above it, right-aligned. A lineman's withheld rating is an "NR"
// badge, never a dash; a season with no rating at all is a dash. Pointing at one gives the school, games and basis; his card has them all.
function menuPoolCareer(x) {
  if (!x.player_id) return '<span class="trio-na" title="Not linked to a player in the ratings">—</span>';
  const rows = (x.career || []).slice(-MENU_CAREER_SHOWN);
  if (!rows.length) return `<span class="trio-na" title="No season before ${CONFIG.CURRENT_SEASON} in the ratings">—</span>`;
  return rows.map(([season, rating, team, games, basis]) => {
    const what = rating == null ? (basis === "withheld" ? "not rated (offensive line: no individual data)" : "no rating") : `rating ${Math.round(rating)}${basis && basis !== "production" ? `, ${basis}` : ""}`;
    const tip = `${season}: ${what} at ${team || "?"}, ${games ?? 0} games`;
    const badge = rating != null ? ovrPill(rating, { label: tip, season })
      : basis === "withheld" ? `<span class="ovr-badge m-nr" title="${_esc(tip)}">NR</span>` : `<span class="trio-na" title="${_esc(tip)}">—</span>`;
    return `<span class="m-yrb"><i>’${String(season).slice(2)}</i>${badge}</span>`;
  }).join("");
}

const MENU_DEMAND_DRIVER = { production: "his play", pedigree: "recruiting", unproven: "unproven" };   // v4.52: what drives a demand reading

let _menuNil = null;            // v4.54: the pay reference (fetchNilReference), set by each screen's render

// v4.54: one sentence for a demand tooltip: what CSC says players at his position were paid in revenue share in 2026 at the level he
// most likely lands (Power or Group of Five), the middle half of those paid anything. A cohort's range, not his price; "" with no file.
function menuPayRange(x, r) {
  const ref = _menuNil, pos = ref && ref._meta.position_map[x.position_group];
  const level = r[0] >= r[1] ? "A4" : "G5";
  const c = pos && ref.revenue_share[pos]?.[level]?.without_zero;
  if (!c || c.p25 == null || c.p75 == null) return "";
  const k = v => v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v / 1000)}K`;
  return ` ${level === "A4" ? "Power" : "Group of Five"} ${pos.toLowerCase()}s paid revenue share in 2026: middle half ${k(c.p25)}-${k(c.p75)}, median ${k(c.p50)} (College Sports Commission, all such players, not his price).`;
}

// v4.52: a demand cell, shared by the Portal and the Board: the chance he lands at a Power school (pipeline script 30), with what
// drives it said only when it is not his own play. `demand` is the file's players map; a dash when he has no reading.
function menuDemandCell(demand, x) {
  const r = x.player_id && demand ? demand[String(x.player_id)] : null;
  if (!r) return '<span class="m-demand trio-na" title="No reading: not linked to a roster">—</span>';
  const pct = v => Math.round(v * 100);
  const tip = `Where players like him landed, 2021-2026: a Power school ${pct(r[0])}%, Group of Five ${pct(r[1])}%, no FBS school ${pct(r[2])}%. Driven by ${MENU_DEMAND_DRIVER[r[3]]}.${menuPayRange(x, r)}`;
  return `<span class="m-demand" title="${_esc(tip)}"><b>${pct(r[0])}%</b>${r[3] !== "production" ? `<small>${_esc(MENU_DEMAND_DRIVER[r[3]])}</small>` : ""}</span>`;
}

// One portal entrant: rank in the list, name and class year, position, from → to (logos are links only through the row, which opens
// his card when he has one, else the team he left), the day he entered, his rating to date.
function menuPoolRow(d, x, i, demand) {
  const from = x.from_team_id != null ? menuTeamById(d, x.from_team_id) : null;
  const to = x.to_team_id != null ? menuTeamById(d, x.to_team_id) : null;
  const dest = x.player_id ? menuPlayerPath(x.player_id, x.from_team_id) : from ? menuTeamPath(from.id) : null;
  const toSeason = !x.player_id && from ? ` data-season="${MENU_NEXT}"` : "";      // the team he left, in the offseason season
  const side = (t, name, empty) => t ? `${teamMark(t, "m-row-mark")}<span>${_esc(t.school)}</span>` : `<span class="${name ? "" : "m-note"}">${_esc(name || empty)}</span>`;
  return `<button class="m-row m-row--pool" type="button" data-nav${dest ? ` data-to="${dest}"${toSeason}` : ""} title="Entered ${_esc(x.portal_date || "")}">
      <span class="m-rank">${i + 1}</span>
      <span class="m-pname m-pname--two"><b>${_esc(x.name)}</b><small>${x.class_year ? `yr ${x.class_year} · ` : ""}entered ${menuPoolDate(x.portal_date)}</small></span>
      <span class="m-pos">${posBadge(x.position_group || x.position)}</span>
      <span class="m-pool-move">${side(from, x.from_school, "?")}${to || x.to_school ? `<i>→</i>${side(to, x.to_school, "")}` : ""}</span>
      <span class="m-pool-career">${menuPoolCareer(x)}</span>
      ${menuDemandCell(demand, x)}
      <span class="m-rating">${menuPoolPill(x)}</span>
      ${menuProjCell(x)}</button>`;
}

// The portal list for the current filters: position (the tab), status (the chips) and the search box.
function menuPoolView(ctx) {
  const q = _menuPoolQuery.trim().toLowerCase();
  const shown = ctx.pool.filter(x => !q || [x.name, x.from_school, x.to_school].some(s => String(s || "").toLowerCase().includes(q)));
  return {
    rows: shown.slice(0, 300).map((x, i) => menuPoolRow(ctx.d, x, i, ctx.demand)).join("") || `<p class="m-empty">Nobody matches${q ? ` "${_esc(_menuPoolQuery.trim())}"` : ""}.</p>`,
    count: `${shown.length.toLocaleString()} of ${ctx.pool.length.toLocaleString()}`,
  };
}

// v4.45: Recruiting › Portal in the offseason season (CONFIG.OFFSEASON_SEASONS), not a page of its own; #/portal27 is an old address.
menuRouter.register("portal27", {
  title: "Transfer Portal",
  crumb: () => "RECRUITING › PORTAL",
  offseasonOf: r => `#/portal${r.params.length ? `/${r.params.join("/")}` : ""}`,
  tabs: ctx => ({ items: ["ALL", ...CONFIG.FILTER_POSITIONS].map(p => ({ id: p, label: p })),
                  active: ctx.pos || "ALL", go: id => menuRouter.go(`#/portal/${id}/${ctx.status || "all"}${ctx.sort !== "rating" ? `/${ctx.sort}` : ""}`) }),
  async render(ctx) {
    const [O, d, demand, nil] = await Promise.all([menuOffseason(), menuTeams(CONFIG.CURRENT_SEASON), fetchPortalDemand(MENU_NEXT).catch(() => null), fetchNilReference().catch(() => null)]);
    ctx.d = d; ctx.team = menuMyTeam(d); _menuPoolWeek = d.live?.through_week ?? null; _menuNil = nil;
    ctx.demand = demand?.players || null;
    // v4.54: a third order, best 2027 projection first (#/portal/{pos}/{status}/proj); a player with no projection sorts after those with one.
    const sortBy = ctx.sort = ctx.params[2] === "demand" && ctx.demand ? "demand" : ctx.params[2] === "proj" ? "proj" : "rating";
    const pj = x => x.proj?.[0] ?? -1;
    const p4 = x => (x.player_id && ctx.demand?.[String(x.player_id)]?.[0]) ?? -1;
    if (!O) return `<section class="m-panel"><p class="m-empty">The ${MENU_NEXT} offseason file is not on disk (pipeline script 28 writes it).</p></section>`;
    const pos = ctx.pos = CONFIG.FILTER_POSITIONS.includes(ctx.params[0]) ? ctx.params[0] : "ALL";      // the past portal's tabs share the address
    ctx.status = ["all", "open", "committed"].includes(ctx.params[1]) ? ctx.params[1] : "all";
    ctx.pool = O.pool
      .filter(x => pos === "ALL" || (x.position_group && matchesPosition(x.position_group, pos)))
      .filter(x => ctx.status === "all" || (ctx.status === "committed") === (x.to_team_id != null || !!x.to_school))
      .sort((a, b) => (sortBy === "demand" ? p4(b) - p4(a) : sortBy === "proj" ? pj(b) - pj(a) : 0) || (b.rating_2026 ?? -1) - (a.rating_2026 ?? -1) || String(b.portal_date).localeCompare(String(a.portal_date)));
    const P = O.portal, view = menuPoolView(ctx);
    const tail = sortBy !== "rating" ? `/${sortBy}` : "";
    const chip = (id, label) => `<button class="m-chip${ctx.status === id ? " is-view" : ""}" type="button" data-nav data-to="#/portal/${pos}/${id}${tail}"${ctx.status === id ? ' aria-current="true"' : ""}>${label}</button>`;
    const sort = (id, label) => `<button class="m-chip${sortBy === id ? " is-view" : ""}" type="button" data-nav data-to="#/portal/${pos}/${ctx.status}${id !== "rating" ? `/${id}` : ""}"${sortBy === id ? ' aria-current="true"' : ""}>${label}</button>`;
    return `<div class="m-facts m-viewbar"><span><b>${P.entries.toLocaleString()}</b> entries</span><span>${P.from_fbs.toLocaleString()} from FBS</span>
        <span>${P.rated_2026.toLocaleString()} rated in ${CONFIG.CURRENT_SEASON}</span><span>${P.committed_to_fbs.toLocaleString()} committed to an FBS team</span><span class="m-note">through ${menuPoolDate(P.latest_entry)}</span></div>
      <section class="m-panel m-list" aria-label="${MENU_NEXT} transfer portal">
        <div class="m-filterbar">${chip("all", "All")}${chip("open", "Uncommitted")}${chip("committed", "Committed")}${ctx.demand ? `<span class="m-filtersep" aria-hidden="true"></span>${sort("rating", "Rating")}${sort("proj", "Projection")}${sort("demand", "Demand")}` : ""}
          <input class="m-input" id="m-oq" type="search" placeholder="Search a player or a school" aria-label="Search the ${MENU_NEXT} portal" autocomplete="off" value="${_esc(_menuPoolQuery)}" data-nav>
          <span class="m-count" id="m-ocount" aria-live="polite">${view.count}</span></div>
        <div class="m-rowhead m-row--pool"><span>#</span><span>PLAYER</span><span>POS</span><span title="The school he is leaving, and where he has committed once he has">FROM → TO</span><span title="His ratings in earlier seasons, the five most recent">EARLIER</span><span title="The chance he lands at a Power school, from where 2021-2026 entrants like him landed">DEMAND</span><span>${CONFIG.CURRENT_SEASON}</span><span title="His projected rating for ${MENU_NEXT}, from his career so far">${MENU_NEXT} PROJ</span></div>
        <div id="m-orows">${view.rows}</div>
      </section>
      <p class="m-foot">Every entry in the ${MENU_NEXT} portal so far, best ${CONFIG.CURRENT_SEASON} rating first (the first 300 shown; search to find the rest).
        The rating is what he earned in ${CONFIG.CURRENT_SEASON} to date, at the school he is leaving; a dash is a player with no ${CONFIG.CURRENT_SEASON} rating
        (FCS, unlinked or barely played), not a zero. Earlier shows his last five seasons before ${CONFIG.CURRENT_SEASON} in the ratings, wherever he played
        (point at one for the school and games). ${ctx.demand ? `Demand is his chance of landing at a Power school, from where 2021-2026 entrants
        like him landed; it runs a few points low (more entrants land each year) and it is not a price. ` : ""}No ${MENU_NEXT} rating or projection exists yet.
        A row opens his card.</p>
      <div class="m-linkrow">${menuGo("library", "How this file is built", "#/methods/offseason-2027", { compact: true })}${ctx.demand ? menuGo("library", "How demand is read", "#/methods/portal-demand", { compact: true }) : ""}</div>`;
  },
  mount(stage, ctx) {
    const q = stage.querySelector("#m-oq");
    if (!q) return;
    let timer;
    q.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        _menuPoolQuery = q.value;
        const view = menuPoolView(ctx);
        stage.querySelector("#m-orows").innerHTML = view.rows;
        stage.querySelector("#m-ocount").textContent = view.count;
      }, 120);
    });
    q.addEventListener("keydown", e => { if (e.key === "Enter") q.blur(); });
  },
  prefer: () => ".m-row--pool",
});

// v4.45: Recruiting › Classes and › Prospects in the offseason season; #/class27 is an old address.
menuRouter.register("class27", {
  title: ctx => (ctx.params[0] === "prospects" ? "Prospect Board" : "Recruiting Classes"),
  crumb: ctx => (ctx.params[0] === "prospects" ? "RECRUITING › PROSPECTS" : "RECRUITING › CLASSES"),
  offseasonOf: r => (r.params[0] === "prospects" ? "#/recruiting/prospects" : "#/recruiting"),
  async render(ctx) {
    _menuClassView = ctx.params[0] === "prospects" ? "prospects" : "teams";
    const [O, d] = [await menuOffseason(), await menuTeams(CONFIG.CURRENT_SEASON)];
    ctx.d = d; ctx.team = menuMyTeam(d); _menuPoolWeek = d.live?.through_week ?? null;
    if (!O) return `<section class="m-panel"><p class="m-empty">The ${MENU_NEXT} offseason file is not on disk (pipeline script 28 writes it).</p></section>`;
    const C = O.class;
    const facts = `<div class="m-facts m-viewbar"><span><b>${C.recruits.toLocaleString()}</b> recruits</span><span>${C.committed.toLocaleString()} committed</span><span>${C.committed_fbs.toLocaleString()} to an FBS team</span></div>`;
    const note = `<p class="m-foot">The ${MENU_NEXT} high school class as it stands. <b>Class rank</b> is the average composite of a team's best ${C.top_n} commits, the
      same summary as the past classes; a team with fewer than ${C.top_n} is unranked. Commitments change until signing day, and a recruit has no rating until he plays.</p>`;
    if (_menuClassView === "prospects") {
      const rows = C.prospects.slice(0, 200).map(p => {
        const t = p.team_id != null ? menuTeamById(d, p.team_id) : null;
        return `<button class="m-row m-row--prospect" type="button" data-nav${t ? ` data-to="${menuTeamPath(t.id)}" data-season="${MENU_NEXT}"` : ""}>
          <span class="m-rank">${p.national_rank ?? "—"}</span><span class="m-pname">${_esc(p.name)} <small>${_esc(p.school || "")}</small></span>
          <span class="m-pos">${p.position ? posBadge(p.position) : "—"}</span><span class="m-num">${p.stars ? "★".repeat(p.stars) : "—"}</span>
          <span class="m-num">${p.composite == null ? "—" : p.composite.toFixed(4)}</span><span class="m-pmeta">${_esc(p.state || "—")}</span>
          <span class="m-pmeta">${t ? `${teamMark(t, "m-row-mark")} ${_esc(t.school)}` : _esc(p.team || "Uncommitted")}</span></button>`;
      }).join("");
      return `${facts}<section class="m-panel m-list" aria-label="${MENU_NEXT} top prospects">
          <div class="m-rowhead m-row--prospect"><span>NAT</span><span>PLAYER</span><span>POS</span><span>STARS</span><span>COMP</span><span>ST</span><span>COMMITTED TO</span></div>${rows}</section>${note}`;
    }
    const byRank = [...C.teams].sort((a, b) => (a.class_rank ?? 1e9) - (b.class_rank ?? 1e9) || b.commits - a.commits);
    const row = c => {
      const t = menuTeamById(d, c.team_id);
      return `<button class="m-row m-row--class${c.team_id === MENU.teamId ? " is-mine" : ""}" type="button" data-nav${t ? ` data-to="${menuTeamPath(t.id)}" data-season="${MENU_NEXT}"` : ""}>
        <span class="m-rank">${c.class_rank ?? "—"}</span><span class="m-pname">${t ? teamMark(t, "m-row-mark") : ""} ${_esc(t ? t.school : String(c.team_id))}</span>
        <span class="m-num">${c.commits}</span><span class="m-num">${c.five_stars}/${c.four_stars}</span>
        <span class="m-num">${c.avg_composite == null ? "—" : c.avg_composite.toFixed(4)}</span><span class="m-num">${c.top_avg == null ? "—" : c.top_avg.toFixed(4)}</span></button>`;
    };
    const mine = byRank.findIndex(c => c.team_id === MENU.teamId);
    const mineRow = mine >= 25 ? `<div class="m-gap">· · ·</div>${row(byRank[mine])}` : "";
    return `${facts}<section class="m-panel m-list" aria-label="${MENU_NEXT} class rankings">
        <div class="m-rowhead m-row--class"><span>#</span><span>TEAM</span><span>COMMITS</span><span>5★/4★</span><span>AVG</span><span>TOP ${C.top_n}</span></div>
        ${byRank.slice(0, 25).map(row).join("")}${mineRow}</section>${note}`;
  },
  prefer: () => ".m-row--class, .m-row--prospect",
});
let _menuClassView = "teams";

// A team's next season: who has left for the portal (best rating first), who has committed in, its incoming class, and the counts.
menuRouter.register("team-outlook", {
  title: ctx => (ctx.team ? `${ctx.team.school} · ${MENU_NEXT}` : `${MENU_NEXT} Outlook`),
  crumb: () => "TEAM › OVERVIEW",
  offseasonOf: r => menuTeamPath(r.teamId ?? MENU.teamId),       // v4.45: a team's Overview in the offseason season; #/team/{id}/outlook is an old address
  async render(ctx) {
    const [O, d] = [await menuOffseason(), await menuTeams(CONFIG.CURRENT_SEASON)];
    const team = menuViewTeam(ctx, d);
    ctx.team = team; ctx.d = d; _menuPoolWeek = d.live?.through_week ?? null;
    if (!team) return menuErrorPanel(`That team is not in the ${CONFIG.CURRENT_SEASON} list.`, true);
    if (!O) return `<section class="m-panel"><p class="m-empty">The ${MENU_NEXT} offseason file is not on disk (pipeline script 28 writes it).</p></section>`;
    const tm = O.teams[String(team.id)] || {};
    const out = O.pool.filter(x => x.from_team_id === team.id).sort((a, b) => (b.rating_2026 ?? -1) - (a.rating_2026 ?? -1));
    const inn = O.pool.filter(x => x.to_team_id === team.id).sort((a, b) => (b.rating_2026 ?? -1) - (a.rating_2026 ?? -1));
    const cls = O.class.teams.find(c => c.team_id === team.id);
    const person = (x, line) => `<button class="m-row m-row--mini m-row--out" type="button" data-nav${x.player_id ? ` data-to="${menuPlayerPath(x.player_id, x.from_team_id)}"` : ""}>
        <span class="m-pos">${posBadge(x.position_group || x.position)}</span><span class="m-pname">${_esc(x.name)} <small>${line}</small></span><span class="m-rating">${menuPoolPill(x)}</span></button>`;
    const outRows = out.map(x => person(x, `entered ${menuPoolDate(x.portal_date)}${x.to_school ? ` · to ${_esc(x.to_school)}` : ""}`)).join("");
    const inRows = inn.map(x => person(x, `from ${_esc(x.from_school || "?")}`)).join("");
    const classRows = (cls?.players || []).map(p => `<div class="m-row m-row--mini m-row--out"><span class="m-pos">${p.position ? posBadge(p.position) : "—"}</span>
        <span class="m-pname">${_esc(p.name)} <small>${_esc(p.state || "")}${p.national_rank ? ` · #${p.national_rank} nationally` : ""}</small></span><span class="m-num">${p.stars ? "★".repeat(p.stars) : ""}</span></div>`).join("");
    const rr = O.return_rates || {};
    const pct = k => (rr[k] && rr[k].returned != null ? `${Math.round(rr[k].returned * 100)}%` : "a share");
    return `<div class="m-facts m-viewbar m-outlook-facts">
        <span><small class="m-kicker">${CONFIG.CURRENT_SEASON} roster</small><b>${tm.roster_2026 ?? "—"}</b></span>
        <span><small class="m-kicker">In the portal</small><b>${tm.out ?? 0}</b>${tm.out_rated ? `<small>${tm.out_rated} rated, avg ${tm.out_rated_mean}</small>` : ""}</span>
        <span><small class="m-kicker">Committed in</small><b>${tm.in ?? 0}</b></span>
        <span><small class="m-kicker">${MENU_NEXT} class</small><b>${tm.class_commits ?? 0}</b><small>${tm.class_rank ? `rank #${tm.class_rank}` : `unranked (under ${O.class.top_n})`}</small></span></div>
      <div class="m-outlook">
        <section class="m-panel m-hp"><h3 class="m-h3">Left for the portal</h3>${outRows || '<p class="m-empty">Nobody yet.</p>'}</section>
        <section class="m-panel m-hp"><h3 class="m-h3">Committed in</h3>${inRows || '<p class="m-empty">No transfer has committed here yet.</p>'}</section>
        <section class="m-panel m-hp"><h3 class="m-h3">${MENU_NEXT} class</h3>${classRows || '<p class="m-empty">No commits on file.</p>'}</section></div>
      <p class="m-foot"><b>No ${MENU_NEXT} projection yet.</b> It runs on final ${CONFIG.CURRENT_SEASON} ratings, with a transfer term that must pass its backtest first.
        Nor can the class year say who is leaving: on the 2023–26 rosters, ${pct("5")} of fifth-year and ${pct("4")} of fourth-year players were back the next season,
        so this page counts only who has entered the portal. Ratings are ${CONFIG.CURRENT_SEASON} to date.</p>
      <div class="m-linkrow">${menuGo("recruiting", `The whole ${MENU_NEXT} portal`, "#/portal", { compact: true, sub: `${O.portal.entries.toLocaleString()} so far`, season: MENU_NEXT })}</div>`;
  },
  prefer: () => ".m-row--out[data-to], .m-go",
});


// The players of a roster who are not among `left` (the team's portal entries). A roster can hold one player twice, a returning id
// and a new freshman id (7 portal names on 2026-12-29). Since v4.46 script 28 links such an entry to the copy with the 2026 games and
// lists the other copies in also_ids, so both drop off. An entry it still cannot link (one left: both copies empty) is matched by name
// within this roster, so a leaver is never also listed as back. Shared by the 2027 Roster and Depth Chart (v4.56).
function menuNotInPortal(roster, left) {
  const nm = v => String(v || "").toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b/g, "").replace(/[^a-z]/g, "");
  const gone = new Set(left.flatMap(x => (x.player_id ? [x.player_id, ...(x.also_ids || [])] : [])).map(String));
  const goneNames = new Set(left.filter(x => !x.player_id).map(x => nm(x.name)));
  return roster.filter(p => !gone.has(String(p.player_id)) && !goneNames.has(nm(p.name)));
}

// v4.45: a team's Roster in the offseason season. The current season's roster split three ways: who is back (everyone not in the
// portal: graduation, the draft and quitting are not known until they happen), who has left for the portal, and who is arriving
// (transfers committed here and the incoming class). Every rating is the current season's to date; none is a projection.
menuRouter.register("roster27", {
  title: ctx => (ctx.team ? ctx.team.school : "Roster"),
  crumb: () => "TEAM › ROSTER",
  async render(ctx) {
    const [O, d] = [await menuOffseason(), await menuTeams(CONFIG.CURRENT_SEASON)];
    const team = menuViewTeam(ctx, d);
    ctx.team = team; ctx.d = d; _menuPoolWeek = d.live?.through_week ?? null;
    if (!team) return menuErrorPanel(`That team is not in the ${CONFIG.CURRENT_SEASON} list.`, true);
    if (!O) return `<section class="m-panel"><p class="m-empty">The ${MENU_NEXT} offseason file is not on disk (pipeline script 28 writes it).</p></section>`;
    const roster = await fetchTeamRoster(team.id, CONFIG.CURRENT_SEASON);
    const left = O.pool.filter(x => x.from_team_id === team.id);
    // A roster can hold one player twice, a returning id and a new freshman id (7 portal names on 2026-12-29). Since v4.46 script 28
    // links such an entry to the copy with the 2026 games and lists the other copies in also_ids, so both drop off "back". An entry it
    // still cannot link (one left: both copies empty) is matched by name within this roster, so a leaver is never also listed as back.
    const lead = p => p.live_rating ?? p.overall_rating ?? -1;
    // v4.59: the same rules as the 2027 depth chart, so the two pages agree on who is back. Finished a fifth year or more: assumed to be
    // leaving and counted apart. Fourth-years are kept and marked; draft-eligible players above the draft line are marked candidates.
    const stay = menuNotInPortal(roster, left);
    const gone = stay.filter(p => p.class_year >= MENU_GONE_YEAR);
    const back = stay.filter(p => !(p.class_year >= MENU_GONE_YEAR)).sort((a, b) => lead(b) - lead(a));
    const cand = p => p.class_year >= MENU_DRAFT_YEAR && (p.live_rating ?? -1) > MENU_DRAFT_RATING;
    const note = p => cand(p) ? ` <small class="m-depth-flag" title="${MENU_DRAFT_WHY}">draft or transfer candidate</small>`
      : p.class_year === MENU_GONE_YEAR - 1 ? ` <small class="m-depth-flag" title="63.9% of fourth-years on 2023-2025 rosters were on a roster the next season">may not be back</small>` : "";
    const inn = O.pool.filter(x => x.to_team_id === team.id);
    const cls = O.class.teams.find(c => c.team_id === team.id);
    const row = p => `<button class="m-row m-row--r27" type="button" data-nav data-to="${menuPlayerPath(p.player_id, team.id)}">
        <span class="m-pos">${posBadge(p.position_group)}</span><span class="m-pname">${_esc(p.name || "—")}${note(p)}</span>
        <span class="m-num">${classYearLabel(p.class_year)}</span><span class="m-rating">${menuLeadPill(p, CONFIG.CURRENT_SEASON)}</span></button>`;
    return `<div class="m-facts m-viewbar m-outlook-facts">
        <span><small class="m-kicker">Back from ${CONFIG.CURRENT_SEASON}</small><b>${back.length}</b><small>of ${roster.length}</small></span>
        <span><small class="m-kicker">Left for the portal</small><b>${left.length}</b></span>
        <span><small class="m-kicker">Past a fifth year</small><b>${gone.length}</b><small>assumed leaving</small></span>
        <span><small class="m-kicker">Arriving</small><b>${inn.length + (cls?.commits ?? 0)}</b><small>${inn.length} transfers, ${cls?.commits ?? 0} recruits</small></span></div>
      <section class="m-panel m-list" aria-label="Back from ${CONFIG.CURRENT_SEASON}">
        <div class="m-rowhead m-row--r27"><span>POS</span><span>PLAYER</span><span>${CONFIG.CURRENT_SEASON} CLASS</span><span>${CONFIG.CURRENT_SEASON}</span></div>
        ${back.map(row).join("") || '<p class="m-empty">No roster is on file.</p>'}</section>
      <p class="m-foot"><b>Back</b> means on the ${CONFIG.CURRENT_SEASON} roster, not in the portal, and not past a fifth year: the same rule as the
        ${MENU_NEXT} depth chart. Players who finished a fifth year or more are assumed to be leaving, though 42.8% of past fifth-years were on a
        roster the next season. Fourth-years are kept and marked <i>may not be back</i>. A third- or fourth-year rated above ${MENU_DRAFT_RATING}
        is marked a <i>draft or transfer candidate</i> (46.7% of them were back). Graduation, the draft and players who quit are not known until
        they happen. Ratings are ${CONFIG.CURRENT_SEASON} to date. The Overview lists who left and who is arriving.</p>`;
  },
  prefer: () => "button.m-row--r27",
});


// v4.46: This Week in the offseason season: the offseason so far. The best-rated portal entrants, the newest entries, the top
// classes and, for a followed team, its counts. Every row opens a player's card or a team in the offseason season; the one way out
// of Season is the whole portal, at the foot.
menuRouter.register("home27", {
  title: `The ${MENU_NEXT} Offseason`,
  crumb: () => "SEASON › THIS WEEK",
  banner: false,
  async render(ctx) {
    const [O, d] = [await menuOffseason(), await menuTeams(CONFIG.CURRENT_SEASON)];
    ctx.d = d; ctx.team = null; _menuPoolWeek = d.live?.through_week ?? null;
    if (!O) return `<section class="m-panel"><p class="m-empty">The ${MENU_NEXT} offseason file is not on disk (pipeline script 28 writes it).</p></section>`;
    const best = O.pool.filter(x => x.rating_2026 != null).sort((a, b) => b.rating_2026 - a.rating_2026).slice(0, 10);
    const newest = [...O.pool].sort((a, b) => String(b.portal_date).localeCompare(String(a.portal_date)) || (b.rating_2026 ?? -1) - (a.rating_2026 ?? -1)).slice(0, 10);
    const person = x => {
      const from = x.from_team_id != null ? menuTeamById(d, x.from_team_id) : null;
      const dest = x.player_id ? ` data-to="${menuPlayerPath(x.player_id, x.from_team_id)}"` : from ? ` data-to="${menuTeamPath(from.id)}" data-season="${MENU_NEXT}"` : "";
      return `<button class="m-row m-row--mini m-row--out" type="button" data-nav${dest}><span class="m-pos">${posBadge(x.position_group || x.position)}</span>
        <span class="m-pname">${_esc(x.name)} <small>${from ? _esc(from.school) : _esc(x.from_school || "?")} · ${menuPoolDate(x.portal_date)}${x.to_school ? ` → ${_esc(x.to_school)}` : ""}</small></span>
        <span class="m-rating">${menuPoolPill(x)}</span></button>`;
    };
    const classes = [...O.class.teams].filter(c => c.class_rank != null).sort((a, b) => a.class_rank - b.class_rank).slice(0, 10).map(c => {
      const t = menuTeamById(d, c.team_id);
      return t ? `<button class="m-row m-row--mini" type="button" data-nav data-to="${menuTeamPath(t.id)}" data-season="${MENU_NEXT}">
        <span class="m-rank">${c.class_rank}</span><span class="m-pname">${teamMark(t, "m-row-mark")} ${_esc(t.school)}</span><span class="m-num">${c.commits} commits</span></button>` : "";
    }).join("");
    const mine = MENU.teamId != null ? menuTeamById(d, MENU.teamId) : null;
    const tm = mine ? O.teams[String(mine.id)] : null;
    const minePanel = mine && tm ? `<section class="m-panel m-hp" aria-label="Your team"><h3 class="m-h3">${_esc(mine.school)}</h3>
        <button class="m-row m-row--mini" type="button" data-nav data-to="${menuTeamPath(mine.id)}" data-season="${MENU_NEXT}"><span class="m-pname">Left for the portal</span><span class="m-num">${tm.out ?? 0}</span></button>
        <button class="m-row m-row--mini" type="button" data-nav data-to="${menuTeamPath(mine.id)}" data-season="${MENU_NEXT}"><span class="m-pname">Transfers committed in</span><span class="m-num">${tm.in ?? 0}</span></button>
        <button class="m-row m-row--mini" type="button" data-nav data-to="${menuTeamPath(mine.id)}" data-season="${MENU_NEXT}"><span class="m-pname">${MENU_NEXT} class</span><span class="m-num">${tm.class_commits ?? 0}${tm.class_rank ? ` · #${tm.class_rank}` : ""}</span></button></section>` : "";
    const P = O.portal, C = O.class;
    return `<div class="m-home">
      <div class="m-facts m-viewbar m-outlook-facts">
        <span><small class="m-kicker">In the portal</small><b>${P.entries.toLocaleString()}</b><small>${P.committed_to_fbs.toLocaleString()} committed to an FBS team</small></span>
        <span><small class="m-kicker">${MENU_NEXT} class</small><b>${C.committed_fbs.toLocaleString()}</b><small>committed to an FBS team, of ${C.recruits.toLocaleString()}</small></span></div>
      <div class="m-home-grid">
        <section class="m-panel m-hp" aria-label="Best-rated entrants"><h3 class="m-h3">Best-rated in the portal</h3>${best.map(person).join("")}</section>
        <section class="m-panel m-hp" aria-label="Newest entries"><h3 class="m-h3">Newest entries</h3>${newest.map(person).join("")}</section>
        <section class="m-panel m-hp" aria-label="Top classes"><h3 class="m-h3">Top ${MENU_NEXT} classes</h3>${classes || '<p class="m-empty">No class is ranked yet.</p>'}</section>
        ${minePanel}</div>
      <p class="m-foot">The ${MENU_NEXT} offseason as it stands. Ratings are ${CONFIG.CURRENT_SEASON} to date, at the school a player is leaving; a dash is a
        player with no ${CONFIG.CURRENT_SEASON} rating, not a zero. A team row opens that team in ${MENU_NEXT}: who left, who is arriving, who is back.</p>
      <div class="m-linkrow">${menuGo("recruiting", `The whole ${MENU_NEXT} portal`, "#/portal", { compact: true, sub: `${P.entries.toLocaleString()} so far`, season: MENU_NEXT })}</div>
    </div>`;
  },
  prefer: () => ".m-hp .m-row",
});


// ── v4.56: the next season's depth chart, as the roster stands ───────────────────────────────────────────────────────────────
// Owner, 2026-12-30: a 2027 depth chart, "acknowledging the roster will be thin": the current roster without its portal entries and
// without anyone who has finished a fifth year or more (assumed gone; 42.8% of fifth-years and 23.1% of sixth-years were on some
// roster the next season, so some of them are not), fourth-years kept and flagged (63.9% were back), transfers committed here added,
// and the incoming class added with no rating. Each group is ordered by the 2027 projection where there is one, else the current
// season's rating to date; everyone without a number (offensive linemen, recruits) follows, by recruiting grade.

const MENU_DEPTH27_POS = { OT: "OL", IOL: "OL", OL: "OL", EDGE: "EDGE", DL: "DL", LB: "LB", CB: "CB", S: "S", DB: "DB",
                           QB: "QB", RB: "RB", WR: "WR", TE: "TE", K: "K", P: "P" };   // recruit position -> depth group; ATH, LS: none
const MENU_GONE_YEAR = 5;          // finished this class year or more: assumed to be leaving (owner, 2026-12-30)
// v4.58 (owner, 2026-12-30): draft-eligible (a third or fourth year: three seasons out of high school) and rated above 85 in the current
// season to date is flagged as a draft or transfer candidate. Of 1,178 such player-seasons 2021-2025, 46.7% were back at the school the
// next season, 28.3% were drafted, 12.6% transferred and 12.5% left with no recorded pick (against 59.1% back below 85).
const MENU_DRAFT_YEAR = 3, MENU_DRAFT_RATING = 85;
const MENU_DRAFT_WHY = "Draft-eligible and rated above 85. Of such players 2021-2025, 46.7% were back the next season: 28.3% were drafted, 12.6% transferred, 12.5% left with no recorded pick";

// The rows of one team's 2027 roster: { kind: back | transfer | recruit, name, position_group, num (the ordering number or null),
// grade (recruiting, for the unrated), and what the row shows }. Also the counts the page states.
function menuDepth27Rows(roster, O, team, proj) {
  const left = O.pool.filter(x => x.from_team_id === team.id);
  const kept = menuNotInPortal(roster, left);
  const back = kept.filter(p => !(p.class_year >= MENU_GONE_YEAR)).map(p => {
    const r = proj[String(p.player_id)] || null;
    const cand = p.class_year >= MENU_DRAFT_YEAR && (p.live_rating ?? -1) > MENU_DRAFT_RATING;
    return { kind: "back", p, name: p.name, position_group: p.position_group, proj: r, cand, flag: !cand && p.class_year === MENU_GONE_YEAR - 1,
             num: r ? r[0] : (p.live_rating ?? null), grade: p.composite_score ?? null, stars: p.stars };
  });
  const arriving = O.pool.filter(x => x.to_team_id === team.id).map(x => ({ kind: "transfer", x, name: x.name, position_group: x.position_group,
    proj: x.proj || null, num: x.proj ? x.proj[0] : x.rating_2026, grade: null, stars: x.stars }));
  const cls = O.class.teams.find(c => c.team_id === team.id);
  const recruits = (cls?.players || []).map(r => ({ kind: "recruit", r, name: r.name, position_group: MENU_DEPTH27_POS[r.position] || null,
    num: null, grade: r.composite ?? null, stars: r.stars }));
  return { rows: [...back, ...arriving, ...recruits], gone: kept.length - back.length, left: left.length,
           unplaced: recruits.filter(x => !x.position_group).length + arriving.filter(x => !x.position_group).length };
}

// Depth order for the 2027 rows: a number first (projection, else rating to date), best first; then recruiting grade.
function menuDepth27Order(a, b) {
  if (a.num != null || b.num != null) return (b.num ?? -1) - (a.num ?? -1);
  return (b.grade ?? 0) - (a.grade ?? 0) || (b.stars ?? 0) - (a.stars ?? 0);
}

// One 2027 depth row: slot, name with what he is (returning and his class year, a transfer from where, a recruit's stars), and his
// number: the 2027 projection hatched, else the current season's rating to date, else a dash that says why.
function menuDepth27Row(t, i, team, hs) {
  const cy = t.p?.class_year;
  const what = t.kind === "recruit" ? `freshman · ${t.stars ? "★".repeat(t.stars) : "unrated recruit"}${t.r.position && MENU_DEPTH27_POS[t.r.position] !== t.r.position ? ` · ${_esc(t.r.position)}` : ""}`
    : t.kind === "transfer" ? `transfer · from ${_esc(t.x.from_school || "?")}`
    : `${cy ? `<span title="${classYearLabel(cy)} in ${CONFIG.CURRENT_SEASON}">${classYearLabel(cy + 1)}</span>` : "class year unknown"}${t.cand ? ` · <span class="m-depth-flag" title="${MENU_DRAFT_WHY}">draft or transfer candidate</span>` : t.flag ? ' · <span class="m-depth-flag" title="63.9% of fourth-years were on a roster the next season; he may leave">may not be back</span>' : ""}`;
  const num = t.proj ? menuProjCell({ proj: t.proj, position_group: t.position_group, rating_2026: 1 })
    : t.kind === "transfer" ? `<span class="m-rating">${menuPoolPill(t.x)}</span>`
    : t.kind === "back" && t.p.live_rating != null ? `<span class="m-rating">${menuLeadPill(t.p, CONFIG.CURRENT_SEASON)}</span>`
    : `<span class="m-rating"><span class="trio-na" title="${t.kind === "recruit" ? "An incoming recruit: no rating until he plays" : t.position_group === "OL" ? "Offensive linemen are not rated" : `No ${CONFIG.CURRENT_SEASON} rating and no projection`}">—</span></span>`;
  const pid = t.p?.player_id ?? t.x?.player_id;
  const to = pid ? ` data-to="${menuPlayerPath(pid, t.p ? team.id : t.x.from_team_id)}"` : "";
  return `<button class="m-drow" type="button" data-nav${to}${pid ? ` data-pid="${pid}"` : ""}>
      <span class="m-slot">${i + 1}</span><span class="m-pname m-pname--two"><b>${t.p ? menuAvatar(t.p.player_id, t.p.name, hs) : ""}<span class="m-dname">${_esc(t.name || "—")}</span></b><small>${what}</small></span>
      ${num}</button>`;
}

menuRouter.register("depth27", {
  title: ctx => (ctx.team ? ctx.team.school : "Depth Chart"),
  crumb: () => "TEAM › DEPTH CHART",
  tabs: ctx => ({ items: Object.keys(DEPTH_SLOTS_MENU).map(u => ({ id: u, label: u })),
                  active: ctx.params[0] || "Offense", go: id => menuRouter.go(menuTeamPath(ctx.route.teamId, "depth", id)) }),
  async render(ctx) {
    const [O, d] = [await menuOffseason(), await menuTeams(CONFIG.CURRENT_SEASON)];
    const team = menuViewTeam(ctx, d);
    ctx.team = team; ctx.d = d; _menuPoolWeek = d.live?.through_week ?? null;
    if (!team) return menuErrorPanel(`That team is not in the ${CONFIG.CURRENT_SEASON} list.`, true);
    if (!O) return `<section class="m-panel"><p class="m-empty">The ${MENU_NEXT} offseason file is not on disk (pipeline script 28 writes it).</p></section>`;
    const [roster, proj] = await Promise.all([fetchTeamRoster(team.id, CONFIG.CURRENT_SEASON), fetchTeamProjections(team.id, MENU_NEXT)]);
    ctx.hs = await fetchHeadshots(team.id, CONFIG.CURRENT_SEASON);
    const unit = decodeURIComponent(ctx.params[0] || "Offense");
    const D = menuDepth27Rows(roster, O, team, proj);
    const cards = (DEPTH_SLOTS_MENU[unit] || []).map(slot => {
      const [g, n, members] = slot;
      const set = new Set(members || [g]);
      const rows = D.rows.filter(t => set.has(t.position_group)).sort(menuDepth27Order);
      if (!rows.length) return "";
      const k = kind => rows.filter(t => t.kind === kind).length;
      const flagged = rows.filter(t => t.flag).length, cands = rows.filter(t => t.cand).length;
      return `<section class="m-panel m-group"><div class="m-group-head">${posBadge(g)}<span>${k("back")} back${k("transfer") ? ` · ${k("transfer")} transfer${k("transfer") > 1 ? "s" : ""}` : ""}${k("recruit") ? ` · ${k("recruit")} freshm${k("recruit") > 1 ? "en" : "an"}` : ""}${cands ? ` · ${cands} draft/transfer candidate${cands > 1 ? "s" : ""}` : ""}${flagged ? ` · ${flagged} may not be back` : ""}${rows.length > n ? ` · top ${n}` : ""}</span></div>
        ${rows.slice(0, n).map((t, i) => menuDepth27Row(t, i, team, ctx.hs)).join("")}</section>`;
    }).join("");
    return `<div class="m-facts m-viewbar m-outlook-facts">
        <span><small class="m-kicker">Back</small><b>${D.rows.filter(t => t.kind === "back").length}</b><small>of ${roster.length} on the ${CONFIG.CURRENT_SEASON} roster</small></span>
        <span><small class="m-kicker">Left for the portal</small><b>${D.left}</b></span>
        <span><small class="m-kicker">Fifth year or more</small><b>${D.gone}</b><small>assumed to be leaving</small></span>
        <span><small class="m-kicker">Arriving</small><b>${D.rows.filter(t => t.kind !== "back").length}</b><small>${D.rows.filter(t => t.kind === "transfer").length} transfers, ${D.rows.filter(t => t.kind === "recruit").length} recruits</small></span></div>
      <div class="m-groups">${cards || '<p class="m-empty">Nobody in this unit yet.</p>'}</div>
      <p class="m-foot"><b>The ${MENU_NEXT} roster as it stands, not an official depth chart.</b> It is the ${CONFIG.CURRENT_SEASON} roster without its portal
        entries and without anyone who has finished a fifth year or more, who are assumed to be leaving (42.8% of fifth-years and 23.1% of
        sixth-years were on some roster the next season, so a few will be back). Fourth-years stay and are marked: 63.9% were back. A
        draft-eligible player (third or fourth year) rated above ${MENU_DRAFT_RATING} this season is marked a draft or transfer candidate: 46.7% of them were back. The draft
        and players who quit are not known yet. Transfers committed here and the incoming class are added; a recruit has no rating until he
        plays${D.unplaced ? `, and ${D.unplaced} listed as an athlete or long snapper ha${D.unplaced > 1 ? "ve" : "s"} no group here` : ""}.
        Class years are ${MENU_NEXT}'s. Order: the ${MENU_NEXT} projection where there is one, else the ${CONFIG.CURRENT_SEASON} rating to date, then everyone without a number by recruiting grade.</p>`;
  },
  mount(stage) { menuWirePhoto(stage); },
});

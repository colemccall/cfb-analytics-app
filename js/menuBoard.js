// menuBoard.js — v4.51: Recruiting › Board, the offseason's school workbench (docs/PLAN_2027_PORTAL_MARKET.md §2b).
//
// Pick a school, see what it has back, who has left and who is arriving, by position; go through the portal and add players to a
// target list. The list is the address (#/board/{team_id}/{key~key~...}), so a link shares it, and the browser keeps the last list for
// each school (localStorage "cfb-board"). Every number on the page is one the offseason file (script 28) or the 2026 roster already
// holds: the page computes counts and one flag, the level a player would move between, and no rating, price or demand of its own.

const BOARD_STORE = "cfb-board";   // localStorage: { team_id: [key, ...] }, the last list per school
const BOARD_MAX = 40;              // targets one list holds; a longer address is unwieldy to share
let _boardPos = "ALL", _boardQuery = "", _boardStatus = "open", _boardSort = "rating";
const BOARD_DRIVER = { production: "his play", pedigree: "recruiting", unproven: "unproven" };

// A portal entry's key on a list: his player id when he is linked, else his name and the school he left, folded to letters and digits.
function boardKey(x) {
  if (x.player_id) return String(x.player_id);
  const fold = s => String(s || "").normalize("NFD").replace(/[^A-Za-z0-9]/g, "").toLowerCase();
  return `n-${fold(x.name)}-${fold(x.from_school)}`;
}

// The board's position bucket for a row or a recruit: the app's filter positions, with OT and IOL as OL, CB and S as DB, ATH its own.
function boardBucket(pos) {
  const p = String(pos || "").toUpperCase();
  if (p === "OT" || p === "IOL" || p === "OG" || p === "C") return "OL";
  if (p === "CB" || p === "S") return "DB";
  if (CONFIG.FILTER_POSITIONS.includes(p) || p === "ATH") return p;
  return null;                       // long snappers and blanks are left out of the counts
}

// The lists the browser holds, { team_id: [key] }; {} when storage is unavailable.
function boardStored() {
  try { return JSON.parse(localStorage.getItem(BOARD_STORE) || "{}") || {}; } catch (e) { return {}; }
}

// Keeps one school's list in the browser; an empty list removes the school.
function boardStore(teamId, keys) {
  try {
    const all = boardStored();
    if (keys.length) all[teamId] = keys; else delete all[teamId];
    localStorage.setItem(BOARD_STORE, JSON.stringify(all));
  } catch (e) { /* the list still lives in the address */ }
}

// The level a team plays at: "Power" for the teams the earned rating's conference term groups as power conferences (the group with
// the higher earned_tier), "Group of Five" for the other FBS teams, "FCS" for a school not in the FBS list. null when the season's
// file has no tiers.
function boardLevel(d, teamId) {
  if (teamId == null) return "FCS";
  const tiers = [...new Set((d.live?.teams || []).map(t => t.earned_tier).filter(v => v != null))];
  if (tiers.length < 2) return null;
  const tier = d.liveById[teamId]?.earned_tier;
  return tier == null ? null : tier === Math.max(...tiers) ? "Power" : "Group of Five";
}

// The move a player would make to `teamId`, as a short label: up a level, down a level, the same level. Levels: FCS < Group of Five < Power.
function boardMove(d, x, teamId) {
  const rank = { FCS: 0, "Group of Five": 1, Power: 2 };
  const from = boardLevel(d, x.from_team_id), to = boardLevel(d, teamId);
  if (from == null || to == null) return "";
  return rank[to] > rank[from] ? "Up a level" : rank[to] < rank[from] ? "Down a level" : "Same level";
}

// Per bucket for one school: back (the 2026 roster minus its portal entries and their other copies), left, arriving (transfers
// committed in and the class), and on the list.
function boardNeeds(O, roster, teamId, targets) {
  const left = O.pool.filter(x => x.from_team_id === teamId);
  const gone = new Set(left.flatMap(x => (x.player_id ? [x.player_id, ...(x.also_ids || [])] : [])).map(String));
  const nm = v => String(v || "").toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b/g, "").replace(/[^a-z]/g, "");
  const goneNames = new Set(left.filter(x => !x.player_id).map(x => nm(x.name)));
  const back = roster.filter(p => !gone.has(String(p.player_id)) && !goneNames.has(nm(p.name)));
  const cls = O.class.teams.find(c => c.team_id === teamId);
  const rows = {};
  const add = (pos, k) => { const b = boardBucket(pos); if (b) (rows[b] ||= { back: 0, left: 0, arriving: 0, list: 0 })[k] += 1; };
  back.forEach(p => add(p.position_group, "back"));
  left.forEach(x => add(x.position_group || x.position, "left"));
  O.pool.filter(x => x.to_team_id === teamId).forEach(x => add(x.position_group || x.position, "arriving"));
  (cls?.players || []).forEach(p => add(p.position, "arriving"));
  targets.forEach(x => add(x.position_group || x.position, "list"));
  return { rows, back: back.length, left: left.length };
}

// The needs table: one row per bucket in filter order, the net change beside it. A position the school has nobody at reads 0.
function boardNeedsHtml(needs) {
  // v4.52: positions across, counts down: five short rows instead of twelve tall ones, so the board's first screen shows the portal.
  const order = [...CONFIG.FILTER_POSITIONS, "ATH"].filter(p => needs.rows[p] || CONFIG.FILTER_POSITIONS.includes(p));
  const cell = v => (v ? v : '<span class="trio-na">0</span>');
  const at = p => needs.rows[p] || { back: 0, left: 0, arriving: 0, list: 0 };
  const line = (label, title, f, cls = () => "") => `<tr><th scope="row" title="${title}">${label}</th>${order.map(p => `<td class="${cls(p)}">${f(at(p))}</td>`).join("")}</tr>`;
  const net = r => r.arriving + r.list - r.left;
  return `<div class="m-twrap"><table class="m-ptable m-board-needs"><thead><tr><th></th>${order.map(p => `<th>${posBadge(p)}</th>`).join("")}</tr></thead><tbody>
    ${line("BACK", `On the ${CONFIG.CURRENT_SEASON} roster and not in the portal`, r => cell(r.back))}
    ${line("LEFT", "Entered the portal from here", r => cell(r.left))}
    ${line("IN", "Transfers committed here and the incoming class", r => cell(r.arriving))}
    ${line("LIST", "On your target list", r => cell(r.list))}
    ${line("NET", "In plus list minus left", r => `${net(r) > 0 ? "+" : ""}${net(r)}`, p => (net(at(p)) < 0 ? "is-down" : net(at(p)) > 0 ? "is-up" : ""))}
  </tbody></table></div>`;
}

// v4.52: his demand cell: the chance he lands at a Power school (pipeline script 30), and what drives it. A dash when he has no
// reading (not linked to a ${CONFIG.CURRENT_SEASON} roster).
function boardDemand(ctx, x) {
  const r = x.player_id ? ctx.demand[String(x.player_id)] : null;
  if (!r) return '<span class="m-demand trio-na" title="No reading: not linked to a roster">—</span>';
  const tip = `Where players like him landed, 2021-2026: a Power school ${Math.round(r[0] * 100)}%, Group of Five ${Math.round(r[1] * 100)}%, no FBS school ${Math.round(r[2] * 100)}%. Driven by ${BOARD_DRIVER[r[3]]}.`;
  // What drives it is said only when it is not his own play, the usual case (1,018 of 1,928), so the column is not a repeated label.
  return `<span class="m-demand" title="${_esc(tip)}"><b>${Math.round(r[0] * 100)}%</b>${r[3] !== "production" ? `<small>${_esc(BOARD_DRIVER[r[3]])}</small>` : ""}</span>`;
}

// One portal row on the board: his card (or the school he left) behind the name, the move, his ratings, and the add or remove button.
function boardRow(ctx, x, on) {
  const d = ctx.d, teamId = ctx.team.id;
  const from = x.from_team_id != null ? menuTeamById(d, x.from_team_id) : null;
  const dest = x.player_id ? menuPlayerPath(x.player_id, x.from_team_id) : from ? menuTeamPath(from.id) : null;
  const move = boardMove(d, x, teamId);
  return `<div class="m-row m-row--board${on ? " is-on" : ""}">
      <span class="m-pos">${posBadge(x.position_group || x.position)}</span>
      <button class="m-board-who" type="button" data-nav${dest ? ` data-to="${dest}"` : ""}><b>${_esc(x.name)}</b>
        <small>${from ? `${teamMark(from, "m-row-mark")} ${_esc(from.school)}` : _esc(x.from_school || "?")}${x.to_school ? ` → ${_esc(x.to_school)}` : ""}${x.stars ? ` · ${"★".repeat(x.stars)}` : ""}${move ? ` · <span class="m-board-move">${_esc(move.toLowerCase())}</span>` : ""}</small></button>
      <span class="m-pool-career">${menuPoolCareer(x)}</span>
      ${boardDemand(ctx, x)}
      <span class="m-rating">${menuPoolPill(x)}</span>
      <button class="m-chip m-board-add" type="button" data-nav data-board="${_esc(boardKey(x))}" aria-pressed="${on}">${on ? "Remove" : "Add"}</button></div>`;
}

// His P(Power), -1 when he has no reading, for the Demand sort.
function boardP4(ctx, x) {
  return (x.player_id && ctx.demand[String(x.player_id)]?.[0]) ?? -1;
}

// The portal list for the board's filters: position, status, search; best 2026 rating first (or, v4.52, most wanted); the first 200.
function boardPoolHtml(ctx) {
  const q = _boardQuery.trim().toLowerCase();
  const shown = ctx.O.pool
    .filter(x => x.from_team_id !== ctx.team.id && x.to_team_id !== ctx.team.id)
    .filter(x => _boardPos === "ALL" || boardBucket(x.position_group || x.position) === _boardPos)
    .filter(x => _boardStatus === "all" || !(x.to_team_id != null || x.to_school))
    .filter(x => !q || [x.name, x.from_school].some(s => String(s || "").toLowerCase().includes(q)))
    .sort((a, b) => (_boardSort === "demand" ? boardP4(ctx, b) - boardP4(ctx, a) : 0)
      || (b.rating_2026 ?? -1) - (a.rating_2026 ?? -1) || String(b.portal_date).localeCompare(String(a.portal_date)));
  return {
    rows: shown.slice(0, 200).map(x => boardRow(ctx, x, ctx.keys.has(boardKey(x)))).join("") || '<p class="m-empty">Nobody matches.</p>',
    count: `${shown.length.toLocaleString()} players`,
  };
}

// The side of the board for the list in ctx.keys: the target list and the school by position. Drawn by render and again, in place,
// after each add or remove, so the portal list keeps its scroll position.
function boardSideHtml(ctx) {
  const targets = [...ctx.keys].map(k => ctx.byKey.get(k)).filter(Boolean);
  const needs = boardNeeds(ctx.O, ctx.roster, ctx.team.id, targets);
  // v4.52: each target a chip (position, name, rating, remove), wrapping, so a short list takes one line.
  const list = targets.map(x => {
    const r = x.player_id ? ctx.demand[String(x.player_id)] : null;
    const tip = `${x.from_school || "?"}${boardMove(ctx.d, x, ctx.team.id) ? `, ${boardMove(ctx.d, x, ctx.team.id).toLowerCase()}` : ""}${r ? `, Power ${Math.round(r[0] * 100)}%` : ""}`;
    return `<span class="m-target" title="${_esc(tip)}">${posBadge(x.position_group || x.position)}<b>${_esc(x.name)}</b>${menuPoolPill(x)}
      <button class="m-board-x" type="button" data-nav data-board="${_esc(boardKey(x))}" aria-pressed="true" aria-label="Remove ${_esc(x.name)}">✕</button></span>`;
  }).join("");
  // The strip sits above the portal list, so its height must not change as players are added (the list would jump): Copy link and
  // Clear are always drawn, disabled when the list is empty, and the chips scroll inside two lines.
  const off = targets.length ? "" : " disabled";
  return { needs, n: targets.length, html: `<section class="m-panel m-hp m-board-targets"><div class="m-board-head"><h3 class="m-h3">Target list</h3>
        <button class="m-chip" type="button" data-nav data-board-copy${off}>Copy link</button><button class="m-chip" type="button" data-nav data-board-clear${off}>Clear</button></div>
      <div class="m-targets">${list || '<p class="m-empty">Nobody yet. Add players from the portal below.</p>'}</div></section>
    <section class="m-panel m-hp"><h3 class="m-h3">${_esc(ctx.team.school)} by position</h3>${boardNeedsHtml(needs)}</section>` };
}

menuRouter.register("board", {
  title: ctx => (ctx.team ? `${ctx.team.school} board` : "Board"),
  crumb: () => "RECRUITING › BOARD",
  offseasonOnly: true,
  tabs: ctx => ({ items: ["ALL", ...CONFIG.FILTER_POSITIONS].map(p => ({ id: p, label: p })), active: _boardPos,
                  go: id => { _boardPos = id; menuRouter.render(); } }),
  async render(ctx) {
    const [O, d, demand] = await Promise.all([menuOffseason(), menuTeams(CONFIG.CURRENT_SEASON), fetchPortalDemand(MENU_NEXT).catch(() => null)]);
    ctx.d = d; ctx.O = O; ctx.demand = demand?.players || {}; _menuPoolWeek = d.live?.through_week ?? null;
    if (!O) return `<section class="m-panel"><p class="m-empty">The ${MENU_NEXT} offseason file is not on disk (pipeline script 28 writes it).</p></section>`;
    const id = Number(ctx.params[0]) || MENU.teamId || null;
    const team = ctx.team = id ? menuTeamById(d, id) : null;
    const options = [...d.teams].sort((a, b) => a.school.localeCompare(b.school))
      .map(t => `<option value="${t.id}"${team && t.id === team.id ? " selected" : ""}>${_esc(t.school)}</option>`).join("");
    const picker = `<label class="m-board-pick"><span class="m-kicker">School</span><select class="m-input" id="m-board-team" data-nav>
        ${team ? "" : '<option value="" selected>Pick a school</option>'}${options}</select></label>`;
    if (!team) {
      return `<div class="m-facts m-viewbar">${picker}</div>
        <section class="m-panel"><p class="m-empty">Pick the school you are building for. The team you follow opens here by default.</p></section>`;
    }
    // The list: the address's keys when it has them (a shared link), else the list the browser kept for this school.
    const byKey = ctx.byKey = new Map(O.pool.map(x => [boardKey(x), x]));
    const fromLink = ctx.params[1] ? ctx.params[1].split("~").map(decodeURIComponent) : null;
    const stored = boardStored()[team.id] || [];
    const keys = (fromLink || stored).filter(k => byKey.has(k)).slice(0, BOARD_MAX);
    ctx.keys = new Set(keys);
    ctx.shared = fromLink && stored.length && stored.join("~") !== keys.join("~") ? stored : null;
    if (fromLink && !ctx.shared) boardStore(team.id, keys);
    ctx.roster = await fetchTeamRoster(team.id, CONFIG.CURRENT_SEASON);
    const side = boardSideHtml(ctx);
    const view = boardPoolHtml(ctx);
    const level = boardLevel(d, team.id);
    const chip = (id2, label) => `<button class="m-chip${_boardStatus === id2 ? " is-view" : ""}" type="button" data-nav data-board-status="${id2}"${_boardStatus === id2 ? ' aria-current="true"' : ""}>${label}</button>`;
    const sort = (id2, label) => `<button class="m-chip${_boardSort === id2 ? " is-view" : ""}" type="button" data-nav data-board-sort="${id2}"${_boardSort === id2 ? ' aria-current="true"' : ""}>${label}</button>`;
    return `<div class="m-facts m-viewbar">${picker}
        <span><b>${side.needs.back}</b> back</span><span><b>${side.needs.left}</b> left</span><span><b id="m-board-n">${side.n}</b> on the list</span>
        ${level ? `<span class="m-note">${_esc(level)}</span>` : ""}</div>
      ${ctx.shared ? `<div class="m-board-note" id="m-board-note" role="status">This is a shared list. Your own ${_esc(team.school)} list had ${ctx.shared.length}.
        <button class="m-chip" type="button" data-nav data-board-keep>Keep this one</button><button class="m-chip" type="button" data-nav data-board-mine>Back to mine</button></div>` : ""}
      <div class="m-board">
        <section class="m-panel m-list" aria-label="The ${MENU_NEXT} portal for ${_esc(team.school)}">
          <div class="m-filterbar">${chip("open", "Uncommitted")}${chip("all", "Everyone")}<span class="m-filtersep" aria-hidden="true"></span>${sort("rating", "Best rated")}${demand ? sort("demand", "Most wanted") : ""}
            <input class="m-input" id="m-board-q" type="search" placeholder="Search a player or a school" aria-label="Search the portal" autocomplete="off" value="${_esc(_boardQuery)}" data-nav>
            <span class="m-count" id="m-board-count" aria-live="polite">${view.count}</span></div>
          <div class="m-rowhead m-row--board"><span>POS</span><span>PLAYER</span><span>EARLIER</span><span title="The chance he lands at a Power school, from where 2021-2026 entrants like him landed">DEMAND</span><span>${CONFIG.CURRENT_SEASON}</span><span></span></div>
          <div id="m-board-rows">${view.rows}</div>
        </section>
        <aside class="m-board-side" id="m-board-side">${side.html}
        </aside>
      </div>
      <p class="m-foot">Ratings are ${CONFIG.CURRENT_SEASON} to date, at the school he is leaving; Earlier is his last five seasons. Move compares
        levels: Power is the group the earned rating treats as power conferences. Back is the ${CONFIG.CURRENT_SEASON} roster minus portal entries:
        graduation and the draft are not known yet. ${demand ? `Demand is the chance he lands at a Power school, read from where 2021-2026
        entrants with his production, recruiting, position and origin landed. Tested on 2025 and 2026 before use; read one cycle early it ran
        ${Math.abs(Math.round((demand.meta?.validation?.rehearsal?.bias_predicted_minus_actual?.P4 ?? 0) * 100))} points low on average, because
        more entrants land each year.` : `No demand reading: pipeline script 30 has not written one, or its model failed its test.`} It is not a price:
        no NIL figure, and no ${MENU_NEXT} projection, is on this page.</p>
      <div class="m-linkrow">${menuGo("library", "How demand is read", "#/methods/portal-demand", { compact: true })}</div>`;
  },
  mount(stage, ctx) {
    if (!ctx.team) {
      stage.querySelector("#m-board-team")?.addEventListener("change", e => { if (e.target.value) menuRouter.go(`#/board/${e.target.value}`); });
      return;
    }
    const keysNow = () => [...ctx.keys];
    // Keeps the list, puts it in the address, and redraws only what it changes: each row's button, the side, the count.
    const write = keys => {
      ctx.keys = new Set(keys); ctx.shared = null;
      boardStore(ctx.team.id, keys);
      const hash = `#/board/${ctx.team.id}${keys.length ? `/${keys.map(encodeURIComponent).join("~")}` : ""}`;
      try { history.replaceState(history.state, "", hash); } catch (e) { /* the list is still kept */ }
      stage.querySelectorAll("#m-board-rows [data-board]").forEach(btn => {
        const on = ctx.keys.has(btn.dataset.board);
        btn.setAttribute("aria-pressed", String(on)); btn.textContent = on ? "Remove" : "Add";
        btn.closest(".m-row--board").classList.toggle("is-on", on);
      });
      const side = boardSideHtml(ctx);
      stage.querySelector("#m-board-side").innerHTML = side.html;
      stage.querySelector("#m-board-n").textContent = side.n;
      stage.querySelector("#m-board-note")?.remove();
    };
    stage.querySelector("#m-board-team").addEventListener("change", e => menuRouter.go(`#/board/${e.target.value}`));
    const onClick = e => {
      const b = e.target.closest("[data-board]");
      if (b) {
        const k = b.dataset.board, keys = keysNow();
        if (keys.includes(k)) write(keys.filter(x => x !== k));
        else if (keys.length < BOARD_MAX) write([...keys, k]);
        return;
      }
      const st = e.target.closest("[data-board-status]");
      if (st) { _boardStatus = st.dataset.boardStatus; menuRouter.render(); return; }
      const so = e.target.closest("[data-board-sort]");
      if (so) { _boardSort = so.dataset.boardSort; menuRouter.render(); return; }
      if (e.target.closest("[data-board-clear]")) { write([]); return; }
      if (e.target.closest("[data-board-keep]")) { write(keysNow()); return; }
      if (e.target.closest("[data-board-mine]")) { write(ctx.shared || []); return; }
      const copy = e.target.closest("[data-board-copy]");
      if (copy) {
        const done = () => { copy.textContent = "Link copied"; };
        try { navigator.clipboard.writeText(location.href).then(done, () => { copy.textContent = "Copy the address bar"; }); } catch (err) { copy.textContent = "Copy the address bar"; }
      }
    };
    stage.addEventListener("click", onClick);
    ctx.cleanups.push(() => stage.removeEventListener("click", onClick));
    const q = stage.querySelector("#m-board-q");
    let timer;
    q.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        _boardQuery = q.value;
        const view = boardPoolHtml(ctx);
        stage.querySelector("#m-board-rows").innerHTML = view.rows;
        stage.querySelector("#m-board-count").textContent = view.count;
      }, 120);
    });
    q.addEventListener("keydown", e => { if (e.key === "Enter") q.blur(); });
  },
  prefer: () => ".m-board-who",
});

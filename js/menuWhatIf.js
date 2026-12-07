// menuWhatIf.js — What If: change a game's score and see the rankings that would follow (Season › What If).
//
// The earned order is one linear solve over the season's games, so a changed result is solved again exactly, in the browser, from
// power_games_{season}.json. The first half of this file is that solve and the scenario; the second is the screen and its window, which
// has three steps: change the score, review the changes, see the new rankings inside it. Nothing is saved: a scenario lives until
// the page is reloaded and never touches the site's real numbers.
//
// The solve must stay the one in the pipeline's utils/results_rating.py (earned_parts). whatIfModel measures its distance from the
// published numbers every time it is built, and the screen refuses to show a scenario when they disagree.
//
// Load order: after menuScreens.js and menuWeekly.js.

const WHATIF = { cap: 7, bonus: 12, lam: 2, lamTier: 75, big: 1.5, tolerance: 0.02, first: 2016 };
const _whatIfChanges = {};        // season -> Map(game key -> { hs, as })

// This season's changed games, created on first use.
function whatIfChanges() { return (_whatIfChanges[MENU.season] ||= new Map()); }

// ── The solve ─────────────────────────────────────────────────────────────

// What a game is worth to the home side: 12 for a win or minus 12 for a loss, plus the margin up to 7.
function whatIfValue(margin) {
  return Math.max(-WHATIF.cap, Math.min(WHATIF.cap, margin)) + WHATIF.bonus * Math.sign(margin);
}

// Every game between two ranked teams as { key, week, h, a, hs, as, neutral, w, title, post }: the played ones from power_games (each is
// listed once per team there), then the ones still to play from the schedules, whose scores are null.
function whatIfGames(d, power, ids) {
  const keyOf = (week, post, x, y) => `${post ? "p" : "w"}${week}-${Math.min(x, y)}-${Math.max(x, y)}`;
  const out = new Map();
  for (const [tid, list] of Object.entries(power)) {
    const me = Number(tid);
    for (const g of list) {
      if (!ids.has(me) || !ids.has(g.opp_id) || !(g.neutral ? me < g.opp_id : g.home)) continue;
      const key = keyOf(g.week, g.post, me, g.opp_id);
      out.set(key, { key, week: g.week, h: me, a: g.opp_id, hs: g.score, as: g.opp_score, neutral: !!g.neutral, w: g.earned_weight || 1, title: !!g.title, post: !!g.post });
    }
  }
  if (!d.live) return [...out.values()];       // a finished season's unscored rows are games that were never played
  for (const g of Object.values(d.schedules).flat()) {
    if (g.result != null || !ids.has(g.home_team_id) || !ids.has(g.away_team_id)) continue;
    const post = g.season_type === "postseason", key = keyOf(g.week, post, g.home_team_id, g.away_team_id);
    if (!out.has(key)) out.set(key, { key, week: g.week, h: g.home_team_id, a: g.away_team_id, hs: null, as: null, neutral: !!g.neutral_site, w: post ? WHATIF.big : 1, title: false, post });
  }
  return [...out.values()];
}

// The inverse of a symmetric positive-definite matrix (an array of rows), by Gauss-Jordan elimination.
function whatIfInvert(M) {
  const n = M.length, A = M.map((r, i) => { const x = new Float64Array(2 * n); x.set(r); x[n + i] = 1; return x; });
  for (let i = 0; i < n; i++) {
    const p = A[i][i];
    for (let j = i; j < 2 * n; j++) A[i][j] /= p;
    for (let k = 0; k < n; k++) {
      const f = k === i ? 0 : A[k][i];
      if (f) for (let j = i; j < 2 * n; j++) A[k][j] -= f * A[i][j];
    }
  }
  return A.map(r => r.slice(n));
}

// The model for one season: its teams, games and the solver. `solve(changes)` returns Map(team id -> earned number, two decimals as
// published); `gap` is its largest distance from the published numbers with nothing changed. Which teams are power-conference teams is
// read from the published numbers (earned_tier holds one value for them and one for the rest; which is which does not matter to the solve).
function whatIfModel(d, power) {
  const published = t => d.liveById[t.id]?.earned_rating ?? t.earned_rating;
  const tierOf = t => d.liveById[t.id]?.earned_tier ?? t.earned_tier;
  const teams = d.teams.filter(t => (d.live ? d.liveById[t.id]?.power_rating : t.power_rating) != null);
  const ix = new Map(teams.map((t, i) => [t.id, i])), n = teams.length;
  const ref = tierOf(teams.find(t => tierOf(t) != null) || {});
  const tier = teams.map(t => (tierOf(t) === ref ? 1 : 0));
  // The share of teams in that group, which centres the order. A rated team with no FBS game has no published tier, so the count comes
  // from the two published values (gap x (1 - share) and -gap x share), not from counting.
  const other = tierOf(teams.find(t => tierOf(t) != null && tierOf(t) !== ref) || {}) ?? 0;
  const share = ref === other ? 0 : Math.round(n * (-other / (ref - other))) / n;
  const games = whatIfGames(d, power, new Set(ix.keys()));
  const terms = new Map(games.map(g => [g.key, [[ix.get(g.h), 1], [ix.get(g.a), -1], [n, tier[ix.get(g.h)] - tier[ix.get(g.a)]], [n + 1, g.neutral ? 0 : 1]]]));
  const inverses = {};
  // The inverse depends on which games were played, not on their scores, so flipping results reuses it.
  const inverseFor = extra => (inverses[extra.map(g => g.key).join()] ||= (() => {
    const M = Array.from({ length: n + 2 }, (_, i) => { const r = new Float64Array(n + 2); r[i] = i < n ? WHATIF.lam : i === n ? WHATIF.lamTier : 1e-6; return r; });
    for (const g of games) {
      if (g.hs == null && !extra.includes(g)) continue;
      for (const [i, x] of terms.get(g.key)) for (const [j, y] of terms.get(g.key)) M[i][j] += g.w * x * y;
    }
    return whatIfInvert(M);
  })());
  const solve = changes => {
    const inv = inverseFor(games.filter(g => g.hs == null && changes.has(g.key))), b = new Float64Array(n + 2), played = new Set();
    for (const g of games) {
      const s = changes.get(g.key) || g;
      if (s.hs == null) continue;
      played.add(g.h).add(g.a);
      const v = g.w * whatIfValue(s.hs - s.as);
      for (const [i, x] of terms.get(g.key)) b[i] += x * v;
    }
    const x = inv.map(r => { let sum = 0; for (let j = 0; j < r.length; j++) sum += r[j] * b[j]; return sum; });
    return new Map(teams.filter(t => played.has(t.id)).map(t => { const i = ix.get(t.id); return [t.id, Math.round((x[i] + x[n] * (tier[i] - share)) * 100) / 100]; }));
  };
  const base = solve(new Map());
  const gap = Math.max(...teams.filter(t => published(t) != null).map(t => Math.abs((base.get(t.id) ?? Infinity) - published(t))));
  // The "before" every scenario is compared with is the published order itself, so it can never disagree with Rankings.
  return { teams, games, solve, gap, base: new Map(teams.filter(t => published(t) != null).map(t => [t.id, published(t)])) };
}

// The order a scenario gives: the published one while nothing is changed.
function whatIfOrder(m, changes) { return changes.size ? m.solve(changes) : m.base; }

// A team's place in an order, 1-based (equal numbers share a place, as on the rest of the site).
function whatIfRank(order, id) {
  const mine = order.get(id);
  return mine == null ? null : 1 + [...order.values()].filter(v => v > mine).length;
}

// The changes plus one more: `g` won by the other side with the two scores swapped.
function whatIfFlip(changes, g) {
  const s = changes.get(g.key) || g;
  return new Map(changes).set(g.key, { hs: s.as, as: s.hs });
}

// A team's regular-season record with the changes applied.
function whatIfRecord(d, m, changes, id) {
  let { w, l } = d.standings[id] || { w: 0, l: 0 };
  for (const g of m.games) {
    const c = changes.get(g.key);
    if (!c || g.post || (g.h !== id && g.a !== id)) continue;
    const won = s => (s.hs > s.as) === (g.h === id);
    if (g.hs != null) { if (won(g)) w--; else l--; }
    if (won(c)) w++; else l++;
  }
  return `${w}-${l}`;
}

// ── The panels ────────────────────────────────────────────────────────────

const _wiWhen = g => (g.post ? "POST" : g.title ? "TITLE" : `W${g.week}`);
const _wiName = (d, id) => _esc(menuTeamById(d, id)?.school || "—");
const _wiMark = (d, id) => teamMark(menuTeamById(d, id), "m-row-mark");

// "▲4", "▼2" or "no change" between two places.
function _wiMove(was, now) {
  if (was == null || now == null || was === now) return '<span class="m-wi-same">no change</span>';
  return now < was ? `<b>▲${was - now}</b>` : `<b>▼${now - was}</b>`;
}

// "San Diego State 22, Boise State 20": the winner first. A game with no score says so.
function whatIfScore(d, g, s = g) {
  if (s.hs == null) return "Not played yet";
  const home = `${_wiName(d, g.h)} ${s.hs}`, away = `${_wiName(d, g.a)} ${s.as}`;
  return s.hs > s.as ? `${home}, ${away}` : `${away}, ${home}`;
}

// The left panel: one team's games, each with the place the team would hold had that one game gone the other way.
function whatIfGamesHtml(d, m, changes, team) {
  const rows = m.games.filter(g => g.h === team.id || g.a === team.id).sort((a, b) => a.post - b.post || a.week - b.week).map(g => {
    const s = changes.get(g.key) || g, home = g.h === team.id;
    const mine = home ? s.hs : s.as, theirs = home ? s.as : s.hs;
    const flip = s.hs == null ? null : whatIfRank(m.solve(whatIfFlip(changes, g)), team.id);
    return `<button class="m-row m-row--wi${changes.has(g.key) ? " is-changed" : ""}" type="button" data-nav data-nav-group="wi-games" data-game="${g.key}">
      <span class="m-rank">${_wiWhen(g)}</span><span class="m-pname">${g.neutral ? "n" : home ? "vs" : "at"} ${_wiName(d, home ? g.a : g.h)}${changes.has(g.key) ? ' <span class="m-tag">CHANGED</span>' : ""}</span>
      <span class="m-num">${s.hs == null ? "To play" : `${mine > theirs ? "W" : "L"} ${mine}–${theirs}`}</span><span class="m-num">${flip == null ? "—" : `#${flip}`}</span></button>`;
  }).join("");
  return `<div class="m-rowhead m-row--wi"><span>WK</span><span>GAME</span><span>RESULT</span><span title="Where ${_esc(team.school)} would rank if this game alone went the other way">IF FLIPPED</span></div>${rows}
    <p class="m-note">${_esc(team.school)} is #${whatIfRank(whatIfOrder(m, changes), team.id) ?? "—"}${changes.size ? " with your changes" : ""}. Games against FCS teams do not count in the rankings, so they are not listed.</p>`;
}

// The five games this team did not play whose opposite result would lift it most: the results its fans should have been rooting for.
function whatIfRootingHtml(d, m, changes, team) {
  const at = whatIfOrder(m, changes);
  const best = m.games.filter(g => g.hs != null && !changes.has(g.key) && g.h !== team.id && g.a !== team.id)
    .map(g => { const o = m.solve(whatIfFlip(changes, g)); return { g, up: o.get(team.id) - at.get(team.id), rank: whatIfRank(o, team.id) }; })
    .sort((a, b) => b.up - a.up).slice(0, 5);
  return `<h3 class="m-h3">Who ${_esc(team.school)} needed</h3>
    <p class="m-note">The five results elsewhere that would have helped most had they gone the other way, and where each alone would put ${_esc(team.school)}${changes.size ? ", on top of your changes" : ""}.</p>
    ${best.map(({ g, rank }) => {
      const [loser, winner] = g.hs > g.as ? [g.a, g.h] : [g.h, g.a];
      return `<button class="m-row m-row--wi" type="button" data-nav data-nav-group="wi-root" data-game="${g.key}"><span class="m-rank">${_wiWhen(g)}</span>
        <span class="m-pname">${_wiName(d, loser)} over ${_wiName(d, winner)}</span><span class="m-num">lost ${Math.min(g.hs, g.as)}–${Math.max(g.hs, g.as)}</span><span class="m-num">#${rank}</span></button>`;
    }).join("")}`;
}

// The changed games as a table: what happened, what you changed it to, and a button that puts one back.
function whatIfChangesHtml(d, m, changes) {
  return `<div class="m-twrap"><table class="m-ptable m-ptable--wi"><thead><tr><th>WK</th><th>WHAT HAPPENED</th><th>WHAT IF</th><th aria-label="Undo"></th></tr></thead><tbody>
    ${m.games.filter(g => changes.has(g.key)).map(g => `<tr><td>${_wiWhen(g)}</td><td>${whatIfScore(d, g)}</td><td><b>${whatIfScore(d, g, changes.get(g.key))}</b></td>
      <td><button class="m-chip m-chip--tiny" type="button" data-nav data-nav-group="wi-undo" data-undo="${g.key}" aria-label="Put back ${_wiName(d, g.a)} and ${_wiName(d, g.h)}">Undo</button></td></tr>`).join("")}</tbody></table></div>`;
}

// The new rankings: the team being looked at and those in the changed games first, then a window with the new top 25 and each team's old place.
function whatIfResultHtml(d, m, changes, team) {
  const now = m.solve(changes), was = id => whatIfRank(m.base, id), is = id => whatIfRank(now, id);
  const inGames = new Set([team.id, ...m.games.filter(g => changes.has(g.key)).flatMap(g => [g.h, g.a])]);
  const tiles = [...inGames].slice(0, 6).map(id => `<div class="m-wi-tile"><span>${_wiMark(d, id)} ${_wiName(d, id)}</span>
      <b>#${was(id) ?? "—"} → #${is(id) ?? "—"}</b><small>${_wiMove(was(id), is(id))} · ${whatIfRecord(d, m, changes, id)}</small></div>`).join("");
  const order = m.teams.filter(t => now.has(t.id)).sort((a, b) => now.get(b.id) - now.get(a.id));
  const rows = order.slice(0, 25).map(t => `<tr class="${inGames.has(t.id) ? "is-changed" : ""}"${t.id === team.id ? " data-pick" : ""}><td>${is(t.id)}</td><td>${teamMark(t, "m-row-mark")} ${_esc(t.school)}</td><td>${whatIfRecord(d, m, changes, t.id)}</td>
      <td>${was(t.id) == null ? "—" : `#${was(t.id)}`}</td><td>${was(t.id) === is(t.id) ? '<span class="m-wi-same" title="No change">–</span>' : _wiMove(was(t.id), is(t.id))}</td><td>${menuPowerText(now.get(t.id))}</td></tr>`).join("");
  const top = new Set(order.slice(0, 25).map(t => t.id));
  const out = m.teams.filter(t => was(t.id) != null && was(t.id) <= 25 && !top.has(t.id));
  const moved = m.teams.filter(t => was(t.id) !== is(t.id)).length;
  return `<div class="m-wi-tiles">${tiles}</div>
    <section class="m-wi-window" aria-label="Projected rankings"><h3 class="m-h3">Projected rankings${d.live ? " to date" : ""}</h3>
      <div class="m-wi-scroll" tabindex="0" role="region" aria-label="The new top 25"><table class="m-ptable m-ptable--wi"><thead><tr><th>#</th><th>TEAM</th><th>REC</th><th>WAS</th><th>MOVE</th><th>EARNED</th></tr></thead><tbody>${rows}</tbody></table></div></section>
    <p class="m-note">${moved} of ${m.teams.length} teams change places.${out.length ? ` Out of the top 25: ${out.map(t => _esc(t.school)).join(", ")}.` : ""} Every other game stays as it was played, so a different conference-title matchup is not simulated.</p>`;
}

// ── The window ────────────────────────────────────────────────────────────

const WHATIF_STEPS = [["edit", "1. Change the score"], ["review", "2. Review"], ["result", "3. New rankings"]];

// What is wrong with a typed score for `game`, or "" when it can be simulated.
function whatIfProblem(game, s) {
  if (![s.hs, s.as].every(v => Number.isInteger(v) && v >= 0 && v <= 200)) return "Enter a score from 0 to 200 for both teams.";
  if (s.hs === s.as) return "A game cannot end in a tie.";
  return s.hs === game.hs && s.as === game.as ? "That is what happened. Change the score to see what moves." : "";
}

// Opens the window. `game` opens it on that game's score; without one it opens on the new rankings. The scenario changes only on Confirm (or
// "Add another game"); Cancel, Back or a click outside leaves it as it was. `done(gameKey)` redraws the page when it closes.
function whatIfOpen(d, m, team, game, done) {
  if (menuChrome.overlay) return;
  const saved = whatIfChanges(), draft = new Map(saved);
  let step = game ? "edit" : "result";
  let score = game ? { hs: (draft.get(game.key) || game).hs, as: (draft.get(game.key) || game).as } : null;
  const el = document.createElement("div");
  el.className = "m-overlay";
  menuChrome.root.appendChild(el);
  menuChrome.overlay = el;
  menuFocus.scope = el;
  const shut = () => {
    if (menuChrome.overlay !== el) return false;
    for (const off of offs) off();
    el.remove(); menuChrome.overlay = null; menuFocus.scope = null;
    return true;
  };
  const close = () => { if (shut()) done(game?.key); return true; };
  const offs = [menuInput.on("back", close), menuInput.on("home", close)];
  menuRouter.cleanups.push(shut);          // leaving the screen (the browser's Back) takes the window with it
  const keep = () => { saved.clear(); for (const [k, v] of draft) saved.set(k, v); };
  const btn = (act, label, main = false) => `<button class="m-item m-item--sm" type="button" data-nav data-nav-group="wi-act" data-act="${act}"${main ? " data-main" : ""}><span class="m-item-label">${label}</span></button>`;

  // Says under the score boxes what the numbers in them mean, or what is wrong with them.
  const say = () => {
    const bad = whatIfProblem(game, score);
    el.querySelector("#m-wi-say").textContent = bad || `What if ${menuTeamById(d, score.hs > score.as ? game.h : game.a)?.school} won by ${Math.abs(score.hs - score.as)}?`;
    el.querySelector('[data-act="review"]').setAttribute("aria-disabled", String(!!bad));
  };
  const box = (id, k) => `<label class="m-wi-side">${_wiMark(d, id)}<span>${_wiName(d, id)}</span>
      <input class="m-input" type="number" inputmode="numeric" min="0" max="200" data-score="${k}" data-nav data-nav-group="wi-score" value="${score[k] ?? ""}" aria-label="${_wiName(d, id)} score"></label>`;
  const bodies = {
    edit: () => `<p class="m-note">${_wiWhen(game)}${game.neutral ? ", neutral site" : `, at ${_wiName(d, game.h)}`}. What happened: <b>${whatIfScore(d, game)}</b></p>
      <div class="m-wi-edit">${box(game.a, "as")}${box(game.h, "hs")}</div><p class="m-note" id="m-wi-say" role="status"></p>
      <div class="m-ovl-opts">${game.hs == null ? "" : btn("swap", "Swap the result")}${btn("review", "Simulate", true)}${btn("close", "Cancel")}</div>`,
    review: () => `<p>${draft.size === 1 ? "This is the change" : `These are the ${draft.size} changes`} the new rankings will use. Nothing is applied until you confirm.</p>${whatIfChangesHtml(d, m, draft)}
      <div class="m-ovl-opts">${btn("confirm", "Confirm", true)}${btn("another", "Add another game")}${btn("close", "Cancel")}</div>`,
    result: () => `${whatIfResultHtml(d, m, draft, team)}<div class="m-ovl-opts">${btn("close", "Done", true)}${btn("reset", "Back to what happened")}</div>`,
  };
  const draw = () => {
    el.innerHTML = `<div class="m-ovl-panel m-ovl-panel--wi m-panel" role="dialog" aria-modal="true" aria-label="What if">
        <h2 class="m-ovl-title">WHAT IF</h2><ol class="m-wi-steps">${WHATIF_STEPS.map(([id, label]) => `<li${id === step ? ' class="is-here" aria-current="step"' : ""}>${label}</li>`).join("")}</ol>${bodies[step]()}</div>`;
    if (step === "edit") say();
    // The rankings window opens with the team being looked at in view.
    const row = el.querySelector(".m-wi-scroll [data-pick]"), win = el.querySelector(".m-wi-scroll");
    if (row) win.scrollTop = row.offsetTop - win.clientHeight / 2;
    menuFocus.set(el.querySelector(step !== "edit" ? "[data-main]" : game.hs == null ? "[data-score]" : '[data-act="swap"]'), { scroll: false });
  };
  el.addEventListener("input", e => {
    const k = e.target.dataset.score;
    if (k) { score[k] = e.target.value === "" ? null : Number(e.target.value); say(); }
  });
  el.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset.score) el.querySelector('[data-act="review"]').click(); });
  el.addEventListener("click", e => {
    if (e.target === el) { close(); return; }
    const undo = e.target.closest("[data-undo]")?.dataset.undo, b = e.target.closest("[data-act]"), act = b?.dataset.act;
    if (undo) { draft.delete(undo); if (draft.size) draw(); else { saved.clear(); close(); } return; }
    if (!act || b.getAttribute("aria-disabled") === "true") return;
    if (act === "swap") { score = { hs: score.as, as: score.hs }; el.querySelectorAll("[data-score]").forEach(i => { i.value = score[i.dataset.score] ?? ""; }); say(); menuFocus.set(el.querySelector("[data-main]"), { scroll: false }); return; }
    if (act === "review") {
      if (whatIfProblem(game, score)) return;
      draft.set(game.key, { ...score }); step = "review"; draw(); return;
    }
    if (act === "confirm") { keep(); step = "result"; draw(); return; }
    if (act === "another") keep();
    if (act === "reset") saved.clear();
    close();
  });
  draw();
}

// ── The screen ────────────────────────────────────────────────────────────

menuRouter.register("whatif", {
  title: "What If",
  crumb: () => "LEAGUE › WHAT IF",
  prompts: [{ action: "move", label: "Move" }, { action: "select", label: "Change a game" }, { action: "season", label: "Season" }, { action: "back", label: "Back" }],
  prefer: () => "#m-wi-games button.m-row--wi",
  async render(ctx) {
    const d = await menuTeams(MENU.season);
    ctx.d = d;
    const none = text => `<section class="m-panel"><p class="m-empty">${text}</p></section>`;
    if (MENU.season < WHATIF.first) return none(`What If covers ${WHATIF.first} on: earlier seasons have no game-by-game file.`);
    if (!menuRanksByEarned(d)) return none(`What If needs a ranking built from games, and ${MENU.season} has none yet: rankings start after week ${CONFIG.RANKINGS_FIRST_WEEK}.`);
    const power = await fetchPowerGames(MENU.season);
    if (dataFailed(`power_games_${MENU.season}.json`)) return menuErrorPanel("The season's games did not load, so nothing can be simulated.");
    const m = whatIfModel(d, power);
    if (!(m.gap <= WHATIF.tolerance)) return none(`What If is off for ${MENU.season}: the rankings worked out here do not match the published ones, so a scenario could not be trusted.`);
    ctx.model = m;
    const ranked = d.teams.filter(t => m.base.has(t.id));
    ctx.pick = ranked.find(t => t.id === Number(ctx.params[0])) || ranked.find(t => t.id === MENU.teamId) || ranked.slice().sort((a, b) => m.base.get(b.id) - m.base.get(a.id))[0];
    const options = ranked.slice().sort((a, b) => a.school.localeCompare(b.school)).map(t => `<option value="${t.id}"${t === ctx.pick ? " selected" : ""}>${_esc(t.school)}</option>`).join("");
    return `<section class="m-panel m-wi-how" aria-label="How it works"><ol>
          <li><b>Pick a game.</b> Choose a team, then click any of its games.</li>
          <li><b>Change the score.</b> Type a new one or swap the result, then press Simulate.</li>
          <li><b>Review and confirm.</b> You see every change first, then the rankings that would follow.</li></ol>
        <p class="m-note">Add as many games as you like. The real rankings never change, and your scenario clears when you reload the page.</p></section>
      <div class="m-facts m-viewbar"><label class="m-viewlabel" for="m-wi-team">TEAM</label><select class="m-input" id="m-wi-team" data-nav data-nav-group="filters">${options}</select></div>
      <div class="m-split m-split--wi"><section class="m-panel m-list" id="m-wi-games" aria-label="Games"></section>
        <div class="m-wi-aside"><section class="m-panel" id="m-wi-scenario" aria-live="polite"></section><section class="m-panel" id="m-wi-root"></section></div></div>`;
  },
  mount(stage, ctx) {
    const { d, model: m, pick: team } = ctx;
    if (!m) return;
    const changes = whatIfChanges();
    // Draws the three panels from the scenario as it stands.
    const draw = () => {
      const was = whatIfRank(m.base, team.id), now = whatIfRank(whatIfOrder(m, changes), team.id);
      stage.querySelector("#m-wi-games").innerHTML = whatIfGamesHtml(d, m, changes, team);
      stage.querySelector("#m-wi-root").innerHTML = whatIfRootingHtml(d, m, changes, team);
      stage.querySelector("#m-wi-scenario").innerHTML = `<h3 class="m-h3">Your scenario</h3>${changes.size
        ? `<p><b>${_esc(team.school)}: #${was} → #${now}</b> ${_wiMove(was, now)}</p>${whatIfChangesHtml(d, m, changes)}
           <div class="m-facts"><button class="m-chip" type="button" data-nav data-nav-group="wi-scn" data-show>See the new rankings</button><button class="m-chip" type="button" data-nav data-nav-group="wi-scn" data-reset>Reset</button></div>`
        : '<p class="m-note">No changes yet. Click a game to start.</p>'}`;
    };
    const again = key => {
      if (menuRouter.current?.ctx !== ctx) return;
      draw();
      menuFocus.set((key && stage.querySelector(`[data-game="${key}"]`)) || stage.querySelector("button.m-row--wi"), { scroll: false });
    };
    const onClick = e => {
      const key = e.target.closest("[data-game]")?.dataset.game, undo = e.target.closest("[data-undo]")?.dataset.undo;
      if (key) whatIfOpen(d, m, team, m.games.find(g => g.key === key), again);
      else if (undo) { changes.delete(undo); again(); }
      else if (e.target.closest("[data-show]")) whatIfOpen(d, m, team, null, again);
      else if (e.target.closest("[data-reset]")) { changes.clear(); again(); }
    };
    draw();
    stage.querySelector("#m-wi-team").addEventListener("change", e => menuRouter.go(`#/whatif/${e.target.value}`));
    stage.addEventListener("click", onClick);
    ctx.cleanups.push(() => stage.removeEventListener("click", onClick));
  },
});

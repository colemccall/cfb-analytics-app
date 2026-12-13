// menuWhatIf.js — What If: change a game, or the schedule, and see the rankings that would follow (Season › What If).
//
// The earned order is one linear solve over the season's games, so a changed season is solved again exactly, in the browser, from
// power_games_{season}.json. The first half of this file is that solve and the scenario; the second is the screen and its window, which
// has three steps: change the game, review the changes, see the new rankings (and how the change spread) inside it. A scenario is kept in
// the page's address (#/whatif/{view}/{season}/{games}), so a reload keeps it and the address is the link to share; a saved one is the same
// text in localStorage. None of it touches the site's real numbers.
//
// A change can give a game another score, another opponent, take it away, or add a game that was never scheduled. Only the score changes
// leave the solve's matrix as it is; the others build it again (about 10 ms) and keep it for as long as the scenario has the same games.
//
// The solve must stay the one in the pipeline's utils/results_rating.py (earned_parts). whatIfModel measures its distance from the
// published numbers every time it is built, and the screen refuses to show a scenario when they disagree.
//
// Load order: after menuScreens.js and menuWeekly.js.

const WHATIF_STORE = "cfb-whatif";   // localStorage: [{ name, season, team, code }], newest first
const WHATIF_STORE_MAX = 50;
const WHATIF = { cap: 7, bonus: 12, lam: 2, lamTier: 75, big: 1.5, tolerance: 0.02, first: 2016 };
const _whatIfChanges = {};        // season -> Map(game key -> change: { hs, as } and maybe { h, a }, { gone }, or { add, week, h, a, neutral })

let _whatIfTeam = null;           // the team last looked at, so By team comes back to it
let _whatIfSynced = null;         // the season and games part of the address this page last wrote (whatIfScenarioPart)

// The part of a What If address that is the scenario: its season and games, without the view.
function whatIfScenarioPart(params) { return params.slice(1).join("/"); }

// This season's changed games, created on first use.
function whatIfChanges() { return (_whatIfChanges[MENU.season] ||= new Map()); }

// ── The solve ─────────────────────────────────────────────────────────────

// What a game is worth to the home side: 12 for a win or minus 12 for a loss, plus the margin up to 7.
function whatIfValue(margin) {
  return Math.max(-WHATIF.cap, Math.min(WHATIF.cap, margin)) + WHATIF.bonus * Math.sign(margin);
}

// Every game between two ranked teams as { key, week, h, a, hs, as, neutral, w, title, post, conf }: the played ones from power_games (each is
// listed once per team there), then the ones still to play from the schedules, whose scores are null.
function whatIfGames(d, power, ids) {
  const keyOf = (week, post, x, y) => `${post ? "p" : "w"}${week}-${Math.min(x, y)}-${Math.max(x, y)}`;
  const out = new Map();
  for (const [tid, list] of Object.entries(power)) {
    const me = Number(tid);
    for (const g of list) {
      if (!ids.has(me) || !ids.has(g.opp_id) || !(g.neutral ? me < g.opp_id : g.home)) continue;
      const key = keyOf(g.week, g.post, me, g.opp_id);
      out.set(key, { key, week: g.week, h: me, a: g.opp_id, hs: g.score, as: g.opp_score, neutral: !!g.neutral, w: g.earned_weight || 1, title: !!g.title, post: !!g.post, conf: !!g.conf });
    }
  }
  if (!d.live) return [...out.values()];       // a finished season's unscored rows are games that were never played
  for (const g of Object.values(d.schedules).flat()) {
    if (g.result != null || !ids.has(g.home_team_id) || !ids.has(g.away_team_id)) continue;
    const post = g.season_type === "postseason", key = keyOf(g.week, post, g.home_team_id, g.away_team_id);
    if (!out.has(key)) out.set(key, { key, week: g.week, h: g.home_team_id, a: g.away_team_id, hs: null, as: null, neutral: !!g.neutral_site, w: post ? WHATIF.big : 1, title: false, post, conf: false });
  }
  return [...out.values()];
}

// A season as it would be with the changes: one entry per game on the schedule, { key, base, week, h, a, hs, as, neutral, w, title, post,
// conf, added, moved }. `base` is the real game (null for an added one). `withGone` keeps the removed games, marked gone, for the lists.
function whatIfLineup(m, changes, withGone = false) {
  const out = [];
  for (const g of m.games) {
    const c = changes.get(g.key);
    if (c?.gone) { if (withGone) out.push({ ...g, base: g, gone: true }); continue; }
    const moved = c?.h != null;
    out.push({ key: g.key, base: g, week: g.week, h: moved ? c.h : g.h, a: moved ? c.a : g.a, hs: c ? c.hs : g.hs, as: c ? c.as : g.as,
               neutral: g.neutral, w: g.w, title: g.title, post: g.post, conf: g.conf && !moved, added: false, moved });
  }
  for (const [key, c] of changes) {
    if (c.add) out.push({ key, base: null, week: c.week, h: c.h, a: c.a, hs: c.hs, as: c.as, neutral: !!c.neutral, w: 1, title: false, post: false, conf: false, added: true, moved: true });
  }
  return out;
}

// One game as the changes leave it, or null when it was removed or never existed.
function whatIfEntry(m, changes, key) {
  return whatIfLineup(m, changes.has(key) ? new Map([[key, changes.get(key)]]) : new Map()).find(e => e.key === key) || null;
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
// read from the published numbers (earned_tier holds one value for them and one for the rest).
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
  const byKey = new Map(games.map(g => [g.key, g]));
  const terms = e => [[ix.get(e.h), 1], [ix.get(e.a), -1], [n, tier[ix.get(e.h)] - tier[ix.get(e.a)]], [n + 1, e.neutral ? 0 : 1]];
  const inverses = new Map();
  // The matrix depends on who played whom, not on the scores, so a scenario of score changes reuses the season's own inverse.
  const signature = changes => [...changes].filter(([k, c]) => c.gone || c.add || c.h != null || byKey.get(k)?.hs == null)
    .map(([k, c]) => `${k}:${c.gone ? "x" : `${c.h ?? ""}-${c.a ?? ""}`}`).sort().join();
  const inverseFor = (changes, played) => {
    const sig = signature(changes);
    if (!inverses.has(sig)) {
      if (inverses.size > 40) inverses.clear();
      const M = Array.from({ length: n + 2 }, (_, i) => { const r = new Float64Array(n + 2); r[i] = i < n ? WHATIF.lam : i === n ? WHATIF.lamTier : 1e-6; return r; });
      for (const e of played) { const t = terms(e); for (const [i, x] of t) for (const [j, y] of t) M[i][j] += e.w * x * y; }
      inverses.set(sig, whatIfInvert(M));
    }
    return inverses.get(sig);
  };
  const m = { teams, games, byKey, tier: new Map(teams.map((t, i) => [t.id, tier[i]])), ids: new Set(ix.keys()) };
  m.solve = changes => {
    const played = whatIfLineup(m, changes).filter(e => e.hs != null), b = new Float64Array(n + 2), on = new Set();
    for (const e of played) {
      on.add(e.h).add(e.a);
      const v = e.w * whatIfValue(e.hs - e.as);
      for (const [i, x] of terms(e)) b[i] += x * v;
    }
    const inv = inverseFor(changes, played);
    const x = inv.map(r => { let sum = 0; for (let j = 0; j < r.length; j++) sum += r[j] * b[j]; return sum; });
    return new Map(teams.filter(t => on.has(t.id)).map(t => { const i = ix.get(t.id); return [t.id, Math.round((x[i] + x[n] * (tier[i] - share)) * 100) / 100]; }));
  };
  const base = m.solve(new Map());
  m.gap = Math.max(...teams.filter(t => published(t) != null).map(t => Math.abs((base.get(t.id) ?? Infinity) - published(t))));
  // The "before" every scenario is compared with is the published order itself, so it can never disagree with Rankings.
  m.base = new Map(teams.filter(t => published(t) != null).map(t => [t.id, published(t)]));
  // Which of the two groups is the power conferences: the one whose published part is the higher.
  const hiRef = (ref ?? 0) >= other;
  m.power = id => (m.tier.get(id) === 1) === hiRef;
  return m;
}

// The order a scenario gives: the published one while nothing is changed.
function whatIfOrder(m, changes) { return changes.size ? m.solve(changes) : m.base; }

// A team's place in an order, 1-based (equal numbers share a place, as on the rest of the site).
function whatIfRank(order, id) {
  const mine = order.get(id);
  return mine == null ? null : 1 + [...order.values()].filter(v => v > mine).length;
}

// The changes plus one more: `g` won by the other side with the two scores swapped. A game with another opponent keeps it.
function whatIfFlip(changes, g) {
  const s = changes.get(g.key) || { hs: g.hs, as: g.as };
  return new Map(changes).set(g.key, { ...s, hs: s.as, as: s.hs });
}

// Whether team `id` won the game `e` (an entry or a real game); null when it did not play in it or there is no score.
function _wiWon(e, id) {
  if (!e || e.hs == null || (e.h !== id && e.a !== id)) return null;
  return (e.hs > e.as) === (e.h === id);
}

// A team's regular-season record with the changes applied.
function whatIfRecord(d, m, changes, id) {
  let { w, l } = d.standings[id] || { w: 0, l: 0 };
  for (const [key, c] of changes) {
    const before = m.byKey.get(key), after = c.gone ? null : whatIfEntry(m, changes, key);
    const was = before && !before.post ? _wiWon(before, id) : null, now = after && !after.post ? _wiWon(after, id) : null;
    if (was != null) { if (was) w--; else l--; }
    if (now != null) { if (now) w++; else l++; }
  }
  return `${w}-${l}`;
}

// ── Who would have played for the title ───────────────────────────────────

// A league's two title places on its record in league games, with the changes applied: `sure` holds the teams certain of one and `pool` those
// level for what is left, which tiebreakers would settle. A game given another opponent, or taken away, no longer counts in the league.
function whatIfPlaces(games, changes) {
  const rec = new Map();
  for (const g of games) {
    const c = changes.get(g.key);
    if (c && (c.gone || c.h != null)) continue;
    const s = c || g;
    for (const [id, won] of [[g.h, s.hs > s.as], [g.a, s.as > s.hs]]) {
      const r = rec.get(id) || [0, 0];
      r[won ? 0 : 1]++;
      rec.set(id, r);
    }
  }
  const pct = new Map([...rec].map(([id, [w, l]]) => [id, w / (w + l)]));
  const cut = [...pct.values()].sort((a, b) => b - a)[1];
  const above = [...pct.keys()].filter(id => pct.get(id) > cut), level = [...pct.keys()].filter(id => pct.get(id) === cut);
  return above.length + level.length === 2 ? { sure: new Set([...above, ...level]), pool: new Set() } : { sure: new Set(above), pool: new Set(level) };
}

// One sentence per league whose title game could have had different teams. It is a hint from league records, so it stays quiet when it
// cannot know: a season before 2024 (leagues still had divisions), the Sun Belt (divisions), a league whose real pairing the rule does not
// reproduce, and a league whose title game has not been played. `conf` marks the games that count in a league's standings.
function whatIfTitleHints(d, m, changes) {
  if (MENU.season < 2024) return [];
  const out = [], name = id => _wiName(d, id), list = ids => [...ids].map(name).join(" and ");
  for (const t of m.games.filter(g => g.title && g.hs != null)) {
    const league = menuTeamById(d, t.h)?.conference;
    if (!league || league === "Sun Belt") continue;
    const games = m.games.filter(g => g.conf && !g.title && !g.post && g.hs != null && g.week <= t.week && menuTeamById(d, g.h)?.conference === league);
    if (!games.some(g => changes.has(g.key))) continue;
    const real = new Set([t.h, t.a]), was = whatIfPlaces(games, new Map()), now = whatIfPlaces(games, changes);
    if (![...was.sure].every(id => real.has(id)) || ![...real].every(id => was.sure.has(id) || was.pool.has(id))) continue;
    const joins = [...now.sure].filter(id => !real.has(id));
    const misses = [...real].filter(id => !now.sure.has(id) && !now.pool.has(id));
    const rivals = [...now.pool].filter(id => !real.has(id));
    const news = rivals.some(id => !was.pool.has(id)) || [...real].some(id => now.pool.has(id) && !was.pool.has(id));
    if (joins.length) out.push(`<b>${_esc(league)}:</b> ${list(joins)} would have played for the title${misses.length === joins.length ? ` instead of ${list(misses)}` : ""}.`);
    if (rivals.length && (news || misses.length)) {
      const level = [...now.pool], spots = 2 - now.sure.size;
      out.push(`<b>${_esc(league)}:</b> ${level.slice(0, -1).map(name).join(", ")} and ${name(level[level.length - 1])} would have been level for ${spots === 2 ? "both title-game places" : "a title-game place"}, with tiebreakers to decide it${misses.length && !joins.length ? `. ${list(misses)} would have missed out` : ""}.`);
    }
  }
  return out;
}

// The hints as a block, or nothing when there are none.
function whatIfHintsHtml(d, m, changes) {
  const hints = whatIfTitleHints(d, m, changes);
  return hints.length ? `<div class="m-wi-hint">${hints.map(h => `<p>${h}</p>`).join("")}<small>From league records. The title game itself stays as it was played.</small></div>` : "";
}

// ── How a change spreads ──────────────────────────────────────────────────

const WHATIF_RIPPLE_MIN = 0.01;        // smallest change in a team's number that is listed (the published numbers have two decimals)
const WHATIF_RIPPLE_GROUPS = ["In the changed games", "Played them", "Played their opponents", "Further away"];

// Every team whose number moves, grouped by how far along the schedule it is from the changed games, each with the game that links it
// to the group before: [{ title, rows: [{ id, delta, was, now, via }] }], the largest moves first. The schedule is the one the changes leave.
function whatIfRipple(d, m, changes) {
  const now = m.solve(changes), lineup = whatIfLineup(m, changes).filter(e => e.hs != null);
  const seeds = new Set([...changes].flatMap(([key, c]) => [m.byKey.get(key)?.h, m.byKey.get(key)?.a, c.h, c.a]).filter(id => id != null));
  const dist = new Map([...seeds].map(id => [id, 0])), via = new Map();
  for (let step = 1, edge = [...seeds]; edge.length; step++) {
    const next = [];
    for (const e of lineup) {
      for (const [me, opp] of [[e.h, e.a], [e.a, e.h]]) {
        if (dist.has(me) || !edge.includes(opp)) continue;
        dist.set(me, step); via.set(me, e); next.push(me);
      }
    }
    edge = next;
  }
  const rows = [...now].map(([id, v]) => ({ id, delta: v - (m.base.get(id) ?? v), was: whatIfRank(m.base, id), now: whatIfRank(now, id), d: dist.get(id) ?? 3 }))
    .filter(r => Math.abs(r.delta) >= WHATIF_RIPPLE_MIN || r.was !== r.now || r.d === 0);
  return WHATIF_RIPPLE_GROUPS.map((title, i) => {
    const mine = rows.filter(r => Math.min(r.d, 3) === i).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    return { title, rows: mine.map(r => ({ ...r, via: via.get(r.id) })) };
  }).filter(g => g.rows.length);
}

// "beat Western Michigan 32–7" or "lost to Michigan 24–13": the game that links a team to the one before it in the ripple.
function _wiVia(d, e, id) {
  if (!e) return "in the game you changed";
  const opp = e.h === id ? e.a : e.h, mine = e.h === id ? e.hs : e.as, theirs = e.h === id ? e.as : e.hs;
  return `${mine > theirs ? "beat" : "lost to"} ${_wiName(d, opp)} ${Math.max(mine, theirs)}–${Math.min(mine, theirs)}`;
}

// The ripple as markup: a group per distance, each row with how much the team's number and place moved and why.
function whatIfRippleHtml(d, m, changes) {
  return `<p class="m-note">Every game is worked out together, so a change spreads along the schedule. Beat a team that now looks better and you rise;
      lose to a team that now looks worse and you fall. The effect fades with each step.</p>
    ${whatIfRipple(d, m, changes).map(g => {
      const row = r => `<tr><td>${_wiMark(d, r.id)} ${_wiName(d, r.id)}<small class="m-wi-via">${_wiVia(d, r.via, r.id)}</small></td>
        <td>${r.delta >= 0 ? "+" : "−"}${Math.abs(r.delta).toFixed(2)}</td><td>#${r.was ?? "—"} → #${r.now ?? "—"}</td><td>${r.was === r.now ? '<span class="m-wi-same">–</span>' : _wiMove(r.was, r.now)}</td></tr>`;
      const table = rows => `<div class="m-twrap"><table class="m-ptable m-ptable--wi m-wi-rip"><tbody>${rows.map(row).join("")}</tbody></table></div>`;
      return `<h4 class="m-h4">${g.title}</h4>${table(g.rows.slice(0, 8))}${g.rows.length > 8 ? `<details class="m-wi-more"><summary>and ${g.rows.length - 8} more, by less</summary>${table(g.rows.slice(8))}</details>` : ""}`;
    }).join("")}`;
}

// ── Links and saved scenarios ─────────────────────────────────────────────

// A scenario as text for an address, a change each, joined by "~": "w12-12-91_22-20" (home and away scores), "w4-5-8_24-21_5-77" (and
// the new home and away teams), "w4-5-8_x" (taken away), "x4-5-77_31-10" or "x4-5-77n_31-10" (added in week 4, at a neutral site).
function whatIfCode(changes) {
  return [...changes].map(([k, c]) => (c.gone ? `${k}_x` : `${k}_${c.hs}-${c.as}${c.h != null && !c.add ? `_${c.h}-${c.a}` : ""}`)).join("~");
}

// Reads that text back against this season's games: { changes, dropped }. A game that does not exist, a team that is not rated, a score
// that cannot be one, or a change that is now what really happened is dropped and counted.
function whatIfDecode(m, code) {
  const changes = new Map();
  let dropped = 0;
  for (const part of String(code || "").split("~").filter(Boolean)) {
    const real = /^([wp]\d+-\d+-\d+)_(?:x|(\d{1,3})-(\d{1,3})(?:_(\d+)-(\d+))?)$/.exec(part);
    const extra = /^(x(\d+)-(\d+)-(\d+)(n?))_(\d{1,3})-(\d{1,3})$/.exec(part);
    let key = null, c = null;
    if (real && m.byKey.has(real[1])) {
      key = real[1];
      c = real[2] == null ? { gone: true } : { hs: Number(real[2]), as: Number(real[3]), ...(real[4] ? { h: Number(real[4]), a: Number(real[5]) } : {}) };
    } else if (extra) {
      key = extra[1];
      c = { add: true, week: Number(extra[2]), h: Number(extra[3]), a: Number(extra[4]), neutral: extra[5] === "n", hs: Number(extra[6]), as: Number(extra[7]) };
    }
    const teamsOk = c && (c.h == null || (m.ids.has(c.h) && m.ids.has(c.a) && c.h !== c.a));
    if (teamsOk && !whatIfProblem(m.byKey.get(key) || null, { ...c, ...(c.h == null ? { h: m.byKey.get(key)?.h, a: m.byKey.get(key)?.a } : {}) })) changes.set(key, c); else dropped++;
  }
  return { changes, dropped };
}

// The saved scenarios, or [] when there are none or storage is blocked.
function whatIfSaved() {
  try {
    const all = JSON.parse(localStorage.getItem(WHATIF_STORE) || "[]");
    return Array.isArray(all) ? all.filter(s => s && typeof s.code === "string" && Number.isInteger(s.season) && Number.isInteger(s.team)) : [];
  } catch (e) { return []; }
}

// Writes the saved scenarios. False when the browser will not store them.
function whatIfStore(all) {
  try { localStorage.setItem(WHATIF_STORE, JSON.stringify(all.slice(0, WHATIF_STORE_MAX))); return true; } catch (e) { return false; }
}

// The address of a scenario. `show` makes it open on the new rankings, which is what a shared link does.
function whatIfHash(team, season, code, show = false) {
  return `#/whatif/${team}/${season}${code ? `/${code}${show ? "/show" : ""}` : ""}`;
}

// A scenario's full address. Always through the What If front door, which is the one made for somebody new.
function whatIfUrl(hash) { return location.href.split(/[?#]/)[0].replace(/[^/]*$/, "whatif.html") + hash; }

// The teams in the changed games, before and after the change.
function whatIfInvolved(m, changes) {
  return new Set([...changes].flatMap(([key, c]) => [m.byKey.get(key)?.h, m.byKey.get(key)?.a, c.h, c.a]).filter(id => id != null));
}

// The team a scenario is about when no team's page is open: the one in a changed game that gains the most places, else the top team.
function whatIfLead(d, m, changes) {
  const now = whatIfOrder(m, changes), ids = whatIfInvolved(m, changes);
  const gain = id => (whatIfRank(m.base, id) ?? 999) - (whatIfRank(now, id) ?? 999);
  const pool = ids.size ? [...ids].filter(id => m.base.has(id)).sort((a, b) => gain(b) - gain(a)) : [...m.base.keys()].sort((a, b) => m.base.get(b) - m.base.get(a));
  return menuTeamById(d, pool[0]);
}

// Copies a scenario's link, or shows it to be copied by hand where the browser does not allow that.
async function whatIfCopy(stage, hash) {
  const url = whatIfUrl(hash);
  try { await navigator.clipboard.writeText(url); menuChrome.toast("Link copied"); }
  catch (e) {
    const box = stage.querySelector("[data-linkbox]");
    box.innerHTML = `<label class="m-note" for="m-wi-url">Copy this link:</label><input class="m-input" id="m-wi-url" type="text" readonly value="${_esc(url)}">`;
    box.querySelector("input").select();
  }
}

// The saved list: open, copy the link, delete.
function whatIfSavedHtml() {
  const all = whatIfSaved();
  return `<h3 class="m-h3">Saved scenarios</h3>${all.length ? all.map((s, i) => `<div class="m-wi-saved"><button class="m-chip" type="button" data-nav data-nav-group="wi-saved" data-load="${i}">${_esc(s.name)}</button>
      <span class="m-note">${s.season}</span><button class="m-chip m-chip--tiny" type="button" data-nav data-nav-group="wi-saved" data-link="${i}" aria-label="Copy the link to ${_esc(s.name)}">Copy link</button>
      <button class="m-chip m-chip--tiny" type="button" data-nav data-nav-group="wi-saved" data-delete="${i}" aria-label="Delete ${_esc(s.name)}">Delete</button></div>`).join("")
    : '<p class="m-note">None yet. Change a game, then save it here. Saved scenarios stay in this browser.</p>'}`;
}

// ── The panels ────────────────────────────────────────────────────────────

const _wiWhen = g => (g.post ? "POST" : g.title ? "TITLE" : `W${g.week}`);
const _wiWhenLong = g => (g.post ? "Postseason" : g.title ? "Conference championship" : `Week ${g.week}`);
const _wiName = (d, id) => _esc(menuTeamById(d, id)?.school || "—");
const _wiMark = (d, id) => teamMark(menuTeamById(d, id), "m-row-mark");

// "▲4", "▼2" or "no change" between two places.
function _wiMove(was, now) {
  if (was == null || now == null || was === now) return '<span class="m-wi-same">no change</span>';
  return now < was ? `<b>▲${was - now}</b>` : `<b>▼${now - was}</b>`;
}

// "San Diego State 22, Boise State 20": the winner first. A game with no score says so.
function whatIfScore(d, g) {
  if (g.hs == null) return g.h == null || g.a == null ? "No game" : `${_wiName(d, g.a)} at ${_wiName(d, g.h)}, not played yet`;
  const home = `${_wiName(d, g.h)} ${g.hs}`, away = `${_wiName(d, g.a)} ${g.as}`;
  return g.hs > g.as ? `${home}, ${away}` : `${away}, ${home}`;
}

// The changed games as { key, when, before, after }: what happened and what the scenario has instead.
function whatIfChangeRows(d, m, changes) {
  return [...changes].map(([key, c]) => {
    const before = m.byKey.get(key), after = c.gone ? null : whatIfEntry(m, changes, key);
    return { key, when: _wiWhen(before || after), week: (before || after).week, before: before ? whatIfScore(d, before) : "No game",
             after: c.gone ? "Not played" : `${whatIfScore(d, after)}${c.add ? " (added)" : c.h != null ? " (new opponent)" : ""}` };
  }).sort((a, b) => a.week - b.week);
}

// The left panel: one team's games, each with the place the team would hold had that one game gone the other way. Games the scenario took
// the team out of are listed too, so they can be put back, and the panel ends with Add a game.
function whatIfGamesHtml(d, m, changes, team) {
  const mine = e => e.h === team.id || e.a === team.id;
  const rows = whatIfLineup(m, changes, true).filter(e => mine(e) || (e.base && mine(e.base))).sort((a, b) => a.post - b.post || a.title - b.title || a.week - b.week).map(e => {
    const changed = changes.has(e.key), gone = e.gone || !mine(e), home = e.h === team.id;
    const ours = home ? e.hs : e.as, theirs = home ? e.as : e.hs;
    const flip = gone || e.hs == null ? null : whatIfRank(m.solve(whatIfFlip(changes, e)), team.id);
    const label = gone ? `${e.gone ? "Removed" : "Replaced"}: ${_wiName(d, e.base.h === team.id ? e.base.a : e.base.h)}` : `${e.neutral ? "n" : home ? "vs" : "at"} ${_wiName(d, home ? e.a : e.h)}`;
    return `<button class="m-row m-row--wi${changed ? " is-changed" : ""}" type="button" data-nav data-nav-group="wi-games" data-game="${e.key}">
      <span class="m-rank">${_wiWhen(e)}</span><span class="m-pname">${label}${changed ? ` <span class="m-tag">${e.added ? "ADDED" : gone ? "OFF" : e.moved ? "NEW OPPONENT" : "CHANGED"}</span>` : ""}</span>
      <span class="m-num">${gone ? "—" : e.hs == null ? "To play" : `${ours > theirs ? "W" : "L"} ${ours}–${theirs}`}</span><span class="m-num">${flip == null ? "—" : `#${flip}`}</span></button>`;
  }).join("");
  return `<div class="m-rowhead m-row--wi"><span>WK</span><span>GAME</span><span>RESULT</span><span title="Where ${_esc(team.school)} would rank if this game alone went the other way">IF FLIPPED</span></div>${rows}
    <button class="m-row m-row--wi m-wi-addrow" type="button" data-nav data-nav-group="wi-games" data-add><span class="m-rank">+</span><span class="m-pname">Add a game to ${_esc(team.school)}'s schedule</span></button>
    <p class="m-note">${_esc(team.school)} is #${whatIfRank(whatIfOrder(m, changes), team.id) ?? "—"}${changes.size ? " with your changes" : ""}. Games against FCS teams do not count in the rankings, so they are not listed. Click a game to change its score or its opponent, or to take it off the schedule.</p>`;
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

// The changed games as a table: what happened, what you changed it to, and a button that puts one back. In the window's review (`edit`) each
// can also be reopened; on the page the game list does that.
function whatIfChangesHtml(d, m, changes, edit = false) {
  return `<div class="m-twrap"><table class="m-ptable m-ptable--wi"><thead><tr><th>WK</th><th>WHAT HAPPENED</th><th>WHAT IF</th><th aria-label="Undo"></th></tr></thead><tbody>
    ${whatIfChangeRows(d, m, changes).map(r => `<tr><td>${r.when}</td><td>${r.before}</td><td><b>${r.after}</b></td>
      <td>${edit ? `<button class="m-chip m-chip--tiny" type="button" data-nav data-nav-group="wi-undo" data-edit="${r.key}" aria-label="Edit ${r.when}: ${r.after}">Edit</button> ` : ""}<button class="m-chip m-chip--tiny" type="button" data-nav data-nav-group="wi-undo" data-undo="${r.key}" aria-label="Put back ${r.when}: ${r.before}">Undo</button></td></tr>`).join("")}</tbody></table></div>`;
}

// The new rankings: the team being looked at and those in the changed games first, then a window with either the new top 25 and each team's
// old place, or how the change spread through the schedule (`view` "ripple").
function whatIfResultHtml(d, m, changes, team, view = "top") {
  const now = m.solve(changes), was = id => whatIfRank(m.base, id), is = id => whatIfRank(now, id);
  const inGames = new Set([team.id, ...whatIfInvolved(m, changes)]);
  const tiles = [...inGames].slice(0, 6).map(id => `<div class="m-wi-tile"><span>${_wiMark(d, id)} ${_wiName(d, id)}</span>
      <b>#${was(id) ?? "—"} → #${is(id) ?? "—"}</b><small>${_wiMove(was(id), is(id))} · ${whatIfRecord(d, m, changes, id)}</small></div>`).join("");
  const order = m.teams.filter(t => now.has(t.id)).sort((a, b) => now.get(b.id) - now.get(a.id));
  const rows = order.slice(0, 25).map(t => `<tr class="${inGames.has(t.id) ? "is-changed" : ""}"${t.id === team.id ? " data-pick" : ""}><td>${is(t.id)}</td><td>${teamMark(t, "m-row-mark")} ${_esc(t.school)}</td><td>${whatIfRecord(d, m, changes, t.id)}</td>
      <td>${was(t.id) == null ? "—" : `#${was(t.id)}`}</td><td>${was(t.id) === is(t.id) ? '<span class="m-wi-same" title="No change">–</span>' : _wiMove(was(t.id), is(t.id))}</td><td>${menuPowerText(now.get(t.id))}</td></tr>`).join("");
  const top = new Set(order.slice(0, 25).map(t => t.id));
  const out = m.teams.filter(t => was(t.id) != null && was(t.id) <= 25 && !top.has(t.id));
  const moved = m.teams.filter(t => was(t.id) !== is(t.id)).length;
  const chip = (id, label) => `<button class="m-chip${view === id ? " is-view" : ""}" type="button" data-nav data-nav-group="wi-view" data-view="${id}"${view === id ? ' aria-current="true"' : ""}>${label}</button>`;
  return `<div class="m-wi-tiles">${tiles}</div>
    ${whatIfHintsHtml(d, m, changes)}
    <div class="m-facts" role="group" aria-label="Show">${chip("top", "New top 25")}${chip("ripple", "Ripple effect")}</div>
    <section class="m-wi-window" aria-label="${view === "ripple" ? "Ripple effect" : "Projected rankings"}">${view === "ripple"
      ? `<h3 class="m-h3">How the change spread</h3><div class="m-wi-scroll" tabindex="0" role="region" aria-label="Ripple effect, scrolls">${whatIfRippleHtml(d, m, changes)}</div>`
      : `<h3 class="m-h3">Projected rankings${d.live ? " to date" : ""}</h3>
      <div class="m-wi-scroll" tabindex="0" role="region" aria-label="The new top 25"><table class="m-ptable m-ptable--wi"><thead><tr><th>#</th><th>TEAM</th><th>REC</th><th>WAS</th><th>MOVE</th><th>EARNED</th></tr></thead><tbody>${rows}</tbody></table></div>`}</section>
    <p class="m-note">${moved} of ${m.teams.length} teams change places.${out.length ? ` Out of the top 25: ${out.map(t => _esc(t.school)).join(", ")}.` : ""} Every other game stays as it was played.</p>`;
}

// ── The report ────────────────────────────────────────────────────────────

// A scenario as one self-contained page: what changed, what it did to the teams involved, how it spread, the title-game hint and the new top
// 25. It is what Download page saves and Save as PDF prints, so it loads nothing and uses the reader's own system colours.
function whatIfReportHtml(d, m, changes, team, url) {
  const now = m.solve(changes), was = id => whatIfRank(m.base, id), is = id => whatIfRank(now, id);
  const inGames = new Set([team.id, ...whatIfInvolved(m, changes)]);
  const line = id => `<td>${_wiName(d, id)}</td><td>${whatIfRecord(d, m, changes, id)}</td><td>#${was(id) ?? "—"}</td><td>#${is(id) ?? "—"}</td><td>${_wiMove(was(id), is(id))}</td>`;
  const top = m.teams.filter(t => now.has(t.id)).sort((a, b) => now.get(b.id) - now.get(a.id)).slice(0, 25);
  const ripple = whatIfRipple(d, m, changes).slice(1).flatMap(g => g.rows).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 8);
  const hints = whatIfTitleHints(d, m, changes), name = _wiName(d, team.id);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>What if: ${name} #${was(team.id)} to #${is(team.id)}, ${MENU.season}</title>
<style>:root{color-scheme:light}body{font:15px/1.45 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;background:Canvas;color:CanvasText}h1{margin:0;font-size:1.9rem}h2{margin:1.4rem 0 .3rem;font-size:1.1rem}
.big{margin:.2rem 0 0;font-size:1.3rem;font-weight:700}table{width:100%;border-collapse:collapse}th{text-align:left;font-size:.8rem}th,td{padding:.2rem .4rem .2rem 0;border-bottom:1px solid GrayText}tr{break-inside:avoid}.in td{font-weight:700}small{display:block;margin-top:1.2rem}
@media print{body{margin:0;padding:0;max-width:none;font-size:11px;line-height:1.3}h1{font-size:1.5rem}h2{margin:.7rem 0 .1rem}p{margin:.3rem 0}th,td{padding:.1rem .4rem .1rem 0}small{margin-top:.6rem}a{color:inherit}}</style></head><body>
<h1>What if?</h1><p class="big">${name}: #${was(team.id) ?? "—"} → #${is(team.id) ?? "—"}</p><p>${MENU.season} season${d.live ? `, rankings to date through week ${d.live.through_week}` : ", final rankings"}</p>
<h2>What changed</h2><table><thead><tr><th>Week</th><th>What happened</th><th>What if</th></tr></thead><tbody>${whatIfChangeRows(d, m, changes).map(r => `<tr><td>${r.when}</td><td>${r.before}</td><td><b>${r.after}</b></td></tr>`).join("")}</tbody></table>
<h2>What it does to the teams involved</h2><table><thead><tr><th>Team</th><th>Record</th><th>Was</th><th>Now</th><th>Move</th></tr></thead><tbody>${[...inGames].map(id => `<tr>${line(id)}</tr>`).join("")}</tbody></table>
${ripple.length ? `<h2>Knock-on effects</h2><table><thead><tr><th>Team</th><th>Linked by</th><th>Was</th><th>Now</th><th>Move</th></tr></thead><tbody>${ripple.map(r => `<tr><td>${_wiName(d, r.id)}</td><td>${_wiVia(d, r.via, r.id)}</td><td>#${r.was ?? "—"}</td><td>#${r.now ?? "—"}</td><td>${_wiMove(r.was, r.now)}</td></tr>`).join("")}</tbody></table>` : ""}
${hints.length ? `<h2>Who would have played for the title</h2>${hints.map(h => `<p>${h}</p>`).join("")}` : ""}
<h2>The new top 25</h2><table><thead><tr><th>Team</th><th>Record</th><th>Was</th><th>Now</th><th>Move</th></tr></thead><tbody>${top.map(t => `<tr${inGames.has(t.id) ? ' class="in"' : ""}>${line(t.id)}</tr>`).join("")}</tbody></table>
<small>A made-up scenario, not a real result. Ranked by the CFB Analytics earned order (${CONFIG.VERSION}); every other game stays as it was played. Data: CollegeFootballData.com.<br><a href="${_esc(url)}">Open this scenario and change it</a></small></body></html>`;
}

// Saves the report as a file the browser downloads.
function whatIfDownload(html, team) {
  const a = document.createElement("a"), href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  a.href = href;
  a.download = `what-if-${MENU.season}-${team.school.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 10000);
}

// Opens the browser's print window on the report alone, where Save as PDF is a destination.
function whatIfPrint(html) {
  document.querySelector("#m-wi-print")?.remove();
  const f = document.createElement("iframe");
  f.id = "m-wi-print";
  f.title = "What If report";
  f.addEventListener("load", () => { f.contentWindow.focus(); f.contentWindow.print(); });
  f.srcdoc = html;
  document.body.appendChild(f);
}

// ── The window ────────────────────────────────────────────────────────────

const WHATIF_STEPS = [["edit", "1. Change the game"], ["review", "2. Review"], ["result", "3. New rankings"]];

// What is wrong with a game as the window has it (`s`: { h, a, hs, as, gone }) against the real one (`game`, null for an added game), or ""
// when it can be simulated.
function whatIfProblem(game, s) {
  if (s.gone) return "";
  if (s.h == null || s.a == null) return "Pick an opponent.";
  if (![s.hs, s.as].every(v => Number.isInteger(v) && v >= 0 && v <= 200)) return "Enter a score from 0 to 200 for both teams.";
  if (s.hs === s.as) return "A game cannot end in a tie.";
  return game && s.h === game.h && s.a === game.a && s.hs === game.hs && s.as === game.as ? "That is what happened. Change the score or the opponent to see what moves." : "";
}

// The regular weeks a team has no game in, as the scenario stands: where an added game can go.
function whatIfOpenWeeks(m, changes, id) {
  const busy = new Set(whatIfLineup(m, changes).filter(e => !e.post && !e.title && (e.h === id || e.a === id)).map(e => e.week));
  const last = Math.max(...m.games.filter(g => !g.post && !g.title).map(g => g.week));
  return Array.from({ length: last }, (_, i) => i + 1).filter(w => !busy.has(w));
}

// Opens the window. `game` (a real game) opens it on that game (with `opts.flip`, the result already swapped); `opts.add` (a team) opens it
// on a new game for that team; neither opens it on the new rankings. `opts.keep` is the team whose page is open, which keeps its place when
// the opponent changes. `teamFor(changes)` is the team the results are about. The scenario changes only on Confirm (or "Add another game").
// Back, on screen, on a controller, Escape or the browser's own, goes one step back with everything kept, and closes the window from its first
// step; Cancel and a click outside close it at once. `done(gameKey)` redraws the page when it closes and `sync()` then puts the scenario in the
// address: the window holds one history entry while it is open, so the address may only change after that is gone.
function whatIfOpen(d, m, teamFor, game, done, sync, opts = {}) {
  if (menuChrome.overlay) return;
  const saved = whatIfChanges(), draft = new Map(saved);
  let step = game || opts.add ? "edit" : "result", view = "top", cur = null, pickQ = "", pickPower = null;
  // The game being edited, as { key, base, h, a, hs, as, neutral, week, gone, added, replace }: from the draft when it is already changed.
  const load = key => {
    const base = m.byKey.get(key) || null, c = draft.get(key), src = (c?.gone ? null : whatIfEntry(m, draft, key)) || base;
    return { key, base, h: src.h, a: src.a, hs: src.hs, as: src.as, neutral: src.neutral, week: src.week, gone: !!c?.gone, added: !base, replace: null };
  };
  if (game) { cur = load(game.key); if (opts.flip) [cur.hs, cur.as] = [cur.as, cur.hs]; }
  if (opts.edit) { cur = load(opts.edit); step = "edit"; }
  if (opts.add) {
    const open = whatIfOpenWeeks(m, draft, opts.add.id);
    cur = { key: null, base: null, h: opts.add.id, a: null, hs: null, as: null, neutral: false, week: open[0] ?? 1, gone: false, added: true, replace: "a" };
    step = "opp";
  }
  const keepId = () => opts.keep?.id ?? opts.add?.id ?? null;
  const el = document.createElement("div");
  el.className = "m-overlay";
  menuChrome.root.appendChild(el);
  menuChrome.overlay = el;
  menuFocus.scope = el;
  const shut = () => {
    if (menuChrome.overlay !== el) return false;
    for (const off of offs) off();
    window.removeEventListener("popstate", onPop);
    el.remove(); menuChrome.overlay = null; menuFocus.scope = null;
    return true;
  };
  const close = () => {
    if (!shut()) return true;
    done(cur?.key);
    window.addEventListener("popstate", sync, { once: true });
    history.back();
    return true;
  };
  // One step back inside the window; false from its first step.
  const stepBack = () => {
    if (step === "result") step = "review";
    else if (step === "review" && cur) { cur = cur.key && draft.has(cur.key) ? load(cur.key) : cur; step = "edit"; }
    else if (step === "opp" && cur?.h != null && cur?.a != null) step = "edit";
    else return false;
    draw();
    return true;
  };
  // The browser's Back has already used the window's history entry: put it back after a step, or finish closing.
  const onPop = () => { if (stepBack()) history.pushState({ wi: true }, "", location.hash); else if (shut()) { done(cur?.key); sync(); } };
  const offs = [menuInput.on("back", () => stepBack() || close()), menuInput.on("home", close)];
  history.pushState({ wi: true }, "", location.hash);
  window.addEventListener("popstate", onPop);
  menuRouter.cleanups.push(shut);          // leaving the screen (the browser's Back) takes the window with it
  const keep = () => { saved.clear(); for (const [k, v] of draft) saved.set(k, v); };
  const btn = (act, label, main = false) => `<button class="m-item m-item--sm" type="button" data-nav data-nav-group="wi-act" data-act="${act}"${main ? " data-main" : ""}><span class="m-item-label">${label}</span></button>`;
  const chip = (attr, label, on = false) => `<button class="m-chip${on ? " is-view" : ""}" type="button" data-nav data-nav-group="wi-sched" ${attr}${on ? ' aria-pressed="true"' : ""}>${label}</button>`;

  // The change the window holds, as it would be stored.
  const entry = () => {
    if (cur.gone) return { gone: true };
    if (cur.added) return { add: true, week: cur.week, h: cur.h, a: cur.a, neutral: cur.neutral, hs: cur.hs, as: cur.as };
    const moved = cur.h !== cur.base.h || cur.a !== cur.base.a;
    return { hs: cur.hs, as: cur.as, ...(moved ? { h: cur.h, a: cur.a } : {}) };
  };
  // Says under the score boxes what the numbers in them mean, or what is wrong with them.
  const say = () => {
    const bad = whatIfProblem(cur.base, cur), note = el.querySelector("#m-wi-say");
    if (note) note.textContent = cur.gone ? "This game comes off the schedule: neither team gets a result from it." : bad || `What if ${menuTeamById(d, cur.hs > cur.as ? cur.h : cur.a)?.school} won by ${Math.abs(cur.hs - cur.as)}?`;
    el.querySelector('[data-act="review"]')?.setAttribute("aria-disabled", String(!!bad));
    const wins = cur.hs == null || cur.as == null || cur.hs === cur.as ? null : cur.hs > cur.as ? "hs" : "as";
    el.querySelectorAll("[data-win]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.win === wins)));
  };
  // Puts the score into the boxes after a button changed it.
  const fill = () => { el.querySelectorAll("[data-score]").forEach(i => { i.value = cur[i.dataset.score] ?? ""; }); say(); };
  const box = (id, k) => `<div class="m-wi-side"><button class="m-wi-win" type="button" data-nav data-nav-group="wi-win" data-win="${k}" aria-pressed="false">${_wiMark(d, id)}<b>${_wiName(d, id)}</b><small>wins</small></button>
      <div class="m-wi-score"><button class="m-chip" type="button" data-nav data-nav-group="wi-score" data-bump="-1" data-for="${k}" aria-label="One point less for ${_wiName(d, id)}">−</button>
      <input class="m-input" type="number" inputmode="numeric" min="0" max="200" data-score="${k}" data-nav data-nav-group="wi-score" value="${cur[k] ?? ""}" aria-label="${_wiName(d, id)} score">
      <button class="m-chip" type="button" data-nav data-nav-group="wi-score" data-bump="1" data-for="${k}" aria-label="One point more for ${_wiName(d, id)}">+</button></div></div>`;
  // The schedule part of the edit step: who to swap out, the week and the venue of an added game, and taking the game away.
  const schedule = () => {
    const kept = keepId(), mine = kept === cur.h || kept === cur.a;
    const swap = mine ? chip(`data-replace="${kept === cur.h ? "a" : "h"}"`, `Change ${_wiName(d, kept)}'s opponent`)
      : chip('data-replace="a"', `Replace ${_wiName(d, cur.a)}`) + chip('data-replace="h"', `Replace ${_wiName(d, cur.h)}`);
    if (cur.added) {
      const host = kept ?? cur.h, opp = host === cur.h ? cur.a : cur.h;
      const weeks = [...new Set([cur.week, ...whatIfOpenWeeks(m, new Map([...draft].filter(([k]) => k !== cur.key)), host)])].sort((a, b) => a - b);
      return `<div class="m-wi-sched"><span class="m-viewlabel">WEEK</span>${weeks.map(w => chip(`data-wk="${w}"`, `W${w}`, w === cur.week)).join("")}</div>
        <div class="m-wi-sched"><span class="m-viewlabel">WHERE</span>${chip('data-venue="home"', `At ${_wiName(d, host)}`, !cur.neutral && cur.h === host)}${chip('data-venue="away"', `At ${_wiName(d, opp)}`, !cur.neutral && cur.h !== host)}${chip('data-venue="neutral"', "Neutral site", cur.neutral)}</div>
        <div class="m-wi-sched">${chip(`data-replace="${host === cur.h ? "a" : "h"}"`, "Pick another opponent")}</div>`;
    }
    return `<div class="m-wi-sched"><span class="m-viewlabel">SCHEDULE</span>${cur.gone ? chip("data-restore", "Put the game back") : `${swap}${chip("data-remove", "Take this game off the schedule")}`}</div>`;
  };
  // The teams the change takes out of this game: they lose it from their schedule, a win or a loss with it, and nothing replaces it.
  const dropped = () => {
    const out = cur.base && !cur.added ? [cur.base.h, cur.base.a].filter(id => cur.gone || (id !== cur.h && id !== cur.a)) : [];
    return out.length ? `<p class="m-wi-hint">${out.map(id => _wiName(d, id)).join(" and ")} ${out.length > 1 ? "lose" : "loses"} this game from ${out.length > 1 ? "their schedules" : "its schedule"}, and ${out.length > 1 ? "their records and rankings" : "its record and ranking"} change with it.</p>` : "";
  };
  // The opponents to choose from: every rated team but the one staying, best first, cut to the search and the power-conference button.
  const opponents = () => {
    const stay = cur.replace === "a" ? cur.h : cur.a, q = pickQ.trim().toLowerCase();
    const list = m.teams.filter(t => m.base.has(t.id) && t.id !== stay && whatIfMatches(t, q) && (pickPower == null || m.power(t.id) === pickPower))
      .sort((a, b) => m.base.get(b.id) - m.base.get(a.id));
    return list.map(t => `<button class="m-row m-row--wi" type="button" data-nav data-nav-group="wi-opp" data-opp="${t.id}"><span class="m-rank">#${whatIfRank(m.base, t.id)}</span>
        <span class="m-pname">${teamMark(t, "m-row-mark")} ${_esc(t.school)}</span><span class="m-num">${_esc(t.conference || "")}</span><span class="m-num">${whatIfRecord(d, m, draft, t.id)}</span></button>`).join("")
      || '<p class="m-empty">No team matches that.</p>';
  };
  const bodies = {
    edit: () => `<p class="m-note">${_wiWhenLong(cur)}${cur.neutral ? ", neutral site" : `, at ${_wiName(d, cur.h)}`}. ${cur.base ? `What happened: <b>${whatIfScore(d, cur.base)}</b>` : "A game that was not on the schedule."}</p>
      ${cur.gone ? "" : `<p><b>Who wins?</b> Tap a team, or set the exact score.</p><div class="m-wi-edit">${box(cur.a, "as")}${box(cur.h, "hs")}</div>`}
      <p class="m-note" id="m-wi-say" role="status"></p>${dropped()}${schedule()}
      <div class="m-ovl-opts">${btn("review", "Simulate", true)}${btn("close", "Cancel")}</div>`,
    opp: () => `<p><b>Who ${cur.added ? "do they play" : "plays instead"}?</b> ${_wiName(d, cur.replace === "a" ? cur.h : cur.a)} ${cur.added ? `in week ${cur.week}` : `keeps its place in ${_wiWhenLong(cur).toLowerCase()}`}.</p>
      <div class="m-facts m-viewbar"><input class="m-input" id="m-wi-oq" type="search" placeholder="Search a team or a conference" aria-label="Search opponents" autocomplete="off" value="${_esc(pickQ)}" data-nav data-nav-group="filters">
        ${chip('data-power="all"', "Everyone", pickPower == null)}${chip('data-power="yes"', "Power conferences", pickPower === true)}${chip('data-power="no"', "Everyone else", pickPower === false)}</div>
      <div class="m-wi-scroll m-wi-opps" id="m-wi-opps">${opponents()}</div>
      <div class="m-ovl-opts">${cur.h != null && cur.a != null ? btn("back", "Back") : ""}${btn("close", "Cancel")}</div>`,
    review: () => `<p>${draft.size === 1 ? "This is the change" : `These are the ${draft.size} changes`} the new rankings will use. Nothing is applied until you confirm.</p>${whatIfChangesHtml(d, m, draft, true)}
      <div class="m-ovl-opts">${btn("confirm", "Confirm", true)}${cur ? btn("back", "Back") : ""}${btn("another", "Add another game")}${btn("close", "Cancel")}</div>`,
    result: () => `${whatIfResultHtml(d, m, draft, teamFor(draft), view)}<div class="m-ovl-opts">${btn("close", "Done", true)}${btn("back", "Back and tweak")}${btn("share", "Copy link")}${btn("pdf", "Save as PDF")}${btn("page", "Download page")}${btn("reset", "Reset")}</div><div data-linkbox></div>`,
  };
  const draw = () => {
    const at = step === "opp" ? "edit" : step;
    el.innerHTML = `<div class="m-ovl-panel m-ovl-panel--wi m-panel" role="dialog" aria-modal="true" aria-label="What if">
        <h2 class="m-ovl-title">WHAT IF</h2><ol class="m-wi-steps">${WHATIF_STEPS.map(([id, label]) => `<li${id === at ? ' class="is-here" aria-current="step"' : ""}>${label}</li>`).join("")}</ol>${bodies[step]()}</div>`;
    if (step === "edit") say();
    // The rankings window opens with the team being looked at in view.
    const row = el.querySelector(".m-wi-scroll [data-pick]"), win = el.querySelector(".m-wi-scroll");
    if (row) win.scrollTop = row.offsetTop - win.clientHeight / 2;
    el.querySelector("#m-wi-oq")?.addEventListener("input", e => { pickQ = e.target.value; el.querySelector("#m-wi-opps").innerHTML = opponents(); });
    const first = step === "opp" ? "#m-wi-oq" : step !== "edit" || !whatIfProblem(cur.base, cur) ? "[data-main]" : '[data-win][aria-pressed="false"], [data-main]';
    menuFocus.set(el.querySelector(first), { scroll: false });
  };
  el.addEventListener("input", e => {
    const k = e.target.dataset.score;
    if (k) { cur[k] = e.target.value === "" ? null : Number(e.target.value); say(); }
  });
  el.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset.score) el.querySelector('[data-act="review"]').click(); });
  el.addEventListener("click", e => {
    if (e.target === el) { close(); return; }
    const t = e.target.closest("button");
    if (!t) return;
    const ds = t.dataset, act = ds.act;
    if (ds.view) { view = ds.view; draw(); menuFocus.set(el.querySelector(`[data-view="${view}"]`), { scroll: false }); return; }
    if (ds.edit) { cur = load(ds.edit); step = "edit"; draw(); return; }
    if (ds.undo) { draft.delete(ds.undo); if (draft.size) draw(); else { saved.clear(); close(); } return; }
    if (ds.win) {
      const win = ds.win, lose = win === "hs" ? "as" : "hs";
      if (cur.hs == null || cur.as == null || cur.hs === cur.as) Object.assign(cur, { [win]: 24, [lose]: 21 });      // no result to swap: a place to start from
      else if (cur[win] < cur[lose]) [cur.hs, cur.as] = [cur.as, cur.hs];
      fill();
      if (!whatIfProblem(cur.base, cur)) menuFocus.set(el.querySelector("[data-main]"), { scroll: false });
      return;
    }
    if (ds.bump) { const k = ds.for; cur[k] = Math.max(0, Math.min(200, (cur[k] ?? 0) + Number(ds.bump))); fill(); return; }
    if (ds.replace) { cur.replace = ds.replace; pickQ = ""; step = "opp"; draw(); return; }
    if (ds.power) { pickPower = ds.power === "all" ? null : ds.power === "yes"; draw(); return; }
    if (ds.opp) {
      const id = Number(ds.opp), side = cur.replace;
      cur[side] = id;
      if (!cur.added && cur.base && (cur.h !== cur.base.h || cur.a !== cur.base.a)) { cur.hs = null; cur.as = null; }      // a new opponent: say who wins
      step = "edit"; draw(); return;
    }
    if (ds.remove != null) { cur.gone = true; draw(); return; }
    if (ds.restore != null) {
      if (!draft.get(cur.key)?.gone) { cur.gone = false; draw(); return; }
      draft.delete(cur.key);                       // a confirmed removal: putting it back is undoing that change
      if (draft.size) { cur = null; step = "review"; draw(); } else { saved.clear(); close(); }
      return;
    }
    if (ds.wk) { cur.week = Number(ds.wk); draw(); return; }
    if (ds.venue) {
      const host = keepId() ?? cur.h, opp = host === cur.h ? cur.a : cur.h;
      Object.assign(cur, ds.venue === "away" ? { h: opp, a: host, neutral: false } : { h: host, a: opp, neutral: ds.venue === "neutral" });
      if (host === cur.a && ds.venue !== "away") [cur.hs, cur.as] = [cur.as, cur.hs];
      draw(); return;
    }
    if (!act || t.getAttribute("aria-disabled") === "true") return;
    if (act === "review") {
      if (whatIfProblem(cur.base, cur)) return;
      const c = entry();
      if (cur.added) {
        const key = `x${cur.week}-${cur.h}-${cur.a}${cur.neutral ? "n" : ""}`;
        if (cur.key && cur.key !== key) draft.delete(cur.key);
        cur.key = key;
      }
      draft.set(cur.key, c); step = "review"; draw(); return;
    }
    if (act === "confirm") { keep(); step = "result"; draw(); return; }
    if (act === "back") { stepBack(); return; }
    const team = teamFor(draft), link = whatIfHash(team.id, MENU.season, whatIfCode(draft), true);
    if (act === "share") { whatIfCopy(el, link); return; }
    if (act === "pdf" || act === "page") {
      const html = whatIfReportHtml(d, m, draft, team, whatIfUrl(link));
      if (act === "pdf") whatIfPrint(html); else whatIfDownload(html, team);
      return;
    }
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
  prefer: () => "#m-wi-ideas button, #m-wi-games button.m-row--wi, #m-wi-cards button",
  tabs: ctx => (ctx.model ? { items: [{ id: "start", label: "Start" }, { id: "team", label: "By team" }, { id: "week", label: "By week" }], active: ctx.view,
    go: id => menuRouter.go(`#/whatif/${id === "team" ? ctx.pick.id : id}`) } : null),
  async render(ctx) {
    // #/whatif/{start, week or a team id}/{season}/{games}. A link's season and games are read when the visit starts with them or they come from
    // outside. An address this page wrote (history.state.wi) is not read back, so changing the year or going Back to another team keeps the scenario.
    const [view, linkSeason, code, show] = ctx.params;
    const arrived = linkSeason && (_whatIfSynced === null || (!history.state?.wi && whatIfScenarioPart(ctx.params) !== _whatIfSynced));
    ctx.view = ["start", "week"].includes(view) ? view : Number(view) || (!MENU_ENTRY && MENU.teamId) ? "team" : "start";
    const year = Number(linkSeason);
    if (arrived && year >= CONFIG.FIRST_SEASON && year <= CONFIG.CURRENT_SEASON) MENU.season = year;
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
    if (arrived) {
      const read = whatIfDecode(m, code), changes = whatIfChanges();
      changes.clear();
      for (const [k, s] of read.changes) changes.set(k, s);
      ctx.show = show === "show" && changes.size > 0;
      ctx.dropped = read.dropped;
    }
    const ranked = d.teams.filter(t => m.base.has(t.id));
    ctx.pick = ranked.find(t => t.id === Number(view)) || ranked.find(t => t.id === _whatIfTeam) || ranked.find(t => t.id === MENU.teamId) || whatIfLead(d, m, whatIfChanges());
    if (ctx.view === "team") _whatIfTeam = ctx.pick.id;
    const help = '<button class="m-chip m-chip--lead" type="button" data-nav data-nav-group="wi-help" data-help>How it works</button>';
    const search = `<input class="m-input" id="m-wi-q" type="search" placeholder="Search a team or a conference" aria-label="Search teams and conferences" autocomplete="off" value="${_esc(_whatIfPick.q)}" data-nav data-nav-group="filters">`;
    const aside = `<div class="m-wi-aside"><section class="m-panel" id="m-wi-scenario" aria-live="polite"></section>${ctx.view === "team" ? '<section class="m-panel" id="m-wi-root"></section>' : ""}<section class="m-panel" id="m-wi-saved"></section></div>`;
    if (ctx.view === "start") return `<section class="m-panel m-wi-hero"><div><h2 class="m-ovl-title">What if that game had gone the other way?</h2>
          <p>Change any result, or who a team played, and see where every team would rank.</p></div>${help}</section>
      <div class="m-split m-split--roster"><div class="m-wi-aside">
          <section class="m-panel"><h3 class="m-h3">Try one of these</h3><div class="m-wi-cards" id="m-wi-ideas">${whatIfIdeasHtml(d, m)}</div></section>
          <section class="m-panel"><h3 class="m-h3">Or pick a team</h3>${search}<div class="m-tilegrid" id="m-wi-teams"></div></section></div>${aside}</div>`;
    if (ctx.view === "week") return `<div class="m-facts m-viewbar">${help}${search}</div><div class="m-facts m-viewbar" id="m-wi-weeks" role="group" aria-label="Week"></div>
      <div class="m-split m-split--roster"><section class="m-panel"><div class="m-wi-cards" id="m-wi-cards"></div></section>${aside}</div>`;
    return `<div class="m-facts m-viewbar">${help}<span class="m-wi-picked">${teamMark(ctx.pick, "m-row-mark")} <b>${_esc(ctx.pick.school)}</b></span>
        <button class="m-chip" type="button" data-nav data-nav-group="wi-help" data-to="#/whatif/start">Change team</button></div>
      <div class="m-split m-split--wi"><section class="m-panel m-list" id="m-wi-games" aria-label="Games"></section>${aside}</div>`;
  },
  mount(stage, ctx) {
    const { d, model: m } = ctx;
    if (!m) return;
    const changes = whatIfChanges(), teamFor = c => (ctx.view === "team" ? ctx.pick : whatIfLead(d, m, c));
    const $ = sel => stage.querySelector(sel);
    // Draws the list the view chooses games or teams from.
    const drawList = () => {
      if (ctx.view === "start") $("#m-wi-teams").innerHTML = whatIfTeamsHtml(d, m);
      else if (ctx.view === "week") { $("#m-wi-weeks").innerHTML = whatIfWeekBarHtml(m); $("#m-wi-cards").innerHTML = whatIfWeekHtml(d, m, changes); }
      else $("#m-wi-games").innerHTML = whatIfGamesHtml(d, m, changes, ctx.pick);
    };
    // Draws every panel from the scenario as it stands.
    const draw = () => {
      const team = teamFor(changes);
      drawList();
      const was = whatIfRank(m.base, team.id), now = whatIfRank(whatIfOrder(m, changes), team.id);
      if ($("#m-wi-root")) $("#m-wi-root").innerHTML = whatIfRootingHtml(d, m, changes, team);
      stage.querySelector("#m-wi-scenario").innerHTML = `<h3 class="m-h3">Your scenario</h3>${changes.size
        ? `<p><b>${_esc(team.school)}: #${was} → #${now}</b> ${_wiMove(was, now)}</p>${whatIfChangesHtml(d, m, changes)}
           <div class="m-facts"><button class="m-chip" type="button" data-nav data-nav-group="wi-scn" data-show>See the new rankings</button><button class="m-chip" type="button" data-nav data-nav-group="wi-scn" data-copy>Copy link</button><button class="m-chip" type="button" data-nav data-nav-group="wi-scn" data-reset>Reset</button></div>
           <div data-linkbox></div>${whatIfHintsHtml(d, m, changes)}
           <div class="m-wi-save"><input class="m-input" id="m-wi-name" type="text" maxlength="60" aria-label="Name this scenario" value="${_esc(`${team.school} #${was} to #${now}`)}" data-nav data-nav-group="wi-scn"><button class="m-chip" type="button" data-nav data-nav-group="wi-scn" data-save>Save</button></div>`
        : '<p class="m-note">No changes yet. Click a game to start.</p><div data-linkbox></div>'}`;
      stage.querySelector("#m-wi-saved").innerHTML = whatIfSavedHtml();
    };
    // The address follows the scenario, without a new step in the history.
    const sync = () => {
      if (menuRouter.current?.ctx !== ctx) return;
      const hash = whatIfHash(ctx.view === "team" ? ctx.pick.id : ctx.view, MENU.season, whatIfCode(changes));
      _whatIfSynced = whatIfScenarioPart(hash.split("/").slice(2));
      if (location.hash !== hash || !history.state?.wi) history.replaceState({ wi: true }, "", hash);
    };
    // Saves the scenario under the name in the box; the same games saved again replace the old entry.
    const save = () => {
      const team = teamFor(changes), code = whatIfCode(changes), name = stage.querySelector("#m-wi-name").value.trim() || `${team.school} ${MENU.season}`;
      const rest = whatIfSaved().filter(s => !(s.code === code && s.season === MENU.season && s.team === team.id));
      menuChrome.toast(whatIfStore([{ name, season: MENU.season, team: team.id, code }, ...rest]) ? "Scenario saved" : "This browser will not store it. Copy the link instead.");
      stage.querySelector("#m-wi-saved").innerHTML = whatIfSavedHtml();
    };
    const again = key => {
      if (menuRouter.current?.ctx !== ctx) return;
      draw();
      menuFocus.set((key && stage.querySelector(`[data-game="${key}"]`)) || stage.querySelector("#m-wi-games button.m-row--wi, #m-wi-ideas button, #m-wi-cards button"), { scroll: false });
    };
    const keep = ctx.view === "team" ? ctx.pick : null;
    const onClick = e => {
      const key = e.target.closest("[data-game]")?.dataset.game, undo = e.target.closest("[data-undo]")?.dataset.undo;
      const week = e.target.closest("[data-week]")?.dataset.week;
      if (key) {
        const g = m.byKey.get(key);
        if (g) whatIfOpen(d, m, teamFor, g, again, sync, { flip: !!e.target.closest("[data-flip]") && !changes.has(key), keep });
        else if (changes.has(key)) whatIfOpen(d, m, teamFor, null, again, sync, { edit: key, keep });
      }
      else if (e.target.closest("[data-add]")) whatIfOpen(d, m, teamFor, null, again, sync, { add: ctx.pick, keep });
      else if (week || e.target.closest("[data-close-games]")) {
        if (week) _whatIfPick.week = week; else _whatIfPick.close = !_whatIfPick.close;
        drawList();
        menuFocus.set($(week ? `[data-week="${week}"]` : "[data-close-games]"), { scroll: false });
      }
      else if (e.target.closest("[data-help]")) whatIfTour(() => menuFocus.set($("[data-help]"), { scroll: false }));
      else if (undo) { changes.delete(undo); again(); sync(); }
      else if (e.target.closest("[data-show]")) whatIfOpen(d, m, teamFor, null, again, sync);
      else if (e.target.closest("[data-copy]")) whatIfCopy(stage, whatIfHash(teamFor(changes).id, MENU.season, whatIfCode(changes), true));
      else if (e.target.closest("[data-save]")) save();
      else if (e.target.closest("[data-load], [data-link], [data-delete]")) {
        const b = e.target.closest("[data-load], [data-link], [data-delete]"), i = Number(b.dataset.load ?? b.dataset.link ?? b.dataset.delete), all = whatIfSaved(), s = all[i];
        if (!s) return;
        if (b.dataset.link != null) whatIfCopy(stage, whatIfHash(s.team, s.season, s.code, true));
        else if (b.dataset.delete != null) { whatIfStore(all.filter((_, k) => k !== i)); stage.querySelector("#m-wi-saved").innerHTML = whatIfSavedHtml(); }
        else { _whatIfSynced = null; menuRouter.go(whatIfHash(s.team, s.season, s.code)); }
      }
      else if (e.target.closest("[data-reset]")) { changes.clear(); again(); sync(); }
    };
    draw();
    sync();
    $("#m-wi-q")?.addEventListener("input", e => { _whatIfPick.q = e.target.value; drawList(); });
    stage.addEventListener("click", onClick);
    ctx.cleanups.push(() => stage.removeEventListener("click", onClick));
    if (ctx.dropped) menuChrome.toast(`${ctx.dropped} game${ctx.dropped === 1 ? "" : "s"} in that link could not be used`);
    if (ctx.show) whatIfOpen(d, m, teamFor, null, again, sync);
    else if (MENU_ENTRY && !changes.size && whatIfFirstVisit()) whatIfTour(() => menuFocus.reset("#m-wi-ideas button"));
  },
});

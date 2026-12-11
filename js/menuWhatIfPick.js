// menuWhatIfPick.js — the ways into What If: the start view (ready-made scenarios and a searchable wall of teams), the week view
// (every game of a week as a card) and the How it works window.
//
// Everything here is a way to choose a game; menuWhatIf.js owns the solve, the scenario and the window that changes a score, and draws
// these views inside its screen. Functions return markup and hold no scenario of their own.
//
// Load order: after menuWhatIf.js (its helpers are called when a screen draws, not when this file loads).

const WHATIF_TOUR_SEEN = "cfb-whatif-tour";     // localStorage: the How it works window has opened by itself once
const WHATIF_CLOSE = 8;                         // a one-score game
const _whatIfPick = { q: "", week: null, close: false };      // what the search box, week and close-games button are set to

// ── Ready-made scenarios ──────────────────────────────────────────────────

// Six one-score losses worth flipping: for each team in the top 40 the one that would lift it most, the biggest lifts first.
function whatIfIdeas(d, m) {
  const best = new Map();
  for (const g of m.games) {
    if (g.hs == null || Math.abs(g.hs - g.as) > WHATIF_CLOSE) continue;
    const loser = g.hs > g.as ? g.a : g.h, was = whatIfRank(m.base, loser);
    if (was == null || was > 40) continue;
    const now = whatIfRank(m.solve(whatIfFlip(new Map(), g)), loser);
    if (was - now > (best.get(loser)?.up ?? 0)) best.set(loser, { g, loser, winner: loser === g.h ? g.a : g.h, was, now, up: was - now });
  }
  return [...best.values()].sort((a, b) => b.up - a.up || a.now - b.now).slice(0, 6);
}

// The ready-made scenarios as cards. A click opens the window with the result already swapped.
function whatIfIdeasHtml(d, m) {
  return whatIfIdeas(d, m).map(({ g, loser, winner, was, now }) => `<button class="m-wi-card" type="button" data-nav data-nav-group="wi-ideas" data-game="${g.key}" data-flip>
      <span class="m-wi-cardline">${_wiMark(d, loser)}<b>${_wiName(d, loser)} beats ${_wiName(d, winner)}</b></span>
      <small>${_wiWhenLong(g)} · lost ${Math.min(g.hs, g.as)}–${Math.max(g.hs, g.as)}</small><strong>#${was} → #${now}</strong></button>`).join("");
}

// ── Search ────────────────────────────────────────────────────────────────

// Whether a team answers the search box: its name, abbreviation or conference contains the text.
function whatIfMatches(t, q) {
  return !q || [t?.school, t?.abbreviation, t?.conference].some(s => String(s || "").toLowerCase().includes(q));
}

// The wall of teams, best rank first, cut to the search.
function whatIfTeamsHtml(d, m) {
  const q = _whatIfPick.q.trim().toLowerCase();
  const teams = d.teams.filter(t => m.base.has(t.id) && whatIfMatches(t, q)).sort((a, b) => m.base.get(b.id) - m.base.get(a.id));
  return teams.map(t => `<button class="m-tile${t.id === MENU.teamId ? " is-mine" : ""}" type="button" data-nav data-nav-group="wi-teams" data-to="#/whatif/${t.id}"${t.color ? ` style="--m-team:${_esc(t.color)}"` : ""}>
      ${teamMark(t, "m-tile-mark")}<span class="m-tile-name">${_esc(t.school)}</span><span class="m-tile-ovr">#${whatIfRank(m.base, t.id)}</span></button>`).join("")
    || '<p class="m-empty">No team or conference matches that.</p>';
}

// ── By week ───────────────────────────────────────────────────────────────

// The groups the week view steps through: each regular week, then the conference championships, then the bowls and playoff.
function whatIfWeeks(m) {
  const weeks = [...new Set(m.games.filter(g => !g.title && !g.post).map(g => g.week))].sort((a, b) => a - b).map(w => ({ id: `W${w}`, label: `W${w}` }));
  if (m.games.some(g => g.title)) weeks.push({ id: "TITLE", label: "Title games" });
  if (m.games.some(g => g.post)) weeks.push({ id: "POST", label: "Bowls & playoff" });
  return weeks;
}

// The week the view opens on: the one last looked at, else the last regular week with a result.
function whatIfWeek(m) {
  const weeks = whatIfWeeks(m);
  if (weeks.some(w => w.id === _whatIfPick.week)) return _whatIfPick.week;
  const played = m.games.filter(g => g.hs != null && !g.title && !g.post).map(g => g.week);
  return `W${Math.max(...played)}`;
}

// The chosen week's games as cards, the best-ranked teams first, cut to the search and the close-games button.
function whatIfWeekHtml(d, m, changes) {
  const q = _whatIfPick.q.trim().toLowerCase(), week = whatIfWeek(m), order = whatIfOrder(m, changes);
  const place = id => whatIfRank(order, id) ?? 999;
  const games = whatIfLineup(m, changes, true).filter(g => _wiWhen(g) === week && (whatIfMatches(menuTeamById(d, g.h), q) || whatIfMatches(menuTeamById(d, g.a), q))
    && (!_whatIfPick.close || (g.hs != null && Math.abs(g.hs - g.as) <= WHATIF_CLOSE))).sort((a, b) => Math.min(place(a.h), place(a.a)) - Math.min(place(b.h), place(b.a)));
  const side = (g, s, id, mine, theirs) => `<span class="m-wi-cardline${s.hs != null && mine > theirs ? " is-winner" : ""}">${_wiMark(d, id)}<span>${_wiName(d, id)} <small>#${place(id)}</small></span><b>${mine ?? "–"}</b></span>`;
  return games.map(g => {
    const tag = g.gone ? "TAKEN OFF THE SCHEDULE" : g.added ? "ADDED" : g.moved ? "NEW OPPONENT" : changes.has(g.key) ? "CHANGED" : null;
    return `<button class="m-wi-card${changes.has(g.key) ? " is-changed" : ""}" type="button" data-nav data-nav-group="wi-cards" data-game="${g.key}">
      ${side(g, g, g.a, g.as, g.hs)}${side(g, g, g.h, g.hs, g.as)}<small>${tag || (g.hs == null ? "To play" : g.neutral ? "Neutral site" : `At ${_wiName(d, g.h)}`)}</small></button>`;
  }).join("") || '<p class="m-empty">No game here matches that.</p>';
}

// The week chips with the one showing marked, and the close-games button.
function whatIfWeekBarHtml(m) {
  const week = whatIfWeek(m);
  return whatIfWeeks(m).map(w => `<button class="m-chip${w.id === week ? " is-view" : ""}" type="button" data-nav data-nav-group="wi-weeks" data-week="${w.id}"${w.id === week ? ' aria-current="true"' : ""}>${w.label}</button>`).join("")
    + `<button class="m-chip${_whatIfPick.close ? " is-view" : ""}" type="button" data-nav data-nav-group="wi-weeks" data-close-games aria-pressed="${_whatIfPick.close}">Close games only</button>`;
}

// ── How it works ──────────────────────────────────────────────────────────

// The pages of the How it works window: [heading, markup]. The numbers are the solve's own, so the words cannot drift from it.
function whatIfTourPages() {
  return [
    ["Change a game. See what happens.", `<p>Every fan has one: the missed field goal, the dropped pass, the game that got away. Here you can change it and see where your team would rank.</p>
      <p>Nothing you do changes the real rankings, so try anything.</p>`],
    ["1. Pick a game", `<ul><li><b>Start</b> has ready-made scenarios and every team. Type a team or a conference to narrow it down.</li>
      <li><b>By team</b> lists one team's games. "If flipped" shows where each one alone would put the team.</li>
      <li><b>By week</b> shows every game that week. "Close games only" keeps the one-score ones.</li></ul>`],
    ["2. Say who wins, or who they play", `<p>Tap the team that should win, and the score swaps. To be exact, change the score with the buttons or type it.</p>
      <p>To change the schedule, give a game another opponent, take it off, or use <b>Add a game</b> on a team's list. Then press <b>Simulate</b>.</p>`],
    ["3. Review, then see the rankings", `<p>You see every change before it counts. Press <b>Confirm</b> and the new top 25 appears, with how far each team moved.</p>
      <p><b>Ripple effect</b> shows how the change spread: teams that beat the new winner rise, teams that lost to the new loser fall.</p>
      <p><b>Back</b> keeps your scores, so you can tweak one and carry on. <b>Add another game</b> builds a bigger scenario.</p>`],
    ["4. Share it", `<ul><li><b>Copy link</b> sends a friend your scenario, and they can change it.</li><li><b>Save as PDF</b> and <b>Download page</b> put it on one sheet.</li><li><b>Save</b> keeps it in this browser.</li></ul>`],
    ["How the ranking works", `<ul><li><b>Winning comes first.</b> A win is worth ${WHATIF.bonus} points and a loss costs ${WHATIF.bonus}. The margin adds up to ${WHATIF.cap} more, so running up the score does not help.</li>
      <li><b>Who you played matters.</b> Every game is worked out together. When a team you beat wins again, you move too.</li>
      <li><b>Power conferences get credit</b> for how much better they have played than everyone else that season.</li>
      <li><b>Big games count more.</b> Conference championships, bowls and the playoff count ${WHATIF.big} times.</li></ul>
      <p class="m-note">It is our own ranking, not the AP poll or the playoff committee. Changing a game does not replay the rest of the season, and player ratings stay as they are.</p>`],
  ];
}

// Opens the How it works window. Back steps to the page before and closes it from the first; `done` gives the selection back to the screen.
function whatIfTour(done) {
  if (menuChrome.overlay) return;
  const pages = whatIfTourPages(), el = document.createElement("div");
  let at = 0;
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
  const close = () => { if (shut()) done(); return true; };
  const go = step => { at += step; if (at < 0 || at >= pages.length) return close(); draw(); return true; };
  const offs = [menuInput.on("back", () => go(-1)), menuInput.on("home", close)];
  menuRouter.cleanups.push(shut);
  const btn = (act, label, main = false) => `<button class="m-item m-item--sm" type="button" data-nav data-nav-group="wi-act" data-tour="${act}"${main ? " data-main" : ""}><span class="m-item-label">${label}</span></button>`;
  const draw = () => {
    const last = at === pages.length - 1;
    el.innerHTML = `<div class="m-ovl-panel m-ovl-panel--wi m-panel" role="dialog" aria-modal="true" aria-label="How it works">
        <p class="m-note">How it works · ${at + 1} of ${pages.length}</p><h2 class="m-ovl-title">${pages[at][0]}</h2><div class="m-wi-tour">${pages[at][1]}</div>
        <div class="m-ovl-opts">${btn("next", last ? "Start" : "Next", true)}${at ? btn("back", "Back") : ""}${last ? "" : btn("close", "Skip")}</div></div>`;
    menuFocus.set(el.querySelector("[data-main]"), { scroll: false });
  };
  el.addEventListener("click", e => {
    const act = e.target.closest("[data-tour]")?.dataset.tour;
    if (e.target === el || act === "close") close(); else if (act) go(act === "next" ? 1 : -1);
  });
  draw();
}

// True the first time it is asked in this browser, so a new visitor gets the window once. False when storage is blocked: asking every
// visit would be worse than never asking.
function whatIfFirstVisit() {
  try {
    if (localStorage.getItem(WHATIF_TOUR_SEEN)) return false;
    localStorage.setItem(WHATIF_TOUR_SEEN, "1");
    return true;
  } catch (e) { return false; }
}

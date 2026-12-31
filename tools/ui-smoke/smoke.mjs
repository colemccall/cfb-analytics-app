// smoke.mjs — drives every screen, panel and control of the site (the menu, menu.html) in a real browser.
//
// What it proves: each page loads without a script error or a failed request,
// every panel renders content rather than an empty/error state, and every
// control (filters, chips, tabs, sort headings, the season stepper, the player card,
// deep links, the light and dark mode) does what it is labelled to do. The classic pages
// were retired in v4.25; what is left of them is a redirect stub each, and one check here
// proves every old address still lands on the right screen. What it does NOT
// prove: that any number is right. That is the pipeline's job
// (validate_ratings.py, the contract suite); this checks the site shows them.
//
// Dev-only. Uses playwright-core against the Chrome already installed on the
// machine — no browser download, and nothing here is loaded by the site.
//
//   cd tools/ui-smoke && npm install && npm run smoke
//   node smoke.mjs --headed          watch it run
//   node smoke.mjs --only=players    run the checks whose name starts "players"
//
// Exit code is the number of failed checks (0 = all green), so it can gate a
// commit the same way `node --check` does.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ARGS = process.argv.slice(2);
const HEADED = ARGS.includes("--headed");
const ONLY = (ARGS.find(a => a.startsWith("--only=")) || "").slice(7);

// The season constants are read from config.js rather than restated here, so the
// test cannot drift from the site it is testing.
const CONFIG_SRC = fs.readFileSync(path.join(APP_ROOT, "js", "config.js"), "utf8");
const constant = name => Number(CONFIG_SRC.match(new RegExp(`${name}:\\s*(\\d{4})`))[1]);
const PLAYED = constant("LAST_PLAYED_SEASON");
const CURRENT = constant("CURRENT_SEASON");
const NEXT_SEASON = CURRENT + 1;          // the offseason screens (v4.42) are about the season after the current one

// ── Static server ───────────────────────────────────────────────────────────
// GitHub Pages is a plain static host, so the test server is one too: no
// rewrites, no SPA fallback. A missing file is a 404 here exactly as it is live.
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml",
  ".ico": "image/x-icon", ".jpg": "image/jpeg", ".webp": "image/webp",
};

function startServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith("/")) rel += "index.html";
    const file = path.join(APP_ROOT, rel);
    if (!file.startsWith(APP_ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end("not found"); return;
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve(server)));
}

// ── Check registry ──────────────────────────────────────────────────────────
const checks = [];
const check = (name, fn) => checks.push({ name, fn });
const results = [];

class Fail extends Error {}
function assert(cond, msg) { if (!cond) throw new Fail(msg); }

// Every page visit records script errors, console errors and failed requests.
// A check fails if any of these fire, even when its own assertions pass — a
// thrown TypeError in a panel nobody looked at is still a broken panel.
//
// External requests (Google Fonts, team logos on a CDN) are excluded: the
// machine running this may be offline, and they are not the site's code.
let BASE = "";
async function openPage(ctx, rel, { width = 1400, height = 900 } = {}) {
  const page = await ctx.newPage();
  await page.setViewportSize({ width, height });
  const problems = [];
  page.on("pageerror", e => problems.push(`pageerror: ${e.message}`));
  page.on("console", m => {
    if (m.type() === "error" && !/Failed to load resource/.test(m.text())) {
      problems.push(`console.error: ${m.text()}`);
    }
  });
  page.on("response", r => {
    if (r.url().startsWith(BASE) && r.status() >= 400) {
      problems.push(`HTTP ${r.status()} ${r.url().replace(BASE, "")}`);
    }
  });
  page.problems = problems;
  await page.goto(BASE + rel, { waitUntil: "domcontentloaded" });
  return page;
}

// Waits until `selector` matches at least `n` elements. The data files are
// large (players_{season}.json is ~8 MB), so the timeout is generous.
async function waitCount(page, selector, n = 1, timeout = 45000) {
  await page.waitForFunction(([s, k]) => document.querySelectorAll(s).length >= k,
    [selector, n], { timeout });
  return page.locator(selector).count();
}

const text = (page, sel) => page.locator(sel).first().innerText();

// Error and empty states are real UI and legitimate in some places, so this
// reports them rather than failing on them; callers assert where one is a bug.
async function errorStates(page, scope = "body") {
  return page.locator(`${scope} .error-state`).allInnerTexts();
}

async function noHorizontalScroll(page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
}

// ════════════════════════════════════════════════════════════════════════════
// The registries and their readers: Research, Methods, the Build Log, How It Works
// (v4.25: the classic pages that held them are redirect stubs; the menu is the only place they live)
// ════════════════════════════════════════════════════════════════════════════

// The findings are read from the registry, so a new one is tested the day it is added.
const FINDING_IDS = [...fs.readFileSync(path.join(APP_ROOT, "js", "findings.js"), "utf8").matchAll(/^\s*page:\s*"((?:research|story)-[a-z-]+)\.html"/gm)]
  .map(m => m[1].replace(/^(research|story)-/, "")).filter(Boolean);

for (const id of FINDING_IDS) {
  check(`finding: #/research/${id} renders stats + table + notes, filters work`, async ctx => {
    const page = await openPage(ctx, `menu.html#/research/${id}`);
    await page.waitForSelector("#finding-root .masthead", { state: "attached", timeout: 30000 });      // the reader hides the masthead: it has its own title
    const upcoming = await page.locator(".finding-upcoming").count();
    if (upcoming) {
      assert((await text(page, ".finding-upcoming")).length > 100, "upcoming finding has no plan text");
      return page;
    }
    await page.waitForFunction(() => !document.querySelector("#finding-table .skeleton"), null, { timeout: 60000 });
    const errs = await errorStates(page, "#finding-root");
    assert(!errs.length, errs.join(" | "));
    const rows = await page.locator("#finding-table tbody tr").count();
    assert(rows > 0, "table has no rows");
    assert(await page.locator("#finding-notes .finding-note").count() === 2, "method/limitations notes missing");
    // Exercise each filter: change it to a different option and confirm the table re-renders without an error.
    const selects = page.locator("#finding-filters select");
    for (let i = 0; i < await selects.count(); i++) {
      const opts = await selects.nth(i).locator("option").evaluateAll(os => os.map(o => o.value));
      if (opts.length > 1) await selects.nth(i).selectOption(opts[1]);
    }
    const nums = page.locator("#finding-filters input[type=number]");
    for (let i = 0; i < await nums.count(); i++) {
      await nums.nth(i).fill("1"); await nums.nth(i).dispatchEvent("change");
    }
    await page.locator("#finding-table th[data-col]").first().click();
    // a team or player in the table opens its menu page, not a retired address
    const classic = await page.locator('#finding-root a[href*=".html"]').count();
    assert(classic === 0, `${classic} links in the finding still point at a classic page`);
    return page;
  });
}

check("research: the list holds every registered finding, the storylines and the open questions", async ctx => {
  const page = await openPage(ctx, "menu.html#/research");
  await page.waitForSelector(".m-row--read", { timeout: 30000 });
  const registered = await page.evaluate(() => Object.values(FINDINGS).length);
  const open = await page.evaluate(() => MENU_OPEN_QUESTIONS.length);
  const rows = await page.locator(".m-row--read").count();
  assert(rows === registered + open, `${rows} entries listed, ${registered} findings + ${open} open questions registered`);
  await page.locator('.m-row--read[data-eid="q-nil"]').click();
  await page.waitForSelector(".m-reader .method-title", { timeout: 10000 });
  assert(/NIL/.test(await page.locator(".m-reader .method-title").first().innerText()), "the open question did not show");
  return page;
});

check("methods: every registry entry renders, the list also holds the generated API table, no entry lacks limits", async ctx => {
  const page = await openPage(ctx, "menu.html#/methods");
  await page.waitForSelector(".m-row--read", { timeout: 30000 });
  const bad = await page.evaluate(() => METHODS.filter(m => { const h = document.createElement("div"); h.innerHTML = _entry(m); return h.querySelector(".method-title")?.textContent.trim() !== m.title; }).map(m => m.id));
  assert(!bad.length, `entries that did not render: ${bad}`);
  const n = await page.evaluate(() => METHODS.length);
  assert(await page.locator(".m-row--read").count() === n + 1, "the list is not every METHODS entry plus the API survey");
  const noLimits = await page.evaluate(() => METHODS.filter(m => !m.limits).map(m => m.id));
  assert(!noLimits.length, `METHODS entries with no limits: ${noLimits}`);
  await page.locator('.m-row--read[data-eid="api-availability"]').click();
  await page.waitForSelector(".m-reader table", { timeout: 15000 });
  assert(/endpoints/i.test(await page.locator(".m-reader .method-summary").first().innerText()), "the API survey has no summary");
  return page;
});

check("changes: every entry renders with a 'did not fix' section", async ctx => {
  const page = await openPage(ctx, "menu.html#/changes");
  await page.waitForSelector(".m-row--read", { timeout: 30000 });
  const n = await page.evaluate(() => CHANGES.length);
  assert(await page.locator(".m-row--read").count() === n, "the list is not every CHANGES entry");
  const bad = await page.evaluate(() => CHANGES.filter(c => !_changeEntry(c).includes("method-entry")).map(c => c.id));
  assert(!bad.length, `entries that did not render: ${bad}`);
  const unfixed = await page.evaluate(() => CHANGES.filter(c => !c.unfixed).map(c => c.id));
  assert(!unfixed.length, `entries with no unfixed field: ${unfixed}`);
  return page;
});

check("guide: every GUIDE entry renders, samples draw, live lines fill, no entry lacks limits", async ctx => {
  const page = await openPage(ctx, "menu.html#/guide");
  await page.waitForSelector(".m-row--read", { timeout: 30000 });
  const n = await page.evaluate(() => GUIDE.length);
  assert(await page.locator(".m-row--read").count() === n, "the list is not every GUIDE entry");
  const drawn = await page.evaluate(() => {
    const host = document.createElement("div");
    host.innerHTML = GUIDE.map(_guideEntry).join("");
    return { entries: host.querySelectorAll(".method-entry").length, tiers: host.querySelectorAll(".tier-rows .tier-row").length,
             dashes: [...host.querySelectorAll(".guide-sample")].filter(td => td.textContent.trim() === "—").length };
  });
  assert(drawn.entries === n && drawn.tiers >= 5, `rendered ${drawn.entries}/${n} entries, ${drawn.tiers} tier rows`);
  assert(drawn.dashes === 0, `${drawn.dashes} glossary samples failed to draw`);
  const lives = await page.evaluate(async () => (await Promise.all(GUIDE.filter(e => e.live).map(e => e.live()))).map(s => String(s).trim().length));
  assert(lives.every(l => l > 0), "a live line came back empty");
  const noLimits = await page.evaluate(() => GUIDE.filter(e => !e.limits).map(e => e.id));
  assert(!noLimits.length, `GUIDE entries with no limits: ${noLimits}`);
  return page;
});

check("marks: logos are https, and a logo that fails to load becomes a monogram", async ctx => {
  await ctx.route(/espncdn\.com/, r => r.abort());
  const page = await openPage(ctx, "menu.html#/team-select");
  await waitCount(page, ".m-tile", 50);
  // Tile logos are loading="lazy": one that was never scrolled into view never tried to load, so scroll each into view
  // until every one has failed over.
  await page.waitForFunction(() => {
    const imgs = document.querySelectorAll(".m-tile img.m-tile-mark");
    imgs.forEach(i => i.scrollIntoView({ block: "center" }));
    return imgs.length === 0;
  }, null, { timeout: 30000, polling: 250 });
  const marks = await page.locator(".m-tile .team-mark").count();
  assert(marks >= 100, `only ${marks} monograms after every logo failed`);
  const insecure = await page.locator('img[src^="http://"]').count();
  assert(insecure === 0, `${insecure} plain-http images`);
  const label = (await text(page, ".m-tile .team-mark")).trim();
  assert(label.length >= 1 && label.length <= 4, `monogram label "${label}"`);
  return page;
});

// ════════════════════════════════════════════════════════════════════════════
// The classic site is retired: every old address forwards to the menu
// ════════════════════════════════════════════════════════════════════════════

// [old address, the hash it must land on, the season it must set (if the address names one)]
const STUBS = [
  ["index.html", ""], ["players.html", "#/players"], ["ratings.html", "#/scatter"], ["season2026.html", "#/season"],
  ["league.html", "#/standings"], ["league.html?tab=portal&season=2024", "#/portal", 2024],
  ["info.html", "#/guide"], ["info.html#projections", "#/guide/projections"], ["methods.html#ol", "#/methods/ol"], ["changes.html", "#/changes"],
  ["research.html", "#/research"],
  ...FINDING_IDS.map(id => [`${/^(hidden-gems|team-movement)$/.test(id) ? "story" : "research"}-${id}.html`, `#/research/${id}`]),
  ["players.html?player=57596&season=2024", "#/player/57596", 2024],
  ["teams.html?team=Ohio%20State&season=2023", "#/team/77", 2023],
  ["teams.html?team=Ohio%20State", "#/team/77"],
  ["teams.html#boise-state", "#/team/13"],
  ["teams.html?team=Nowhere%20State", "#/team-select"],
  ["teams.html", "#/hub"],
];

check("retired: every old page address forwards to its menu screen, carrying the season, the player, the team and the anchor", async ctx => {
  const bad = [];
  for (const [from, hash, season] of STUBS) {
    const fresh = await browser.newContext();
    try {
      const page = await fresh.newPage();
      await page.goto(BASE + from, { waitUntil: "domcontentloaded" });
      // v4.35: the address becomes the app the screen opens in (season.html, dynasty.html…); the front door stays menu.html.
      await page.waitForFunction(h => /\/(menu|dynasty|season|whatif|recruiting)\.html$/.test(location.pathname) && location.hash === h && location.search === "", hash, { timeout: 15000 })
        .catch(() => bad.push(`${from} → ${page.url().replace(BASE, "")}, wanted ${hash}`));
      if (season) {
        await page.waitForSelector("#m-season-label", { timeout: 15000 });
        const label = await page.locator("#m-season-label").innerText();
        if (!label.startsWith(String(season))) bad.push(`${from}: season shows "${label}", wanted ${season}`);
      }
    } finally { await fresh.close(); }
  }
  assert(!bad.length, bad.join("\n      "));
  return null;
});

check("retired: every old page is a stub, the classic scripts are gone, and the menu loads only files that exist", async ctx => {
  const bad = [];
  for (const f of fs.readdirSync(APP_ROOT).filter(f => f.endsWith(".html") && f !== "menu.html")) {
    const src = fs.readFileSync(path.join(APP_ROOT, f), "utf8");
    if (src.length > 1800 || /<script src=/.test(src) || /stylesheet/.test(src)) bad.push(`${f} is not a stub`);
  }
  for (const f of ["shell", "home", "teamsPage", "playerSearch", "ratingsDisplay", "season2026", "leaguePage"]) {
    if (fs.existsSync(path.join(APP_ROOT, "js", `${f}.js`))) bad.push(`js/${f}.js is still there`);
  }
  const menu = fs.readFileSync(path.join(APP_ROOT, "menu.html"), "utf8");
  for (const m of menu.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+)(?:\?v=([^"]*))?"/g)) {
    if (m[2] !== CONFIG_SRC.match(/VERSION:\s*"([^"]+)"/)[1]) bad.push(`menu.html loads ${m[1]} as ?v=${m[2]}, not the release`);
    if (!fs.existsSync(path.join(APP_ROOT, m[1]))) bad.push(`menu.html loads ${m[1]}, which does not exist`);
  }
  assert(!bad.length, bad.join("\n      "));
  return null;
});


// ════════════════════════════════════════════════════════════════════════════
// Runner
// ════════════════════════════════════════════════════════════════════════════

const server = await startServer();
BASE = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ channel: "chrome", headless: !HEADED });

// ═══════════════════════════════════════════════════════════════
// The Dynasty menu (menu.html): its own app, mouse first, keyboard and gamepad
// ═══════════════════════════════════════════════════════════════

// Team 68 (Nevada), as "My Team", so a screen opens without the team-select step.
const MENU_TEAM_ID = "68";
async function openMenu(ctx, hash = "#/hub", opts = {}) {
  await ctx.addInitScript(id => { try { localStorage.setItem("cfb-menu-team", id); } catch (e) {} }, MENU_TEAM_ID);
  return openPage(ctx, `menu.html${hash}`, opts);
}

check("menu: a team-select tile opens that team's page", async ctx => {
  const page = await openPage(ctx, "menu.html#/team-select");
  await waitCount(page, ".m-tile", 20);
  await page.locator(".m-tile").first().click();
  await page.waitForFunction(() => /^#\/team\/\d+$/.test(location.hash), null, { timeout: 20000 });
  await waitCount(page, "[data-follow]", 1);
  assert(await page.locator(".m-teamcard h2").count() === 1, "the team page shows no team card");
  return page;
});

check("menu: the keyboard opens a focused row with Enter, and Escape walks back", async ctx => {
  // v4.39: the team page no longer carries a list of its pages (the page row does), so the walk starts on the roster.
  const page = await openMenu(ctx, "#/hub");
  await waitCount(page, "[data-follow]", 1);
  await page.evaluate(() => { location.hash = "#/roster"; });
  await waitCount(page, ".m-row", 10);
  // v4.45: a screen opens with nothing highlighted; the panel beside the list is still filled from its first row.
  assert(await page.locator(".m-row.is-selected").count() === 0, "the roster opened with a row already highlighted");
  // v4.43: Enter opens what has the keyboard focus (the browser's own rule), and a row that Tab reaches is the highlighted one.
  await page.locator("button.m-row").nth(2).focus();
  assert(await page.locator("button.m-row").nth(2).evaluate(e => e.classList.contains("is-selected")), "a row with the focus is not the highlighted one");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => location.hash.startsWith("#/player"), null, { timeout: 30000 });
  await waitCount(page, ".trio-tile", 3);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => location.hash.includes("/roster"), null, { timeout: 15000 });
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => location.hash.startsWith("#/hub"), null, { timeout: 15000 });
  return page;
});

check("menu: the roster shows one calculated rating; the card shows 2025, projection and to-date as three tiles", async ctx => {
  const page = await openMenu(ctx, "#/roster");
  await waitCount(page, ".m-row", 10);
  const head = (await page.locator(".m-rowhead").first().innerText()).toUpperCase();
  assert(head.includes("RATING") && !head.includes("PROJ") && !head.includes("LIVE"), `roster header: ${head}`);
  await page.locator(".m-row").first().click();
  await page.waitForSelector(".trio-strip", { timeout: 30000 });
  assert(await page.locator(".trio-tile").count() === 3, "expected three rating tiles on the card");
  return page;
});

check("menu: a connected game controller does nothing, hovering a row never takes the focus, no screen carries controller groups, and Esc still goes back (hub phase 6)", async ctx => {
  // v4.43: the controller layer is gone. A pad left plugged in with its stick leaning up (the drift that pulled the focus out of
  // the Players search box on the owner's machine) must change nothing.
  await ctx.addInitScript(() => {
    const pad = { id: "Drifting pad", index: 0, connected: true, mapping: "standard", axes: [0, -0.9, 0, 0],
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 13, value: i === 13 ? 1 : 0 })) };
    navigator.getGamepads = () => [pad];
  });
  const page = await openMenuIn(ctx, "#/players", PLAYED);
  await waitCount(page, "button.m-row--player", 100);
  await page.locator("#m-pq").click();
  await page.keyboard.type("curry");
  await page.waitForTimeout(800);
  assert(await page.evaluate(() => document.activeElement?.id) === "m-pq", "the focus left the search box with a controller connected");
  // Hovering a row highlights it for the panel but leaves the focus in the box.
  await page.locator("button.m-row--player").nth(1).hover();
  assert(await page.evaluate(() => document.activeElement?.id) === "m-pq", "hovering a row took the focus out of the search box");
  assert(await page.locator("button.m-row--player").nth(1).evaluate(e => e.classList.contains("is-selected")), "the hovered row is not highlighted");
  // Rankings: hovering a row shows that team in the preview, and the frame's buttons never take the highlight.
  await page.evaluate(() => menuRouter.open("season", "#/rankings"));
  await waitCount(page, "button.m-row--rank", 20);
  const row = page.locator("button.m-row--rank").nth(4);
  await row.hover();
  const team = await row.getAttribute("data-team");
  await page.waitForFunction(id => document.querySelector("button.m-row--rank.is-selected")?.dataset.team === id, team, { timeout: 5000 });
  await page.locator("#m-more").hover();
  assert(await page.evaluate(id => document.querySelector(".is-selected")?.dataset.team === id, team), "a frame button took the highlight from the row");
  // No screen carries controller groups or prompt labels.
  for (const hash of ["#/apps", "#/rankings", "#/team/13", "#/roster", "#/portal", "#/whatif/start"]) {
    await page.evaluate(h => { location.hash = h; }, hash);
    await page.waitForTimeout(700);
    assert(await page.locator("[data-nav-group], .m-bumper, .m-prompt").count() === 0, `${hash} still has controller markup`);
  }
  // Esc closes All pages, then goes back.
  await page.locator("#m-more").click();
  await page.waitForSelector(".m-overlay");
  await page.keyboard.press("Escape");
  assert(await page.locator(".m-overlay").count() === 0, "Esc did not close All pages");
  assert(!page.problems.length, page.problems[0]);
  return page;
});

check("menu: every screen renders rows with no page errors and no sideways scroll", async ctx => {
  const rowsOf = { "#/home": ".m-hp .m-row", "#/team/52": "#m-top .m-row--pl", "#/player/105817/81": ".trio-tile", "#/player/105817/81/stats": ".m-stattable tr", "#/player/105817/81/career": ".m-career-table tr", "#/roster": ".m-row","#/depth": ".m-drow", "#/schedule": ".m-row", "#/standings": ".m-row",
    "#/rankings": ".m-row--rank", "#/recruiting": ".m-row--class", "#/recruiting/prospects": ".m-row--prospect",
    "#/portal": ".m-row--portal", "#/scatter": ".m-row--mini", "#/team/52/ratings": ".m-bar" };
  let last = null;
  for (const [hash, sel] of Object.entries(rowsOf)) {
    for (const [width, height] of [[1280, 800], [375, 740]]) {
      const page = await openMenu(ctx, hash, { width, height });
      await waitCount(page, sel, 3);
      assert(await noHorizontalScroll(page), `${hash} scrolls sideways at ${width}px`);
      assert(!(await errorStates(page, "#m-stage")).length, `${hash} shows an error state`);
      assert(!page.problems.length, `${hash}: ${page.problems[0]}`);
      await page.close();
    }
  }
  return last;
});

check("menu: recruiting class ranks run 1..n and the board counts match the file", async ctx => {
  const page = await openMenu(ctx, "#/recruiting");
  await waitCount(page, ".m-row--class", 10);
  const ranks = await page.locator(".m-row--class .m-rank").allInnerTexts();
  assert(ranks.slice(0, 10).every((r, i) => Number(r) === i + 1), `ranks not dense: ${ranks.slice(0, 10)}`);
  const file = await page.evaluate(async y => (await (await fetch(`data/recruiting_${y}.json`)).json()), CURRENT);
  const ranked = file.teams.filter(t => t.class_rank != null).sort((a, b) => a.class_rank - b.class_rank);
  const first = await page.locator(".m-row--class .m-pname").first().innerText();
  assert(first.trim() === ranked[0].team, `top class ${first} != file ${ranked[0].team}`);
  return page;
});


check("menu: the Light button switches dark and light, and remembers it", async ctx => {
  // v4.62: with nothing saved, the first visit follows the device; a light device opens light, a dark one dark
  await ctx.addInitScript(id => { try { localStorage.setItem("cfb-menu-team", id); } catch (e) {} }, MENU_TEAM_ID);
  const lightPage = await ctx.newPage();
  await lightPage.emulateMedia({ colorScheme: "light" });
  await lightPage.goto(`${BASE}menu.html#/hub`);
  await waitCount(lightPage, "[data-follow]", 1);
  assert((await lightPage.locator("#menu-root").getAttribute("data-mode")) === "light", "a light device did not open light");
  assert(await lightPage.evaluate(() => localStorage.getItem("cfb-menu-mode")) === null, "the device's choice was saved as the reader's");
  await lightPage.close();
  const page = await ctx.newPage();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(`${BASE}menu.html#/hub`);
  await waitCount(page, "[data-follow]", 1);
  assert((await page.locator("#menu-root").getAttribute("data-mode")) === "dark", "a dark device did not open dark");
  await page.locator("#m-mode").click();
  await page.waitForFunction(() => document.getElementById("menu-root").dataset.mode === "light", null, { timeout: 5000 });
  assert(/dark/i.test(await page.locator("#m-mode").innerText()), "the button does not offer dark mode back");
  await page.reload();
  await waitCount(page, "[data-follow]", 1);
  assert((await page.locator("#menu-root").getAttribute("data-mode")) === "light", "the mode was not remembered");
  return page;
});

check("menu: a rostered player with no ratings row still opens a card, with a stated reason", async ctx => {
  // Jeremy Naborne-Owens (LB, no game on record, no projection) is on Nevada's (team 68) 2026 roster but has no row in
  // players_2026.json. (Until v4.19 this was Brandon Amaniampong, 2 games; one- and two-game players are rated now.)
  const page = await openMenu(ctx, "#/player/1129736/68");
  await page.waitForSelector(".m-rhead--card", { timeout: 30000 });
  assert(!(await page.locator(".m-error").count()), "the card shows an error");
  const empty = await page.locator(".m-stats .m-empty").innerText();
  assert(empty.length > 20 && !empty.includes("${"), `no reason for the missing stats: "${empty}"`);
  assert(await page.locator(".m-career").count() === 1, "no career strip");
  return page;
});


check("menu: the landing page reaches every app in one click, and the team you follow gets one link into each", async ctx => {
  const page = await openPage(ctx, "menu.html");
  await waitCount(page, ".m-appcard", 4);
  assert(await page.locator(".m-tile").count() === 0, "a first visit was sent to team select");
  const names = (await page.locator(".m-appcard .m-appname").allInnerTexts()).map(t => t.trim().toUpperCase()).join("|");
  assert(names === "DYNASTY|SEASON|WHAT IF|RECRUITING", `the apps are ${names}`);
  // v4.39: the app bar names the five places; the landing has no page row of its own (its pages ARE the apps).
  const bar = (await page.locator(".m-appsnav .m-appbtn").allInnerTexts()).map(t => t.trim().toUpperCase()).join("|");
  assert(bar === "DYNASTY|SEASON|WHAT IF|RECRUITING|LIBRARY", `the app bar is ${bar}`);
  assert(await page.locator(".m-appbtn.is-here").count() === 0 && await page.locator(".m-nav .m-navbtn").count() === 0, "the landing marks an app or draws a page row");
  // v4.40 (phase 2's test): every app is one click away, by its card's own button, each opening that app's start.
  const heads = await page.locator(".m-appcard .m-apphead").evaluateAll(els => els.map(e => `${e.dataset.app} ${e.dataset.to}`));
  assert(heads.join("|") === "dynasty #/team|season #/home|whatif #/whatif/start|recruiting #/portal", `the cards open ${heads.join(", ")}`);
  assert(await page.locator('.m-lead-cta [data-to="#/start"]').count() === 1, "no Start Here button in the hero");
  assert(await page.locator(".m-lead-top .m-row").count() === 5, "the hero has no top five");
  assert(await page.locator(".m-libline [data-to]").count() === 4, "the library line is not the four reader pages");
  assert(await page.locator(".m-mine").count() === 0, "a first visit shows a followed team");
  await page.waitForFunction(n => new RegExp(`in the ${n} portal`).test(document.querySelector('[data-now="recruiting"]')?.textContent || ""), NEXT_SEASON, { timeout: 15000 });
  for (const [w, cols] of [[1400, 4], [1000, 2]]) {
    await page.setViewportSize({ width: w, height: 900 });
    const n = await page.evaluate(() => getComputedStyle(document.querySelector(".m-apps")).gridTemplateColumns.split(" ").length);
    assert(n === cols, `${n} app columns at ${w}px, wanted ${cols}`);
  }
  await page.setViewportSize({ width: 1400, height: 900 });
  const phone = await openPage(ctx, "menu.html", { width: 375, height: 740 });
  await waitCount(phone, ".m-appcard", 4);
  assert(await noHorizontalScroll(phone), "the landing scrolls sideways on a phone");
  // v4.45: the next season's portal is Recruiting's Portal one season step forward.
  await page.locator(`.m-appcard .m-applist [data-app="recruiting"][data-to="#/portal"][data-season="${NEXT_SEASON}"]`).click();
  await page.waitForFunction(n => location.pathname.endsWith("recruiting.html") && location.hash === "#/portal" && document.querySelector("#m-season-label")?.textContent.startsWith(String(n)), NEXT_SEASON, { timeout: 15000 });
  await waitCount(page, "button.m-row--pool", 3);
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => location.pathname.endsWith("menu.html") && document.querySelectorAll(".m-appcard").length === 4, null, { timeout: 15000 });
  // Following a team adds its strip. v4.45: three boxes (it was five, with Dynasty twice), each naming the app it opens.
  await page.evaluate(() => { localStorage.setItem("cfb-menu-team", "68"); localStorage.setItem("cfb-menu-season", "2026"); location.reload(); });
  await waitCount(page, ".m-mine .m-go", 3);
  const go = await page.locator(".m-mine .m-go").evaluateAll(els => els.map(e => e.dataset.app));
  assert(go.join("|") === "dynasty|season|recruiting", `the followed team's links open ${go.join(", ")}`);
  const named = await page.locator(".m-mine .m-go .m-go-app").allInnerTexts();
  assert(named.map(t => t.trim().toUpperCase()).join("|") === "DYNASTY|SEASON|RECRUITING", `a link does not name its app: ${named}`);
  // The Recruiting box is the next class, in the next season, and its counts fill in from the offseason file.
  assert(await page.locator(`.m-mine .m-go--recruiting[data-season="${NEXT_SEASON}"]`).count() === 1, "the class box does not open the next season");
  await page.waitForFunction(() => /\d+ commits · \d+ left/.test(document.querySelector(".m-mine .m-go--recruiting small")?.textContent || ""), null, { timeout: 15000 });
  assert(/NEVADA/i.test(await page.locator(".m-lead-cta .m-btn--primary").innerText()), "the hero does not open the followed team");
  await page.evaluate(() => localStorage.removeItem("cfb-menu-team"));
  return page;
});

check("menu: every team logo on a screen is a link, every link that leaves an app names the app it opens (hub phase 3), and a screen has at most one (v4.45)", async ctx => {
  const page = await openMenu(ctx, "#/home");
  await waitCount(page, ".m-hp", 5);
  const routes = [["season", "#/home"], ["season", "#/rankings"], ["season", "#/standings"], ["season", "#/conferences"], ["season", "#/playoff/12"],
    ["season", "#/season"], ["season", "#/compare"], ["dynasty", "#/team/13/roster"], ["dynasty", "#/team/13"], ["dynasty", "#/team/13/schedule"],
    ["dynasty", "#/team/13/recruiting"], ["dynasty", "#/team/13/transfers"], ["dynasty", "#/team/13/history"], ["recruiting", "#/recruiting"],
    ["recruiting", "#/portal"], ["whatif", "#/whatif/start"]];
  const bad = [];
  for (const [app, hash] of routes) {
    await page.evaluate(([a, h]) => menuRouter.open(a, h), [app, hash]);
    await page.waitForFunction(h => location.hash === h && !document.querySelector("#m-stage .m-loading"), hash, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const root = document.getElementById("menu-root");
      // A logo outside a link: a team named on the screen that cannot be opened from it. A logo inside any button is an action on
      // that team (What If's pickers choose it); the team card's head and the schedule's band are the screen's own team, as the banner is.
      const marks = [...document.querySelectorAll("#m-stage img.m-row-mark, #m-stage img.m-bmark, #m-stage img.m-preview-mark")]
        .filter(m => !m.closest("button, a, [data-to], [data-team]") && !m.closest(".m-teamcard .m-preview-head, .m-sband"))
        .map(m => `${m.alt || "?"} in ${m.parentElement?.className || m.parentElement?.tagName}`);
      // A link to another app with no dot and name on it (the app bar is the list of apps, so it is the one exception).
      const away = [...document.querySelectorAll("#m-stage [data-app], #m-nav [data-app], #m-subnav [data-app]")]
        .filter(e => e.dataset.app !== root.dataset.app && !e.querySelector(".m-appdot")).map(e => `${e.innerText.trim().slice(0, 30)} → ${e.dataset.app}`);
      // v4.45: at most one box into another app on a screen (they were up to three, in the row at the top).
      const boxes = [...document.querySelectorAll("#m-stage .m-go[data-app]")].filter(e => e.dataset.app !== root.dataset.app).length;
      return { marks, away, boxes };
    });
    if (r.boxes > 1) bad.push(`${hash}: ${r.boxes} links into other apps`);
    if (r.marks.length) bad.push(`${hash}: ${r.marks.length} team logo(s) not a link (${r.marks.slice(0, 3).join(", ")})`);
    if (r.away.length) bad.push(`${hash}: a link leaves for another app without naming it (${r.away.slice(0, 3).join("; ")})`);
  }
  assert(!bad.length, bad.join(" | "));
  // The rankings link on a team's page selects that team in the list, below the top 25 if it is lower.
  await page.evaluate(() => menuRouter.open("dynasty", "#/team/13"));
  await waitCount(page, ".m-teamhub > .m-linkrow .m-go--season", 1);
  await page.locator(".m-teamhub > .m-linkrow .m-go--season").click();
  await page.waitForFunction(() => location.pathname.endsWith("season.html") && document.querySelector("button.m-row--rank.is-selected"), null, { timeout: 20000 });
  assert(await page.evaluate(() => document.querySelector("button.m-row--rank.is-selected").dataset.team) === "13", "the rankings did not select the team the link named");
  assert(!page.problems.length, page.problems[0]);
  return page;
});

check("menu: v4.47 light screens: the landing, This Week, Standings and a roster never fetch the whole files they used to", async ctx => {
  // Each was cut down to a small file written beside the whole one (PIPELINE_INVARIANTS.md); a screen asking for the whole one again
  // is the regression this guards. The files are the ones that made up most of each screen's download before v4.46 and v4.47.
  const heavy = /\/data\/(trajectory|recruiting_roi|team_performance|team_history|offseason_\d+|players_\d+|power_games_\d+)\.json/;
  for (const [hash, ready] of [["#/apps", "[data-now=\"recruiting\"] b"], ["#/home", "#m-stories .m-story"], ["#/standings", ".m-row--stand"], ["#/team/68/roster", "button.m-row--roster"]]) {
    const asked = [];
    const page = await openMenuIn(ctx, hash, CURRENT);
    page.on("request", r => { if (heavy.test(r.url())) asked.push(r.url().split("/data/")[1]); });
    await page.reload();
    await waitCount(page, ready, 1);
    await page.waitForTimeout(1500);
    // This Week's year-over-year story reads every season's team record: team_history is allowed there and only there.
    const bad = asked.filter(f => !(hash === "#/home" && f === "team_history.json"));
    assert(!bad.length, `${hash} fetched ${bad.join(", ")}`);
  }
  return null;
});

check("menu: v4.61 Rankings and Players read the slim weekly file, and Rankings one team's power games", async ctx => {
  const heavy = /\/data\/(weekly_teams_\d+|power_games_\d+)\.json/;
  for (const [hash, ready] of [["#/rankings", "button.m-row--rank"], ["#/players", "button.m-row"]]) {
    const asked = [], slim = [];
    const page = await openMenuIn(ctx, hash, CURRENT);
    page.on("request", r => { const u = r.url(); if (heavy.test(u)) asked.push(u.split("/data/")[1]); if (/weekly_ranks_\d+\.json|power_games\/\d+\/\d+\.json/.test(u)) slim.push(u.split("/data/")[1]); });
    await page.reload();
    await waitCount(page, ready, 5);
    await page.waitForTimeout(1200);
    assert(!asked.length, `${hash} fetched ${asked.join(", ")}`);
    assert(slim.some(f => f.startsWith("weekly_ranks_")), `${hash} did not read weekly_ranks: ${slim.join(", ")}`);
    if (hash === "#/rankings") {
      assert(slim.some(f => f.startsWith("power_games/")), "Rankings' side panel did not read one team's power games");
      assert(await page.locator("table.m-ptable tbody tr").count() > 0, "Rankings' side panel drew no games");
    }
  }
  return null;
});

check("menu: v4.51 the Board: offseason only, add and remove keep the scroll, the list survives a reload, a shared link does not overwrite it", async ctx => {
  const page = await openMenuIn(ctx, "#/board/68", NEXT_SEASON);
  await waitCount(page, "#m-board-rows .m-row--board", 20);
  const tabs = (await page.locator(".m-nav .m-navbtn").allInnerTexts()).map(t => t.toUpperCase());
  assert(tabs.includes("BOARD"), `the offseason's pages are ${tabs}`);
  assert((await page.locator("#m-season-label").innerText()).startsWith(`${NEXT_SEASON}`), "the Board is not in the offseason season");
  // Add two from far down the list: the list stays where it was, and the side and the count follow.
  const stage = page.locator(".m-stage");
  await stage.evaluate(el => { el.scrollTop = 900; });
  // Buttons already on screen, clicked in the page: Playwright's own click scrolls its target into view first.
  const keys = await page.evaluate(() => [...document.querySelectorAll("#m-board-rows .m-board-add")]
    .filter(b => { const r = b.getBoundingClientRect(); return r.top > 250 && r.bottom < innerHeight - 20; }).slice(0, 2).map(b => b.dataset.board));
  assert(keys.length === 2, "no two Add buttons on screen after scrolling");
  for (const k of keys) await page.evaluate(key => document.querySelector(`#m-board-rows [data-board="${key}"]`).click(), k);
  assert(Math.abs(await stage.evaluate(el => el.scrollTop) - 900) < 40, "adding a player moved the list");
  assert((await page.locator("#m-board-n").innerText()).trim() === "2", "the count is not 2");
  assert(await page.locator("#m-board-side .m-target").count() === 2, "the target list does not have the two players");
  assert(page.url().endsWith(`/68/${keys.join("~")}`), `the address does not carry the list: ${page.url()}`);
  const listed = await page.evaluate(() => [...[...document.querySelectorAll(".m-board-needs tbody tr")].find(tr => tr.querySelector("th")?.textContent === "LIST").querySelectorAll("td")].reduce((n, td) => n + (Number(td.textContent) || 0), 0));
  assert(listed === 2, `the by-position LIST column adds to ${listed}`);
  await page.reload();
  await waitCount(page, "#m-board-side .m-target", 2);
  // A link carrying another list shows it, says so, and leaves the kept list alone until asked.
  await page.evaluate(k => { location.hash = `#/board/68/${k}`; }, keys[0]);
  await page.waitForSelector("#m-board-note", { timeout: 10000 });
  assert((await page.evaluate(() => JSON.parse(localStorage.getItem("cfb-board"))["68"].length)) === 2, "a shared link overwrote the kept list");
  await page.locator("[data-board-mine]").click();
  assert(await page.locator("#m-board-side .m-target").count() === 2, "Back to mine did not restore the list");
  // No arrow and no "uncommitted" for a player still in the portal (owner, 2026-12-30).
  assert(!(await page.locator("#m-board-rows").innerText()).match(/uncommitted/i), "the Board says uncommitted");
  // The Board is not a page in a played season.
  const p2 = await openMenuIn(ctx, "#/portal", CURRENT);
  await waitCount(p2, "button.m-row--portal", 5);
  const t2 = (await p2.locator(".m-nav .m-navbtn").allInnerTexts()).map(t => t.toUpperCase());
  assert(!t2.includes("BOARD"), `the Board is listed in ${CURRENT}: ${t2}`);
  return page;
});

check("menu: v4.51 a breadcrumb that only repeats the underlined app and page is hidden; one naming something else is kept", async ctx => {
  for (const hash of ["#/rankings", "#/team/68/roster", "#/portal"]) {
    const page = await openMenuIn(ctx, hash, CURRENT);
    await page.waitForTimeout(1500);
    assert(await page.locator("#m-crumb").isHidden(), `${hash} still shows its breadcrumb`);
  }
  const page = await openMenuIn(ctx, "#/home", CURRENT);
  const ok = await page.evaluate(() => menuCrumbRepeats("SEASON › THIS WEEK", "x", ["THIS WEEK"]) && !menuCrumbRepeats("DYNASTY › PLAYER", "Jo Smith", ["OVERVIEW"]));
  assert(ok, "menuCrumbRepeats does not keep a step no bar shows");
  return page;
});

check("menu: v4.64 What If and Research code load only when opened, the shared data starts in the head, and a Players week reads one week", async ctx => {
  const seen = [];
  const page = await ctx.newPage();
  page.on("request", r => { const m = r.url().match(/\/(js\/[A-Za-z]+\.js|data\/[^?]+\.json)/); if (m) seen.push(m[1]); });
  await page.addInitScript(y => { localStorage.setItem("cfb-menu-season", y); }, String(CURRENT));
  await page.goto(`${BASE}menu.html#/apps`);
  await waitCount(page, "#m-stage .m-appcard, #m-stage section", 1);
  await page.waitForTimeout(800);
  for (const f of ["js/menuWhatIf.js", "js/menuWhatIfPick.js", "js/findings.js", "js/findingPage.js"]) assert(!seen.includes(f), `the front door loaded ${f}`);
  const twice = ["data/teams.json", `data/team_ratings/${CURRENT}.json`, `data/schedules_slim_${CURRENT}.json`].filter(f => seen.filter(x => x === f).length !== 1);
  assert(!twice.length, `fetched other than once: ${twice.join(", ")}`);
  assert(await page.evaluate(() => Object.keys(window.CFB_EARLY || {}).length === 0), "an early request was never used");
  await page.evaluate(() => { location.hash = "#/whatif/start"; });
  await page.waitForFunction(() => /What if that game/i.test(document.querySelector("#m-stage")?.innerText || ""), null, { timeout: 20000 });
  assert(seen.includes("js/menuWhatIf.js") && seen.includes("js/menuWhatIfPick.js"), "What If did not load its code");
  await page.evaluate(() => { location.hash = "#/research"; });
  await page.waitForFunction(() => document.querySelectorAll("#m-stage .m-row--read").length > 0, null, { timeout: 20000 });
  assert(seen.includes("js/findings.js"), "Research did not load findings.js");
  const before = seen.length;
  await page.evaluate(() => { location.hash = "#/players/ALL/w10"; });
  await page.waitForFunction(() => /after week 10/i.test(document.querySelector("#m-pfoot")?.textContent || ""), null, { timeout: 30000 });
  const asked = seen.slice(before);
  assert(asked.includes(`data/weekly_players/${CURRENT}/w10.json`), `the week view fetched ${asked.join(", ")}`);
  assert(!asked.includes(`data/weekly_players_${CURRENT}.json`), "the week view fetched the whole weekly file");
  return page;
});

check("menu: v4.63 a player card reads its own rows, and Players draws from the head file and then the full list", async ctx => {
  const league = /\/data\/(trajectory|trajectory_detail|player_transfers|draft|weekly_players_\d+|live_players_\d+)\.json/;
  const asked = [];
  const page = await openMenuIn(ctx, "#/player/105817/81", CURRENT);
  page.on("request", r => { if (league.test(r.url())) asked.push(r.url().split("/data/")[1]); });
  for (const tab of ["", "/games", "/stats", "/career"]) {
    await page.evaluate(h => { location.hash = h; }, `#/player/105817/81${tab}`);
    await page.waitForTimeout(900);
  }
  await page.reload();
  await page.waitForTimeout(1500);
  assert(!asked.length, `the card fetched ${[...new Set(asked)].join(", ")}`);
  assert(await page.locator("#m-stage .m-card, #m-stage section").count() > 0, "the card drew nothing");
  // Players: the head file draws the first view; the full list replaces it in place, and the first 200 do not change.
  const p2 = await openMenuIn(ctx, "#/players", CURRENT);
  const files = [];
  p2.on("request", r => { const m = r.url().match(/\/data\/(players_slim(?:_head)?_\d+)\.json/); if (m) files.push(m[1]); });
  await p2.evaluate(() => { location.hash = "#/apps"; });
  await p2.reload();
  await p2.evaluate(() => { location.hash = "#/players"; });
  await p2.waitForFunction(() => /of [\d,]+$/.test(document.querySelector("#m-pcount")?.textContent || ""), null, { timeout: 30000 });
  assert(files[0] === `players_slim_head_${CURRENT}`, `Players fetched ${files.join(", ")} (the head file should come first)`);
  assert(files.includes(`players_slim_${CURRENT}`), "Players never loaded the full list");
  const ids = await p2.locator("#m-prows button.m-row--player").evaluateAll(b => b.map(x => x.dataset.pid));
  assert(ids.length === 200, `Players shows ${ids.length} rows`);
  assert(await p2.locator("#m-prows img").count() > 0, "Players lost its photos");
  return null;
});

check("menu: v4.48-v4.49 a team page and its roster read their own files: no whole schedule, photo map, live player list or weekly file", async ctx => {
  const heavy = /\/data\/(schedules_\d+|headshots|live_players_\d+|weekly_teams_\d+)\.json/;
  for (const [hash, ready] of [["#/team/68", "#m-weekly .m-tl"], ["#/team/68/roster", "button.m-row--roster"], ["#/home", "#m-stories .m-story"]]) {
    const asked = [];
    const page = await openMenuIn(ctx, hash, CURRENT);
    page.on("request", r => { if (heavy.test(r.url())) asked.push(r.url().split("/data/")[1]); });
    await page.reload();
    await waitCount(page, ready, 1);
    await page.waitForTimeout(1500);
    // This Week's top players come from the live head (v4.48); its lists elsewhere still draw photos from the whole map.
    const bad = asked.filter(f => !(hash === "#/home" && f === "headshots.json"));
    assert(!bad.length, `${hash} fetched ${bad.join(", ")}`);
    if (hash === "#/team/68/roster") {
      const imgs = await page.locator("button.m-row--roster img").count();
      assert(imgs > 0, "the roster lost its photos");
    }
  }
  return null;
});

check("menu: v4.46 deep data: the stepper stops at its ends, Polls, a game's line, the draft file's player links, the map and Portal Results each match their file", async ctx => {
  // The stepper does not wrap: Rankings at the current season has no offseason view, so ▶ is an end, dimmed, and pressing it stays put.
  const page = await openMenuIn(ctx, "#/rankings", CURRENT);
  await waitCount(page, "button.m-row--rank", 10);
  const next = page.locator('.m-step[data-step="-1"]');
  assert(await next.getAttribute("aria-disabled") === "true", "▶ is not marked as the end on Rankings at the current season");
  await next.click({ force: true });       // aria-disabled: Playwright would wait for it to enable; the point is that pressing it does nothing
  await page.waitForTimeout(400);
  assert((await page.locator("#m-season-label").innerText()).startsWith(String(CURRENT)), "▶ at the end moved the season");
  // This Week steps forward to the offseason front page.
  await page.evaluate(() => { location.hash = "#/home"; });
  await waitCount(page, ".m-hp", 2);
  await page.locator('.m-step[data-step="-1"]').click();
  await page.waitForFunction(n => document.querySelector("#m-season-label")?.textContent.startsWith(String(n)), NEXT_SEASON, { timeout: 15000 });
  await waitCount(page, ".m-hp", 3);
  // Polls: the 2025 AP final is the file's.
  const P = await openMenuIn(ctx, "#/rankings/polls/ap", PLAYED);
  await waitCount(P, "button.m-row--poll", 20);
  const X = await dataFile(P, `team_extras/${PLAYED}.json`);
  assert(X.polls["AP Top 25"], "no AP poll in the file");
  // A game page shows its line when the file has one.
  const gid = Object.keys(X.games).find(g => X.games[g].line && X.games[g].line[0] != null);
  const sched = await dataFile(P, `schedules_${PLAYED}.json`);
  const team = Object.keys(sched).find(t => sched[t].some(g => String(g.game_id) === gid));
  await P.evaluate(([t, g]) => menuRouter.open("dynasty", `#/game/${g}/${t}`), [team, gid]);
  await P.waitForFunction(() => /Line|Pick/.test(document.querySelector(".m-gameextras")?.textContent || ""), null, { timeout: 15000 });
  // The draft line on a drafted player's card.
  const draft = await dataFile(P, "draft.json");
  assert(Object.keys(draft.players).length > 3000, "draft.json links too few picks to players");
  // The map: shaded states equal the file's states on the grid; a state fills the panel.
  const M = await openMenuIn(ctx, "#/map", PLAYED);
  await waitCount(M, "button.m-state.has", 30);
  const maps = await dataFile(M, `maps/${PLAYED}.json`);
  assert(await M.locator("#m-statedetail .m-row").count() >= 1, "the state panel is empty");
  assert((await M.locator("button.m-state.has").count()) <= Object.keys(maps.states).length, "more shaded states than the file has");
  // Portal Results: the first row is the file's best result for the class.
  const R = await openMenuIn(ctx, "#/portal-results", PLAYED);
  await waitCount(R, "button.m-row--presult", 50);
  const O = await dataFile(R, "portal_outcomes.json");
  const best = O.years[String(PLAYED)].scored[0];
  assert((await R.locator("button.m-row--presult .m-pname").first().innerText()).startsWith(best[1]), "Portal Results does not start with the class's best result");
  await R.evaluate(() => { location.hash = "#/portal-results/lost/ALL"; });
  await R.waitForFunction(n => document.querySelectorAll("button.m-row--presult").length === n, Math.min(100, O.years[String(PLAYED)].lost.length), { timeout: 15000 });
  return null;
});

check("menu: the next offseason is a season step: the portal, the class, a team's overview and roster, each matching the offseason file (v4.45)", async ctx => {
  const page = await openMenu(ctx, "#/portal27");
  // An old address of the offseason portal lands on Recruiting's Portal in the next season.
  await page.waitForFunction(() => location.hash === "#/portal", null, { timeout: 15000 });
  await waitCount(page, "button.m-row--pool", 50);
  const O = await dataFile(page, `offseason_${NEXT_SEASON}.json`);
  assert(/recruiting\.html$/.test(new URL(page.url()).pathname), "the portal is not in Recruiting");
  assert((await page.locator("#m-season-label").innerText()).startsWith(`${NEXT_SEASON}`), "the season stepper does not show the next season");
  const rows = (await page.locator(".m-nav .m-navbtn").allInnerTexts()).map(t => t.toUpperCase()).join("|");
  assert(rows === "PORTAL|BOARD|CLASSES|PROSPECTS", `Recruiting's pages are ${rows}`);
  assert(await page.locator("button.m-row--pool").count() === Math.min(300, O.pool.length), "the portal list is not the file's entries (first 300)");
  assert((await page.locator("#m-ocount").innerText()).includes(O.pool.length.toLocaleString()), "the count does not match the file");
  // Best rating first, and a missing rating is a dash, never a zero.
  const top = [...O.pool].filter(x => x.rating_2026 != null).sort((a, b) => b.rating_2026 - a.rating_2026)[0];
  assert((await page.locator("button.m-row--pool .m-pname").first().innerText()).startsWith(top.name), "the list does not start with the best-rated entrant");
  // v4.50-v4.51: the Earlier column is his last five seasons in the file, each a badge under its year.
  const sorted = [...O.pool].sort((a, b) => (b.rating_2026 ?? -1) - (a.rating_2026 ?? -1) || String(b.portal_date).localeCompare(String(a.portal_date)));
  const at = sorted.slice(0, 300).findIndex(x => (x.career || []).some(r => r[1] != null));
  assert(at >= 0, "no listed entrant has an earlier rated season");
  const want = sorted[at].career.slice(-5).map(r => `’${String(r[0]).slice(2)} ${r[1] == null ? (r[4] === "withheld" ? "NR" : "—") : Math.round(r[1])}`).join(" ");
  const got = (await page.locator("button.m-row--pool .m-pool-career").nth(at).innerText()).replace(/\s+/g, " ").trim();
  assert(got === want, `the Earlier column shows "${got}", the file says "${want}"`);
  await page.locator("#m-oq").fill(top.name);
  await page.waitForFunction(n => document.querySelectorAll("button.m-row--pool").length >= 1 && [...document.querySelectorAll("button.m-row--pool .m-pname")].every(e => e.textContent.includes(n)), top.name, { timeout: 5000 });
  await page.locator("#m-oq").fill("");
  await page.waitForTimeout(400);            // the search box keeps its text across filters: let the cleared search land first
  const committed = O.pool.filter(x => x.to_team_id != null || x.to_school).length;
  await page.evaluate(() => { location.hash = "#/portal/ALL/committed"; });
  await page.waitForFunction(n => document.querySelectorAll("button.m-row--pool").length === n || (n === 0 && document.querySelector("#m-orows .m-empty")), Math.min(300, committed), { timeout: 15000 });
  // Classes in the next season: rankings 1..n by the file, and a row opens that team in the next season.
  await page.evaluate(() => { location.hash = "#/recruiting"; });
  await waitCount(page, "button.m-row--class", 25);
  const ranks = await page.locator("button.m-row--class .m-rank").allInnerTexts();
  assert(ranks.slice(0, 5).join(",") === "1,2,3,4,5", `class ranks start ${ranks.slice(0, 5)}`);
  const first = O.class.teams.find(c => c.class_rank === 1);
  const firstRow = page.locator("button.m-row--class").first();
  assert(await firstRow.getAttribute("data-to") === `#/team/${first.team_id}` && await firstRow.getAttribute("data-season") === String(NEXT_SEASON), "the #1 class does not open its team in the next season");
  // A team in the next season: its Overview is the outlook, with the file's counts; its page row is Overview and Roster only.
  await page.evaluate(() => menuRouter.open("dynasty", "#/team/13"));
  await waitCount(page, ".m-outlook .m-hp", 3);
  const tm = O.teams["13"];
  const facts = await page.locator(".m-outlook-facts").innerText();
  assert(facts.includes(String(tm.roster_2026)) && facts.includes(String(tm.class_commits)), `the outlook facts do not match the file: ${facts}`);
  const left = O.pool.filter(x => x.from_team_id === 13);
  assert(await page.locator(".m-outlook .m-hp").first().locator(".m-row").count() === left.length, "Left for the portal is not every entrant from the team");
  const teamRow = (await page.locator(".m-nav .m-navbtn").allInnerTexts()).map(t => t.toUpperCase());
  assert(teamRow.includes("OVERVIEW") && teamRow.includes("ROSTER") && !teamRow.includes("SCHEDULE") && !teamRow.some(t => /OUTLOOK/.test(t)), `the team's row in the offseason is ${teamRow}`);
  // Its roster: everyone on the current roster who is not in the portal.
  await page.evaluate(() => { location.hash = "#/team/13/roster"; });
  await waitCount(page, "button.m-row--r27", 10);
  const roster = await dataFile(page, `rosters/${CURRENT}/13.json`);
  const linked = new Set(left.filter(x => x.player_id).map(x => String(x.player_id)));
  const back = await page.locator("button.m-row--r27").count();
  // v4.59: the depth chart's rules, so fifth-years and older are counted apart, not as back.
  const old = roster.filter(p => p.class_year >= 5 && !linked.has(String(p.player_id))).length;
  assert(back <= roster.length - linked.size - old && back >= roster.length - left.length - old, `${back} back of ${roster.length} with ${left.length} in the portal and ${old} past a fifth year`);
  const rosterNames = await page.locator("button.m-row--r27 .m-pname").allInnerTexts();
  assert(!rosterNames.map(n => n.replace(/\s+(draft or transfer candidate|may not be back)$/, "").trim()).some(n => roster.some(p => p.class_year >= 5 && n === p.name) && !roster.some(p => p.class_year < 5 && n === p.name)), "a fifth-year+ is listed as back on the 2027 Roster");
  assert(/past a fifth year/i.test(await page.locator(".m-outlook-facts").innerText()), "the Roster does not count players past a fifth year");
  // v4.56: its depth chart: no portal entrant and nobody past a fifth year on it, fourth-years flagged, the incoming class added.
  await page.evaluate(() => { location.hash = "#/team/13/depth"; });
  await waitCount(page, ".m-group .m-drow", 5);
  const off = await page.locator(".m-group .m-drow .m-dname").allInnerTexts();
  assert(off.length > 0 && off.every(n => n.trim() && !/^[A-Z]{1,3}\n/.test(n)), "the depth chart's names did not read");
  const leftNames = new Set(left.map(x => x.name));
  const oldNames = new Set(roster.filter(p => p.class_year >= 5).map(p => p.name));
  assert(!off.some(n => leftNames.has(n.trim()) || oldNames.has(n.trim())), "a portal entrant or a fifth-year+ is on the 2027 depth chart");
  const cls = O.class.teams.find(c => c.team_id === 13);
  const recruitsOff = await page.locator(".m-group .m-drow small", { hasText: "freshman" }).count();
  assert(!cls || recruitsOff > 0, "no incoming recruit on the 2027 offense");
  assert(await page.locator(".m-depth-flag").count() > 0 === roster.some(p => p.class_year === 4 && !leftNames.has(p.name)), "fourth-years are not flagged");
  // v4.58: a draft-eligible offensive player above 85 is a draft or transfer candidate.
  const offGroups = new Set(["QB", "RB", "WR", "TE"]);
  const cands = roster.filter(p => p.class_year >= 3 && p.class_year <= 4 && (p.live_rating ?? -1) > 85 && offGroups.has(p.position_group) && !leftNames.has(p.name)).map(p => p.name);
  const shown = await page.locator(".m-drow", { has: page.locator(".m-depth-flag", { hasText: "draft or transfer candidate" }) }).locator(".m-dname").allInnerTexts();
  assert(cands.every(n => shown.some(s => s.trim() === n)) && shown.length === cands.length, `candidates ${cands.join(", ")} shown as ${shown.join(", ")}`);
  // A screen with no offseason view (Rankings) shows the current season; the old outlook address lands on the Overview.
  await page.evaluate(() => menuRouter.open("season", "#/rankings"));
  await waitCount(page, "button.m-row--rank", 10);
  assert((await page.locator("#m-season-label").innerText()).startsWith(`${CURRENT}`), "Rankings did not fall back to the current season");
  await page.evaluate(() => menuRouter.open("dynasty", "#/team/13/outlook"));
  await page.waitForFunction(() => location.hash === "#/team/13" && document.querySelectorAll(".m-outlook .m-hp").length === 3, null, { timeout: 15000 });
  await page.evaluate(() => localStorage.setItem("cfb-menu-season", "2026"));
  assert(!page.problems.length, page.problems[0]);
  return page;
});

check("menu: v4.57 Conferences: no Independents ranked, every member on the Teams strip, every season in By year", async ctx => {
  const page = await openPage(ctx, "season.html#/conferences");
  await waitCount(page, "button.m-row--conf", 8);
  const cs = await dataFile(page, `conference_strength_${CURRENT}.json`);
  const names = await page.locator("button.m-row--conf .m-pname").allInnerTexts();
  assert(!names.some(n => /Independent/.test(n)), "an Independents row is ranked");
  assert(names.length === cs.current.conferences.length, `${names.length} rows for ${cs.current.conferences.length} conferences`);
  await page.evaluate(() => { location.hash = "#/conferences/teams"; });
  await waitCount(page, ".m-cspread-row[aria-label]", 8);
  const dots = await page.locator(".m-cdot").count();
  const expect = await page.evaluate(async () => {
    const d = await menuTeams(MENU.season);
    return d.teams.filter(t => t.conference && t.conference !== "FBS Independents" && menuTeamRank(t, d) != null).length;
  });
  assert(dots === expect, `${dots} dots for ${expect} ranked conference members`);
  await page.evaluate(() => { location.hash = "#/conferences/years"; });
  await waitCount(page, ".m-cyears tbody tr", 8);
  const h = await dataFile(page, "conference_history.json");
  assert(h.seasons.length === (await page.locator(".m-cyears thead th").count()) - 1, "the grid does not show every season");
  assert(h.seasons[0] === 2008 && h.seasons[h.seasons.length - 1] === CURRENT, `history runs ${h.seasons[0]}-${h.seasons[h.seasons.length - 1]}`);
  await page.locator(".m-cyears tbody tr").nth(2).locator("button").click();
  await page.waitForFunction(() => /#\/conferences\/years\/./.test(location.hash) && document.querySelector(".m-cyears tr.is-sel"), null, { timeout: 10000 });
  assert(await page.locator(".m-cchart .m-cline--sel").count() >= 1, "no line for the selected conference");
  assert(!page.problems.length, page.problems[0]);
  return page;
});

check("menu: Start Here is drawn from the guide: four steps, the links between apps, the rating scale and the controls", async ctx => {
  const page = await openPage(ctx, "menu.html#/start");
  await waitCount(page, ".m-startstep", 4);
  const steps = await page.locator(".m-startstep .m-btn").evaluateAll(els => els.map(e => e.dataset.app));
  assert(steps.join("|") === "dynasty|season|whatif|recruiting", `the steps open ${steps.join(", ")}`);
  const wanted = await page.evaluate(() => {
    const g = id => GUIDE.find(e => e.id === id);
    return { connects: g("the-apps").connects.length, marks: g("marks").glossary.filter(x => x.brief).length, controls: g("getting-around").controls.length };
  });
  assert(await page.locator(".m-connects li").count() === wanted.connects, "Start Here does not list every connection in GUIDE the-apps");
  assert(await page.locator(".m-mark").count() === wanted.marks + wanted.controls, "Start Here does not show the brief marks and every control");
  assert(await page.locator(".m-start .tier-row").count() >= 5, "no rating scale");
  assert(!(await page.locator(".m-mark-sample").allInnerTexts()).some(t => t.trim() === "—"), "a mark's sample failed to draw");
  assert(/LIBRARY/i.test(await page.locator(".m-appbtn.is-here").innerText()), "Start Here is not marked as the library");
  assert(/START HERE/i.test(await page.locator(".m-nav .m-navbtn.is-here").innerText()), "Start Here is not the current library page");
  // Every GUIDE entry still renders in How It Works (phase 2's second test), the new one included.
  const ids = await page.evaluate(() => GUIDE.map(e => e.id));
  for (const id of ids) {
    await page.evaluate(h => { location.hash = h; }, `#/guide/${id}`);
    await page.waitForFunction(i => document.querySelector(`#m-reader article#${CSS.escape(i)}`), id, { timeout: 15000 }).catch(() => { throw new Fail(`GUIDE ${id} did not render`); });
  }
  await page.evaluate(() => { location.hash = "#/guide/the-apps"; });
  await page.waitForFunction(() => document.querySelectorAll("#m-reader article#the-apps .data-table").length >= 2, null, { timeout: 15000 })
    .catch(() => { throw new Fail("the-apps renders without its apps and links tables"); });
  assert(!page.problems.length, page.problems[0]);
  return page;
});

check("menu: Season's This Week shows the week with no team chosen, and every row on it is a link", async ctx => {
  const page = await openPage(ctx, "menu.html#/home");
  await waitCount(page, ".m-hp", 5);
  assert(await page.locator(".m-tile").count() === 0, "a first visit was sent to team select");
  assert(/season\.html$/.test(new URL(page.url()).pathname), `This Week is not in Season: ${page.url()}`);
  const sections = await page.locator(".m-nav .m-navbtn").allInnerTexts();
  assert(sections.join("|").toUpperCase() === "THIS WEEK|RANKINGS|STANDINGS|CONFERENCES|PLAYOFF|THE SEASON|COMPARE|PLAYERS", `Season's bar is ${sections}`);
  assert(/SEASON/i.test(await page.locator(".m-appbtn.is-here").innerText()), "the app bar does not mark Season");
  assert(await page.locator(".m-mystrip").count() === 1, "no strip offering to follow a team");
  const rows = page.locator(".m-hp .m-row");
  const n = await rows.count();
  assert(n >= 20, `the home panels list only ${n} rows`);
  const unlinked = await rows.evaluateAll(els => els.filter(e => !e.dataset.to).length);
  assert(unlinked === 0, `${unlinked} home rows have no destination`);
  // A team row opens its page, a player row opens his card, a game opens a team.
  await page.locator('.m-hp [data-list="hp-teams"]').first().click();
  await page.waitForFunction(() => /^#\/team\/\d+$/.test(location.hash), null, { timeout: 20000 });
  await waitCount(page, "[data-follow]", 1);
  await page.keyboard.press("Escape");
  await waitCount(page, ".m-hp", 5);
  await page.locator('.m-hp [data-list="hp-players"]').first().click();
  await page.waitForFunction(() => location.hash.startsWith("#/player/"), null, { timeout: 20000 });
  await page.waitForSelector(".m-rhead--card", { timeout: 30000 });
  await page.keyboard.press("Escape");
  await waitCount(page, ".m-hp", 5);
  await page.locator('.m-hp [data-list="hp-games"]').first().click();
  await page.waitForFunction(() => /^#\/team\/\d+$/.test(location.hash), null, { timeout: 20000 });
  assert(!page.problems.length, page.problems[0]);
  return page;
});

check("menu: any team has a page, reachable from a ranking, a standing, a schedule and the bracket; following is on that page", async ctx => {
  const page = await openPage(ctx, "menu.html#/rankings");
  await waitCount(page, ".m-row--rank", 5);
  await page.locator(".m-row--rank").nth(2).click();
  await page.waitForFunction(() => /^#\/team\/\d+$/.test(location.hash), null, { timeout: 20000 });
  await waitCount(page, "[data-follow]", 1);
  const id = (await page.evaluate(() => location.hash)).split("/")[2];
  for (const [sub, sel] of [["roster", ".m-row--roster"], ["depth", ".m-drow"], ["schedule", ".m-row--sched"]]) {
    await page.evaluate(h => { location.hash = h; }, `#/team/${id}/${sub}`);
    await waitCount(page, sel, 3);
  }
  assert(await page.locator(".m-tile").count() === 0, "a team's screen asked for My Team");
  await page.evaluate(h => { location.hash = h; }, `#/team/${id}`);
  await waitCount(page, "[data-follow]", 1);
  assert(/follow this team/i.test(await page.locator("[data-follow]").innerText()), "no follow button for a team that is not followed");
  await page.locator("[data-follow]").click();
  await page.waitForFunction(() => /following/i.test(document.querySelector("[data-follow]")?.innerText || ""), null, { timeout: 10000 });
  assert(Number(await page.evaluate(() => localStorage.getItem("cfb-menu-team"))) === Number(id), "following did not save My Team");
  await page.evaluate(() => { location.hash = "#/home"; });
  await waitCount(page, ".m-hp", 5);
  assert(/roster/i.test(await page.locator(".m-mystrip").innerText()), "the followed team has no strip on the home page");
  const st = await openPage(ctx, "menu.html#/standings");
  await waitCount(st, ".m-row--stand", 3).catch(() => { throw new Fail("standings rows never appeared"); });
  assert(await st.locator("button.m-row--stand").first().getAttribute("data-to") !== null, "a standings row has no destination");
  const po = await openPage(ctx, "menu.html#/playoff/12");
  await waitCount(po, "button.m-bslot", 8).catch(() => { throw new Fail("bracket boxes never appeared"); });
  assert(await po.locator("button.m-bslot").first().getAttribute("data-to") !== null, "a bracket box has no destination");
  const sc = await openPage(ctx, `menu.html#/team/${id}/schedule`);
  await waitCount(sc, ".m-row--sched", 8).catch(() => { throw new Fail("schedule rows never appeared"); });
  assert(await sc.locator(".m-row--sched[data-to]").count() >= 5, "schedule rows do not open the opponent");
  return page;
});

check("menu: a team's own screens keep to the team in the route, not My Team", async ctx => {
  const page = await openMenu(ctx, "#/team/52/roster");        // LSU, while Nevada is followed
  await waitCount(page, ".m-row--roster", 20);
  assert(/LSU/i.test(await page.locator("#m-title").innerText()), "the roster is not LSU's");
  const pid = await page.locator("button.m-row--roster").first().getAttribute("data-to");
  assert(pid.startsWith("#/player/") && pid.endsWith("/52"), `a roster row opens ${pid}`);
  assert(await page.locator('.m-tab[data-tab="QB"]').count() === 1, "no position tabs");
  await page.locator('.m-tab[data-tab="QB"]').click();
  await page.waitForFunction(() => location.hash === "#/team/52/roster/QB", null, { timeout: 10000 });
  return page;
});

check("menu: the quick menu offers the team being looked at, and Back at an app's start does nothing (v4.45)", async ctx => {
  const page = await openMenu(ctx, "#/team/52");
  await waitCount(page, "[data-follow]", 1);
  await page.locator("#m-more").click();
  await page.waitForSelector(".m-overlay", { timeout: 5000 });
  assert(await page.locator('.m-overlay [data-go="#/team/52/roster"]').count() === 1, "the quick menu does not offer LSU's roster");
  assert(/THIS TEAM/.test(await page.locator(".m-ovl-h").first().innerText()), "the team column is not marked as the team being viewed");
  await page.keyboard.press("Escape");
  const home = await openMenu(ctx, "#/home");
  await waitCount(home, ".m-hp", 5);
  await home.keyboard.press("Escape");
  await home.waitForTimeout(500);
  assert(await home.locator(".m-overlay").count() === 0 && (await home.evaluate(() => location.hash)) === "#/home", "Back at the start of an app opened a window or moved");
  await home.locator("#m-more").click();
  await home.waitForSelector(".m-overlay .m-item", { timeout: 5000 });
  assert(await home.locator(".m-overlay [data-go]").count() >= 10, "the quick menu lists too few screens");
  assert(await home.locator('.m-overlay [data-go="#/home"]').count() === 1, "the quick menu has no Home entry");
  await home.keyboard.press("Escape");
  await home.waitForFunction(() => !document.querySelector(".m-overlay"), null, { timeout: 5000 });
  await home.locator("#m-more").click();
  await home.waitForSelector(".m-overlay", { timeout: 5000 });
  await home.locator('.m-overlay [data-go="#/playoff"]').click();
  await home.waitForFunction(() => location.hash.startsWith("#/playoff"), null, { timeout: 10000 });
  assert(!(await home.locator(".m-overlay").count()), "the quick menu stayed open after a choice");
  return null;
});

check("menu: the player card has Overview, Games, Stats and Career sections in the console frame, with team and position links", async ctx => {
  const page = await openMenu(ctx, "#/player/1129716/68");
  await page.waitForSelector(".m-rhead--card", { timeout: 30000 });
  const tabs = await page.locator(".m-tab").allInnerTexts();
  assert(tabs.map(t => t.trim().toUpperCase()).join() === "OVERVIEW,GAMES,STATS,CAREER", `tabs: ${tabs}`);
  assert(await page.locator(".m-rhead--card .m-chip[data-to^='#/team/']").count() === 1, "no link from the card to the team");
  await page.locator('.m-tab[data-tab="stats"]').click();
  await page.waitForFunction(() => /STATS/i.test(document.querySelector(".m-tab.is-active")?.innerText || ""), null, { timeout: 10000 });
  await page.locator('.m-tab[data-tab="career"]').click();
  await page.waitForFunction(() => /CAREER/i.test(document.querySelector(".m-tab.is-active")?.innerText || ""), null, { timeout: 10000 });
  assert(await page.locator(".m-rhead--card").count() === 1, "the header strip is gone from the career section");
  return null;
});

check("menu: with a mouse there is no prompt bar, no key labels and no arrow or WASD movement; mode, menu and season are buttons", async ctx => {
  const page = await openMenu(ctx, "#/home");
  await waitCount(page, ".m-hp .m-row", 5);
  // v4.39: the button-prompt bar, its CFB badge and the ticker are gone; what they offered is in the app bar and the header.
  assert(await page.locator(".m-prompts, .m-prompt, .m-ticker, .m-glyph, .m-backdrop").count() === 0, "the prompt bar, ticker or backdrop is still drawn");
  assert(await page.locator(".m-bumper").count() === 0, "tab-strip controller markers are still drawn");
  for (const sel of ["#m-mode", "#m-more", '.m-step[data-step="1"]']) assert(await page.locator(`${sel}:visible`).count() === 1, `no ${sel} button`);
  const before = await page.evaluate(() => document.querySelector(".m-row.is-selected")?.dataset.to);
  for (const k of ["ArrowDown", "ArrowDown", "s", "d"]) await page.keyboard.press(k);
  await page.waitForTimeout(300);
  assert((await page.evaluate(() => document.querySelector(".m-row.is-selected")?.dataset.to)) === before, "an arrow or WASD key moved the selection");
  const seasonBefore = await page.evaluate(() => document.querySelector("#m-season-label")?.innerText || "");
  await page.locator('.m-step[data-step="1"]').click();
  // v4.38: the live season's label no longer says IN PROGRESS, so wait for the label to change instead.
  await page.waitForFunction(b => (document.querySelector("#m-season-label")?.innerText || "") !== b, seasonBefore, { timeout: 15000 });
  return null;
});

check("menu: a section bar is on every screen and highlights where you are; a schedule game opens its matchup screen in Dynasty (v4.45)", async ctx => {
  const page = await openMenu(ctx, "#/rankings");
  await waitCount(page, ".m-row--rank", 5);
  assert(/SEASON/i.test(await page.locator(".m-appbtn.is-here").innerText()), "the app bar does not mark Season");
  assert(/RANKINGS/i.test(await page.locator(".m-navbtn.is-here").innerText()), "the bar does not mark Rankings");
  await page.locator('.m-navbtn[data-to="#/standings"]').click();
  await page.waitForFunction(() => location.hash.startsWith("#/standings"), null, { timeout: 10000 });
  await page.evaluate(() => { location.hash = "#/schedule"; });
  await waitCount(page, "button.m-row--sched", 5);
  assert(await page.locator(".m-sband .m-sbox").count() === 3, "the schedule has no OVR / OFF / DEF band");
  await page.locator("button.m-row--sched").first().click();
  await page.waitForFunction(() => location.hash.startsWith("#/game/"), null, { timeout: 10000 });
  await waitCount(page, ".m-gm-row", 8);
  assert(await page.locator(".m-gm-team").count() === 2, "a matchup shows two teams");
  // v4.45: one team page. A team's schedule opened from Season is Dynasty's, so its game opens there too, with the team's Schedule
  // marked in the page row and no "Open in Dynasty".
  assert(/DYNASTY/i.test(await page.locator(".m-appbtn.is-here").innerText()) && /dynasty\.html$/.test(new URL(page.url()).pathname), "a team's game is not in Dynasty");
  assert(/SCHEDULE/i.test(await page.locator(".m-navbtn.is-here").innerText()), "a game does not mark its team's Schedule");
  assert(await page.locator('[data-app="dynasty"].m-subbtn, [data-handoff]').count() === 0, "a game still offers a hand-off into Dynasty");
  assert(await page.locator('.m-linkrow [data-app="whatif"]').count() === 1, "a played game has no way into What If");
  return null;
});

check("menu: the menu bar sits in the same place on a team page as on any other screen", async ctx => {
  // v4.27.1: the team banner used to push the bar 92px right on every team page
  const page = await openMenu(ctx, "#/rankings");
  await waitCount(page, ".m-nav .m-navbtn", 5);
  const a = await page.locator(".m-nav .m-navbtn").first().boundingBox();
  await page.evaluate(() => { location.hash = "#/team/68/schedule"; });
  await waitCount(page, "button.m-row--sched", 5);
  const b = await page.locator(".m-nav .m-navbtn").first().boundingBox();
  assert(Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5, `the menu bar moved from (${a.x}, ${a.y}) to (${b.x}, ${b.y}) on a team page`);
  return page;
});

check("menu: a team's schedule shows where each opponent is ranked now", async ctx => {
  const page = await openMenu(ctx, "#/team/68/schedule");
  await waitCount(page, "button.m-row--sched", 5);
  assert(/RANK NOW/i.test(await page.locator(".m-rowhead.m-row--sched").innerText()), "the schedule has no RANK NOW column");
  const cells = (await page.locator("button.m-row--sched > :nth-child(3)").allInnerTexts()).map(c => c.trim());
  assert(cells.filter(c => /^#\d+$/.test(c)).length >= 5, `too few opponent ranks: ${cells.slice(0, 6).join(", ")}`);
  return page;
});

check("menu: each app's bar lists its own pages, a shared screen keeps the bar it was opened from, and the page you are on is marked", async ctx => {
  const page = await openMenu(ctx, "#/home");
  await waitCount(page, ".m-nav .m-navbtn", 8);
  const here = async () => ({ app: await page.evaluate(() => document.getElementById("menu-root").dataset.app),
    place: await page.evaluate(() => document.getElementById("menu-root").dataset.place),
    file: new URL(page.url()).pathname.split("/").pop(),
    top: (await page.locator(".m-navbtn.is-here").allInnerTexts()).join(","),
    pages: (await page.locator(".m-subnav:not([hidden]) .m-subbtn").allInnerTexts()).join("|"),
    page: (await page.locator(".m-subbtn.is-here").allInnerTexts()).join(",") });
  const go = async (hash, ready) => { await page.evaluate(h => { location.hash = h; }, hash); await waitCount(page, ready, 1); await page.waitForTimeout(150); };
  const TEAM = "OVERVIEW|ROSTER|DEPTH CHART|RATINGS|SCHEDULE|RECRUITING|TRANSFERS|HISTORY";
  const cases = [
    // [route, ready selector, app, place marked in the app bar, file, marked on the page row, second bar, marked on the second bar]
    ["#/home", ".m-hp", "season", "season", "season.html", "THIS WEEK", "", ""],
    ["#/standings", ".m-row--stand", "season", "season", "season.html", "STANDINGS", "", ""],
    ["#/scatter", ".m-scatter", "season", "season", "season.html", "PLAYERS", "LEADERS|TALENT VS PRODUCTION|WHERE THEY'RE FROM", "TALENT VS PRODUCTION"],
    // v4.45: one team page. A team's screen opened from Season is Dynasty's, with no second copy and no "Open in Dynasty".
    ["#/team/70/depth", ".m-drow", "dynasty", "dynasty", "dynasty.html", "DEPTH CHART", "", ""],
    ["#/recruiting/prospects", ".m-row--prospect", "recruiting", "recruiting", "recruiting.html", "PROSPECTS", "", ""],
    ["#/portal", ".m-row--portal", "recruiting", "recruiting", "recruiting.html", "PORTAL", "", ""],
    // A reader page stays in the app it was opened from, and the app bar marks Library.
    ["#/methods", ".m-readlist", "recruiting", "library", "recruiting.html", "", "START HERE|HOW IT WORKS|METHODS|RESEARCH|BUILD LOG", "METHODS"],
    ["#/team-select", ".m-tile", "dynasty", "dynasty", "dynasty.html", "ALL TEAMS", "", ""],
    // v4.39: Dynasty on a team is one row: All Teams, the team's pages, then My Team.
    ["#/team/68/roster", ".m-row", "dynasty", "dynasty", "dynasty.html", "ROSTER", "", ""],
    ["#/team/68/ratings", ".m-bar", "dynasty", "dynasty", "dynasty.html", "RATINGS", "", ""],
  ];
  for (const [hash, ready, app, place, file, top, pages, cur] of cases) {
    await go(hash, ready);
    const h = await here();
    assert(h.app === app && h.place === place && h.file === file && h.top.toUpperCase() === top && h.pages.toUpperCase() === pages && h.page.toUpperCase() === cur,
      `${hash}: ${JSON.stringify(h)}; wanted ${app} ${place} ${file} / ${top} / ${pages} / ${cur}`);
  }
  // Dynasty's row on a team: All Teams first, the team's pages, and My Team when that is another team.
  await go("#/team/70", "[data-follow]");
  const top = (await page.locator(".m-nav .m-navbtn").allInnerTexts()).map(t => t.toUpperCase());
  assert(top[0] === "ALL TEAMS" && top.slice(1, 9).join("|") === TEAM && top[9] === "MY TEAM", `Dynasty's row on another team: ${top}`);
  return page;
});

check("menu: the app switcher opens any app at its own address without reloading, and Back returns to the app you came from", async ctx => {
  const page = await openMenu(ctx, "#/rankings");
  await waitCount(page, ".m-row--rank", 5);
  await page.evaluate(() => { window.__sameDocument = true; });
  await page.locator("#m-more").click();
  await page.waitForSelector(".m-overlay", { timeout: 5000 });
  const heads = (await page.locator(".m-overlay .m-ovl-h").allInnerTexts()).map(t => t.toUpperCase()).join("|");
  assert(/DYNASTY/.test(heads) && /SEASON/.test(heads) && /WHAT IF/.test(heads) && /RECRUITING/.test(heads) && /LIBRARY/.test(heads), `the switcher's columns: ${heads}`);
  await page.locator('.m-overlay [data-go="#/team/68/roster"][data-app="dynasty"]').click();
  await page.waitForFunction(() => location.pathname.endsWith("dynasty.html") && location.hash === "#/team/68/roster", null, { timeout: 10000 });
  await waitCount(page, ".m-row", 5);
  assert(await page.evaluate(() => window.__sameDocument === true), "switching app reloaded the page");
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => location.pathname.endsWith("season.html") && location.hash === "#/rankings", null, { timeout: 10000 });
  await waitCount(page, ".m-row--rank", 5);
  assert(/SEASON/i.test(await page.locator(".m-appbtn.is-here").innerText()), "Back did not bring Season's bar back");
  await page.locator('.m-appbtn[data-app="recruiting"]').click();
  await page.waitForFunction(() => location.pathname.endsWith("recruiting.html"), null, { timeout: 10000 });
  assert(await page.evaluate(() => window.__sameDocument === true), "the app bar reloaded the page");
  for (const [file, hash, ready] of [["dynasty.html", "#/team/68/schedule", "button.m-row--sched"], ["season.html", "#/standings", ".m-row--stand"], ["recruiting.html", "#/portal", ".m-row--portal"]]) {
    const p = await openMenu(ctx, "");
    await p.goto(BASE + file + hash, { waitUntil: "domcontentloaded" });
    await waitCount(p, ready, 3);
    assert(new URL(p.url()).pathname.endsWith(file) && new URL(p.url()).search === "" && new URL(p.url()).hash === hash, `${file}${hash} landed on ${p.url()}`);
  }
  return page;
});

check("menu: on a touch phone every navigation control is at least 44px, nothing scrolls the page sideways, and the page bar keeps the current page in view", async ctx => {
  const tctx = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
  try {
    await tctx.addInitScript(id => { try { localStorage.setItem("cfb-menu-team", id); } catch (e) {} }, MENU_TEAM_ID);
    const page = await tctx.newPage();
    await page.goto(BASE + "menu.html#/team/52/history", { waitUntil: "domcontentloaded" });
    await waitCount(page, ".m-nav .m-navbtn", 9);
    const small = await page.evaluate(() => [...document.querySelectorAll(".m-navbtn, .m-subbtn, .m-step, .m-tab, .m-appbtn, .m-iconbtn")]
      .map(e => ({ t: e.textContent.trim(), h: e.getBoundingClientRect().height })).filter(x => x.h < 43.5));
    assert(!small.length, `controls under 44px: ${small.map(x => `${x.t} ${x.h.toFixed(0)}`).join(", ")}`);
    assert(await noHorizontalScroll(page), "the page scrolls sideways on a phone");
    const view = await page.evaluate(() => { const s = document.querySelector(".m-nav"), b = s.querySelector(".is-here").getBoundingClientRect(), r = s.getBoundingClientRect();
      return b.left >= r.left - 1 && b.right <= r.right + 1; });
    assert(view, "the current page (History, the ninth) is scrolled out of view in the page row");
    // v4.39: on a phone the five places are a bar along the bottom, inside the screen.
    const bar = await page.evaluate(() => { const b = document.querySelector(".m-appsnav").getBoundingClientRect(); return { top: b.top, bottom: b.bottom, h: innerHeight }; });
    assert(bar.bottom <= bar.h + 1 && bar.top >= bar.h - 70, `the app bar is not along the bottom on a phone: ${JSON.stringify(bar)}`);
  } finally { await tctx.close(); }
  return null;
});

check("menu: stepping to an earlier season from a live rankings address does not break Rankings", async ctx => {
  const page = await openMenu(ctx, "#/rankings/live/top/blend/w7");
  await waitCount(page, "button.m-row--rank", 5);
  await page.evaluate(() => { menuRouter.stepSeason(1); });
  await page.waitForFunction(() => /2025/.test(document.querySelector("#m-season-label")?.textContent || ""), null, { timeout: 15000 });
  await waitCount(page, "button.m-row--rank", 20);
  assert(!(await page.locator(".m-error-text").count()), "Rankings failed on a finished season reached from a live address");
  assert(!/by week|to date/i.test(await page.locator(".m-tab.is-active").innerText()), `the active list is ${await page.locator(".m-tab.is-active").innerText()}`);
  // and a season with no weekly file, from the same stale address
  await openMenu(ctx, "#/rankings/live/top/blend/w7");
  const old = await ctx.newPage();
  await old.addInitScript(() => { try { localStorage.setItem("cfb-menu-season", "2018"); } catch (e) {} });
  await old.goto(BASE + "menu.html#/rankings/live/top/blend/w7", { waitUntil: "domcontentloaded" });
  await waitCount(old, "button.m-row--rank", 20);
  assert(!(await old.locator(".m-error-text").count()), "Rankings failed on 2018 from a live address");
  return page;
});

check("menu: the depth chart lists a deep bench, not three or four players a position", async ctx => {
  const page = await openMenu(ctx, "#/depth/Offense");
  await waitCount(page, ".m-drow", 20);
  assert(await page.locator(".m-drow").count() >= 25, "the offensive depth chart is thin");
  return null;
});

check("menu: the defensive depth chart groups CB and S inside DB and lists up to 10 a group", async ctx => {
  const page = await openMenu(ctx, "#/depth/Defense");
  await waitCount(page, ".m-drow", 20);
  for (const g of ["CB", "S"]) {
    assert(await page.locator(`.m-drow[data-list="depth-${g}"]`).count() === 0, `${g} has a group of its own; it belongs inside DB`);
  }
  for (const g of ["DL", "LB", "DB"]) {
    const n = await page.locator(`.m-drow[data-list="depth-${g}"]`).count();
    assert(n >= 5 && n <= 10, `${g} shows ${n} players, wanted 5 to 10`);
  }
  assert(await page.locator(`.m-drow[data-list="depth-DB"] .m-ptag`).count() > 0, "a DB row does not keep its own position tag");
  return null;
});

check("menu: a player rated on two games says so on his card", async ctx => {
  // any player the live file has on two games: a named fixture ages out when he plays a third
  const probe = await openMenu(ctx, "#/home");
  const two = await probe.evaluate(async y => (await (await fetch(`data/live_players_${y}.json`)).json()).players
    .find(p => p.games_played === 2 && p.rating_basis === "production" && !["K", "P"].includes(p.position_group)), CURRENT);
  await probe.close();
  assert(two, "the live file has no player on two games");
  const page = await openMenu(ctx, `#/player/${two.player_id}/${two.team_id}`);
  await waitCount(page, ".m-why li", 1);
  const why = await page.locator(".m-why").first().innerText();
  assert(/2 games/i.test(why) && /the two games/i.test(why), `the card does not state the game count: ${why.slice(0, 200)}`);
  assert(!/provisional/i.test(why), "the low-game line does not call the rating provisional");
  return null;
});

check("menu: every screen's frame offers the season stepper, All pages and light/dark", async ctx => {
  const page = await openMenu(ctx, "#/roster");
  await waitCount(page, ".m-row", 5);
  for (const sel of ["#m-season:not([hidden]) .m-step", "#m-more", "#m-mode"]) assert(await page.locator(sel).count() >= 1, `the frame lacks ${sel}`);
  return page;
});

// ── Cards and rosters under failure ──────────────────────────────────────────
// A data file that fails (500, truncated JSON) must be said on the screen, with a Retry that
// recovers; a file that is absent (404) is a different message and no error; a slow file shows the
// rows when it arrives; and rows or cards with missing fields must render without "undefined",
// "NaN" or "null" text. Injected failures show up as HTTP errors, so these checks return no page
// and assert for script errors themselves.

// Routes a data file as the test dictates. `mode()` is read on every request: "500", "404",
// "bad-json" (truncated), "slow" (3 s), "ok", or a function that rewrites the real file's JSON.
async function faultRoute(ctx, pattern, mode) {
  await ctx.route(pattern, async route => {
    const m = mode();
    if (m === "500") return route.fulfill({ status: 500, body: "server error" });
    if (m === "404") return route.fulfill({ status: 404, body: "not found" });
    if (m === "bad-json") return route.fulfill({ status: 200, contentType: "application/json", body: '{"truncated": [1, 2' });
    if (m === "slow") { await new Promise(r => setTimeout(r, 3000)); return route.continue(); }
    if (typeof m === "function") {
      const res = await route.fetch();
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(m(await res.json())) });
    }
    return route.continue();
  });
}
const quiet = page => page.problems.filter(p => !/^HTTP \d+/.test(p));

check("menu: a roster file that fails to load shows a banner and Retry, and Retry recovers", async ctx => {
  let mode = "500";
  await faultRoute(ctx, /\/data\/rosters\/2026\/68\.json/, () => mode);
  const page = await openMenu(ctx, "#/roster");
  await page.waitForSelector(".m-error--banner", { timeout: 30000 });
  const banner = await page.locator(".m-error--banner").first().innerText();
  assert(banner.includes("rosters/2026/68.json") && /HTTP 500/.test(banner), `banner: ${banner}`);
  const empty = await page.locator(".m-rbody .m-empty").innerText();
  assert(/did not load/i.test(empty), `the empty state does not say the file failed: "${empty}"`);
  assert(await page.locator(".m-row").count() === 0, "rows were drawn from a file that failed");
  mode = "ok";
  await page.locator(".m-retry").first().click();
  await waitCount(page, ".m-row", 10);
  assert(!(await page.locator(".m-error--banner").count()), "the banner stayed after a successful retry");
  assert(!quiet(page).length, quiet(page)[0]);
  return null;
});

check("menu: a truncated career file is named on the card, and Retry brings the stats back", async ctx => {
  const shard = `cards/${String(1129736 % constant("CARD_SHARDS")).padStart(4, "0")}.json`;
  let mode = "bad-json";
  await faultRoute(ctx, `**/data/${shard}`, () => mode);
  const page = await openMenu(ctx, "#/player/1129736/68");
  await page.waitForSelector(".m-rhead--card", { timeout: 30000 });
  const banner = await page.locator(".m-error--banner").first().innerText();
  assert(banner.includes(shard), `banner: ${banner}`);
  const why = await page.locator(".m-stats .m-empty").innerText();
  assert(/did not load/i.test(why), `the card claims no stats exist when the file failed: "${why}"`);
  assert(/did not load/i.test(await page.locator(".m-career").innerText()), "the career section does not say its file failed");
  mode = "ok";
  await page.locator(".m-retry").first().click();
  await page.waitForFunction(() => !document.querySelector(".m-error--banner"), null, { timeout: 60000 });
  assert(!/did not load/i.test(await page.locator(".m-stats .m-empty").innerText()), "the card still blames the file after Retry");
  assert(!quiet(page).length, quiet(page)[0]);
  return null;
});

check("menu: a player's career fills in from his one file, and a failed file leaves the card standing", async ctx => {
  const players = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data", "players_2026.json"), "utf8"));
  const p = players.find(x => x.team_id === 68 && x.rating_prev != null && x.stats_season);
  assert(p, "no 2026 player on team 68 with a 2025 rating and stats to test with");
  const shard = `cards/${String(p.id % constant("CARD_SHARDS")).padStart(4, "0")}.json`;
  let mode = "500";
  await faultRoute(ctx, `**/data/${shard}`, () => mode);
  const page = await openMenu(ctx, `#/player/${p.id}/68/career`);
  await page.waitForSelector(".m-rhead--card", { timeout: 60000 });
  assert(/did not load/i.test(await page.locator(".m-career").innerText()), "the career section does not say its file failed");
  assert(await page.locator(".m-rhead--card .m-rhead-ovr").count() === 1, "the card lost its rating box when the career file failed");
  mode = "ok";
  await page.locator(".m-retry").first().click();
  await page.waitForSelector(".m-career-table", { timeout: 60000 });
  const rows = await page.locator(".m-career-table tbody tr").count();
  assert(rows >= 2, `the career table has ${rows} season(s) for a player with a 2025 rating`);
  assert(await page.locator(".m-career-table tfoot").count() === 1, "no career totals row");
  assert(await page.locator(".m-stattable").count() >= 1, "no full stat table on the card");
  assert(!quiet(page).length, quiet(page)[0]);
  return null;
});

check("menu: a matched player's card shows his ESPN photo in a fixed frame, and a player without one shows his initials", async ctx => {
  const hs = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data", "headshots.json"), "utf8"));
  const roster = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data", "rosters", "2026", "68.json"), "utf8"));
  const withPhoto = roster.find(p => hs.players[String(p.player_id)]);
  const without = roster.find(p => !hs.players[String(p.player_id)]);
  assert(withPhoto && without, "no matched and unmatched Nevada player to test with");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
  await ctx.route(/espncdn\.com/, r => r.fulfill({ status: 200, contentType: "image/png", body: png }));
  const a = await openMenu(ctx, `#/player/${withPhoto.player_id}/68`);
  await a.waitForSelector(".m-photo img", { timeout: 30000 });
  const src = await a.locator(".m-photo img").getAttribute("src");
  // v4.62: the photo comes through ESPN's resizer at the size it is drawn; the path inside is still the mapped one
  const full = new URL(hs.image.replace("{id}", hs.players[String(withPhoto.player_id)]));
  assert(src.startsWith("https://a.espncdn.com/combiner/i?img=" + full.pathname + "&w="), `photo src ${src}`);
  assert(await a.locator(".m-photo .m-photo-initials").count() === 1, "the initials are gone from a card with a photo");
  const box = await a.locator(".m-photo").boundingBox();
  assert(Math.abs(box.width - 118) < 1 && Math.abs(box.height - 144) < 1, `the photo frame is ${box.width}x${box.height}`);
  const b = await openMenu(ctx, `#/player/${without.player_id}/68`);
  await b.waitForSelector(".m-photo", { timeout: 30000 });
  assert(await b.locator(".m-photo img").count() === 0, "a photo for a player the lookup did not match");
  assert(await b.locator(".m-photo-initials").count() === 1, "no initials for an unmatched player");
  return null;
});

check("menu: top players on the home page and a team page carry photos (initials when unmatched), and schools in a transfer path link", async ctx => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
  await ctx.route(/espncdn\.com/, r => r.fulfill({ status: 200, contentType: "image/png", body: png }));
  const page = await openPage(ctx, "menu.html#/home");
  await waitCount(page, '.m-hp [data-list="hp-players"]', 5);
  assert(await page.locator('.m-hp [data-list="hp-players"] .m-avatar').count() >= 5, "home player rows have no avatar frame");
  assert(await page.locator('.m-hp [data-list="hp-players"] .m-avatar img').count() >= 3, "no top player has a photo on the home page");
  const t = await openPage(ctx, "menu.html#/team/52");
  await t.waitForSelector('#m-top .m-avatar', { timeout: 60000 });
  assert(await t.locator('#m-top .m-avatar img').count() >= 3, "a team's top players have no photos");
  return null;
});

check("menu: a photo that fails to load is removed and the initials stay; no photo is requested when headshots are off", async ctx => {
  const hs = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data", "headshots.json"), "utf8"));
  const roster = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data", "rosters", "2026", "68.json"), "utf8"));
  const withPhoto = roster.find(p => hs.players[String(p.player_id)]);
  await ctx.route(/espncdn\.com/, r => r.abort());
  const page = await openMenu(ctx, `#/player/${withPhoto.player_id}/68`);
  await page.waitForSelector(".m-rhead--card", { timeout: 30000 });
  await page.waitForFunction(() => !document.querySelector(".m-photo img"), null, { timeout: 15000 })
    .catch(() => { throw new Fail("a failed photo stayed on the card as a broken image"); });
  assert(await page.locator(".m-photo-initials").isVisible(), "the initials are not showing after the photo failed");
  assert(!quiet(page).length, quiet(page)[0]);
  return null;
});

check("menu: a slow roster file shows its rows when it arrives, with no error", async ctx => {
  await faultRoute(ctx, /\/data\/rosters\/2026\/68\.json/, () => "slow");
  const page = await openMenu(ctx, "#/roster");
  await waitCount(page, ".m-row", 10);
  assert(!(await page.locator(".m-error").count()), "a slow file was reported as an error");
  assert(!quiet(page).length, quiet(page)[0]);
  return null;
});

check("menu: a roster file that does not exist says so, and is not shown as a failure", async ctx => {
  await faultRoute(ctx, /\/data\/rosters\/2026\/68\.json/, () => "404");
  const page = await openMenu(ctx, "#/roster");
  await page.waitForSelector(".m-rbody .m-empty", { timeout: 30000 });
  assert(/no roster is on file/i.test(await page.locator(".m-rbody .m-empty").innerText()), "no 'no roster on file' message");
  assert(!(await page.locator(".m-error--banner").count()), "an absent file was shown as a failed load");
  assert(!quiet(page).length, quiet(page)[0]);
  return null;
});

check("menu: rows and cards with missing fields render with no undefined, NaN or null text", async ctx => {
  const roster = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data", "rosters", "2026", "68.json"), "utf8"));
  const ids = roster.slice(0, 5).map(r => r.player_id);
  await faultRoute(ctx, /\/data\/rosters\/2026\/68\.json/, () => j => {
    const r = j;                       // v4.44: the file is team 68's roster alone
    r[0].name = null; r[1].position_group = null;
    Object.assign(r[2], { height_in: null, weight_lbs: null, hometown_state: null, class_year: null, stars: null });
    Object.assign(r[3], { overall_rating: null, live_rating: null, rating_prev: null });
    for (const k of Object.keys(r[4])) if (k !== "player_id") r[4][k] = null;
    return j;
  });
  const page = await openMenu(ctx, "#/roster");
  await waitCount(page, ".m-row", 10);
  assert(await page.locator(".m-row").count() === roster.length, "the damaged rows changed the number of rows");
  const body = await page.locator(".m-rbody").innerText();
  assert(!/\bundefined\b|\bNaN\b|\bnull\b/.test(body), `roster text has a raw value: ${(body.match(/\bundefined\b|\bNaN\b|\bnull\b/) || [""])[0]}`);
  for (const id of ids) {
    await page.evaluate(i => { location.hash = `#/player/${i}/68`; }, id);
    await page.waitForSelector(".m-rhead--card", { timeout: 30000 });
    const txt = await page.locator("#m-stage").innerText();
    assert(!/\bundefined\b|\bNaN\b|\bnull\b/.test(txt), `card ${id} has a raw value: ${(txt.match(/\bundefined\b|\bNaN\b|\bnull\b/) || [""])[0]}`);
  }
  assert(!quiet(page).length, quiet(page)[0]);
  return null;
});

check("menu: every rostered player's card and every position tab render, across seasons and teams", async ctx => {
  const page = await openMenu(ctx, "#/home");
  await waitCount(page, ".m-hp", 5);
  const SEASONS = [2026, 2025, 2021, 2016, 2008], TEAMS = [68, 13, 52];
  const totals = { cards: 0, rosters: 0, bad: [] };
  for (const season of SEASONS) {
    // The smallest roster of the season stands in for a small program (v4.44: read from the per-team files on disk).
    const dir = path.join(APP_ROOT, "data", "rosters", String(season));
    const smallest = fs.existsSync(dir) ? fs.readdirSync(dir).map(f => [Number(f.replace(".json", "")), JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).length]).sort((a, b) => a[1] - b[1])[0]?.[0] : null;
    const res = await page.evaluate(async ({ season, teams, smallest }) => {
      MENU.season = season;
      const out = { cards: 0, rosters: 0, bad: [], noRating: 0, noStats: 0 };
      for (const team of [...teams, smallest].filter(Boolean)) {
        const roster = await fetchTeamRoster(team, season);
        MENU.teamId = team;
        for (const pos of ["ALL", ...CONFIG.FILTER_POSITIONS]) {
          try {
            const html = await menuScreens.roster.render({ params: [pos], state: MENU, cleanups: [] });
            const txt = html.replace(/<[^>]*>/g, " ");
            if (/\bundefined\b|\bNaN\b|\bnull\b/.test(txt)) out.bad.push(`roster ${season}/${team}/${pos}: raw value`);
            out.rosters++;
          } catch (e) { out.bad.push(`roster ${season}/${team}/${pos}: ${e.message}`); }
        }
        for (const r of roster) {
          try {
            const html = await menuScreens.player.render({ params: [String(r.player_id), String(team)], state: MENU, cleanups: [] });
            const txt = html.replace(/<[^>]*>/g, " ");
            out.cards++;
            if (/\bundefined\b|\bNaN\b|\bnull\b/.test(txt)) out.bad.push(`card ${season}/${team}/${r.player_id}: raw value`);
            if (/class="m-error/.test(html)) out.bad.push(`card ${season}/${team}/${r.player_id}: error panel`);
            const rated = /ovr-badge|trio-strip/.test(html) || /<div class="m-big">.*?<\/div><p class="m-note">/s.test(html);
            if (!rated) { out.noRating++; out.bad.push(`card ${season}/${team}/${r.player_id}: no rating and no reason`); }
            const stats = /<div class="m-stats"><(table|div class="m-stat"|p class="m-empty")/.test(html);
            if (!stats) { out.noStats++; out.bad.push(`card ${season}/${team}/${r.player_id}: no stats and no reason`); }
          } catch (e) { out.bad.push(`card ${season}/${team}/${r.player_id}: ${e.message}`); }
        }
      }
      return out;
    }, { season, teams: TEAMS, smallest });
    totals.cards += res.cards; totals.rosters += res.rosters; totals.bad.push(...res.bad);
  }
  console.log(`      crawl: ${totals.cards} cards, ${totals.rosters} roster tabs, ${totals.bad.length} problems`);
  assert(totals.cards > 1500, `the crawl covered only ${totals.cards} cards`);
  assert(!totals.bad.length, `${totals.bad.length} problems, first: ${totals.bad.slice(0, 3).join(" | ")}`);
  assert(!quiet(page).length, quiet(page)[0]);
  return null;
});

check("menu: the playoff picture fields 4, 8, 12 and 24 teams, seeded by rating", async ctx => {
  for (const n of [4, 8, 12, 24]) {
    const page = await openMenu(ctx, `#/playoff/${n}`);
    await waitCount(page, "button.m-row--seed", n);
    assert(await page.locator("button.m-row--seed").count() === n, `expected ${n} seeds`);
    const seeds = await page.locator("button.m-row--seed .m-rank").allInnerTexts();
    assert(seeds.every((s, i) => Number(s) === i + 1), `seeds not 1..${n}: ${seeds}`);
    assert(!(await page.locator("body").innerText()).includes("win probability:"), "a win probability appeared");
    await page.close();
  }
  return null;
});

check("menu: a team's recruiting class and transfers show a state map", async ctx => {
  const page = await openMenu(ctx, "#/team-recruiting");
  await waitCount(page, ".m-row--prospect", 5);
  assert(await page.locator(".m-state.has").count() > 0, "no state is lit on the recruiting map");
  const t = await openMenu(ctx, "#/team-portal");
  await t.waitForSelector(".m-statemap", { timeout: 30000 });
  return t;
});

check("menu: a played season's schedule lists the bowl or playoff after the regular season, labelled; a team without one has none", async ctx => {
  const sched = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data", "schedules_2025.json"), "utf8"));
  const withPost = Object.keys(sched).find(t => sched[t].some(g => g.season_type === "postseason" && g.result) && sched[t].filter(g => g.season_type === "regular").length >= 12);
  const without = Object.keys(sched).find(t => !sched[t].some(g => g.season_type === "postseason") && sched[t].filter(g => g.season_type === "regular").length >= 12);
  assert(withPost && without, "no 2025 team with and without a postseason game to test");
  const open = async team => {
    await ctx.addInitScript(([t, y]) => { try { localStorage.setItem("cfb-menu-team", t); localStorage.setItem("cfb-menu-season", y); } catch (e) {} }, [team, "2025"]);
    const page = await openPage(ctx, "menu.html#/schedule");
    await waitCount(page, ".m-row--sched", 10);
    return page;
  };
  const a = await open(withPost);
  assert(await a.locator(".m-sched-div").count() === 1, "no POSTSEASON heading for a team that played a bowl");
  const labels = await a.locator(".m-row--sched .m-rank").allInnerTexts();
  const posts = sched[withPost].filter(g => g.season_type === "postseason").length;
  assert(labels.filter(l => l === "POST").length === posts, `expected ${posts} POST rows, got ${labels.filter(l => l === "POST")}`);
  assert(!labels.some((l, i) => /^W\d+$/.test(l) && labels.slice(0, i).includes("POST")), "a week-numbered game follows a postseason game");
  await a.close();
  const b = await open(without);
  assert(await b.locator(".m-sched-div").count() === 0, "a POSTSEASON heading for a team that played none");
  assert(await b.locator(".m-row--sched .m-rank").allInnerTexts().then(l => !l.includes("POST")), "a POST row for a team that played none");
  return null;
});

check("menu: a team's record is the overall record, bowls included, with the postseason split out beside it (v4.46)", async ctx => {
  const sched = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data", "schedules_2025.json"), "utf8"));
  const team = Object.keys(sched).find(t => sched[t].some(g => g.season_type === "postseason" && g.result));
  await ctx.addInitScript(([t, y]) => { try { localStorage.setItem("cfb-menu-team", t); localStorage.setItem("cfb-menu-season", y); } catch (e) {} }, [team, "2025"]);
  const page = await openPage(ctx, "menu.html#/hub");
  await waitCount(page, ".m-teamcard .m-facts", 1);
  // v4.46: the record is overall (regular season plus postseason), and the card spells out the split.
  const facts = await page.locator(".m-teamcard .m-facts").first().innerText();
  const m = facts.match(/Record (\d+)-(\d+)\s*\((\d+)-(\d+) regular season, (\d+)-(\d+) postseason\)/);
  assert(m && +m[1] === +m[3] + +m[5] && +m[2] === +m[4] + +m[6], `the card's record is not the overall record with its split: ${facts}`);
  const r = await openPage(ctx, "menu.html#/rankings/pre");
  await waitCount(r, ".m-row--rank", 5);
  await r.locator(".m-row--rank").first().hover();
  await r.waitForSelector(".m-ptable", { timeout: 20000 });
  return null;
});

check("menu: the schedule shows a bye week and the roster is ordered by the to-date rating", async ctx => {
  const page = await openMenu(ctx, "#/schedule");
  await waitCount(page, ".m-row--sched", 8);
  assert(await page.locator(".m-row.is-bye").count() >= 1, "no bye week row");
  const r = await openMenu(ctx, "#/roster");
  await waitCount(r, ".m-row--roster", 10);
  const lives = await r.locator(".m-row--roster").evaluateAll(rows => rows.slice(0, 12).map(row => {
    const b = row.querySelectorAll(".ovr-badge"); const v = Number(b[b.length - 1]?.textContent); return Number.isFinite(v) ? v : null;
  }));
  const nums = lives.filter(v => v != null);
  assert(nums.length >= 5 && nums.every((v, i) => i === 0 || v <= nums[i - 1]), `roster not in to-date order: ${lives}`);
  return r;
});


check("menu: the readers show Methods, the Build Log, How It Works and Research inside the menu", async ctx => {
  const m = await openMenu(ctx, "#/methods/power-rating");
  await m.waitForSelector(".m-reader .method-title", { timeout: 20000 });
  assert(/power/i.test(await m.locator(".m-reader .method-title").first().innerText()), "the Methods entry is not the one asked for");
  assert(await m.locator(".m-row--read").count() > 10, "the Methods list is short");
  const links = await m.locator('.m-reader a[href*=".html"]').count();
  assert(links === 0, `${links} links in the entry still point at a classic page`);
  await m.close();
  const c = await openMenu(ctx, "#/changes");
  await c.waitForSelector(".m-reader .method-title", { timeout: 20000 });
  await c.close();
  const g = await openMenu(ctx, "#/guide");
  await g.waitForSelector(".m-reader .method-title", { timeout: 20000 });
  await g.close();
  const r = await openMenu(ctx, "#/research/team-performance");
  await r.waitForSelector("#finding-root .finding-stats, #finding-root .data-table", { timeout: 60000 });
  return r;
});

// v4.26: work Claude did unasked is marked in the Build Log and can be shown on its own (docs/BUILD_LOG_SPEC.md).
check("menu: the Build Log marks Claude-initiative entries and filters to them", async ctx => {
  const page = await openMenu(ctx, "#/changes");
  await page.waitForSelector(".m-reader .method-title", { timeout: 20000 });
  const all = await page.locator(".m-row--read").count();
  const badged = await page.locator(".m-row--read .m-readbadge").count();
  assert(badged >= 1, "no entry carries the Claude initiative chip");
  await page.locator('[data-filter="initiative"]').click();
  await page.waitForFunction(() => document.querySelector('[data-filter="initiative"]').getAttribute("aria-pressed") === "true", null, { timeout: 5000 });
  const visible = await page.locator(".m-row--read:not([hidden])").count();
  const visibleBadged = await page.locator(".m-row--read:not([hidden]) .m-readbadge").count();
  assert(visible === badged && visibleBadged === badged, `the initiative filter shows ${visible} rows, ${visibleBadged} chipped, of ${badged}`);
  await page.waitForSelector(".m-reader .change-entry--initiative .change-initiative", { timeout: 10000 });
  for (const label of ["What", "Why", "How", "Evidence", "How to reverse it", "Open questions"])
    assert(await page.locator(".m-reader .change-initiative dt", { hasText: label }).count() >= 1, `the initiative panel has no ${label}`);
  await page.locator('[data-filter="requested"]').click();
  assert(await page.locator(".m-row--read:not([hidden]) .m-readbadge").count() === 0, "a chipped entry shows under Requested");
  await page.locator('[data-filter="all"]').click();
  assert(await page.locator(".m-row--read:not([hidden])").count() === all, "All does not bring every entry back");
  assert(await noHorizontalScroll(page), "the Build Log scrolls sideways");
  return page;
});

check("menu: Players & Leaders lists rated players by position and opens a card", async ctx => {
  const page = await openMenu(ctx, "#/players/QB");
  await waitCount(page, "button.m-row--player", 20);
  const pos = await page.locator("button.m-row--player .m-pos").allInnerTexts();
  assert(pos.every(p => p.trim() === "QB"), `a non-QB in the QB list: ${[...new Set(pos)]}`);
  await page.locator("button.m-row--player").first().click();
  await page.waitForFunction(() => location.hash.startsWith("#/player/"), null, { timeout: 15000 });
  await page.waitForSelector(".m-rhead--card", { timeout: 30000 });
  return page;
});

check("menu: The Season and Team History screens render", async ctx => {
  const s = await openMenu(ctx, "#/season");
  await s.waitForSelector(".m-detail-name", { timeout: 20000 });
  assert(/week \d+/i.test(await s.locator(".m-detail-name").first().innerText()), "no week on the season screen");
  const h = await openMenu(ctx, "#/team-history");
  await waitCount(h, ".m-row--hist", 10);
  return h;
});

check("menu: a ranking explains itself: power in two parts and the games behind it", async ctx => {
  const page = await openMenu(ctx, "#/rankings/live/top/games");
  await waitCount(page, ".m-row--rank", 10);
  await page.locator(".m-row--rank").nth(2).hover();
  await page.waitForSelector(".m-pparts", { timeout: 20000 });
  assert(await page.locator(".m-ptable tbody tr").count() >= 4, "no games listed behind the results part");
  const parts = (await page.locator(".m-pparts b").allInnerTexts()).map(t => Number(t.replace("−", "-").replace("+", "")));
  assert(Math.abs(parts[0] + parts[1] - parts[2]) < 0.25, `the parts do not add up: ${parts}`);
  return page;
});

check("menu: Rankings shows the top 25 and, on the All FBS view, every ranked team", async ctx => {
  const page = await openMenu(ctx, "#/rankings");
  await waitCount(page, ".m-row--rank", 20);
  const top = await page.locator("button.m-row--rank").count();
  assert(top >= 25 && top <= 26, `the top 25 view lists ${top} teams (25, plus your own team when it is lower)`);
  await page.locator(".m-viewbar .m-chip", { hasText: "All FBS" }).first().click();
  await page.waitForFunction(() => document.querySelectorAll("button.m-row--rank").length > 100, null, { timeout: 20000 });
  const all = await page.locator("button.m-row--rank").count();
  assert(all >= 130 && all <= 140, `the All FBS view lists ${all} teams`);
  assert(/\/all(\/|$)/.test(await page.evaluate(() => location.hash)), "the All FBS view is not in the address");
  assert(/all fbs/i.test(await page.locator(".m-viewbar .m-chip[aria-current='true']").first().innerText()), "the All FBS chip is not marked as the view");
  const ranks = await page.locator("button.m-row--rank .m-rank").allInnerTexts();
  // the rank cell also carries the movement arrow ("1▲3", "138▼1"), so read its leading number
  assert(ranks.every((r, i) => parseInt(r, 10) === i + 1) && ranks.length === all, "the ranks do not run 1..n");
  return page;
});

check("menu: Compare lays five readings beside our ranking (earned) for every team, sorts by any of them, and marks a gap", async ctx => {
  const page = await openMenu(ctx, "#/compare");
  await waitCount(page, "button.m-row--cmp", 100);
  const n = await page.locator("button.m-row--cmp").count();
  assert(n >= 130 && n <= 140, `Compare lists ${n} teams`);
  assert(await page.locator("button.m-row--cmp").first().locator(".m-cmp").count() === 5, "a row does not carry five readings");
  const first = async () => (await page.locator("button.m-row--cmp .m-pname").first().innerText()).trim();
  const byEarned = await first();
  await page.locator('.m-tab[data-tab="roster"]').click();
  await page.waitForFunction(h => location.hash.includes("/roster"), null, { timeout: 15000 });
  await page.waitForTimeout(400);
  const byRoster = await first();
  assert(byRoster && byEarned, "no team in the first row");
  const text = await page.locator("button.m-row--cmp").first().innerText();
  assert(!/\bundefined\b|\bNaN\b|\bnull\b/.test(text), "a Compare row shows undefined, NaN or null");
  assert(await page.locator(".m-cmp-rank.is-gap").count() > 0, "no reading is marked as 20 places from our ranking");
  await page.locator("button.m-row--cmp").nth(3).hover();
  await page.waitForSelector(".m-cmp-table", { timeout: 15000 });
  assert(await page.locator(".m-cmp-table tbody tr").count() === 6, "the detail panel does not list the six numbers (earned, power and four readings)");
  assert(/earned/i.test(await page.locator(".m-cmp-table").innerText()), "the detail panel has no earned row");
  return page;
});

check("menu: Compare on a preseason list has only the rating and power and says why", async ctx => {
  const page = await openMenu(ctx, "#/compare/power/pre");
  await waitCount(page, "button.m-row--cmp", 100);
  assert(/has only the rating and power/i.test(await page.locator(".m-note").first().innerText()), "no note on a preseason list");
  const dashes = await page.locator("button.m-row--cmp").first().locator(".trio-na").count();
  assert(dashes >= 2, `a preseason row shows ${dashes} blank readings, expected the stats and results`);
  return page;
});

check("menu: Rankings (All FBS) and Compare do not scroll sideways at 1280px or on a phone", async ctx => {
  let last = null;
  for (const hash of ["#/rankings/pre/all", "#/compare/power/pre"]) {
    for (const [width, height] of [[1280, 800], [375, 740]]) {
      const page = await openMenu(ctx, hash, { width, height });
      await waitCount(page, "button.m-row--rank, button.m-row--cmp", 50);
      assert(await noHorizontalScroll(page), `${hash} scrolls sideways at ${width}px`);
      last = page;
    }
  }
  return last;
});

// ── Week by week (v4.22): the weekly panels on the team page and the player card ──────────────────────────────
// A rated player with a rating in every completed week, read from the files the page itself loads, so the check cannot drift from them.
const WEEKLY = (() => {
  try {
    const dir = path.join(APP_ROOT, "data");
    const wp = JSON.parse(fs.readFileSync(path.join(dir, "weekly_players_2026.json"), "utf8"));
    const live = JSON.parse(fs.readFileSync(path.join(dir, "live_players_2026.json"), "utf8"));      // v4.44: the players are split out
    const weeks = wp.weeks.length;
    const team = new Map(live.players.map(p => [String(p.player_id), p.team_id]));
    const pid = Object.keys(wp.players).find(id => wp.players[id].length === weeks && team.has(id));
    // v4.48: what the panels draw, read from the files, instead of assuming every week has a game. The 2026 file has 15 weeks
    // (championship week and the bowls included), so "a game nearly every week" stopped holding and both checks failed from then on.
    const wt = JSON.parse(fs.readFileSync(path.join(dir, "weekly_teams_2026.json"), "utf8"));
    const graded52 = (wt.teams["52"]?.weeks || []).filter(r => r.grade != null).length;
    const playedWeeks = wp.players[pid].filter(r => r[4] != null).map(r => `W${r[0]}`);
    return { weeks, pid, tid: team.get(pid), graded52, playedWeeks };
  } catch (e) { return null; }
})();

check("menu: a team page shows its week-by-week panel with a chart, a table and a marker for each graded game", async ctx => {
  assert(WEEKLY && WEEKLY.pid, "no weekly files on disk to check against");
  const page = await openMenu(ctx, "#/team/52");
  await page.waitForSelector("#m-weekly .m-tl", { timeout: 20000 });
  const rows = await page.locator("#m-weekly .m-ptable--weeks tbody tr").count();
  assert(rows === WEEKLY.weeks, `the weekly table has ${rows} rows, expected ${WEEKLY.weeks}`);
  assert(await page.locator("#m-weekly .m-tl-dot").count() >= WEEKLY.weeks - 1, "the chart is missing rating dots");
  assert(await page.locator("#m-weekly .m-tl-grade").count() === WEEKLY.graded52, `the chart does not mark each of the ${WEEKLY.graded52} graded games`);
  // the ranking over time sits beside the rating over time (v4.28.2): one rank dot per week, labelled #N, axis in ranks
  assert(await page.locator("#m-weekly .m-tl--rank").count() === 1, "no ranking chart on the team page");
  assert(await page.locator("#m-weekly .m-tl--rank .m-tl-dot").count() === WEEKLY.weeks - 7, "the ranking chart does not have one dot per week from week 8");
  const rankLabels = await page.locator("#m-weekly .m-tl--rank .m-tl-val").allInnerTexts();
  assert(rankLabels.length && rankLabels.every(t => /^#\d+$/.test(t.trim())), `rank labels are not #N: ${rankLabels.slice(0, 3)}`);
  const text = await page.locator("#m-weekly").innerText();
  assert(!/\bundefined\b|\bNaN\b|\bnull\b/.test(text), "the weekly panel shows undefined, NaN or null");
  assert(/offensive-line unit is not in these numbers/i.test(text), "the panel does not say the line unit is left out");
  return page;
});

check("menu: a player card shows his week-by-week panel with one row per game he played", async ctx => {
  assert(WEEKLY && WEEKLY.pid, "no weekly files on disk to check against");
  const page = await openMenu(ctx, `#/player/${WEEKLY.pid}/${WEEKLY.tid}`);
  await page.waitForSelector("#m-weekly .m-tl", { timeout: 20000 });
  // The table lists the games he played (a bye or a missed game is left out; the chart keeps every week), then any postseason rows.
  const weeksShown = (await page.locator("#m-weekly .m-ptable--weeks tbody tr td:first-child").allInnerTexts()).map(t => t.trim());
  assert(WEEKLY.playedWeeks.every((w, i) => weeksShown[i] === w), `the table's weeks ${weeksShown.join(",")} are not his games ${WEEKLY.playedWeeks.join(",")}`);
  assert(await page.locator("#m-weekly .m-tl-dot").count() >= WEEKLY.weeks - 1, "the chart does not keep every week");
  const text = await page.locator("#m-weekly").innerText();
  assert(!/\bundefined\b|\bNaN\b|\bnull\b/.test(text), "the player's weekly panel shows undefined, NaN or null");
  assert(/rescaled to full-season pace: a scale, not a shrink/i.test(text), "the player's panel does not explain the rating");
  return page;
});

check("menu: the week-by-week panels do not scroll sideways at 1280px or on a phone", async ctx => {
  assert(WEEKLY && WEEKLY.pid, "no weekly files on disk to check against");
  let last = null;
  for (const hash of ["#/team/52", `#/player/${WEEKLY.pid}/${WEEKLY.tid}`]) {
    for (const [width, height] of [[1280, 800], [375, 740]]) {
      const page = await openMenu(ctx, hash, { width, height });
      await page.waitForSelector("#m-weekly .m-tl", { timeout: 20000 });
      assert(await noHorizontalScroll(page), `${hash} scrolls sideways at ${width}px`);
      last = page;
    }
  }
  return last;
});

// ── v4.23: rating on the chart, units by week, the Games tab, rankings by method and by week ────────────────────────
check("menu: the weekly chart carries the rating on it, a change column and a units matrix", async ctx => {
  assert(WEEKLY && WEEKLY.pid, "no weekly files on disk to check against");
  const page = await openMenu(ctx, "#/team/52");
  await page.waitForSelector("#m-weekly .m-tl", { timeout: 20000 });
  assert(await page.locator("#m-weekly .m-tl-val").count() >= WEEKLY.weeks - 1, "the chart does not write the rating above its dots");
  assert(await page.locator("#m-weekly .m-weeksum").count() === 1, "no summary line above the chart");
  assert(await page.locator("#m-weekly .m-ptable--weeks .delta-chip").count() >= WEEKLY.weeks - 1, "the weekly table has no change column");
  const units = await page.locator("#m-weekly .m-ptable--units tbody tr").count();
  assert(units >= 9, `the units matrix has ${units} rows`);
  const text = await page.locator("#m-weekly .m-ptable--units").innerText();
  // case-insensitive: since v4.26 these 12px group labels are uppercase labels (the project's 12px rule), and innerText follows text-transform
  assert(/QB/.test(text) && /offense/i.test(text) && /roster/i.test(text), "the units matrix lacks the position groups, halves or readings");
  assert(!/\bundefined\b|\bNaN\b|\bnull\b/.test(text), "the units matrix shows undefined, NaN or null");
  return page;
});

check("menu: a player card has a Games tab with a row per game and the full box score", async ctx => {
  assert(WEEKLY && WEEKLY.pid, "no weekly files on disk to check against");
  const page = await openMenu(ctx, `#/player/${WEEKLY.pid}/${WEEKLY.tid}`);
  await page.waitForSelector('.m-tab[data-tab="games"]', { timeout: 20000 });
  await page.locator('.m-tab[data-tab="games"]').click();
  await page.waitForSelector("#m-games .m-ptable--glog", { timeout: 20000 });
  const rows = await page.locator("#m-games .m-ptable--glog tbody tr").count();
  assert(rows >= 3 && rows <= WEEKLY.weeks + 1, `the Games tab lists ${rows} games`);
  assert(await page.locator("#m-games .m-ptable--games").count() >= 1, "no box-score group table under the game list");
  const text = await page.locator("#m-games").innerText();
  assert(!/\bundefined\b|\bNaN\b|\bnull\b/.test(text), "the Games tab shows undefined, NaN or null");
  assert(/a dash, not a zero/i.test(text), "the Games tab does not say a missing stat is a dash");
  return page;
});

check("menu: Rankings flips the method and shows any completed week, with movement", async ctx => {
  const page = await openMenu(ctx, "#/rankings/live/top");
  await waitCount(page, "button.m-row--rank", 20);
  assert(await page.locator('[aria-label="Rank by"] .m-chip').count() === 4, "the four ranking methods are not offered");
  assert(/earned/i.test(await page.locator('[aria-label="Rank by"] .m-chip[aria-current="true"]').innerText()), "Rankings does not open on the earned order");
  assert(await page.locator(".m-rowhead.m-row--rank").innerText().then(t => /EARNED/.test(t)), "the last column is not headed EARNED");
  await page.locator("button.m-row--rank").nth(2).hover();
  await page.waitForFunction(() => /points a game above/.test(document.querySelector("#m-detail")?.innerText || "") && document.querySelectorAll("#m-detail .m-ptable tbody tr").length >= 4, null, { timeout: 20000 });
  const weeks = await page.locator('[aria-label="Week"] .m-chip').count();
  assert(weeks >= 5, `${weeks} week chips`);
  assert(await page.locator('[aria-label="Week"] .m-chip', { hasText: /^CURRENT$/ }).count() === 1, "the newest week is not labelled CURRENT");
  assert(await page.locator('[aria-label="Week"] .m-chip', { hasText: /^W[1-7]$/ }).count() === 0, "rankings offer a week before week 8");
  const first = async () => (await page.locator("button.m-row--rank .m-pname").first().innerText()).trim();
  const games = await first();
  assert(await page.locator("button.m-row--rank .m-mv").count() > 0, "no movement markers on the current list");
  await page.locator('[aria-label="Rank by"] .m-chip', { hasText: /rating \+ games/i }).click();
  await page.waitForFunction(() => location.hash.includes("/blend"), null, { timeout: 15000 });
  await waitCount(page, "button.m-row--rank", 20);
  assert(/Rating \+ games/.test(await page.locator(".m-foot").last().innerText()), "the footer does not name the method");
  await page.locator('[aria-label="Rank by"] .m-chip', { hasText: /^rating$/i }).click();
  await page.waitForFunction(() => location.hash.includes("/rating"), null, { timeout: 15000 });
  await waitCount(page, "button.m-row--rank", 20);
  await page.locator('[aria-label="Week"] .m-chip', { hasText: /^W9$/ }).click();
  await page.waitForFunction(() => location.hash.includes("/w9"), null, { timeout: 15000 });
  await waitCount(page, "button.m-row--rank", 20);
  assert(/after week 9/.test(await page.locator(".m-foot").last().innerText()), "the footer does not say which week it shows");
  const listed = await page.locator("button.m-row--rank").count();
  assert(listed === 25 || listed === 26, `an earlier week lists ${listed} teams (25, plus the followed team when it ranks lower)`);
  await page.locator("button.m-row--rank").nth(2).hover();
  await page.waitForFunction(() => /after week 9/.test(document.querySelector("#m-detail")?.innerText || ""), null, { timeout: 15000 });
  assert(games && await first(), "no team in the first row");
  return page;
});

check("menu: before week 8 a season being played ranks nobody on its games: Rankings opens on the preseason list and says why", async ctx => {
  const early = await ctx.browser().newContext();
  await early.route(`**/live_${CURRENT}.json*`, async route => {
    const doc = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data", `live_${CURRENT}.json`), "utf8"));
    await route.fulfill({ json: { ...doc, through_week: 5 } });
  });
  const page = await openMenuIn(early, "#/rankings/live/top", CURRENT);
  await waitCount(page, "button.m-row--rank", 20);
  const foot = await page.locator(".m-foot").last().innerText();
  assert(/preseason order/i.test(foot) && /week 8/.test(foot), `the list does not say rankings wait for week 8: ${foot.slice(-200)}`);
  assert(await page.locator('[aria-label="Week"]').count() === 0, "week chips before week 8");
  const problems = [...page.problems];
  await early.close();
  assert(!problems.length, problems.join("; "));
  return openMenuIn(ctx, "#/rankings", CURRENT);
});

check("menu: a finished season's earned panel counts the bowls, and its playoff picture does not", async ctx => {
  const rows = Object.values(JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data", "team_ratings", `${PLAYED}.json`), "utf8"))).filter(r => r.season === PLAYED && r.earned_rating != null);
  const top = k => rows.slice().sort((a, b) => b[k] - a[k])[0].school;
  const page = await openMenuIn(ctx, "#/rankings/pre/top/earned", PLAYED);
  await waitCount(page, "button.m-row--rank", 20);
  assert((await page.locator("button.m-row--rank .m-pname").first().innerText()).includes(top("earned_rating")), "the final list is not in earned order");
  await page.locator("button.m-row--rank").nth(1).hover();
  await page.waitForFunction(() => /POST/.test(document.querySelector("#m-detail .m-ptable")?.innerText || "") && /×1\.5/.test(document.querySelector("#m-detail .m-ptable").innerText), null, { timeout: 20000 });
  assert(!/not counted/i.test(await page.locator("#m-detail").innerText()), "the earned panel still says the postseason is not counted");
  const seeds = await openMenuIn(ctx, "#/playoff/12", PLAYED);
  await waitCount(seeds, "button.m-row--seed", 12);
  assert((await seeds.locator("button.m-row--seed .m-pname").first().innerText()).includes(top("earned_pre")), "the bracket is not seeded on the order before the bowls");
  return page;
});

check("menu: What If changes a game, reviews it, shows the new rankings inside the window, and leaves the real ones alone", async ctx => {
  const page = await openMenuIn(ctx, "#/whatif", CURRENT);
  await waitCount(page, "#m-wi-games button.m-row--wi", 8);
  // The browser's solve against the published numbers, every season it covers: the page must not drift from the pipeline.
  const gaps = await page.evaluate(async () => {
    const out = {}, season = MENU.season;
    for (let s = WHATIF.first; s <= CONFIG.CURRENT_SEASON; s++) out[s] = whatIfModel(await menuTeams(s), await fetchPowerGames(s)).gap;
    MENU.season = season;
    return out;
  });
  assert(Object.values(gaps).every(g => g <= 0.011), `the browser's order differs from the published one: ${JSON.stringify(gaps)}`);
  const first = page.locator("#m-wi-games button.m-row--wi", { hasText: /#\d+/ }).first();
  const flipped = (await first.locator(".m-num").last().innerText()).trim();
  await first.click();
  assert(await page.locator('[data-act="review"]').getAttribute("aria-disabled") === "true", "Simulate is on before anything changed");
  await page.locator("[data-score]").first().fill("7");
  await page.locator("[data-score]").last().fill("7");
  assert(/tie/.test(await page.locator("#m-wi-say").innerText()), "a tie is not refused");
  await page.locator('[data-act="close"]').click();
  assert(/No changes yet/.test(await page.locator("#m-wi-scenario").innerText()), "Cancel kept a change");
  await first.click();
  await page.locator('[data-win][aria-pressed="false"]').click();
  await page.locator('[data-act="review"]').click();
  assert(await page.locator(".m-ovl-panel--wi .m-ptable--wi tbody tr").count() === 1, "the review does not list the one change");
  assert(/No changes yet/.test(await page.locator("#m-wi-scenario").innerText()), "a change was applied before Confirm");
  await page.locator('[data-act="confirm"]').click();
  assert(await page.locator(".m-wi-window tbody tr").count() === 25, "the rankings window does not list 25 teams");
  assert((await page.locator(".m-wi-tile b").first().innerText()).endsWith(flipped), "the new rank is not the one the list promised");
  await page.locator('[data-act="close"]').click();
  assert(/→/.test(await page.locator("#m-wi-scenario").innerText()), "the scenario is not kept after Done");
  await page.locator("#m-wi-scenario [data-reset]").click();
  assert(/No changes yet/.test(await page.locator("#m-wi-scenario").innerText()), "Reset left a change");
  const phone = await openMenu(ctx, "#/whatif", { width: 375, height: 740 });
  await waitCount(phone, "#m-wi-games button.m-row--wi", 8);
  assert(await noHorizontalScroll(phone), "What If scrolls sideways on a phone");
  return page;
});

check("menu: a What If scenario survives a reload, saves, opens from its link on the new rankings, and hints at a different title game", async ctx => {
  const page = await openMenuIn(ctx, "#/whatif", CURRENT);
  await waitCount(page, "#m-wi-games button.m-row--wi", 8);
  // The hint rule must reproduce the real title pairings, or it has nothing to say about other ones.
  const rule = await page.evaluate(async () => {
    const out = { leagues: 0, wrong: [], hints: 0 }, season = MENU.season;
    for (let s = 2024; s <= CONFIG.CURRENT_SEASON; s++) {
      MENU.season = s;
      const d = await menuTeams(s), m = whatIfModel(d, await fetchPowerGames(s));
      for (const t of m.games.filter(g => g.title)) {
        const league = menuTeamById(d, t.h).conference, real = [t.h, t.a];
        if (league === "Sun Belt") continue;
        const games = m.games.filter(g => g.conf && !g.title && !g.post && g.hs != null && g.week <= t.week && menuTeamById(d, g.h).conference === league);
        const { sure, pool } = whatIfPlaces(games, new Map());
        out.leagues++;
        if (![...sure].every(id => real.includes(id)) || !real.every(id => sure.has(id) || pool.has(id))) out.wrong.push(`${s} ${league}`);
        for (const g of games) if (whatIfTitleHints(d, m, whatIfFlip(new Map(), g)).length) out.hints++;
      }
    }
    MENU.season = season;
    return out;
  });
  assert(rule.leagues >= 25 && !rule.wrong.length && rule.hints > 20, `title pairings by league record: ${JSON.stringify(rule)}`);
  await page.locator("#m-wi-games button.m-row--wi", { hasText: /#\d+/ }).first().click();
  await page.locator('[data-win][aria-pressed="false"]').click();
  await page.locator('[data-act="review"]').click();
  await page.locator('[data-act="confirm"]').click();
  await page.locator('[data-act="close"]').click();
  await page.waitForFunction(() => /_\d+-\d+$/.test(location.hash), null, { timeout: 5000 });
  const rank = await page.locator("#m-wi-scenario p b").first().innerText();
  await page.reload();
  await waitCount(page, "#m-wi-scenario [data-undo]", 1);
  assert(await page.locator("#m-wi-scenario p b").first().innerText() === rank, "a reload lost or changed the scenario");
  await page.locator("#m-wi-name").fill("Smoke <b>test</b>");
  await page.locator("[data-save]").click();
  assert((await page.locator("[data-load]").first().innerText()).toLowerCase() === "smoke <b>test</b>", "the saved name is not shown as typed");
  const hash = await page.evaluate(() => location.hash);
  await page.locator("#m-wi-scenario [data-reset]").click();
  await page.locator("[data-load]").first().click();
  await waitCount(page, "#m-wi-scenario [data-undo]", 1);
  // The shared link, opened by somebody looking at another season.
  const other = await openMenuIn(ctx, `${hash}~w1-999998-999999_1-0/show`, PLAYED);
  await waitCount(other, ".m-wi-window tbody tr", 25);
  assert(/1 game in that link/.test(await other.evaluate(() => document.querySelector("#m-toast")?.textContent || document.body.textContent)), "an unknown game in a link is not reported");
  await other.locator('[data-act="close"]').click();
  assert(await other.locator("#m-wi-scenario p b").first().innerText() === rank, "the link does not give the same scenario");
  await other.evaluate(() => menuRouter.stepSeason(1));
  await other.waitForFunction(y => location.hash.includes(`/${y}`), CURRENT - 1, { timeout: 15000 });
  assert(/No changes yet/.test(await other.locator("#m-wi-scenario").innerText()), "changing the year kept the link's season or games");
  await page.locator("[data-delete]").first().click();
  assert(await page.locator("[data-load]").count() === 0, "Delete left the saved scenario");
  return page;
});

check("menu: What If steps back without losing anything, with the browser's Back too, and exports what changed as a page and a PDF", async ctx => {
  const page = await openMenuIn(ctx, "#/whatif", CURRENT);
  await waitCount(page, "#m-wi-games button.m-row--wi", 8);
  const at = async id => assert(await page.locator(".m-wi-steps .is-here").innerText().then(t => t.startsWith(id)), `not on step ${id}`);
  await page.locator("#m-wi-games button.m-row--wi", { hasText: /#\d+/ }).first().click();
  await page.locator("[data-score]").first().fill("61");
  await page.locator("[data-score]").last().fill("3");
  await page.locator('[data-act="review"]').click();
  await page.locator('[data-act="confirm"]').click();
  await at("3");
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator('[data-act="page"]').click()]);
  const html = fs.readFileSync(await file.path(), "utf8");
  for (const want of ["What changed", "The new top 25", " 61", "/show", "not a real result"]) assert(html.includes(want), `the report has no "${want}"`);
  assert(/^what-if-\d{4}-.+\.html$/.test(file.suggestedFilename()) && !/\bundefined\b|\bNaN\b|\bnull\b/.test(html), "the report's name or text is broken");
  await page.locator('[data-act="pdf"]').click();
  await page.waitForFunction(() => /The new top 25/.test(document.querySelector("#m-wi-print")?.contentDocument?.body?.innerText || ""), null, { timeout: 10000 });
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => document.querySelector(".m-wi-steps .is-here")?.innerText.startsWith("2"), null, { timeout: 5000 });
  await page.locator("[data-edit]").first().click();
  assert(await page.locator("[data-score]").first().inputValue() === "61", "going back lost the typed score");
  await page.locator("[data-score]").first().fill("62");
  await page.locator('[data-act="review"]').click();
  await page.locator('[data-act="confirm"]').click();
  await page.keyboard.press("Escape");
  await at("2");
  await page.locator('[data-act="back"]').click();
  await at("1");
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => !document.querySelector(".m-overlay") && /_(62-3|3-62)$/.test(location.hash), null, { timeout: 5000 });
  assert(await page.locator("#m-wi-scenario [data-undo]").count() === 1, "the confirmed scenario was lost on the way out");
  return page;
});

check("menu: whatif.html opens on What If with the tour, and a new visitor can flip a game from an idea, a search or a week", async ctx => {
  const page = await openPage(ctx, "whatif.html");
  await page.waitForSelector("[data-tour]", { timeout: 45000 });
  for (let i = 0; i < 5; i++) await page.locator('[data-tour="next"]').click();
  assert(/How the ranking works/i.test(await page.locator(".m-ovl-title").last().innerText()), "the tour does not end on how the ranking works");
  await page.locator('[data-tour="next"]').click();
  assert(/whatif\.html#\/whatif\/start/.test(page.url()), `the address is not the What If door's: ${page.url()}`);
  const nav = (await page.locator("#m-nav .m-navbtn").allInnerTexts()).map(t => t.toUpperCase());
  assert(nav.join("|") === "WHAT IF|REAL RANKINGS IN SEASON", `What If's bar: ${nav}`);
  assert(await page.locator("#m-wi-ideas .m-wi-card").count() === 6, "not six ready-made scenarios");
  const promised = (await page.locator("#m-wi-ideas .m-wi-card strong").first().innerText()).trim();
  await page.locator("#m-wi-ideas .m-wi-card").first().click();
  await page.locator('[data-act="review"]').click();
  await page.locator('[data-act="confirm"]').click();
  assert((await page.locator(".m-wi-tile b").first().innerText()).trim() === promised, "a ready-made scenario does not give the move it promised");
  await page.locator('[data-act="close"]').click();
  await page.fill("#m-wi-q", "big ten");
  const tiles = await page.locator("#m-wi-teams .m-tile").count();
  assert(tiles >= 14 && tiles <= 20, `a conference search shows ${tiles} teams`);
  await page.locator("#m-wi-teams .m-tile").first().click();
  await waitCount(page, "#m-wi-games button.m-row--wi", 8);
  assert(await page.locator("#m-wi-scenario [data-undo]").count() === 1, "picking a team lost the scenario");
  await page.locator(".m-tab", { hasText: /by week/i }).click();
  // v4.48: By week opens on the latest week; late in a season that is championship or bowl week, where a "big ten" search can rightly
  // find nothing. Week 10 has Big Ten games in any season.
  await page.locator('#m-wi-weeks [data-week]', { hasText: /^W10$/ }).click();
  await waitCount(page, "#m-wi-cards .m-wi-card", 1);
  await page.fill("#m-wi-q", "");
  const all = await waitCount(page, "#m-wi-cards .m-wi-card", 5);
  await page.locator("[data-close-games]").click();
  const close = await page.locator("#m-wi-cards .m-wi-card").count();
  assert(close > 0 && close < all, `close games only: ${close} of ${all}`);
  await page.locator("#m-wi-cards .m-wi-card:not(.is-changed)").first().click();
  await page.locator('[data-win][aria-pressed="false"]').click();
  await page.locator('[data-bump="1"]').first().click();
  await page.locator('[data-act="review"]').click();
  await page.locator('[data-act="another"]').click();
  await page.waitForFunction(() => document.querySelectorAll("#m-wi-scenario [data-undo]").length === 2 && location.hash.includes("~"), null, { timeout: 5000 });
  // The browser's Back goes to the team looked at before and keeps both games.
  await page.evaluate(() => history.back());
  await waitCount(page, "#m-wi-games button.m-row--wi", 8);
  assert(await page.locator("#m-wi-scenario [data-undo]").count() === 2, "Back to another view lost a change");
  await page.reload();
  await waitCount(page, "#m-wi-scenario [data-undo]", 2);
  assert(page.url().includes("whatif.html") && await page.locator("[data-tour]").count() === 0, "a reload left the What If door or showed the tour again");
  for (const view of ["start", "week"]) {
    const phone = await openPage(ctx, `whatif.html#/whatif/${view}`, { width: 375, height: 740 });
    await waitCount(phone, ".m-wi-card", 1);
    assert(await noHorizontalScroll(phone), `What If ${view} scrolls sideways on a phone`);
  }
  await page.locator('#m-nav [data-to="#/rankings"]').click();
  await page.waitForFunction(() => location.pathname.endsWith("season.html") && location.hash.startsWith("#/rankings") && /SEASON/i.test(document.querySelector(".m-appbtn.is-here")?.innerText || ""), null, { timeout: 20000 });
  return page;
});

check("menu: What If changes the schedule (a new opponent, a game taken off, one added), shows the ripple, and a link carries all three", async ctx => {
  const page = await openMenuIn(ctx, "#/whatif/start", CURRENT);
  await waitCount(page, "#m-wi-ideas .m-wi-card", 1);
  const ids = await page.evaluate(async () => { const d = await menuTeams(MENU.season); const id = s => d.teams.find(t => t.school === s).id; return { ind: id("Indiana"), wmu: id("Western Michigan"), boise: id("Boise State"), ok: id("Oklahoma") }; });
  // Western Michigan over Michigan reaches Boise State (which beat Western Michigan) and Oklahoma (which lost to Michigan), in opposite directions.
  const moves = await page.evaluate(async ({ wmu, boise, ok }) => {
    const d = await menuTeams(MENU.season), m = whatIfModel(d, await fetchPowerGames(MENU.season));
    const g = m.games.find(x => x.week === 1 && [x.h, x.a].includes(wmu)), c = whatIfFlip(new Map(), g), now = m.solve(c);
    const rip = whatIfRipple(d, m, c), at = id => rip.findIndex(gr => gr.rows.some(r => r.id === id));
    return { boise: now.get(boise) - m.base.get(boise), ok: now.get(ok) - m.base.get(ok), boiseGroup: at(boise), groups: rip.map(gr => gr.title) };
  }, ids);
  assert(moves.boise > 0.05 && moves.ok < -0.05 && moves.boiseGroup === 1, `the change does not spread as it should: ${JSON.stringify(moves)}`);
  await page.evaluate(id => menuRouter.go(`#/whatif/${id}`), ids.ind);
  await waitCount(page, "#m-wi-games [data-add]", 1);
  await page.locator("[data-add]").click();
  await page.fill("#m-wi-oq", "oregon");
  await page.locator("[data-opp]").first().click();
  await page.locator('[data-win="hs"]').click();
  await page.locator('[data-act="review"]').click();
  await page.locator('[data-act="another"]').click();
  await waitCount(page, "#m-wi-games .m-tag", 1);
  assert(/ADDED/.test(await page.locator("#m-wi-games").innerText()), "the added game is not on Indiana's list");
  const real = page.locator("#m-wi-games button.m-row--wi:not(.is-changed):not([data-add])");
  await real.first().click();
  await page.locator("[data-replace]").first().click();
  await page.locator('[data-power="no"]').click();
  await page.locator("[data-opp]").first().click();
  assert(/loses this game from its schedule/.test(await page.locator(".m-ovl-panel").innerText()), "the window does not say who loses the game");
  await page.locator('[data-win][aria-pressed="false"]').first().click();
  await page.locator('[data-act="review"]').click();
  await page.locator('[data-act="another"]').click();
  await real.first().click();
  await page.locator("[data-remove]").click();
  await page.locator('[data-act="review"]').click();
  assert(await page.locator(".m-ovl-panel--wi .m-ptable--wi tbody tr").count() === 3, "the review does not list the three schedule changes");
  await page.locator('[data-act="confirm"]').click();
  await page.locator('[data-view="ripple"]').click();
  assert(/in the changed games/i.test(await page.locator(".m-wi-window").innerText()), "no ripple view");
  await page.locator('[data-act="close"]').click();
  await page.waitForFunction(() => /x\d+-\d+-\d+n?_\d+-\d+/.test(location.hash) && /_x(~|$)/.test(location.hash) && /_\d+-\d+_\d+-\d+/.test(location.hash), null, { timeout: 5000 });
  const rank = await page.locator("#m-wi-scenario p b").first().innerText();
  const other = await openMenuIn(ctx, `${await page.evaluate(() => location.hash)}/show`, PLAYED);
  await waitCount(other, ".m-wi-window tbody tr", 25);
  await other.locator('[data-act="close"]').click();
  assert(await other.locator("#m-wi-scenario [data-undo]").count() === 3 && await other.locator("#m-wi-scenario p b").first().innerText() === rank, "the link does not carry the schedule changes");
  return page;
});

check("menu: the Games tab and the flipped Rankings do not scroll sideways at 1280px or on a phone", async ctx => {
  assert(WEEKLY && WEEKLY.pid, "no weekly files on disk to check against");
  let last = null;
  for (const [hash, sel] of [[`#/player/${WEEKLY.pid}/${WEEKLY.tid}/games`, "#m-games .m-ptable--glog"], ["#/rankings/live/all/blend/w9", "button.m-row--rank"]]) {
    for (const [width, height] of [[1280, 800], [375, 740]]) {
      const page = await openMenu(ctx, hash, { width, height });
      await page.waitForSelector(sel, { timeout: 20000 });
      assert(await noHorizontalScroll(page), `${hash} scrolls sideways at ${width}px`);
      last = page;
    }
  }
  return last;
});

// ═══════════════════════════════════════════════════════════════
// Brought into the menu from the classic site (v4.25)
// ═══════════════════════════════════════════════════════════════

// Opens a menu screen with the season set, so a check does not depend on which season the menu defaults to.
async function openMenuIn(ctx, hash, season, opts = {}) {
  await ctx.addInitScript(s => { try { localStorage.setItem("cfb-menu-season", String(s)); } catch (e) {} }, season);
  return openMenu(ctx, hash, opts);
}

// Reads a data file as the page would, so a check can pick a real player instead of naming one that may leave the data.
const dataFile = (page, file) => page.evaluate(async f => (await fetch(`data/${f}`)).json(), file);

check("menu: Players searches names and teams, steps through conferences and minimum ratings, and a search finds a lineman", async ctx => {
  const page = await openMenuIn(ctx, "#/players", PLAYED);
  await waitCount(page, "button.m-row--player", 100);
  const total = Number((await text(page, "#m-pcount")).match(/of ([\d,]+)/)[1].replace(/,/g, ""));
  await page.fill("#m-pq", "curry");
  await page.waitForFunction(t => Number(document.querySelector("#m-pcount").textContent.match(/of ([\d,]+)/)[1].replace(/,/g, "")) < t, total, { timeout: 10000 });
  const names = await page.locator("button.m-row--player .m-pname").allInnerTexts();
  assert(names.some(n => /curry/i.test(n)), `no Curry among ${names.slice(0, 5)}`);
  // team names match too
  await page.fill("#m-pq", "boise state");
  await page.waitForFunction(() => { const t = [...document.querySelectorAll("button.m-row--player .m-pmeta")].map(e => e.textContent.trim()); return t.length > 0 && t.every(x => /^(BSU|BOIS|BOISE)/i.test(x)); }, null, { timeout: 10000 });
  await page.fill("#m-pq", "");
  await page.waitForFunction(t => Number(document.querySelector("#m-pcount").textContent.match(/of ([\d,]+)/)[1].replace(/,/g, "")) === t, total, { timeout: 10000 });
  // the rating button steps any, 60+, 70+, 80+, 90+ and every row shown then clears the floor
  for (let i = 0; i < 3; i++) await page.click("#m-pmin");
  assert(/80\+/.test(await text(page, "#m-pmin")), `rating button: ${await text(page, "#m-pmin")}`);
  const ratings = (await page.locator("button.m-row--player .m-rating").allInnerTexts()).map(t => parseInt(t)).filter(n => !Number.isNaN(n));
  assert(ratings.length > 10 && ratings.every(r => r >= 80), `ratings under the 80+ floor: ${ratings.filter(r => r < 80).slice(0, 5)}`);
  for (let i = 0; i < 2; i++) await page.click("#m-pmin");
  // the conference button narrows the list to one conference
  await page.click("#m-pconf");
  const conf = (await text(page, "#m-pconf")).replace(/^conference:\s*/i, "").trim();
  assert(conf && !/^all$/i.test(conf), `conference button still says "${conf}"`);
  const narrowed = Number((await text(page, "#m-pcount")).match(/of ([\d,]+)/)[1].replace(/,/g, ""));
  assert(narrowed < total, `${conf} did not narrow the list (${narrowed} of ${total})`);
  // a lineman has no rating and is not listed, but a search finds him
  await page.click("#m-pconf"); while (!/all/i.test(await text(page, "#m-pconf"))) await page.click("#m-pconf");
  const ol = (await dataFile(page, `players_${PLAYED}.json`)).find(p => p.position_group === "OL" && p.rating_status === "not_rated" && p.name);
  assert(ol, "no unrated lineman in the file to look for");
  await page.fill("#m-pq", ol.name);
  await page.waitForFunction(n => [...document.querySelectorAll("button.m-row--player .m-pname")].some(e => e.textContent.includes(n)), ol.name, { timeout: 10000 });
  // Escape in the box leaves the box, not the screen
  await page.focus("#m-pq");
  await page.keyboard.press("Escape");
  assert(page.url().includes("#/players"), "Escape in the search box left the Players screen");
  assert(await page.evaluate(() => document.activeElement?.id !== "m-pq"), "Escape did not leave the search box");
  return page;
});

check("menu: a player card shows where his production sits among his position, how he was recruited, similar players from any era, and a DB's three jobs", async ctx => {
  const page = await openMenuIn(ctx, "#/players/EDGE", PLAYED);
  await waitCount(page, "button.m-row--player", 20);
  const edge = (await dataFile(page, `players_${PLAYED}.json`)).find(p => p.position_group === "EDGE" && p.edge_score != null && p.stars && p.overall_rating >= 85);
  await page.goto(BASE + `menu.html#/player/${edge.id}/${edge.team_id}`);
  await page.waitForSelector(".m-edge .context-strip", { timeout: 30000 });
  assert(/percentile among EDGEs/.test(await text(page, ".m-edge")), `strip text: ${await text(page, ".m-edge")}`);
  assert(/Recruited as a \d-star/.test(await text(page, ".m-why")), "no recruiting line in how the rating is built");
  const similar = await dataFile(page, `similar_players_${PLAYED}.json`);
  if (similar[String(edge.player_season_id)]?.length) {
    await page.waitForSelector('button[data-list="similar"]', { timeout: 10000 });
    await page.locator('button[data-list="similar"]').first().click();
    await page.waitForFunction(() => /^#\/player\/\d+/.test(location.hash), null, { timeout: 15000 });
    await page.waitForSelector(".m-rhead--card", { timeout: 30000 });
  }
  const db = (await dataFile(page, `players_${PLAYED}.json`)).find(p => p.position_group === "CB" && p.archetypes);
  await page.goto(BASE + `menu.html#/player/${db.id}/${db.team_id}`);
  await page.waitForSelector(".m-bar--wide", { timeout: 30000 });
  assert(await page.locator(".m-bar--wide").count() === 3, "a defensive back needs three job bars");
  assert(/grades out as a/.test(await text(page, ".m-stage")), "no sentence naming his top job");
  return page;
});

check(`menu: the ${CURRENT} card carries the model's projection with its range, the drivers and the careers that looked like his`, async ctx => {
  const page = await openMenuIn(ctx, "#/players", CURRENT);
  await waitCount(page, "button.m-row--player", 20);
  const traj = (await dataFile(page, "trajectory.json")).predictions;
  const rows = await dataFile(page, `players_${CURRENT}.json`);
  const ids = new Set(rows.map(p => p.id));
  const t = traj.find(r => r.trajectory_label === "breakout" && r.family === "offense" && ids.has(r.player_id));
  assert(t, `no ${CURRENT} player with a breakout projection`);
  await page.goto(BASE + `menu.html#/player/${t.player_id}/${t.team_id}`);
  await page.waitForSelector("#m-proj .m-projnum", { timeout: 30000 });
  assert(Number(await text(page, "#m-proj .m-projnum")) === Math.round(t.predicted_ovr), "the projection number is not the file's");
  assert(await page.locator("#m-proj .proj-range").count() === 1, "no 80% range beside the projection");
  await page.waitForSelector("#m-proj-why .m-driver", { timeout: 60000 });
  assert(await page.locator("#m-proj-why .m-driver").count() >= 1, "no drivers");
  assert(await page.locator('#m-proj-why button[data-list="comps"]').count() >= 1, "no careers that looked like his");
  // a player card for a played season does not carry a projection
  const played = await openMenuIn(ctx, `#/player/${t.player_id}/${t.team_id}`, PLAYED);
  await played.waitForSelector(".m-rhead--card", { timeout: 30000 });
  assert(await played.locator("#m-proj").count() === 0, `the ${PLAYED} card shows the ${CURRENT} projection`);
  return page;
});

check("menu: a team's Ratings page breaks the rating down, rates the offensive line as a unit, shows the team's per-game numbers, and is in both page lists", async ctx => {
  const page = await openMenuIn(ctx, "#/team/52/ratings", PLAYED);
  await waitCount(page, ".m-bar", 5);
  const heads = (await page.locator(".m-stage .m-h3, .m-stage .m-h4").allInnerTexts()).map(h => h.toLowerCase());
  for (const want of ["rating breakdown", "offensive line", "team stats", "offense", "defense"]) {
    assert(heads.some(h => h.includes(want)), `no "${want}" heading in ${heads}`);
  }
  assert(await page.locator(".m-bars-wide .m-bar").count() === 5, "the breakdown is not five bars");
  assert(await page.locator(".m-stage .ovr-badge").count() >= 1, "no offensive line rating");
  assert(await page.locator(".m-stat").count() >= 12, "fewer than twelve team stats");
  assert((await page.locator(".m-nav .m-navbtn, .m-subbtn").allInnerTexts()).some(t => /ratings/i.test(t)), "Ratings is not in the page bar");
  assert(await page.locator('[data-to="#/methods/ol"]').count() >= 1, "no link to why linemen are not rated one by one");
  // a season in progress shows what the games say to date beside the projection, not the projection alone (v4.27.5)
  const live = await openMenuIn(ctx, "#/team/52/ratings", CURRENT);
  await live.waitForSelector(".m-stage .m-h3", { timeout: 30000 });
  const liveHeads = (await live.locator(".m-stage .m-h3").allInnerTexts()).map(h => h.toLowerCase());
  for (const want of ["rating to date", "position groups to date", "preseason breakdown", "offensive line"]) {
    assert(liveHeads.some(h => h.includes(want)), `no "${want}" heading on a season in progress: ${liveHeads}`);
  }
  assert(await live.locator(".m-bar--pair .m-bar-mark").count() >= 1, "no preseason tick on the to-date bars");
  assert(await live.locator(".m-bar--pair").count() >= 12, "fewer than twelve to-date bars (six readings and the position groups)");
  assert(/through week \d+/i.test(await text(live, ".m-stage")), "the to-date panel does not say which week");
  assert(!/\bNaN\b|\bundefined\b|\bnull\b/.test(await text(live, ".m-stage")), "the to-date panels show NaN, undefined or null");
  await live.keyboard.press("Escape");
  const hub = await openMenuIn(ctx, "#/team/52", PLAYED);
  await waitCount(hub, "[data-follow]", 1);
  assert((await hub.locator(".m-nav .m-navbtn").allInnerTexts()).some(t => /ratings/i.test(t)), "Ratings is not in the team page's row");
  return page;
});

check("menu: Talent vs Production draws a dot per player, a trend line, a tooltip and a card on click, and a list of who is furthest above it", async ctx => {
  const page = await openMenuIn(ctx, "#/scatter", PLAYED);
  await waitCount(page, "#m-scatter circle", 500);
  assert(await page.locator("#m-scatter line[stroke-dasharray]").count() === 1, "no trend line");
  const all = await page.locator("#m-scatter circle").count();
  await page.locator("#m-scatter circle").nth(40).hover({ force: true });
  await page.waitForFunction(() => !document.querySelector("#m-tip").hidden, null, { timeout: 5000 });
  assert(/Rating \d+/.test(await text(page, "#m-tip")), "the tooltip carries no rating");
  await page.fill("#m-sq", "ohio state");
  await page.waitForFunction(n => document.querySelectorAll("#m-scatter circle").length < n, all, { timeout: 10000 });
  assert(await page.locator('button[data-list="scatter-over"]').count() === 12, "the list is not twelve players");
  await page.locator('button[data-list="scatter-over"]').first().click();
  await page.waitForFunction(() => location.hash.startsWith("#/player/"), null, { timeout: 15000 });
  const qb = await openMenuIn(ctx, "#/scatter/QB", PLAYED, { width: 390, height: 800 });
  await waitCount(qb, "#m-scatter circle", 100);
  assert(await noHorizontalScroll(qb), "the chart scrolls the page sideways on a phone");
  const w = Number(await qb.locator("#m-scatter svg").getAttribute("width"));
  assert(w <= 390, `the chart is ${w}px wide on a 390px phone`);
  return page;
});

check("menu: on a phone the Players and Portal rows keep the player's name, not a sliver of it", async ctx => {
  for (const [hash, sel] of [["#/players", "button.m-row--player"], ["#/portal", "button.m-row--portal"]]) {
    const page = await openMenuIn(ctx, hash, PLAYED, { width: 390, height: 800 });
    await waitCount(page, sel, 5);
    const w = await page.locator(`${sel} .m-pname`).first().evaluate(e => e.getBoundingClientRect().width);
    assert(w >= 100, `${hash}: the name column is ${Math.round(w)}px wide on a 390px phone`);
    assert(await noHorizontalScroll(page), `${hash} scrolls sideways on a phone`);
    await page.close();
  }
  return null;
});

check("menu: the Transfer Portal searches players and schools", async ctx => {
  const page = await openMenuIn(ctx, "#/portal", PLAYED);
  await waitCount(page, "button.m-row--portal", 20);
  const first = (await page.locator("button.m-row--portal .m-pmeta").first().innerText()).split("→")[1].trim();
  await page.fill("#m-tq", first);
  await page.waitForFunction(() => /^\d[\d,]* of \d[\d,]*$/.test(document.querySelector("#m-tcount").textContent.trim()), null, { timeout: 10000 });
  const shown = await page.locator("button.m-row--portal").count();
  assert(shown >= 1, "the search found no move");
  const all = Number((await text(page, "#m-tcount")).match(/of ([\d,]+)/)[1].replace(/,/g, ""));
  assert(all < 5000, `the count after a search is ${all}`);
  await page.fill("#m-tq", "zzzz-nobody");
  await page.waitForFunction(() => document.querySelector("#m-trows .m-empty"), null, { timeout: 10000 });
  return page;
});

check(`menu: The Season lists the games still to play and the biggest changes since last year; a played season has the changes and no games to circle`, async ctx => {
  const page = await openMenuIn(ctx, "#/season", CURRENT);
  // The list is the best 25 of the games left, so its length is what the schedule still holds: 25 all autumn, 1 (Army-Navy) after
  // the conference championships, 0 once the season is played.
  const sched = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data", `schedules_${CURRENT}.json`), "utf8"));
  const left = new Set(Object.values(sched).flat().filter(g => g.result == null && g.opp_is_fbs).map(g => g.game_id)).size;
  await waitCount(page, "button.m-row--moves", 16);
  const listed = await page.locator("button.m-row--circle").count();
  assert(listed === Math.min(25, left), `${listed} games to circle, ${left} left on the schedule`);
  const quality = (await page.locator("button.m-row--circle .m-num").allInnerTexts()).map(Number);
  assert(quality.every((q, i) => i === 0 || q <= quality[i - 1]), `games not best first: ${quality}`);
  assert(await page.locator("button.m-row--moves").count() === 16, "not eight gains and eight falls");
  const past = await openMenuIn(ctx, "#/season", PLAYED - 1);
  await waitCount(past, "button.m-row--moves", 16);
  assert(await past.locator("button.m-row--circle").count() === 0, "a finished season lists games to circle");
  return page;
});

check("menu: Home carries storylines computed from the data, each a link to the team or player and to its full list", async ctx => {
  const page = await openMenuIn(ctx, "#/home", PLAYED);
  await page.waitForFunction(() => document.querySelectorAll("#m-stories .m-story").length >= 4, null, { timeout: 60000 });
  const tags = await page.locator("#m-stories .m-story-tag").allInnerTexts();
  for (const want of ["HIDDEN GEM", "OVER EXPECTATIONS", "RECRUITING, GRADED"]) assert(tags.includes(want), `no ${want} storyline in ${tags}`);
  const more = await page.locator('#m-stories button.m-chip[data-to^="#/research/"]').count();
  assert(more >= 4, `${more} buttons to a full list`);
  await page.locator('#m-stories .m-row--story').first().click();
  await page.waitForFunction(() => /^#\/(team|player)\//.test(location.hash), null, { timeout: 15000 });
  const live = await openMenuIn(ctx, "#/home", CURRENT);
  await live.waitForFunction(() => document.querySelectorAll("#m-stories .m-story").length >= 5, null, { timeout: 60000 });
  assert((await live.locator("#m-stories .m-story-tag").allInnerTexts()).includes("BREAKOUT WATCH"), `no breakout watch on ${CURRENT}`);
  return page;
});

check("menu: the quick menu offers the team's Ratings and Talent vs Production, and carries the version and the data credit", async ctx => {
  const page = await openMenu(ctx, "#/team/52");
  await waitCount(page, "[data-follow]", 1);
  await page.locator("#m-more").click();
  await page.waitForSelector(".m-overlay", { timeout: 10000 });
  const labels = await page.locator(".m-overlay .m-item-label").allInnerTexts();
  assert(labels.some(l => /^Ratings$/i.test(l.trim())), "no Ratings in the quick menu");
  assert(labels.some(l => /Talent vs Production/i.test(l)), "no Talent vs Production in the quick menu");
  const credit = await page.locator(".m-overlay .m-ovl-credit").innerText();
  assert(/collegefootballdata\.com/i.test(credit) && /v\d+\.\d+/.test(credit), `credit line: ${credit}`);
  assert(await page.locator('.m-overlay .m-ovl-credit a[href^="https://collegefootballdata.com"]').count() === 1, "no link to the data source");
  return page;
});


const selected = checks.filter(c => !ONLY || c.name.startsWith(ONLY));
const t0 = Date.now();
for (const c of selected) {
  // A fresh context per check: no localStorage, cache or listeners leak between
  // checks, so a failure is attributable to the check that reports it.
  const ctx = await browser.newContext();
  let page = null, status = "PASS", detail = "";
  const t = Date.now();
  try {
    page = await c.fn(ctx);
    const problems = page?.problems || [];
    if (problems.length) { status = "FAIL"; detail = [...new Set(problems)].slice(0, 5).join("\n      "); }
  } catch (e) {
    status = "FAIL";
    detail = e instanceof Fail ? e.message : `${e.name}: ${e.message.split("\n")[0]}`;
  }
  await ctx.close();
  results.push({ name: c.name, status, detail, ms: Date.now() - t });
  console.log(`${status === "PASS" ? "  ok  " : " FAIL "} ${c.name} (${((Date.now() - t) / 1000).toFixed(1)}s)` +
    (detail ? `\n      ${detail}` : ""));
}

await browser.close();
server.close();

const failed = results.filter(r => r.status === "FAIL");
console.log(`\n${results.length - failed.length}/${results.length} passed in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
fs.writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "last-run.json"),
  JSON.stringify({ at: new Date().toISOString(), results }, null, 2));
process.exit(failed.length);

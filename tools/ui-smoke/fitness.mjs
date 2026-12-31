// fitness.mjs — how the menu loads and behaves on a laptop and on a phone, in both themes. Dev-only and report-only (exit 0):
// a measurement to fix from, not a gate (a gate would ship in its own release, CLAUDE.md §3).
//
//   cd tools/ui-smoke && node fitness.mjs              every section
//   node fitness.mjs --only=load                       one section: load | theme | keys | reflow | motion
//
// Sections
//   load    first visit and repeat visit to the main screens. Laptop: no throttling. Phone: 375 px, 4x CPU slowdown and a
//           "fast 3G"-class link (1.6 Mb/s down, 150 ms round trip; Lighthouse's mobile setting). The server gzips, as GitHub
//           Pages does, so the bytes are what a reader downloads. "content" is the time until the screen has drawn its rows.
//   theme   switches dark -> light with the page's own button, and compares every coloured SVG mark and every element with an
//           inline colour against a fresh light load. A difference means a JS-computed colour missed onThemeChange().
//   keys    tabs through each screen and checks every focused control shows a visible focus ring.
//   reflow  320 px wide (what 400% zoom on a 1280 px laptop leaves): nothing may scroll sideways (WCAG 1.4.10).
//   motion  with "reduce motion" on, no animation or transition may run longer than 0.1 s.
//
// What it cannot see: a screen reader's announcements, real devices' GPUs, the CDN's cache, and a cold DNS lookup.

import { chromium } from "playwright-core";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(HERE, "..", "..");
const ONLY = (process.argv.find(a => a.startsWith("--only=")) || "").slice(7);
const run = s => !ONLY || ONLY === s;
const ONLY_ROUTE = (process.argv.find(a => a.startsWith("--route=")) || "").slice(8);   // one load route, e.g. --route=#/players

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".webp": "image/webp" };
const GZ = new Set([".html", ".js", ".css", ".json", ".svg"]);

// A static server that gzips text as GitHub Pages does, and lets the browser cache for ten minutes as Pages does.
function startServer() {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (rel.endsWith("/")) rel += "index.html";
    const file = path.join(APP_ROOT, rel);
    if (!file.startsWith(APP_ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    const ext = path.extname(file);
    const head = { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": "max-age=600" };
    if (GZ.has(ext) && /gzip/.test(req.headers["accept-encoding"] || "")) {
      res.writeHead(200, { ...head, "Content-Encoding": "gzip" });
      fs.createReadStream(file).pipe(zlib.createGzip({ level: 6 })).pipe(res);
    } else { res.writeHead(200, head); fs.createReadStream(file).pipe(res); }
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve(server)));
}

const server = await startServer();
const BASE = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel: "chrome", headless: true });
const report = { generated_at: new Date().toISOString() };
const drawn = () => document.querySelector("#m-stage")?.children.length > 0
  && !document.querySelector("#m-stage")?.classList.contains("is-loading");

async function context({ phone = false, mode = "dark", season = "2026", reduced = false } = {}) {
  const ctx = await browser.newContext({
    viewport: phone ? { width: 375, height: 740 } : { width: 1280, height: 800 },
    deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, reducedMotion: reduced ? "reduce" : "no-preference" });
  await ctx.addInitScript(([m, y]) => { try { localStorage.setItem("cfb-menu-mode", m); localStorage.setItem("cfb-menu-season", y); } catch (e) { /* defaults */ } }, [mode, season]);
  return ctx;
}

// ── load ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const LOAD_ROUTES = ONLY_ROUTE ? [ONLY_ROUTE] : ["#/apps", "#/home", "#/rankings", "#/standings", "#/conferences", "#/players", "#/team/52", "#/team/52/roster",
  "#/player/105817/81", "#/portal", "#/whatif"];
if (run("load")) {
  report.load = [];
  for (const phone of [false, true]) {
    const ctx = await context({ phone });
    for (const route of LOAD_ROUTES) {
      const row = { device: phone ? "phone" : "laptop", route };
      for (const visit of ["first", "repeat"]) {
        const page = await ctx.newPage();
        const cdp = await ctx.newCDPSession(page);
        if (visit === "first") await cdp.send("Network.clearBrowserCache");
        if (phone) {
          await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 0.75e6 / 8 });
          await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
        }
        let bytes = 0;
        cdp.on("Network.loadingFinished", e => { bytes += e.encodedDataLength; });
        await cdp.send("Network.enable");
        const t0 = Date.now();
        try {
          await page.goto(`${BASE}/menu.html${route}`, { waitUntil: "commit", timeout: 120000 });
          await page.waitForFunction(drawn, null, { timeout: 120000, polling: 50 });
          const content = Date.now() - t0;
          await page.waitForLoadState("networkidle", { timeout: 120000 });
          row[visit] = { content_ms: content, idle_ms: Date.now() - t0, kb: Math.round(bytes / 1024) };
        } catch (err) { row[visit] = { error: String(err).slice(0, 120) }; }
        await page.close();
      }
      report.load.push(row);
      const f = row.first, r = row.repeat;
      console.log(`load ${row.device.padEnd(6)} ${route.padEnd(22)} first ${f.content_ms ?? "ERR"} ms (${f.kb ?? "-"} KB)  repeat ${r.content_ms ?? "ERR"} ms (${r.kb ?? "-"} KB)`);
    }
    await ctx.close();
  }
}

// ── theme ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const THEME_ROUTES = ["#/home", "#/rankings", "#/conferences/teams", "#/conferences/years", "#/team/52", "#/map",
  "#/team/52/history", "#/player/105817/81", "#/player/105817/81/career", "#/scatter", "#/playoff", "#/standings"];
const paint = () => {
  const out = [];
  const els = [...document.querySelectorAll("#m-stage svg *, #m-stage [style*='color'], #m-stage [style*='background'], #m-stage canvas")];
  for (const el of els) {
    const cs = getComputedStyle(el);
    out.push([el.tagName, el.getAttribute("class") || "", cs.fill, cs.stroke, cs.color, cs.backgroundColor].join("|"));
  }
  return out;
};
if (run("theme")) {
  report.theme = [];
  for (const route of THEME_ROUTES) {
    const ctx = await context({ mode: "dark" });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/menu.html${route}`, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForFunction(drawn, null, { timeout: 30000 });
    await page.waitForTimeout(600);
    const darkPaint = await page.evaluate(paint);
    const btn = page.locator("button", { hasText: /^Light$/ }).first();
    await btn.click();
    await page.waitForTimeout(800);
    const switched = await page.evaluate(paint);
    await ctx.close();
    const ctx2 = await context({ mode: "light" });
    const p2 = await ctx2.newPage();
    await p2.goto(`${BASE}/menu.html${route}`, { waitUntil: "networkidle", timeout: 60000 });
    await p2.waitForFunction(drawn, null, { timeout: 30000 });
    await p2.waitForTimeout(600);
    const fresh = await p2.evaluate(paint);
    await ctx2.close();
    const freshSet = new Set(fresh);
    const stale = [...new Set(switched.filter(x => !freshSet.has(x) && darkPaint.includes(x)))];
    report.theme.push({ route, marks: switched.length, fresh: fresh.length, stale: stale.length, examples: stale.slice(0, 5) });
    console.log(`theme ${route.padEnd(26)} ${switched.length} coloured marks; ${stale.length} kept their dark colour after the switch${stale.length ? "  e.g. " + stale.slice(0, 2).join(" ; ") : ""}`);
  }
}

// ── keys ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const KEY_ROUTES = ["#/apps", "#/home", "#/rankings", "#/team/52", "#/team/52/roster", "#/player/105817/81", "#/portal", "#/conferences"];
if (run("keys")) {
  report.keys = [];
  for (const mode of ["dark", "light"]) {
    const ctx = await context({ mode });
    for (const route of KEY_ROUTES) {
      const page = await ctx.newPage();
      await page.goto(`${BASE}/menu.html${route}`, { waitUntil: "networkidle", timeout: 60000 });
      await page.waitForFunction(drawn, null, { timeout: 30000 });
      await page.waitForTimeout(500);
      const misses = {};
      let tabbed = 0;
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press("Tab");
        const r = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return null;
          // A ring is what focus ADDS: compare the focused style with the same element unfocused (a shadow it always has is not one).
          const look = () => { const c = getComputedStyle(el); return [c.outlineStyle !== "none" ? c.outlineWidth + c.outlineColor : "", c.boxShadow, c.backgroundColor, c.borderColor].join("|"); };
          const focused = look();
          el.blur(); const plain = look(); el.focus({ preventScroll: true });
          const ring = focused !== plain;
          return { ring, sig: `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 2).join(".")}`, text: (el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 30) };
        });
        if (!r) continue;
        tabbed++;
        if (!r.ring) misses[r.sig] = r.text;
      }
      report.keys.push({ route, mode, tabbed, no_ring: misses });
      console.log(`keys  ${mode.padEnd(5)} ${route.padEnd(22)} ${tabbed} stops; ${Object.keys(misses).length ? "no visible ring on " + JSON.stringify(misses) : "every stop shows a ring"}`);
      await page.close();
    }
    await ctx.close();
  }
}

// ── reflow ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const REFLOW_ROUTES = ["#/apps", "#/start", "#/home", "#/rankings", "#/standings", "#/conferences", "#/conferences/teams", "#/conferences/years",
  "#/players", "#/team/52", "#/team/52/roster", "#/team/52/depth", "#/team/52/schedule", "#/map", "#/player/105817/81",
  "#/portal", "#/whatif", "#/changes"];
if (run("reflow")) {
  report.reflow = [];
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("cfb-menu-season", "2026"); } catch (e) { /* default */ } });
  for (const route of REFLOW_ROUTES) {
    const page = await ctx.newPage();
    await page.goto(`${BASE}/menu.html${route}`, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForFunction(drawn, null, { timeout: 30000 });
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const over = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      const wide = [...document.querySelectorAll("#m-stage *")].filter(e => e.getBoundingClientRect().right > innerWidth + 2
        && !e.closest("[style*='overflow'], .m-scroll, .m-hscroll, table, svg")).slice(0, 3).map(e => `${e.tagName.toLowerCase()}.${[...e.classList].join(".")}`);
      return { over, wide };
    });
    report.reflow.push({ route, ...r });
    console.log(`reflow 320px ${route.padEnd(24)} ${r.over > 0 ? `scrolls sideways by ${r.over}px  ${r.wide.join(" ")}` : "fits"}`);
    await page.close();
  }
  await ctx.close();
}

// ── motion ────────────────────────────────────────────────────────────────────────────────────────────────────────────
if (run("motion")) {
  report.motion = [];
  const ctx = await context({ reduced: true });
  for (const route of ["#/apps", "#/home", "#/rankings", "#/team/52", "#/player/105817/81"]) {
    const page = await ctx.newPage();
    await page.goto(`${BASE}/menu.html${route}`, { waitUntil: "commit", timeout: 60000 });
    await page.waitForTimeout(150);
    const long = await page.evaluate(() => document.getAnimations()
      .map(a => ({ d: a.effect?.getComputedTiming?.().duration || 0, n: a.animationName || a.transitionProperty || "anim", el: a.effect?.target?.className?.toString().slice(0, 40) }))
      .filter(a => a.d > 100));
    report.motion.push({ route, long: long.length, examples: long.slice(0, 3) });
    console.log(`motion ${route.padEnd(22)} ${long.length ? `${long.length} animations over 0.1 s: ${JSON.stringify(long.slice(0, 2))}` : "none over 0.1 s"}`);
    await page.close();
  }
  await ctx.close();
}

fs.writeFileSync(path.join(HERE, "fitness-report.json"), JSON.stringify(report, null, 1));
await browser.close();
server.close();

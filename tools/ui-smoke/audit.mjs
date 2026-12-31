// Page audit (v4.60): visit every screen of every app in three seasons at desktop and phone widths and report, per screen,
// script errors, failed requests, sideways overflow, text under 12px, "undefined"/"NaN"/"null" shown as text, empty screens,
// and how many bytes it downloaded. Read-only: it clicks nothing but the first row of a roster to reach a player card.
//   node audit.mjs                                   # against a local server on the app folder
//   node audit.mjs https://colemccall.github.io/cfb-analytics-app   # against the live site
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
let BASE = process.argv[2];
let srv = null;
if (!BASE) {
  const types = { ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".html": "text/html", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
  srv = http.createServer((q, r) => {
    const f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "Content-Type": types[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
  }).listen(0);
  BASE = `http://127.0.0.1:${srv.address().port}`;
}

const TEAM = 13;   // Boise State, the owner's team
const SCREENS = [
  ["menu.html", "#/apps"], ["menu.html", "#/start"], ["menu.html", "#/guide"], ["menu.html", "#/methods"], ["menu.html", "#/research"], ["menu.html", "#/changes"],
  ["season.html", "#/home"], ["season.html", "#/rankings"], ["season.html", "#/standings"], ["season.html", "#/conferences"],
  ["season.html", "#/conferences/teams"], ["season.html", "#/conferences/years"], ["season.html", "#/playoff"], ["season.html", "#/season"],
  ["season.html", "#/compare"], ["season.html", "#/players"], ["season.html", "#/scatter"], ["season.html", "#/map"],
  ["dynasty.html", "#/team"], ["dynasty.html", `#/team/${TEAM}`], ["dynasty.html", `#/team/${TEAM}/roster`], ["dynasty.html", `#/team/${TEAM}/depth`],
  ["dynasty.html", `#/team/${TEAM}/ratings`], ["dynasty.html", `#/team/${TEAM}/schedule`], ["dynasty.html", `#/team/${TEAM}/recruiting`],
  ["dynasty.html", `#/team/${TEAM}/transfers`], ["dynasty.html", `#/team/${TEAM}/history`], ["dynasty.html", "PLAYER"],
  ["whatif.html", "#/whatif/start"],
  ["recruiting.html", "#/portal"], ["recruiting.html", "#/board"], ["recruiting.html", "#/recruiting"], ["recruiting.html", "#/recruiting/prospects"],
  ["recruiting.html", "#/portal-results"],
];
const SEASONS = [2026, 2027, 2015];
const VIEWS = [["desktop", 1280, 860], ["phone", 390, 844]];

const browser = await chromium.launch({ channel: "chrome" });
const rows = [];
for (const [vname, w, h] of VIEWS) {
  for (const season of SEASONS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(s => {
      try { localStorage.setItem("cfb-menu-season", String(s)); localStorage.setItem("cfb-menu-team", "13"); } catch (e) {}   // every page opens in the audited season, following Boise State
      try { localStorage.setItem("cfb-whatif-toured", "1"); } catch (e) {}
    }, season);
    const page = await ctx.newPage();
    let errs = [], bytes = 0;
    page.on("pageerror", e => errs.push("pageerror: " + e.message.split("\n")[0]));
    page.on("console", m => { if (m.type() === "error") errs.push("console: " + m.text().slice(0, 160)); });
    page.on("response", async r => {
      if (r.status() >= 400) errs.push(`${r.status()} ${r.url().replace(BASE, "")}`);
      const len = Number(r.headers()["content-length"] || 0); bytes += len;
    });
    let playerHash = null;
    for (const [file, hash0] of SCREENS) {
      let hash = hash0;
      if (hash === "PLAYER") { if (!playerHash) continue; hash = playerHash; }
      errs = []; bytes = 0;
      const url = `${BASE}/${file}${hash}`;
      try {
        await page.goto(url, { waitUntil: "domcontentloaded" });
        await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(400);
      } catch (e) { errs.push("goto: " + e.message.split("\n")[0]); }
      const info = await page.evaluate(() => {
        const main = document.querySelector("main, #m-stage, .m-stage") || document.body;
        const vw = document.documentElement.clientWidth;
        const wide = document.documentElement.scrollWidth > vw + 1;
        const offenders = wide ? [...document.querySelectorAll("body *")].filter(e => { const r = e.getBoundingClientRect(); return r.right > vw + 1 && r.width > 0 && getComputedStyle(e).position !== "fixed"; })
          .slice(0, 3).map(e => (e.className && typeof e.className === "string" ? "." + e.className.split(" ")[0] : e.tagName)) : [];
        const small = new Set();
        for (const e of main.querySelectorAll("*")) {
          if (!e.childNodes.length || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
          const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") continue;
          const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
          if (parseFloat(cs.fontSize) < 11.5) small.add((typeof e.className === "string" && e.className ? "." + e.className.split(" ")[0] : e.tagName) + " " + cs.fontSize);
        }
        const text = main.innerText || "";
        const bad = (text.match(/\b(undefined|NaN|null|\[object Object\])\b/g) || []).slice(0, 3);
        const empties = [...main.querySelectorAll(".m-empty")].filter(e => e.offsetParent).map(e => e.innerText.slice(0, 90));
        return { wide, offenders, small: [...small].slice(0, 4), bad, empties, chars: text.trim().length, title: document.querySelector("h1, .m-title")?.innerText?.slice(0, 40) || "" };
      }).catch(e => ({ evalError: e.message }));
      if (file === "dynasty.html" && hash0.endsWith("/roster") && !playerHash) {
        playerHash = await page.evaluate(() => document.querySelector("button.m-row[data-to*='player']")?.dataset.to || null).catch(() => null);
      }
      rows.push({ view: vname, season, screen: `${file.replace(".html", "")}${hash0 === "PLAYER" ? "#player" : hash0}`, kb: Math.round(bytes / 1024), errs: [...new Set(errs)], ...info });
    }
    await ctx.close();
  }
}
await browser.close();
if (srv) srv.close();

fs.writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "audit-report.json"), JSON.stringify(rows, null, 1));
let problems = 0;
for (const r of rows) {
  const issues = [];
  if (r.evalError) issues.push("eval: " + r.evalError);
  if (r.errs.length) issues.push("errors: " + r.errs.join(" | "));
  if (r.wide) issues.push("sideways overflow: " + r.offenders.join(", "));
  if (r.small?.length) issues.push("text under 12px: " + r.small.join(", "));
  if (r.bad?.length) issues.push("shows " + r.bad.join(", "));
  if (r.chars < 40) issues.push(`nearly empty (${r.chars} chars)`);
  if (issues.length) { problems++; console.log(`${r.view.padEnd(7)} ${r.season} ${r.screen.padEnd(34)} ${issues.join(" ; ")}`); }
}
const shown = rows.filter(r => r.empties?.length);
console.log(`\n${rows.length} screen visits, ${problems} with a problem. Empty-state messages shown on ${shown.length}:`);
for (const r of shown.filter(r => r.view === "desktop")) console.log(`  ${r.season} ${r.screen}: ${r.empties.join(" / ")}`);

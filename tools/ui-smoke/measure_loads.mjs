// Measures the data files each screen fetches on a cold visit (hub plan phase 4). Usage: node measure_loads.mjs [route ...]
import { chromium } from "playwright-core";
const routes = process.argv.slice(2).length ? process.argv.slice(2) : ["#/apps", "#/home", "#/team/13", "#/roster", "#/rankings", "#/standings", "#/players", "#/portal27", "#/team/13/outlook", "#/player/4433971"];
const b = await chromium.launch({ channel: "chrome" });
for (const r of routes) {
  const ctx = await b.newContext();
  await ctx.addInitScript(() => { localStorage.setItem("cfb-menu-team", "13"); });
  const p = await ctx.newPage(); await p.setViewportSize({ width: 1280, height: 800 });
  const files = new Map();
  p.on("response", async res => { const u = new URL(res.url()); if (!u.pathname.includes("/data/")) return; try { const body = await res.body(); files.set(u.pathname.replace(/.*\/data\//, ""), body.length); } catch (e) {} });
  await p.goto("http://localhost:8765/menu.html" + r);
  await p.waitForLoadState("networkidle"); await p.waitForTimeout(1500);
  const tot = [...files.values()].reduce((a, x) => a + x, 0);
  const top = [...files.entries()].sort((a, x) => x[1] - a[1]).slice(0, 6).map(([f, n]) => `${f} ${(n / 1e6).toFixed(2)}`).join(", ");
  console.log(`${r.padEnd(20)} ${(tot / 1e6).toFixed(1).padStart(5)} MB  ${files.size} files | ${top}`);
  await ctx.close();
}
await b.close();

import { chromium } from "playwright-core"; import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const ROOT = path.resolve("..", ".."); const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".json") ? "application/json" : "text/html" }); fs.createReadStream(f).pipe(r); }).listen(0);
const b = await chromium.launch({ channel: "chrome" });
for (const [w, h] of [[1400, 950], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } }); const pg = await ctx.newPage(); const errs = [];
  pg.on("pageerror", e => errs.push(e.message)); pg.on("console", m => m.type() === "error" && errs.push(m.text())); pg.on("response", r => r.status() >= 400 && errs.push(r.status() + " " + r.url()));
  const S = async n => pg.screenshot({ path: `shots/walk_${w}_${n}.png` }); const step = async (n, fn) => { try { await fn(); await pg.waitForTimeout(350); await S(n); console.log(w, "ok", n); } catch (e) { console.log(w, "FAIL", n, e.message.split("\n")[0]); await S(n + "_fail"); } };
  await pg.goto(`http://127.0.0.1:${srv.address().port}/whatif.html`);
  await step("01tour", () => pg.waitForSelector("[data-tour]"));
  await step("02start", () => pg.locator('[data-tour="close"]').click());
  await step("03bteam", async () => { await pg.fill("#m-wi-q", "boise"); await pg.locator("#m-wi-teams .m-tile").first().click(); await pg.waitForSelector("#m-wi-games [data-add]"); });
  await step("04edit", () => pg.locator("#m-wi-games button.m-row--wi", { hasText: "Western Michigan" }).click());
  await step("05opp", () => pg.locator("[data-replace]").first().click());
  await step("06pick", async () => { await pg.fill("#m-wi-oq", "northern ill"); await pg.locator("[data-opp]").first().click(); });
  await step("07win", () => pg.locator('[data-win][aria-pressed="false"]').first().click());
  await step("08review", () => pg.locator('[data-act="review"]').click());
  await step("09result", () => pg.locator('[data-act="confirm"]').click());
  await step("10ripple", () => pg.locator('[data-view="ripple"]').click());
  await step("11done", () => pg.locator('[data-act="close"]').click());
  await step("12add", async () => { await pg.locator("[data-add]").click(); await pg.fill("#m-wi-oq", "oregon"); await pg.locator("[data-opp]").first().click(); });
  await step("13addwin", async () => { await pg.locator('[data-win][aria-pressed="false"]').first().click(); await pg.locator('[data-act="review"]').click(); await pg.locator('[data-act="confirm"]').click(); });
  await step("14close", () => pg.locator('[data-act="close"]').click());
  await step("15week", async () => { await pg.locator(".m-tab", { hasText: /by week/i }).click(); await pg.waitForSelector("#m-wi-cards .m-wi-card"); });
  await step("16remove", async () => { await pg.locator("#m-wi-cards .m-wi-card:not(.is-changed)").first().click(); await pg.locator("[data-remove]").click(); await pg.locator('[data-act="review"]').click(); await pg.locator('[data-act="confirm"]').click(); await pg.locator('[data-act="close"]').click(); });
  await step("17reload", async () => { await pg.reload(); await pg.waitForSelector("#m-wi-scenario [data-undo]"); console.log("  changes after reload", await pg.locator("#m-wi-scenario [data-undo]").count(), "url", pg.url().replace(/^.*\//, "")); });
  console.log(w, "errors:", errs.length ? errs : "none"); await ctx.close();
}
await b.close(); srv.close();

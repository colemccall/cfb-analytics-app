import { chromium } from "playwright-core";
const b = await chromium.launch({ channel: "chrome" }); const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
const routes = process.argv.slice(2); const out = [];
for (const r of routes) {
  await p.goto(`http://127.0.0.1:8765/${r}`); await p.waitForTimeout(2500);
  out.push(await p.evaluate(r => { const s = document.querySelector(".m-stage"); const c = document.querySelector("#m-crumb"); return `${r.padEnd(34)} content at ${Math.round(s.getBoundingClientRect().top)}px  crumb ${c.hidden || !c.offsetHeight ? "hidden" : JSON.stringify(c.textContent)}`; }, r));
}
console.log(out.join("\n")); await b.close();

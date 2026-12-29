// tools/contrast-check.mjs — enforces the v3.1 readability floors.
//
//   node tools/contrast-check.mjs
//
// Parses the token blocks in css/styles.css (dark :root + [data-theme="light"])
// and the domain palettes in js/config.js, computes WCAG 2.x contrast ratios,
// and exits 1 with a failure table if any floor is broken:
//
//   text        ≥ 7.0 on every surface
//   text-muted  ≥ 4.5 on every surface
//   border      ≥ 1.8 vs surface and bg
//   border-strong ≥ 3.0 vs surface and bg
//   voice       ≥ 4.5 on bg and surface
//   data colors (positive/negative/info/projected) ≥ 4.5 on surface
//   rating-ramp fills: ≥ 3.0 vs their luminance-guarded text color,
//                      and ≥ 4.5 as text on surface (they're used both ways)
//   position colors:   ≥ 3.0 vs their luminance-guarded text color (fill use)

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// ── Color math ──────────────────────────────────────────────────────────────
function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map(c => c + c).join("") : h;
  return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
}
function channelLum(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(channelLum);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}
// Mirrors ratingTextColor() in config.js: black or white, whichever has the higher contrast with the fill (v4.26.1; the
// perceived-luminance cut at 140 it replaced picked white on fills where white failed AA).
function guardText(hex) {
  return contrast(hex, "#000000") >= contrast(hex, "#ffffff") ? "#000000" : "#ffffff";
}

// ── Parse CSS token blocks ──────────────────────────────────────────────────
const css = readFileSync(join(root, "css", "styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function collectTokens(selectorRe) {
  const tokens = {};
  const blockRe = new RegExp(`${selectorRe}\\s*\\{([^}]*)\\}`, "g");
  for (const m of css.matchAll(blockRe)) {
    for (const decl of m[1].matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) {
      tokens[decl[1]] = decl[2].trim();
    }
  }
  return tokens;
}

const darkRaw = collectTokens(":root");

// Resolve var() references (two passes is plenty for our depth-1 aliases)
function resolve(tokens) {
  const out = { ...tokens };
  for (let pass = 0; pass < 2; pass++) {
    for (const [k, v] of Object.entries(out)) {
      out[k] = v.replace(/var\(--([\w-]+)\)/g, (_, name) => out[name] ?? `var(--${name})`);
    }
  }
  return out;
}
// ── Load config palettes via vm ─────────────────────────────────────────────
const configSrc = readFileSync(join(root, "js", "config.js"), "utf8") +
  "\n; globalThis.__CFG = CONFIG;";
const sandbox = {
  document: {
    readyState: "complete",
    addEventListener() {},
    documentElement: { getAttribute: () => null, setAttribute() {} },
  },
  window: {},
  console,
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(configSrc, sandbox);
const CFG = sandbox.__CFG;

// One entry per CONFIG.THEMES row: the first is :root, the rest inherit :root and
// override it in [data-theme="<id>"]. A new skin is therefore held to the same
// floors without touching this file.
const themes = {};
CFG.THEMES.forEach((th, i) => {
  themes[th.id] = resolve(i === 0 ? darkRaw
    : { ...darkRaw, ...collectTokens(`\\[data-theme="${th.id}"\\]`) });
});

// ── Checks ──────────────────────────────────────────────────────────────────
const failures = [];
function check(theme, label, fg, bg, floor) {
  if (!/^#[0-9a-fA-F]{3,6}$/.test(fg) || !/^#[0-9a-fA-F]{3,6}$/.test(bg)) {
    failures.push([theme, label, `non-hex pair (${fg} / ${bg})`, `≥${floor}`]);
    return;
  }
  const ratio = contrast(fg, bg);
  if (ratio < floor) {
    failures.push([theme, label, ratio.toFixed(2), `≥${floor}`]);
  }
}

for (const [themeName, t] of Object.entries(themes)) {
  const surfaces = ["bg", "surface", "surface-deep", "surface-lift"];
  for (const s of surfaces) {
    check(themeName, `text on --${s}`, t["text"], t[s], 7.0);
    check(themeName, `text-muted on --${s}`, t["text-muted"], t[s], 4.5);
  }
  for (const s of ["surface", "bg"]) {
    check(themeName, `border vs --${s}`, t["border"], t[s], 1.8);
    check(themeName, `border-strong vs --${s}`, t["border-strong"], t[s], 3.0);
  }
  check(themeName, "voice on --bg", t["voice"], t["bg"], 4.5);
  check(themeName, "voice on --surface", t["voice"], t["surface"], 4.5);
  for (const dc of ["positive", "negative", "info", "projected"]) {
    check(themeName, `${dc} on --surface`, t[dc], t["surface"], 4.5);
  }

  // Domain palettes from config.js
  for (const [min, fill] of CFG.RATING_RAMP[themeName]) {
    check(themeName, `ramp[${min}] fill vs guarded text`, guardText(fill), fill, 4.5);   // 12-14px bold badge text is normal text (v4.26.1; was 3.0)
    check(themeName, `ramp[${min}] as text on --surface`, fill, t["surface"], 4.5);
  }
  for (const [pos, fill] of Object.entries(CFG.POS_COLORS[themeName])) {
    check(themeName, `pos ${pos} fill vs guarded text`, guardText(fill), fill, 4.5);   // was 3.0, the large-text floor
  }
}

// ── Team colours: the guard writes a team's monogram text on its own colour (ui.js _monogramHtml) ────
{
  const teams = JSON.parse(readFileSync(join(root, "data", "teams.json"), "utf8"));
  for (const t of teams) {
    if (/^#[0-9a-fA-F]{6}$/.test(t.color || "")) check("teams", `${t.school} monogram vs guarded text`, guardText(t.color), t.color, 4.5);
  }
}

// ── The menu (css/menu.css): its own token blocks, one per mode, the same floors ────
// The menu is the primary front end with its own palette (--m-*) and two modes, dark and
// light, so both are checked here rather than as site themes. Text 7:1 on every field and
// panel colour, muted 4.5:1, dark ink on the silver buttons 7:1, white on the red selection
// fill 7:1, and the red-as-text accent 4.5:1 on the panels it is drawn over.
{
  const menuCss = readFileSync(join(root, "css", "menu.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const grab = re => {
    const b = menuCss.match(re), out = {};
    if (b) for (const decl of b[1].matchAll(/--(m-[\w-]+)\s*:\s*([^;]+);/g)) out[decl[1]] = decl[2].trim();
    return out;
  };
  const base = grab(/\.menu-app\s*\{([^}]*)\}/);
  if (!Object.keys(base).length) failures.push(["menu", "css/menu.css has no .menu-app token block", "-", "-"]);
  const modes = { dark: base, light: { ...base, ...grab(/\.menu-app\[data-mode="light"\]\s*\{([^}]*)\}/) } };
  for (const [mode, m] of Object.entries(modes)) {
    const name = `menu-${mode}`;
    for (const f of ["m-bg-0", "m-bg-1", "m-panel-top", "m-panel-bot"]) {
      check(name, `text on --${f}`, m["m-text"], m[f], 7.0);
      check(name, `muted on --${f}`, m["m-muted"], m[f], 4.5);
      check(name, `accent on --${f}`, m["m-accent"], m[f], 4.5);
    }
    check(name, "on-hot on --m-hot", m["m-on-hot"], m["m-hot"], 7.0);
    check(name, "on-hot on --m-hot-2", m["m-on-hot"], m["m-hot-2"], 7.0);
    check(name, "btn-text on --m-btn-top", m["m-btn-text"], m["m-btn-top"], 7.0);
    check(name, "btn-text on --m-btn-bot", m["m-btn-text"], m["m-btn-bot"], 7.0);
    check(name, "ink on --m-text (key glyphs)", m["m-bg-0"], m["m-text"], 7.0);
    check(name, "ink on --m-muted (bumpers)", m["m-bg-0"], m["m-muted"], 4.5);
    check(name, "line vs --m-panel-bot", m["m-line"], m["m-panel-bot"], 1.8);
    // v4.39: each app's colour marks where you are (a dot and an underline in the bars, never text): non-text contrast, 3:1
    // (WCAG 1.4.11), on the app bar's ground and the page's.
    for (const app of ["dynasty", "season", "whatif", "recruiting", "library"]) {
      for (const f of ["m-panel-bot", "m-bg-0", "m-bg-1"]) check(name, `app-${app} mark on --${f}`, m[`m-app-${app}`], m[f], 3.0);
    }
    // v4.26: the data colours (styles.css) are drawn on the menu's grounds too, not only on --surface: the light-mode green
    // passed on --surface and measured 3.6 to 3.9:1 on the menu's light panels (tools/ui-smoke/a11y.mjs).
    const site = themes[mode] || {};
    for (const dc of ["positive", "negative", "info", "projected"])
      for (const f of ["m-bg-0", "m-bg-1", "m-panel-top", "m-panel-bot"]) check(name, `${dc} on --${f}`, site[dc], m[f], 4.5);
  }
}

// ── Report ──────────────────────────────────────────────────────────────────
if (failures.length) {
  console.error("CONTRAST FLOOR FAILURES\n");
  console.error("theme  | pair                                | ratio | floor");
  console.error("-------|-------------------------------------|-------|------");
  for (const [theme, label, ratio, floor] of failures) {
    console.error(`${theme.padEnd(6)} | ${label.padEnd(35)} | ${String(ratio).padEnd(5)} | ${floor}`);
  }
  console.error(`\n${failures.length} failure(s).`);
  process.exit(1);
}
console.log(`contrast-check: all floors green (${Object.keys(themes).join(" + ")}, tokens + domain palettes; menu dark + light).`);

// menuFocus.js — the highlighted item: which row a screen's side panel is showing.
//
// Many screens have a panel that describes one row of a list (Rankings' team preview, a roster's player head, the class map). The
// row under the mouse, or the one the keyboard's Tab reached, is the highlighted one: it carries .is-selected and announces itself
// with a "menu:select" event that bubbles to the screen. v4.45: a screen opens with nothing highlighted. Its panel is filled from its
// preferred row (the event, without the highlight), so it is not empty, and no row looks chosen until the reader points at one.
//
// v4.43 (hub phase 6): this was a directional selection engine for a game controller (move up/down/left/right by geometry, page by
// 8, groups via data-nav-group, a scope for windows) that also gave hovered rows real focus, which a text box then had to guard
// against. It now never moves the focus on hover: highlighting is visual and the focus stays where the reader put it.
//
// Must never contain: knowledge of any screen.
//
// Load order: after menuInput.js, before menuChrome.js / menuRouter.js.

const menuFocus = { root: null, current: null };

// Binds the layer to the element that holds the screens. Call once at start-up.
menuFocus.attach = function (root) {
  this.root = root;
  const follow = e => {
    const el = e.target.closest?.("[data-nav]");
    // The frame's own buttons (app bar, header, page row, tabs) have hover styles of their own and never take the highlight from
    // the row a screen's panel is describing.
    if (!el || el === this.current || el.closest(".m-appbar, .m-header, .m-subnav, .m-tabs")) return;
    this.set(el, { scroll: false });
  };
  root.addEventListener("pointerover", follow);
  root.addEventListener("focusin", follow);
};

// Highlights `el` and tells the screen. `scroll` brings it into view; `focus` gives it the
// keyboard too (a window that opens puts the focus on its main button).
menuFocus.set = function (el, { scroll = true, focus = false } = {}) {
  if (!el) return;
  if (this.current && this.current !== el) this.current.classList.remove("is-selected");
  this.current = el;
  el.classList.add("is-selected");
  if (focus) { try { el.focus({ preventScroll: true }); } catch (e) { /* not focusable: the class still marks it */ } }
  if (scroll) el.scrollIntoView({ block: "nearest", inline: "nearest" });
  el.dispatchEvent(new CustomEvent("menu:select", { bubbles: true }));
};

// After a screen renders: tell the screen about the row `prefer` (a selector) names, else one marked data-nav-default, else the
// first item in the stage, so a panel beside a list starts with that row. Nothing is highlighted and the focus does not move.
// `chosen` is a row the link that opened the screen named (Rankings' "#28 in the rankings"): that one is highlighted, and scrolled to.
menuFocus.reset = function (prefer = null, chosen = null) {
  this.current = null;
  if (!this.root) return;
  const stage = this.root.querySelector("#m-stage");
  const usable = el => el && el.isConnected && !el.hidden && el.getAttribute("aria-disabled") !== "true" && el.getClientRects().length > 0;
  const named = sel => { const el = sel && this.root.querySelector(sel); return usable(el) ? el : null; };
  const first = stage && [...stage.querySelectorAll("[data-nav]")].find(usable);
  if (named(chosen)) { this.set(named(chosen)); return; }
  const pick = named(prefer) || named("[data-nav-default]") || first;
  if (pick) pick.dispatchEvent(new CustomEvent("menu:select", { bubbles: true }));
};

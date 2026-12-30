// menuInput.js — the menu's one keyboard action: Escape (or Backspace outside a text box) goes back.
//
// v4.43 (hub phase 6, docs/PLAN_2026-12_HUB_OVERHAUL.md): the game-controller layer is gone (owner, 2026-12-29: "the gamepad and
// keyboard navigation is not needed"). It polled the first connected gamepad every frame, so a controller left plugged in with a
// drifting stick sent Up presses that pulled the focus out of a search box. What is left is the action vocabulary for "back", which
// a screen or a window uses to close itself before the router leaves the screen. Enter, Tab and the arrow keys are the browser's own.
//
// Must never contain: knowledge of any screen. It emits actions; the router and the screens decide what they mean.
//
// Load order: after config.js, before menuFocus.js / menuChrome.js / menuRouter.js.

const MENU_KEYS = { Escape: "back", Backspace: "back" };

const menuInput = { _handlers: {}, _started: false };

// Registers `fn` to run for `action`. Returns an unsubscribe function, so a screen
// can listen while it is mounted and let go when it leaves.
menuInput.on = function (action, fn) {
  (this._handlers[action] ||= new Set()).add(fn);
  return () => this._handlers[action].delete(fn);
};

// Runs every handler for `action`, newest registration first so the window on top
// sees it before the screen beneath it. A handler returning true consumes the action.
// Also the entry point for tests.
menuInput.dispatch = function (action) {
  const hs = [...(this._handlers[action] || [])].reverse();
  for (const h of hs) {
    try { if (h(action) === true) return true; } catch (e) { /* a broken handler must not stop input */ }
  }
  return false;
};

// Starts listening to the keyboard. Safe to call more than once. A text box keeps its
// keys, except Escape, which leaves the box first (a screen's "back" handler blurs it).
menuInput.start = function () {
  if (this._started) return;
  this._started = true;
  document.addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const inField = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement;
    if (inField && e.key !== "Escape") return;
    const action = MENU_KEYS[e.key];
    if (action && this.dispatch(action)) e.preventDefault();
  });
};

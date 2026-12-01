/**
 * Liquid Glass pointer engine.
 *
 * One passive, rAF-coalesced listener set for the whole app (no per-button
 * handlers, no React state). It only writes CSS custom properties on the
 * single element under the pointer:
 *
 *   --lg-x / --lg-y   specular highlight position (px, element-local)
 *   --lg-angle        rim-light direction, faces the pointer
 *   --lg-tx / --lg-ty / --lg-sx / --lg-sy
 *                     press "jelly": the element swells and stretches toward
 *                     the drag, then springs back via CSS (liquid-glass.css)
 *   --lg-px / --lg-py on the .lg-pane under the pointer: moves its sheen
 *                     blob (transform only) and turns its rim toward the pointer
 *
 * Everything visual stays in CSS, animated on transform / opacity only.
 */

const SELECTOR = ".lg-btn, .lg-btn-tint, .lg-card-i";
const PANE_SELECTOR = ".lg-pane";

interface PressState {
  el: HTMLElement;
  rect: DOMRect;
  startX: number;
  startY: number;
  pointerId: number;
  swell: number;
}

let initialized = false;
let reduceMotion = false;

let hoverEl: HTMLElement | null = null;
let hoverRect: DOMRect | null = null;
let press: PressState | null = null;
let paneEl: HTMLElement | null = null;
let paneRect: DOMRect | null = null;

let frame = 0;
let lastX = 0;
let lastY = 0;
let lastTarget: EventTarget | null = null;

const clamp = (v: number, min: number, max: number) =>
  v < min ? min : v > max ? max : v;

function findGlass(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest<HTMLElement>(SELECTOR);
  if (!el || (el as HTMLButtonElement).disabled) return null;
  return el;
}

function swellFor(rect: DOMRect): number {
  // Small controls swell more, big cards barely move — like real glass
  // droplets, surface tension matters more for small ones.
  const w = rect.width;
  if (w < 44) return 1.1;
  if (w < 140) return 1.05;
  if (w < 320) return 1.025;
  return 1.012;
}

function writeLight(el: HTMLElement, rect: DOMRect, x: number, y: number) {
  const lx = x - rect.left;
  const ly = y - rect.top;
  const style = el.style;
  style.setProperty("--lg-x", `${lx.toFixed(1)}px`);
  style.setProperty("--lg-y", `${ly.toFixed(1)}px`);
  // CSS linear-gradient angle: 0deg points up, clockwise.
  const dx = lx - rect.width / 2;
  const dy = ly - rect.height / 2;
  const angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
  style.setProperty("--lg-angle", `${angle.toFixed(1)}deg`);
}

function clearLight(el: HTMLElement) {
  el.style.removeProperty("--lg-angle");
}

function writeJelly(p: PressState, x: number, y: number) {
  if (reduceMotion) return;
  const { rect, el, swell } = p;
  const dx = x - p.startX;
  const dy = y - p.startY;
  // Rubber-band: follows the pointer with diminishing returns.
  const tx = clamp(dx * 0.22, -7, 7);
  const ty = clamp(dy * 0.22, -5, 5);
  const fx = clamp(Math.abs(dx) / Math.max(rect.width, 1), 0, 1);
  const fy = clamp(Math.abs(dy) / Math.max(rect.height, 1), 0, 1);
  const sx = swell + fx * 0.07 - fy * 0.035;
  const sy = swell + fy * 0.07 - fx * 0.035;
  const style = el.style;
  style.setProperty("--lg-tx", `${tx.toFixed(2)}px`);
  style.setProperty("--lg-ty", `${ty.toFixed(2)}px`);
  style.setProperty("--lg-sx", sx.toFixed(4));
  style.setProperty("--lg-sy", sy.toFixed(4));
}

function clearJelly(el: HTMLElement) {
  const style = el.style;
  style.removeProperty("--lg-tx");
  style.removeProperty("--lg-ty");
  style.removeProperty("--lg-sx");
  style.removeProperty("--lg-sy");
}

function writePane(target: EventTarget | null, x: number, y: number) {
  const pane =
    target instanceof Element
      ? target.closest<HTMLElement>(PANE_SELECTOR)
      : null;
  if (pane !== paneEl) {
    if (paneEl) paneEl.style.removeProperty("--lg-angle");
    paneEl = pane;
    paneRect = pane ? pane.getBoundingClientRect() : null;
  }
  if (!paneEl) return;
  if (!paneRect) paneRect = paneEl.getBoundingClientRect();
  const lx = x - paneRect.left;
  const ly = y - paneRect.top;
  const style = paneEl.style;
  style.setProperty("--lg-px", `${lx.toFixed(0)}px`);
  style.setProperty("--lg-py", `${ly.toFixed(0)}px`);
  const angle =
    (Math.atan2(lx - paneRect.width / 2, -(ly - paneRect.height / 2)) * 180) /
    Math.PI;
  style.setProperty("--lg-angle", `${angle.toFixed(0)}deg`);
}

function flush() {
  frame = 0;
  writePane(lastTarget, lastX, lastY);
  if (press) {
    writeLight(press.el, press.rect, lastX, lastY);
    writeJelly(press, lastX, lastY);
    return;
  }

  const el = findGlass(lastTarget);
  if (el !== hoverEl) {
    if (hoverEl) clearLight(hoverEl);
    hoverEl = el;
    hoverRect = el ? el.getBoundingClientRect() : null;
  }
  if (hoverEl) {
    if (!hoverRect) hoverRect = hoverEl.getBoundingClientRect();
    writeLight(hoverEl, hoverRect, lastX, lastY);
  }
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(flush);
}

function onPointerMove(e: PointerEvent) {
  if (e.pointerType === "touch" && !press) return;
  lastX = e.clientX;
  lastY = e.clientY;
  lastTarget = e.target;
  schedule();
}

function onPointerDown(e: PointerEvent) {
  if (e.button !== 0) return;
  const el = findGlass(e.target);
  if (!el) return;
  const rect = el.getBoundingClientRect();
  press = {
    el,
    rect,
    startX: e.clientX,
    startY: e.clientY,
    pointerId: e.pointerId,
    swell: swellFor(rect),
  };
  el.setAttribute("data-lg-pressed", "");
  lastX = e.clientX;
  lastY = e.clientY;
  lastTarget = e.target;
  writeLight(el, rect, lastX, lastY);
  writeJelly(press, lastX, lastY);
}

function release(e?: PointerEvent) {
  if (!press) return;
  if (e && e.pointerId !== press.pointerId) return;
  const { el } = press;
  press = null;
  el.removeAttribute("data-lg-pressed");
  clearJelly(el); // CSS spring takes it home
  hoverRect = null;
  schedule();
}

function invalidateRect() {
  hoverRect = null;
  paneRect = null;
}

function onPointerLeaveWindow(e: PointerEvent) {
  if (e.relatedTarget) return;
  if (hoverEl) clearLight(hoverEl);
  hoverEl = null;
  hoverRect = null;
  if (paneEl) paneEl.style.removeProperty("--lg-angle");
  paneEl = null;
  paneRect = null;
}

export function initLiquidGlass(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  reduceMotion = !!mq?.matches;
  mq?.addEventListener?.("change", (ev) => {
    reduceMotion = ev.matches;
  });

  const passive = { passive: true } as const;
  const capturePassive = { passive: true, capture: true } as const;

  document.addEventListener("pointermove", onPointerMove, passive);
  document.addEventListener("pointerdown", onPointerDown, capturePassive);
  document.addEventListener("pointerup", release, capturePassive);
  document.addEventListener("pointercancel", release, capturePassive);
  document.addEventListener("pointerout", onPointerLeaveWindow, passive);
  window.addEventListener("blur", () => release(), passive);
  // Scrolling or resizing moves elements under a cached rect.
  document.addEventListener("scroll", invalidateRect, capturePassive);
  window.addEventListener("resize", invalidateRect, passive);
}

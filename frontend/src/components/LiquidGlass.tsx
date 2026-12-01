import { useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * A glass "lens" that slides between items of a container and stretches
 * along its path like a liquid droplet, then settles with a spring.
 *
 * Render it as a direct child of the items' container; items mark
 * themselves with `data-lg-key`. The container must be `position: relative`
 * (`.lg-seg` already is). Only transform / size of one
 * absolutely-positioned element change, so it never triggers layout of
 * siblings.
 */
interface LiquidThumbProps {
  activeKey: string | null | undefined;
  axis?: "x" | "y";
  tint?: boolean;
  className?: string;
}

export function LiquidThumb({
  activeKey,
  axis = "x",
  tint = false,
  className = "",
}: LiquidThumbProps) {
  const thumbRef = useRef<HTMLSpanElement>(null);
  const lastPos = useRef({ x: 0, y: 0, w: 0, h: 0, placed: false });

  useLayoutEffect(() => {
    // Read the parent directly: a parent's ref is attached *after* its
    // children's layout effects run, so a passed-in ref would still be null.
    const thumb = thumbRef.current;
    const container = thumb?.parentElement;
    if (!thumb || !container) return;

    const findTarget = () =>
      activeKey == null
        ? null
        : container.querySelector<HTMLElement>(
            `[data-lg-key="${CSS.escape(activeKey)}"]`
          );

    const place = (animate: boolean) => {
      const target = findTarget();
      if (!target) {
        thumb.setAttribute("data-lg-hidden", "");
        lastPos.current.placed = false;
        return;
      }
      const x = target.offsetLeft;
      const y = target.offsetTop;
      const w = target.offsetWidth;
      const h = target.offsetHeight;
      const prev = lastPos.current;
      if (
        prev.placed &&
        prev.x === x &&
        prev.y === y &&
        prev.w === w &&
        prev.h === h
      ) {
        return; // nothing moved (e.g. ResizeObserver's initial callback)
      }
      const instant = !animate || !prev.placed;

      if (instant) thumb.setAttribute("data-lg-instant", "");
      thumb.style.setProperty("--lg-x0", `${x}px`);
      thumb.style.setProperty("--lg-y0", `${y}px`);
      thumb.style.setProperty("--lg-w", `${w}px`);
      thumb.style.setProperty("--lg-h", `${h}px`);
      thumb.removeAttribute("data-lg-hidden");

      if (instant) {
        // Commit the jump before re-enabling transitions.
        void thumb.offsetWidth;
        thumb.removeAttribute("data-lg-instant");
      } else {
        const dist = axis === "x" ? Math.abs(x - prev.x) : Math.abs(y - prev.y);
        const size = axis === "x" ? w : h;
        if (
          dist > 1 &&
          typeof thumb.animate === "function" &&
          !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ) {
          // Droplet stretch: elongate along travel, thin out across it.
          const s = Math.min(0.32, (dist / Math.max(size, 1)) * 0.14 + 0.06);
          const mid =
            axis === "x"
              ? `${1 + s} ${1 - s * 0.45}`
              : `${1 - s * 0.12} ${1 + s * 0.9}`;
          thumb.animate(
            [{ scale: "1 1" }, { scale: mid, offset: 0.32 }, { scale: "1 1" }],
            { duration: 560, easing: "cubic-bezier(0.3, 0.7, 0.2, 1)" }
          );
        }
      }
      lastPos.current = { x, y, w, h, placed: true };
    };

    place(true);

    // Re-measure (without animation) when labels change width, e.g. VI ⇄ EN.
    const ro = new ResizeObserver(() => place(false));
    ro.observe(container);
    const target = findTarget();
    if (target) ro.observe(target);
    return () => ro.disconnect();
  }, [activeKey, axis]);

  return (
    <span
      ref={thumbRef}
      aria-hidden="true"
      data-lg-hidden=""
      className={`lg-thumb ${tint ? "lg-thumb-tint" : ""} ${className}`}
    />
  );
}

/**
 * A faint glass droplet that glides to whichever item the pointer is over
 * (items mark themselves with `data-lg-hover`). It hides over the active
 * item, where the tinted LiquidThumb already sits. Pointer handling is
 * delegated to the parent, and positions are written straight to the DOM,
 * so hovering never re-renders React.
 */
export function LiquidHoverLens({
  activeKey,
  className = "",
}: {
  activeKey?: string | null;
  className?: string;
}) {
  const lensRef = useRef<HTMLSpanElement>(null);
  const activeRef = useRef(activeKey);
  activeRef.current = activeKey;

  useLayoutEffect(() => {
    const lens = lensRef.current;
    const container = lens?.parentElement;
    if (!lens || !container) return;
    let current: HTMLElement | null = null;
    let visible = false;

    const hide = () => {
      current = null;
      visible = false;
      lens.setAttribute("data-lg-hidden", "");
    };

    const show = (item: HTMLElement) => {
      if (item === current) return;
      current = item;
      if (item.getAttribute("data-lg-key") === activeRef.current) {
        visible = false;
        lens.setAttribute("data-lg-hidden", "");
        return;
      }
      const wasVisible = visible;
      // First appearance: jump into place, then fade/scale in.
      if (!wasVisible) lens.setAttribute("data-lg-instant", "");
      lens.style.setProperty("--lg-x0", `${item.offsetLeft}px`);
      lens.style.setProperty("--lg-y0", `${item.offsetTop}px`);
      lens.style.setProperty("--lg-w", `${item.offsetWidth}px`);
      lens.style.setProperty("--lg-h", `${item.offsetHeight}px`);
      if (!wasVisible) {
        void lens.offsetWidth;
        lens.removeAttribute("data-lg-instant");
      }
      lens.removeAttribute("data-lg-hidden");
      visible = true;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const item =
        e.target instanceof Element
          ? e.target.closest<HTMLElement>("[data-lg-hover]")
          : null;
      if (item && container.contains(item)) show(item);
      else if (current) hide();
    };

    container.addEventListener("pointermove", onMove, { passive: true });
    container.addEventListener("pointerleave", hide, { passive: true });
    return () => {
      container.removeEventListener("pointermove", onMove);
      container.removeEventListener("pointerleave", hide);
    };
  }, []);

  // Selecting the hovered item hands it over to the tinted lens.
  useLayoutEffect(() => {
    const lens = lensRef.current;
    if (!lens) return;
    lens.setAttribute("data-lg-hidden", "");
  }, [activeKey]);

  return (
    <span
      ref={lensRef}
      aria-hidden="true"
      data-lg-hidden=""
      className={`lg-thumb lg-thumb-hover ${className}`}
    />
  );
}

export interface LiquidSegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  title?: string;
}

interface LiquidSegmentedProps<T extends string> {
  value: T;
  options: LiquidSegmentOption<T>[];
  onChange: (value: T) => void;
  size?: "sm" | "md";
  className?: string;
  title?: string;
}

/** Apple-style segmented control with a sliding liquid-glass thumb. */
export function LiquidSegmented<T extends string>({
  value,
  options,
  onChange,
  size = "md",
  className = "",
  title,
}: LiquidSegmentedProps<T>) {
  const itemCls =
    size === "sm"
      ? "px-2 py-[3px] text-[11px] rounded-[6px]"
      : "px-2.5 py-1 text-[12px] rounded-[7px]";

  return (
    <div
      role="radiogroup"
      title={title}
      className={`lg-seg inline-flex items-center p-[2px] shrink-0 select-none ${
        size === "sm" ? "rounded-[8px]" : "rounded-[9px]"
      } ${className}`}
    >
      <LiquidThumb
        activeKey={value}
        className={size === "sm" ? "rounded-[6px]" : "rounded-[7px]"}
      />
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            data-lg-key={opt.value}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            className={`relative z-[1] whitespace-nowrap inline-flex items-center gap-1.5 font-medium tracking-wide transition-[color,scale] duration-200 cursor-pointer active:scale-[0.96] ${itemCls} ${
              active ? "text-white" : "text-[#98989D] hover:text-white"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

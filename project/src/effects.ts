import { useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import type { PointerEvent, MouseEvent } from "react";

export function useDirection<T extends string | number>(value: T) {
  const previous = useRef(value);
  const direction = useRef(1);
  const sign =
    value === previous.current
      ? direction.current
      : value > previous.current
        ? 1
        : -1;
  useEffect(() => {
    previous.current = value;
    direction.current = sign;
  }, [value, sign]);
  return sign;
}

export function ink(e: PointerEvent<HTMLElement>) {
  if (
    e.button !== 0 ||
    !e.isPrimary ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const button = (e.target as Element).closest("button");
  if (
    button?.animate &&
    !button.disabled &&
    !button.matches(".item,.dock button")
  ) {
    const wide = button.offsetWidth > 150;
    button.animate(
      [
        { scale: "1" },
        { scale: wide ? ".974" : ".89", offset: 0.18 },
        { scale: wide ? "1.012" : "1.06", offset: 0.55 },
        { scale: wide ? ".998" : ".985", offset: 0.79 },
        { scale: "1" },
      ],
      { duration: 380, easing: "ease-out" },
    );
  }
  const b = (e.target as Element).closest<HTMLElement>(
    ".item:not(.guard2),.topbuttons button,.calendarGrid button",
  );
  if (!b || !b.animate || b.matches(":disabled")) return;
  const r = b.getBoundingClientRect(),
    x = e.clientX - r.left,
    y = e.clientY - r.top;
  const radius = Math.min(
    170,
    Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)),
  );
  const wave = document.createElement("i");
  wave.className = "wave";
  wave.setAttribute("aria-hidden", "true");
  Object.assign(wave.style, {
    left: x - radius + "px",
    top: y - radius + "px",
    width: radius * 2 + "px",
    height: radius * 2 + "px",
  });
  b.appendChild(wave);
  const animation = wave.animate(
    [
      { opacity: 0.23, transform: "scale(.03)" },
      { opacity: 0, transform: "scale(1)" },
    ],
    { duration: 420, easing: "cubic-bezier(.15,.55,.3,1)" },
  );
  animation.onfinish = animation.oncancel = () => wave.remove();
}

export function revealTheme(e: MouseEvent<HTMLElement>, change: () => void) {
  if (
    !document.startViewTransition ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    change();
    return;
  }
  const r = e.currentTarget.getBoundingClientRect();
  const x = r.left + r.width / 2,
    y = r.top + r.height / 2;
  const reach = Math.ceil(
    Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)),
  );
  const transition = document.startViewTransition(() => flushSync(change));
  transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [0, reach].map(
            (d) => "circle(" + d + "px at " + x + "px " + y + "px)",
          ),
        },
        {
          duration: 485,
          easing: "cubic-bezier(.3,0,.2,1)",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    .catch(() => {});
}

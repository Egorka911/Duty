import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "motion/react";
import { RotateCw } from "lucide-react";
import { formatRuDate } from "./dates";

export function Mark() {
  return (
    <span aria-hidden="true" className="dutyMark">
      <svg viewBox="0 0 96 96">
        <path
          fill="#2359CE"
          fillRule="evenodd"
          d="M24 1H72Q95 1 95 24V72Q95 95 72 95H24Q1 95 1 72V24Q1 1 24 1Z"
        />
        <path
          fill="#428AFF"
          fillRule="evenodd"
          d="M24 1H72Q95 1 95 24V34L65 50L1 55V24Q1 1 24 1Z"
        />
        <path
          fill="#163987"
          fillRule="evenodd"
          d="M1 71L27 47L48 60L65 43L95 66V72Q95 95 72 95H24Q1 95 1 72Z"
        />
        <path
          fill="#102964"
          fillRule="evenodd"
          d="M2 78L23 65L52 76L79 59L95 70V72Q95 95 72 95H24Q6 95 2 78Z"
        />
        <path
          fill="#FFCA76"
          fillRule="evenodd"
          d="M78 20A6 6 0 1 1 66 20A6 6 0 1 1 78 20Z"
        />
        <path
          fill="#FFFFFF"
          fillRule="evenodd"
          d="M21 21Q21 17 25 17H42C86 17 87 79 42 79H25Q21 79 21 75ZM33 28V62L45 43L52 53L57 47L63 54C66 39 56 28 42 28Z"
        />
        <path fill="#BCE1FF" fillRule="evenodd" d="M39 64L45 53L45 59L50 64Z" />
      </svg>
    </span>
  );
}
export function Splash() {
  const [open, show] = useState(true),
    reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reduce || !open) return;
    const move = setTimeout(() => {
      const mark = ref.current?.querySelector(".dutyMark"),
        target = document.querySelector(".mast .dutyMark,.gateIcon");
      if (!mark || !target || !mark.animate) return;
      const a = mark.getBoundingClientRect(),
        b = target.getBoundingClientRect();
      mark.animate(
        [
          { transform: "none" },
          {
            transform:
              "translate(" +
              (b.x - a.x + (b.width - a.width) / 2) +
              "px," +
              (b.y - a.y + (b.height - a.height) / 2) +
              "px) scale(" +
              Math.min(46, b.width) / a.width +
              ")",
          },
        ],
        { duration: 540, easing: "cubic-bezier(.68,0,.2,1)", fill: "forwards" },
      );
    }, 1090);
    const end = setTimeout(() => show(false), 1690);
    return () => {
      clearTimeout(move);
      clearTimeout(end);
    };
  }, [open, reduce]);
  return open && !reduce ? (
    <div
      className="launch"
      ref={ref}
      aria-hidden="true"
      onClick={() => show(false)}
    >
      <Mark />
      <b>Duty</b>
    </div>
  ) : null;
}
export function Atmosphere() {
  return (
    <div className="air" aria-hidden="true">
      <svg
        viewBox="0 0 500 920"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        stroke="currentColor"
      >
        <defs>
          <g id="contours">
            {Array.from({ length: 22 }, (_, i) => (
              <path
                key={i}
                strokeWidth={i % 5 === 0 ? 1.4 : 0.7}
                transform={`translate(${i * 4} ${i * 11})`}
                d="M-180 232C-22 252 96 186 122 95S255 87 312 19S367 -79 538 -32"
              />
            ))}
          </g>
        </defs>
        <use href="#contours" />
        <use href="#contours" transform="translate(500 920) rotate(180)" />
      </svg>
    </div>
  );
}
export function Count({ n, places = 0 }: { n: number; places?: number }) {
  const ref = useRef<HTMLSpanElement>(null),
    v = useRef(0),
    reduced = useReducedMotion();
  useLayoutEffect(() => {
    const node = ref.current!;
    const set = (x: number) => {
      node.textContent = x.toFixed(places);
      v.current = x;
    };
    if (reduced) {
      set(n);
      return;
    }
    const a = animate(v.current, n, {
      duration: 0.66,
      ease: [0.23, 0.8, 0.2, 1],
      onUpdate: set,
    });
    return () => a.stop();
  }, [n, places, reduced]);
  return <span className="tick" aria-label={n.toFixed(places)} ref={ref} />;
}
export function Shimmer() {
  return (
    <div role="status" className="ghosts" aria-label="Загружаем расписание">
      <i />
      {[0, 1].map((n) => (
        <section key={n}>
          {[0, 1, 2].map((j) => (
            <div key={j}>
              <i />
              <i />
              <i />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
// Use the prior assignment for each person as their starting cell.
export function Moves({ plan, getMember }: { plan: any; getMember: any }) {
  const reduce = useReducedMotion(),
    ref = useRef<HTMLDivElement>(null);
  const [page, go] = useState(0),
    [repeat, play] = useState(0);
  const groups = new Map<string, any[]>();
  for (const c of plan.changes) {
    if (!c.fromId && !c.toId) continue;
    if (!groups.has(c.d)) groups.set(c.d, []);
    groups.get(c.d)!.push(c);
  }
  const dates = [...groups.keys()],
    day = dates[page] || dates[0],
    items = groups.get(day) || [];
  useLayoutEffect(() => {
    if (!ref.current || reduce || !Element.prototype.animate) return;
    const cells = [...ref.current.querySelectorAll<HTMLElement>(".seat")];
    const effects: Animation[] = [];
    cells.forEach((cell, i) => {
      const start = items[i].toId
        ? items.findIndex((v) => v.fromId === items[i].toId)
        : -1;
      const el = cell.firstElementChild!,
        dy = start === -1 ? 0 : cells[start].offsetTop - cell.offsetTop;
      const out = cell.lastElementChild!;
      const delay = 220 + Math.min(i, 6) * 82;
      effects.push(
        out.animate(
          [
            { opacity: 1, transform: "none" },
            { opacity: 0, transform: "translateX(15px) scale(.85)" },
          ],
          { delay: delay - 165, duration: 210, fill: "backwards" },
        ),
      );
      effects.push(
        el.animate(
          [
            {
              transform:
                "translate(" +
                (start === -1 ? -34 : 0) +
                "px," +
                dy +
                "px) scale(.94)",
              opacity: 0,
            },
            {
              transform:
                "translate(" +
                (dy > 0 ? 14 : -13) +
                "px," +
                dy * 0.39 +
                "px) scale(1.05)",
              opacity: 1,
              offset: 0.46,
            },
            { transform: "translateY(-2px)", offset: 0.84 },
            { transform: "none" },
          ],
          {
            duration: 670,
            delay,
            fill: "backwards",
            easing: "cubic-bezier(.2,.72,.24,1)",
          },
        ),
      );
    });
    return () => effects.forEach((a) => a.cancel());
  }, [page, repeat, reduce, plan]);
  if (!day) return null;
  return (
    <div ref={ref} className="moves">
      <div className="movehead">
        <strong>{formatRuDate(day)}</strong>
        {!reduce && (
          <button
            type="button"
            aria-label="Повторить анимацию"
            onClick={() => play(repeat + 1)}
          >
            <RotateCw size={16} />
          </button>
        )}
        {dates.length > 1 && (
          <>
            <button
              aria-label="Назад по изменениям"
              disabled={!page}
              onClick={() => go(page - 1)}
            >
              ‹
            </button>
            <small>
              {page + 1} / {dates.length}
            </small>
            <button
              aria-label="Вперёд по изменениям"
              disabled={page >= dates.length - 1}
              onClick={() => go(page + 1)}
            >
              ›
            </button>
          </>
        )}
      </div>
      {items.map((c, i) => (
        <div className="moveLine" key={day + i}>
          <span>{c.t}</span>
          <div className="seat">
            <b>{getMember(c.toId)?.fullName || "Свободно"}</b>
            <s aria-hidden="true">
              {getMember(c.fromId)?.fullName || "Свободно"}
            </s>
          </div>
        </div>
      ))}
    </div>
  );
}
// Track names in visible schedule rows for an applied reshuffle.
export function useFlights(schedules: object) {
  const last = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    function measure(fly = false) {
      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>("[data-flight]"),
      );
      const next = new Map<string, DOMRect>();
      for (const el of nodes) {
        const k = el.dataset.flight!,
          b = el.getBoundingClientRect();
        if (b.bottom < 0 || b.top > innerHeight) continue;
        const a = last.current.get(k);
        if (fly && el.animate && (!a || Math.abs(a.top - b.top) > 4)) {
          const dx = a ? a.left - b.left : -26,
            dy = a ? a.top - b.top : 0;
          el.animate(
            [
              { transform: `translate(${dx}px,${dy}px)`, opacity: 0.18 },
              { transform: "none", opacity: 1 },
            ],
            { duration: 510, easing: "cubic-bezier(.15,.83,.26,1)" },
          );
        }
        next.set(k, b);
      }
      last.current = next;
    }
    measure(true);
    const prepare = (e: MouseEvent) => {
      if ((e.target as Element)?.closest(".sheet footer .pill,.undo2"))
        measure();
    };
    document.addEventListener("click", prepare, true);
    return () => document.removeEventListener("click", prepare, true);
  }, [schedules]);
}

// A rounded glass edge uses the gradient of its height field as a displacement map.
function lensMap() {
  const w = 384,
    h = 132,
    r = 23,
    canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = x - Math.min(w - r, Math.max(r, x)),
        dy = y - Math.min(h - r, Math.max(r, y));
      const len = Math.hypot(dx, dy),
        depth = Math.max(0, r - len),
        power =
          (-115 * Math.sin(Math.PI * Math.min(1, depth / 19)) ** 2) /
          Math.max(1, len);
      const index = 4 * (y * w + x);
      img.data[index] = 128 + power * dx;
      img.data[index + 1] = 128 + power * dy;
      img.data[index + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}
let rim = "";
export function Refraction() {
  const [ready, setReady] = useState(!!rim);
  useEffect(() => {
    if (
      ready ||
      navigator.hardwareConcurrency <= 2 ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const id = requestAnimationFrame(() => {
      rim = lensMap();
      setReady(!!rim);
    });
    return () => cancelAnimationFrame(id);
  }, [ready]);
  if (!ready) return null;
  return (
    <svg
      style={{ position: "fixed", pointerEvents: "none" }}
      width="0"
      height="0"
      aria-hidden="true"
    >
      <defs>
        <filter
          id="glassRim"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            href={rim}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="edge"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="edge"
            xChannelSelector="R"
            yChannelSelector="G"
            scale="29"
          />
        </filter>
      </defs>
    </svg>
  );
}

import React from "react";

// Two-tone, 24-unit drawings. The surrounding button supplies its accessible name.
const symbols = {
  TODAY: (
    <>
      <path className="wash" d="M3 11 12 3l9 8v8q0 2-2 2H5q-2 0-2-2Z" />
      <path d="M2 10.5 10.7 3q1.3-1.1 2.6 0l8.7 7.5M4 9v9q0 3 3 3h10q3 0 3-3V9" />
      <path className="cut" d="M9 17h6" />
    </>
  ),
  SCHEDULE: (
    <>
      <rect className="wash" x="3" y="4.5" width="18" height="17" rx="4" />
      <path d="M3 10h18M8 2.5v4M16 2.5v4" />
      <path className="cut" d="m8.5 15 2.4 2.3 4.7-4.5" />
    </>
  ),
  PLANNER: (
    <>
      <rect className="wash" x="5" y="2.5" width="15" height="19" rx="3" />
      <path d="M3 7h4M3 12h4M3 17h4" />
      <path className="cut" d="M11 8h5M11 12h5M11 16h3" />
    </>
  ),
  STATS: (
    <>
      <rect x="2.5" y="13" width="4" height="8" rx="1.5" className="wash" />
      <rect x="10" y="8" width="4" height="13" rx="1.5" className="wash" />
      <rect x="17.5" y="3" width="4" height="18" rx="1.5" className="wash" />
    </>
  ),
  TASKS: (
    <>
      <path d="M2 6.5h4m6 0h10M2 17.5h10m6 0h4" />
      <circle className="wash" cx="9" cy="6.5" r="3.3" />
      <circle className="wash" cx="15" cy="17.5" r="3.3" />
    </>
  ),
  CLOUD: (
    <>
      <path className="wash" d="M4.5 8v10q0 3 3 3h9q3 0 3-3V8Z" />
      <rect x="2.5" y="3.5" width="19" height="5" rx="2" fill="var(--paper)" />
      <path className="cut" d="M9 13h6" />
    </>
  ),
  copy: (
    <>
      <path d="M6 16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
      <rect className="wash" x="8" y="8" width="13" height="13" rx="3" />
      <path d="M12 12.5h5m-5 4h3" />
    </>
  ),
  search: (
    <>
      <circle className="wash" cx="10.5" cy="10.5" r="7.5" />
      <path strokeWidth="2.8" d="m16.5 16.5 4.5 4.5" />
      <path strokeWidth="1.55" d="M7.3 9.5q.5-2 2.5-2.5" />
    </>
  ),
  moon: (
    <>
      <path
        className="wash"
        d="M20.5 14.2A9 9 0 1 1 9.8 3.5a8.3 8.3 0 0 0 10.7 10.7Z"
      />
      <path
        fill="currentColor"
        stroke="none"
        d="M17 1.5 18.3 5.7 22.5 7 18.3 8.3 17 12.5 15.7 8.3 11.5 7 15.7 5.7Z"
      />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="5" fill="#ffbf52" stroke="none" />
      <path
        stroke="#ffbf52"
        d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"
      />
    </>
  ),
  pin: (
    <>
      <path
        className="wash"
        d="M20 10c0 5-6 10-8 12-2-2-8-7-8-12a8 8 0 1 1 16 0Z"
      />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  clock: (
    <>
      <circle className="wash" cx="12" cy="12" r="9.5" />
      <path d="M12 6.5V12l3.5 2" />
    </>
  ),
  chat: (
    <>
      <path
        className="wash"
        d="M2.5 10q0-7 9.5-7t9.5 7q0 8-9 8H10l-6 3 1-5q-2.5-2-2.5-6Z"
      />
      <path strokeWidth="2.8" d="M8 10.7h.01M12 10.7h.01M16 10.7h.01" />
    </>
  ),
  swap: (
    <>
      <path d="M3 8h17l-5-5" />
      <path d="M21 16H4l5 5" stroke="var(--mint)" />
    </>
  ),
};

export function AlpineIcon({ name }: { name: keyof typeof symbols }) {
  return (
    <svg
      className="alpineIcon"
      aria-hidden="true"
      focusable="false"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {symbols[name]}
    </svg>
  );
}

const colors = {
  study: ["#66C6FF", "#286BF2", "#133B9B"],
  duty: ["#59EAC9", "#06A894", "#036358"],
  tasks: ["#FFD572", "#FF963E", "#BA4B0B"],
};

export function Emblem({ kind }: { kind: keyof typeof colors }) {
  const id = "facet" + React.useId().replace(/:/g, "");
  const [light, mid, deep] = colors[kind];
  const face = "url(#" + id + ")";
  return (
    <svg className="emblem" aria-hidden="true" viewBox="0 0 40 40" fill="none">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2=".6" y2="1">
          <stop stopColor={light} />
          <stop offset=".58" stopColor={mid} />
          <stop offset="1" stopColor={deep} />
        </linearGradient>
      </defs>
      {kind === "study" ? (
        <>
          <path d="M8 18v10q12 10 24 0V18Z" fill={face} />
          <path d="M8 18v4l12 6 12-6v-4Z" fill={deep} />
          <path d="M2 16v-2l18-7 18 7v2l-18 9Z" fill={deep} />
          <path d="M1 14 20 5l19 9-19 9Z" fill={face} />
          <path d="m20 5 19 9-19 9Z" fill="#fff" opacity=".16" />
          <path
            d="m20 14 15 5v8"
            stroke="#FFBE35"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="14" r="2" fill="#FFE098" />
          <rect x="33" y="25" width="4" height="6" rx="2" fill="#FFAD20" />
        </>
      ) : kind === "duty" ? (
        <>
          <path
            d="M20 2Q27 7 35 8V18Q35 31 20 38Q5 31 5 18V8Q13 7 20 2"
            fill={face}
          />
          <path
            d="M20 6Q26 10 31 11V18Q31 28 20 34Z"
            fill="#062E49"
            opacity=".19"
          />
          <path d="M20 6Q14 10 9 11v7q0 10 11 16Z" fill="#fff" opacity=".15" />
          <path
            stroke="white"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="m13.5 19 4.5 4.5 9-10"
          />
        </>
      ) : (
        <>
          <rect x="6" y="6" width="28" height="31" rx="6" fill={face} />
          <rect x="10" y="10" width="20" height="22" rx="3" fill="#FFFAEA" />
          <rect x="14" y="3" width="12" height="9" rx="3" fill={deep} />
          <path
            d="m14 19 3 3 7-6M15 27h10"
            stroke={deep}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}

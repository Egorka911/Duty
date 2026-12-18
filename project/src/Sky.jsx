import React from "react";
// Original layered relief. The right edge remains anchored on narrow screens.
export function Sky() {
  return (
    <svg
      className="ridge"
      viewBox="0 0 640 264"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="distance" x2="0" y2="1">
          <stop stopColor="var(--ridge)" />
          <stop offset="1" stopColor="var(--haze)" />
        </linearGradient>
        <radialGradient id="halo">
          <stop stopColor="var(--sun)" />
          <stop offset="1" stopColor="var(--sun)" stopOpacity="0" />
        </radialGradient>
        <path
          id="pine"
          d="M0 0l-4 12 2-1-5 10 3-1-6 12 9-2v5h2v-5l9 2-6-12 3 1-5-10 2 1z"
        />
      </defs>
      <circle cx="488" cy="68" r="95" fill="url(#halo)" opacity=".6" />
      <circle cx="488" cy="68" r="25" fill="var(--sun)" />
      <g fill="none" stroke="var(--sun)" opacity=".52">
        <circle cx="488" cy="68" r="34" />
        <circle cx="488" cy="68" r="47" />
      </g>
      <path
        fill="url(#distance)"
        opacity=".52"
        d="M0 163L88 137l39 10 71-45 26 11 53-32 75 54 35-27 21 5 31-29 22 17 20-9 62 48 97-60v184H0Z"
      />
      <path
        fill="url(#distance)"
        d="M62 237l180-107 44 14 71-51 26 25 17 1 36 25 49-33 11-2 48-40 19 14 12-4 29 28 36-18v175H0Z"
      />
      <path
        fill="var(--snow)"
        opacity=".86"
        d="M304 132l53-39 26 25 17 1 36 25-41-16-8 7-20-19-6 12-10-10-27 22 14-22zM461 129l24-18 11-2 48-40 19 14 12-4 29 28-29-19-4 16-21-19 6 22-13-15-25 29 4-18-23 23 1-11z"
      />
      <path
        fill="var(--ridge)"
        opacity=".6"
        d="M640 86l-87 44-28-3-69 27-87-15-63 25L0 189v75h640z"
      />
      <path fill="var(--ridge)" d="M640 114q-47 12-89 41t-148 32l-75 77h312z" />
      <g fill="var(--ridge)">
        {Array.from({ length: 74 }, (_, i) => {
          const x = 402 + i * 3.3,
            h = 0.25 + (Math.sin(i * 173) + 1) * 0.32 + i / 120;
          return (
            <use
              key={i}
              href="#pine"
              transform={`translate(${x} ${190 - (x - 402) ** 2 / 760 - h * 30}) scale(${h})`}
            />
          );
        })}
      </g>
      <g
        stroke="var(--ridge)"
        fill="none"
        strokeLinecap="round"
        strokeWidth="1.8"
      >
        <path d="M393 52q6-1 9 4 2-6 9-7M417 42q4-1 6 3 2-4 6-5M425 60q4-1 6 3 2-4 6-5" />
      </g>
    </svg>
  );
}

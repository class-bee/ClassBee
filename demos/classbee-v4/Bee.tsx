import React from "react";
export function Bee({ big = false }) {
  return (
    <svg
      preserveAspectRatio={big ? "xMaxYMax meet" : "xMidYMid meet"}
      aria-hidden="true"
      className={big ? "scene" : "bee"}
      viewBox={big ? "0 0 490 200" : "145 16 196 153"}
      fill="none"
      stroke="#392b22"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="4"
    >
      {big && (
        <>
          <g stroke="none" fill="white" opacity=".72">
            <path d="M30 200q0-31 41-31a46 46 0 0 1 87 8q29-7 53 23M345 200q3-29 38-28a46 46 0 0 1 65-33q14-34 52-24v85" />
            <path d="M69 54q1-12 15-11a17 17 0 0 1 33 1q11-2 14 10Z" />
          </g>
          <path
            d="M1 130Q59 169 99 126C141 77 67 75 89 116Q109 151 191 99M321 105Q383 60 426 46"
            stroke="#cb9544"
            strokeWidth="2"
            strokeDasharray="6 7"
          />
          <g
            stroke="#865b21"
            strokeWidth="2.4"
            transform="translate(408 33) rotate(-13)"
          >
            <path fill="#fff" d="M0 0l61-12-28 37-9-15-7 10L16 8Z" />
            <path fill="#ffda65" d="M16 8l45-20-37 22-7 10Z" />
          </g>
          <g stroke="#eeac28" strokeWidth="3">
            <path d="M141 60v16m-8-8h16M372 121v15m-7-7h14M53 93l9-10m-10 1l9 8" />
            <path
              fill="#ffca34"
              d="M355 24q1 11 10 12-9 1-10 12-2-11-10-12 9-1 10-12M144 145l3 6 7 2-7 2-3 7-2-7-7-2 7-2Z"
            />
          </g>
          <ellipse
            cx="248"
            cy="189"
            rx="112"
            ry="8"
            fill="#e1a632"
            opacity=".23"
            stroke="none"
          />
        </>
      )}
      <g transform="rotate(-10 245 94)">
        <path
          fill="#f7fdff"
          d="M277 82C311-4 373 72 294 94C357 94 319 151 284 111Z"
        />
        <path
          fill="#45352c"
          d="M293 123l13 6-16 4M263 141l9 13q16 6 10-6l-10-12M224 135l-5 15q-14 9-13-5l8-13"
        />
        <ellipse cx="249" cy="114" rx="49" ry="35" fill="#ffc329" />
        <path
          d="M246 102q13 28-4 46l17-1q17-17 2-44M275 104q11 18 1 39l12-8q10-16-1-30"
          fill="#46352d"
        />
        <path d="M209 55q-5-20-18-22m62 22q6-23 21-21" />
        <g fill="#392b22">
          <circle cx="190" cy="32" r="5" />
          <circle cx="275" cy="33" r="5" />
        </g>
        <rect x="165" y="45" width="122" height="91" rx="45" fill="#ffcb32" />
        <path d="M181 76q9-19 32-20" stroke="#fff1ac" strokeWidth="6" />
        <g fill="#382b23" stroke="none">
          <rect x="191" y="82" width="11" height="18" rx="6" />
          <rect x="241" y="82" width="11" height="18" rx="6" />
          <ellipse cx="186" cy="104" rx="9" ry="5" fill="#ff9463" />
          <ellipse cx="257" cy="104" rx="9" ry="5" fill="#ff9463" />
        </g>
        <path d="M213 100q8 12 17 0" />
      </g>
      {big && (
        <g strokeWidth="3">
          <path fill="#8db5ee" d="M155 146l88 19 88-19-7 35-81 9-80-9Z" />
          <path
            fill="white"
            d="M163 138q43-6 80 17 39-23 80-17l-7 36q-44-2-73 13-39-15-73-13Z"
          />
          <path d="M243 155v31M164 151l-10-14M317 150l13-13" />
          <path
            stroke="#c7ccd4"
            d="M184 150l38 8m-36 1 25 5m51-5 38-9m-36 17 24-6"
          />
          <ellipse cx="181" cy="140" rx="11" ry="9" fill="#49352a" />
          <g transform="translate(263 162) rotate(34)">
            <path fill="#ffad32" d="M0 0l-8-18v-67h16v67Z" />
            <path fill="#ffd8a2" d="M0 0l-8-18H8Z" />
            <path fill="#ffa893" d="M-8-80v-8q8-9 16 0v8Z" />
            <path fill="white" d="M-8-80H8v7H-8Z" />
          </g>
          <ellipse cx="285" cy="130" rx="13" ry="10" fill="#49352a" />
        </g>
      )}
    </svg>
  );
}

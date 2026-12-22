// Drawings for the tavern: the room itself (hearth, barkeeper, window, lanterns)
// and a cup for each drink. Drawn here, in fixed colours that read on every theme.

import type { ReactNode } from "react";
import type { DrinkKey } from "@/content/city";

const WOOD = "#5d3a1c";
const WOOD_LIGHT = "#8a5a30";
const WOOD_DARK = "#2e1b0e";

/** A lantern on a chain from the beam. */
const lantern = (x: number, drop: number) => (
  <g key={x} transform={`translate(${x} ${14 + drop})`}>
    <circle className="tp-pulse" cy="10" r="26" fill="url(#tv-glow)" />
    <path d={`M0 0V${-drop}`} stroke="#1c120a" strokeWidth="1.4" />
    <path d="M-5 3L0 -1L5 3Z" fill="#3b2a1a" />
    <rect x="-4.5" y="3" width="9" height="12" rx="1.5" fill="#ffd57a" stroke="#3b2a1a" strokeWidth="1.4" />
    <path className="tv-flame" d="M0 6Q3 10 0 13Q-3 10 0 6Z" fill="#f08a24" />
    <rect x="-5.5" y="14.5" width="11" height="2.4" rx="1" fill="#3b2a1a" />
  </g>
);

/** Bottles on the shelf behind the bar: x, height, colour. */
const BOTTLES: [number, number, string][] = [[158, 15, "#7a9a3c"], [167, 11, "#b5473c"], [176, 17, "#4e7fa8"], [225, 13, "#c98b2e"], [234, 17, "#7c4f91"], [243, 11, "#7a9a3c"]];
const STARS = [[42, 48], [59, 44], [65, 61], [37, 68]];
const STONES = [[268, 82], [268, 104], [268, 126], [337, 82], [337, 104], [337, 126]];

/** The common room by night. */
export function TavernScene({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 170" aria-hidden className={`block w-full ${className}`}>
      <defs>
        <radialGradient id="tv-glow">
          <stop offset="0" stopColor="#ffc861" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffc861" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tv-hearth">
          <stop offset="0" stopColor="#ff9a3c" stopOpacity="0.6" />
          <stop offset="1" stopColor="#ff7a1c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="tv-wall" x2="0" y2="1">
          <stop offset="0" stopColor="#2a180d" />
          <stop offset="1" stopColor="#4d2e17" />
        </linearGradient>
        <linearGradient id="tv-bar" x2="0" y2="1">
          <stop offset="0" stopColor="#7a4c26" />
          <stop offset="1" stopColor="#41260f" />
        </linearGradient>
      </defs>

      {/* Plank wall and beams. */}
      <rect width="360" height="170" fill="url(#tv-wall)" />
      {[30, 75, 120, 165, 210, 255, 300, 345].map((x) => (
        <path key={x} d={`M${x} 12V150`} stroke="#1f1209" strokeOpacity="0.55" />
      ))}
      <rect y="150" width="360" height="20" fill="#22140a" />
      <rect width="360" height="13" fill={WOOD} />
      <rect y="11" width="360" height="3" fill={WOOD_DARK} />
      <path d="M96 14H108V150H96Z" fill={WOOD} />
      <path d="M108 40L128 14H118L108 27ZM96 40L76 14H86L96 27Z" fill={WOOD} />

      {/* A window: moon and stars outside. */}
      <rect x="28" y="34" width="46" height="46" rx="3" fill={WOOD_LIGHT} />
      <rect x="32" y="38" width="38" height="38" fill="#14264a" />
      <circle cx="56" cy="54" r="7" fill="#f4ecc8" />
      <circle cx="59.5" cy="52" r="6" fill="#14264a" />
      {STARS.map(([x, y], i) => (
        <circle key={x} className="tp-twinkle" style={{ animationDelay: `${i * 0.7}s` }} cx={x} cy={y} r="0.9" fill="#fff" />
      ))}
      <path d="M51 38V76M32 57H70" stroke={WOOD_LIGHT} strokeWidth="2.4" />
      <rect x="25" y="79" width="52" height="4" rx="1" fill={WOOD} />

      {/* The shelf behind the bar. */}
      {BOTTLES.map(([x, h, fill]) => (
        <g key={x} fill={fill}>
          <rect x={x - 3} y={64 - h} width="6" height={h} rx="1.6" />
          <rect x={x - 1.2} y={60 - h} width="2.4" height="5" />
          <rect x={x - 2} y={66 - h} width="1.2" height={h - 5} fill="#fff" fillOpacity="0.35" />
        </g>
      ))}
      <rect x="150" y="64" width="36" height="3.5" fill={WOOD_LIGHT} />
      <rect x="216" y="64" width="36" height="3.5" fill={WOOD_LIGHT} />

      {/* The hearth. */}
      <path d="M272 14H338V74H272Z" fill="#57504a" />
      <path d="M260 78H350V150H260Z" fill="#6a625a" />
      {STONES.map(([x, y], i) => (
        <rect key={i} x={x - 5} y={y} width="15" height="18" rx="3" fill={i % 2 ? "#7c736a" : "#5c554e"} />
      ))}
      <rect x="254" y="72" width="102" height="8" rx="2" fill={WOOD_LIGHT} />
      <path d="M281 150V112Q305 86 330 112V150Z" fill="#150c07" />
      <circle className="tp-pulse" cx="305" cy="130" r="74" fill="url(#tv-hearth)" />
      <path className="tv-flame" d="M305 98C318 114 322 126 318 137Q314 147 305 147Q296 147 292 137C288 126 298 116 305 98Z" fill="#e8591c" />
      <path className="tv-flame tv-flame-2" d="M296 114C302 124 303 134 299 141Q296 146 291 142C285 134 294 126 296 114ZM315 112C322 124 324 134 320 141Q316 146 312 142C306 134 314 124 315 112Z" fill="#f5822a" />
      <path className="tv-flame tv-flame-3" d="M305 118C312 128 313 136 311 141Q305 149 299 141C297 135 303 128 305 118Z" fill="#ffd25e" />
      <path d="M287 146L323 141M287 141L323 146" stroke="#4a2a14" strokeWidth="5" strokeLinecap="round" />
      {[297, 306, 314].map((x, i) => (
        <circle key={x} className="tp-rise" style={{ animationDelay: `${i * 1.3}s` }} cx={x} cy="116" r="1.1" fill="#ffd25e" />
      ))}
      <g fill="#c98b2e">
        <path d="M275 63H284V72H275ZM321 65H329V72H321Z" />
        <circle cx="305" cy="55" r="10" fill="#8a5a30" />
        <circle cx="305" cy="55" r="7" fill="#a83a32" />
        <path d="M305 49L307 54L312 55L307 57L305 62L303 57L298 55L303 54Z" fill="#f2c766" />
      </g>

      {/* The barkeeper with a mug and a towel. */}
      <path d="M179 122Q178 88 201 87Q224 88 223 122Z" fill="#7d3b2a" />
      <path d="M190 122V97H212V122Z" fill="#e4d6b8" />
      <path d="M193 88L196 98M209 88L206 98" stroke="#e4d6b8" strokeWidth="2.6" />
      <circle cx="201" cy="70" r="12.5" fill="#dca57a" />
      <path d="M188 70Q188 91 201 92Q214 91 214 70Q209 77 201 76Q193 77 188 70Z" fill="#9b4f20" />
      <path d="M188.5 68Q188 55 201 55.5Q214 55 213.5 68Q210 61 201 61Q192 61 188.5 68Z" fill="#7c3b16" />
      <path d="M195 77Q201 73.5 207 77Q201 80 195 77Z" fill="#7c3b16" />
      <circle cx="196.5" cy="69" r="1.3" fill="#2a1a10" />
      <circle cx="205.5" cy="69" r="1.3" fill="#2a1a10" />
      <circle cx="201" cy="72.5" r="2" fill="#cb8a62" />
      <path d="M182 100Q176 114 192 113M220 100Q226 114 210 113" stroke="#7d3b2a" strokeWidth="7.5" fill="none" strokeLinecap="round" />
      <rect x="195" y="103" width="12" height="14" rx="2" fill="#c7d3d6" />
      <circle cx="193" cy="112" r="4" fill="#dca57a" />
      <circle cx="209" cy="112" r="4" fill="#dca57a" />
      <path d="M205 106Q213 104 214 119L207 118Z" fill="#f3efe2" />

      {/* The bar. */}
      <rect x="138" y="118" width="112" height="6" rx="2" fill="#a9743f" />
      <rect x="142" y="124" width="104" height="30" fill="url(#tv-bar)" />
      {[168, 194, 220].map((x) => (
        <path key={x} d={`M${x} 124V154`} stroke="#2e1b0e" />
      ))}
      <g transform="translate(152 105)">
        <rect y="2" width="10" height="11" rx="1.5" fill="#b9741c" />
        <path d="M10 4Q15 7 10 11" stroke="#b9741c" strokeWidth="2" fill="none" />
        <path d="M-1 3Q0 -2 4 0Q9 -3 11 3Z" fill="#fff6df" />
      </g>
      <path d="M233 118V111H238V118Z" fill="#f3efe2" />
      <path className="tv-flame" d="M235.5 103Q239 108 235.5 111Q232 108 235.5 103Z" fill="#ffc34a" />

      {/* A table by the window: two guests over their mugs. */}
      <g fill="#1b1009">
        <path d="M6 150Q4 112 22 110Q40 112 39 150Z" />
        <circle cx="23" cy="101" r="9.5" />
        <path d="M11 100Q23 82 36 100L41 102H6Z" />
        <path d="M76 150Q75 114 92 113Q109 115 108 150Z" />
        <circle cx="91" cy="104" r="9" />
        <path d="M82 104Q80 92 92 93Q103 94 101 110Q105 120 98 120Z" />
      </g>
      <rect x="28" y="131" width="60" height="5" rx="2" fill={WOOD_LIGHT} />
      <path d="M36 136L32 160M80 136L84 160" stroke={WOOD} strokeWidth="4" />
      {[42, 66].map((x) => (
        <g key={x} transform={`translate(${x} 121)`}>
          <rect y="2" width="8" height="8.5" rx="1" fill="#b9741c" />
          <path d="M-1 3Q1 -1.5 4 0Q8 -2 9 3Z" fill="#fff6df" />
        </g>
      ))}

      {lantern(135, 8)}
      {lantern(250, 14)}
      {lantern(18, 6)}
    </svg>
  );
}

const steam = (
  <g stroke="#e8e2d4" strokeWidth="1.6" fill="none" strokeLinecap="round">
    {["M19 15Q16 11 19 8T19 2", "M28 15Q25 11 28 8T28 2"].map((d, i) => (
      <path key={d} className="tp-twinkle" style={{ animationDelay: `${i * 1.2}s` }} d={d} />
    ))}
  </g>
);

const CUPS: Record<DrinkKey, ReactNode> = {
  // A wooden mug with iron hoops and a cap of foam.
  ale: (
    <>
      <path d="M34 20Q45 20 44 29Q43 38 34 38" stroke="#8a5a30" strokeWidth="4" fill="none" />
      <path d="M10 14H35L34 44Q22 47 11 44Z" fill="#a9743f" />
      <path d="M16 15L16.5 45M22.5 15V46M29 15L28.5 45" stroke="#6e4522" strokeWidth="1.2" />
      <path d="M10.4 21H34.7V24.5H10.5ZM10.9 36H34.3V39.5H11Z" fill="#9aa3a8" />
      <path d="M8 15Q5 9 11 8Q13 2 20 5Q26 1 30 6Q38 5 37 13Q36 17 32 16V21Q30 24 28 20V16Q18 19 12 17Q9 18 8 15Z" fill="#fff6df" />
      <path d="M13 11Q16 8 19 10M25 9Q28 8 31 11" stroke="#e6d3a4" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </>
  ),
  // A clay cup on a saucer.
  tea: (
    <>
      {steam}
      <path d="M36 25Q44 25 42 32Q40 37 33 36" stroke="#c9694a" strokeWidth="3" fill="none" />
      <ellipse cx="23.5" cy="43" rx="18" ry="3.6" fill="#8f4630" />
      <path d="M9 21H38Q38 41 28 42H19Q9 41 9 21Z" fill="#c9694a" />
      <ellipse cx="23.5" cy="21" rx="14.5" ry="4" fill="#8f4630" />
      <ellipse cx="23.5" cy="21.6" rx="12.5" ry="2.9" fill="#d98a2b" />
      <path d="M11.5 29Q23 34 36 29" stroke="#f0c49a" strokeWidth="1.6" fill="none" />
    </>
  ),
  // A bowl of green-blue brew with a sprig of mint.
  brew: (
    <>
      {steam}
      <path d="M31 21Q35 13 41 10" stroke="#5f9e57" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M35 15Q31 9 36 6Q39 11 35 15ZM38 12Q41 5 46 8Q44 13 38 12ZM34 18Q40 15 43 19Q39 22 34 18Z" fill="#6fb765" />
      <path d="M6 22H41Q40 38 29 41V44H18V41Q7 38 6 22Z" fill="#4c6078" />
      <ellipse cx="23.5" cy="22" rx="17.5" ry="4.6" fill="#34455a" />
      <ellipse cx="23.5" cy="22.6" rx="15" ry="3.4" fill="#4fb0a5" />
      <path d="M15 22Q18 20.5 21 22" stroke="#b6eee2" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <path d="M10 30Q14 34 18 30T26 30T37 30" stroke="#8fb4d8" strokeWidth="1.5" fill="none" />
    </>
  ),
};

/** A drawing of a drink from the bar. */
export function Cup({ drink, className = "" }: { drink: DrinkKey; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={`shrink-0 ${className}`}>
      {CUPS[drink]}
    </svg>
  );
}

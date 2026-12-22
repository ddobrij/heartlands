// Drawings for the Cartographer: the desk, the chart of the realm, the scrap of a treasure map.
// Paper, ink and wood keep their own colours in every theme, like real things.

import type { ReactNode } from "react";
import { CITY_DEFS, WORLD_LIMIT } from "@/content/world";
import { riverX } from "@/content/nature";

export const INK = "#3d2712";
const FAINT = "#8a6234";
const RED = "#a3261b";

/** Steady "random" numbers, so the server and the phone draw the same thing. */
const noise = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const r1 = (v: number) => Math.round(v * 10) / 10;

/** A torn edge around a sheet, as a clip-path. */
function torn(seed: number) {
  const points: string[] = [];
  const n = 22;
  const jag = (i: number) => r1(noise(seed + i) * 5);
  for (let i = 0; i < n; i++) points.push(`${r1((i / n) * 100)}% ${jag(i)}px`);
  for (let i = 0; i < n; i++) points.push(`calc(100% - ${jag(i + 30)}px) ${r1((i / n) * 100)}%`);
  for (let i = 0; i < n; i++) points.push(`${r1(100 - (i / n) * 100)}% calc(100% - ${jag(i + 60)}px)`);
  for (let i = 0; i < n; i++) points.push(`${jag(i + 90)}px ${r1(100 - (i / n) * 100)}%`);
  return `polygon(${points.join(",")})`;
}
const EDGES = [torn(3), torn(211)];

const PAPER =
  "radial-gradient(circle at 78% 18%, rgb(140 88 30 / 0.2), transparent 17%), radial-gradient(circle at 14% 84%, rgb(140 88 30 / 0.22), transparent 24%), radial-gradient(ellipse at 50% 45%, #f0dfb6 30%, #dfc48c 75%, #c39a5a)";

/** An old sheet with torn edges; what lies on it is written in ink. */
export function Parchment({ edge = 0, className = "", children }: { edge?: 0 | 1; className?: string; children: ReactNode }) {
  return (
    <div style={{ filter: "drop-shadow(0 4px 7px rgb(0 0 0 / 0.45))" }}>
      <div className={`relative ${className}`} style={{ clipPath: EDGES[edge], background: PAPER, color: INK }}>
        {children}
      </div>
    </div>
  );
}

/** The desk by candlelight: rolled charts, dividers, an inkwell with a quill. */
export function Desk() {
  return (
    <svg viewBox="0 0 360 92" aria-hidden className="block w-full" style={{ background: "#1c120b" }}>
      <defs>
        <radialGradient id="desk-light" cx="0.83" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#ffc766" stopOpacity="0.75" />
          <stop offset="0.35" stopColor="#d98a35" stopOpacity="0.3" />
          <stop offset="1" stopColor="#d98a35" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="desk-roll" x2="0" y2="1">
          <stop offset="0" stopColor="#f3e2b8" />
          <stop offset="0.55" stopColor="#d9bb80" />
          <stop offset="1" stopColor="#97703c" />
        </linearGradient>
      </defs>
      <rect className="tp-pulse" width="360" height="92" fill="url(#desk-light)" />
      <path d="M0 70H360V92H0Z" fill="#5d3a1c" />
      <path d="M0 70H360V73H0Z" fill="#9a6633" />
      <path d="M0 80Q90 77 180 81T360 79M0 87Q120 84 230 88T360 86" stroke="#43270f" strokeWidth="1" fill="none" />
      {/* Rolled charts in a pile */}
      <g stroke="#6b4a22" strokeWidth="0.8">
        <rect x="16" y="55" width="96" height="15" rx="7" fill="url(#desk-roll)" />
        <rect x="34" y="41" width="86" height="15" rx="7" fill="url(#desk-roll)" />
        <ellipse cx="112" cy="62.5" rx="4" ry="7" fill="#c9a668" />
        <ellipse cx="120" cy="48.5" rx="4" ry="7" fill="#c9a668" />
        <path d="M112 59Q115 62 112 65M120 45Q123 48 120 51" fill="none" />
      </g>
      <path d="M60 55V70M66 55V70M78 41V56M84 41V56" stroke={RED} strokeWidth="2.4" />
      {/* A chart hanging over the edge of the desk */}
      <path d="M142 66L228 64L238 86Q190 92 134 85Z" fill="#e6cf9a" stroke="#97703c" strokeWidth="0.8" />
      <path d="M150 79Q166 68 180 76T214 71" stroke={FAINT} strokeWidth="1.2" strokeDasharray="4 3" fill="none" />
      <path d="M211 68L218 74M218 68L211 74" stroke={RED} strokeWidth="1.8" strokeLinecap="round" />
      {/* Dividers walking over it */}
      <path d="M186 30L171 76M186 30L203 73" stroke="#d8a849" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M177 56Q186 60 196 56" stroke="#d8a849" strokeWidth="1.4" fill="none" />
      <circle cx="186" cy="29" r="4" fill="#f0c869" stroke="#8a5f1c" />
      {/* Inkwell and quill */}
      <path d="M250 58H268L272 72H246Z" fill="#28364a" stroke="#6d86a6" strokeWidth="0.8" />
      <rect x="252" y="54" width="14" height="5" rx="1.5" fill="#6d86a6" />
      <path d="M259 56Q252 30 232 10Q256 14 264 34Q265 46 259 56Z" fill="#f4ead2" stroke="#a98f63" strokeWidth="0.8" />
      <path d="M259 56Q254 32 236 13M250 30L261 29M254 39L264 39" stroke="#a98f63" strokeWidth="0.8" fill="none" />
      {/* Candle */}
      <path d="M284 68H316L312 74H288Z" fill="#b98536" />
      <path d="M293 38Q300 35 307 38V68H293Z" fill="#f5e6c4" />
      <path d="M293 40Q296 50 294 55M307 41Q304 47 306 52" stroke="#d3b782" strokeWidth="1.6" fill="none" />
      <path d="M300 38V32" stroke="#3d2712" strokeWidth="1.4" />
      <path className="tp-pulse" d="M300 14Q309 26 304 32Q300 36 296 32Q291 26 300 14Z" fill="#ffb03a" />
      <path d="M300 23Q304 29 300 33Q296 29 300 23Z" fill="#fff3c4" />
    </svg>
  );
}

const TOWNS = Object.values(CITY_DEFS);
type Scenery = { x: number; y: number; kind: "peak" | "tree"; size: number };

/** Little peaks and trees between the cities. For beauty only: the real land is on the world map. */
const SCENERY: Scenery[] = Array.from({ length: 15 * 15 }, (_, i) => {
  const x = -268 + (i % 15) * 38 + (noise(i) - 0.5) * 26;
  const y = -250 + Math.floor(i / 15) * 36 + (noise(i + 400) - 0.5) * 22;
  const highland = Math.sin(x / 85 + 1) + Math.cos(y / 70) > 0.35;
  return { x: r1(x), y: r1(y), kind: highland ? ("peak" as const) : ("tree" as const), size: r1(0.8 + noise(i + 900) * 0.5) };
}).filter(
  (s, i) =>
    noise(i + 1300) < 0.62 &&
    Math.abs(s.x - riverX(s.y)) > 20 &&
    Math.abs(s.x) > 14 &&
    Math.abs(s.y) > 14 &&
    !(s.x > 165 && s.y < -165) && // the compass rose
    !(s.y > 225 && Math.abs(s.x) < 170) && // the title
    TOWNS.every((t) => Math.abs(t.x - s.x) > 48 || Math.abs(t.y - s.y) > 40),
);

const RIVER = Array.from({ length: 61 }, (_, i) => {
  const y = WORLD_LIMIT - i * 10;
  return `${i ? "L" : "M"}${riverX(y)} ${-y}`;
}).join("");

function Rose({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`} stroke={INK} strokeWidth="1">
      <circle r="30" fill="none" stroke={FAINT} />
      <circle r="26" fill="none" stroke={FAINT} strokeDasharray="1 3" />
      {[45, 135, 225, 315].map((a) => (
        <path key={a} transform={`rotate(${a})`} d="M0 -24L5 -5L0 0L-5 -5Z" fill="#cfae72" />
      ))}
      {[0, 90, 180, 270].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <path d="M0 -40L6 -6L0 0Z" fill={a === 0 ? RED : INK} />
          <path d="M0 -40L-6 -6L0 0Z" fill="#f0dfb6" />
        </g>
      ))}
    </g>
  );
}

/** The land under the cities. One unit is one step; north is up. */
export function RealmDrawing({ from, to }: { from: { x: number; y: number }; to: { x: number; y: number } | null }) {
  return (
    <svg viewBox="-300 -300 600 600" aria-hidden className="absolute inset-0 size-full">
      {/* Bearings running out of the rose */}
      <g stroke={FAINT} strokeWidth="0.8" opacity="0.4">
        {Array.from({ length: 16 }, (_, i) => {
          const a = (i * Math.PI) / 8;
          return <path key={i} d={`M225 225L${r1(225 + Math.cos(a) * 900)} ${r1(225 + Math.sin(a) * 900)}`} />;
        })}
      </g>
      <rect x="-288" y="-288" width="576" height="576" fill="none" stroke={INK} strokeWidth="2" />
      <rect x="-281" y="-281" width="562" height="562" fill="none" stroke={FAINT} strokeWidth="1.2" />
      {/* The Old Road and the Brightwater */}
      <path d="M-280 0H280M0 -225V280" stroke={FAINT} strokeWidth="2.5" strokeDasharray="9 6" opacity="0.65" />
      <svg x="-280" y="-280" width="560" height="560" viewBox="-280 -280 560 560">
        <path d={RIVER} stroke="#5f8794" strokeWidth="9" fill="none" opacity="0.55" />
        <path d={RIVER} stroke="#dfe3c8" strokeWidth="2.5" fill="none" opacity="0.7" />
      </svg>
      <g stroke={FAINT} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" opacity="0.8">
        {SCENERY.map((s) => (
          <g key={`${s.x},${s.y}`} transform={`translate(${s.x} ${-s.y}) scale(${s.size})`}>
            {s.kind === "peak" ? (
              <>
                <path d="M-13 7L-2 -11L10 7" fill="#e2c991" />
                <path d="M-2 -11L1 -2L-1 6M3 -3L7 6" fill="none" />
              </>
            ) : (
              <>
                <path d="M0 9V2" />
                <path d="M0 -10Q8 -6 6 0Q3 4 0 3Q-4 4 -6 0Q-8 -6 0 -10Z" fill="#c4b67a" />
              </>
            )}
          </g>
        ))}
      </g>
      <Rose x={225} y={225} size={1.1} />
      {to && (
        <path
          d={`M${from.x} ${-from.y}Q${r1((from.x + to.x) / 2 + (to.y - from.y) * 0.12)} ${r1(-(from.y + to.y) / 2 + (to.x - from.x) * 0.12)} ${to.x} ${-to.y}`}
          stroke={RED}
          strokeWidth="4"
          strokeDasharray="10 8"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </svg>
  );
}

/** A walled town. Bought: inked and painted; not yet: only a pencil outline. */
export function Town({ owned, className = "" }: { owned: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 28 24" aria-hidden className={className}>
      <g stroke={owned ? INK : "#6e4a22"} strokeWidth="1.4" strokeLinejoin="round" strokeDasharray={owned ? undefined : "2.4 1.8"}>
        <path d="M4 22V11H10V22M18 22V11H24V22" fill={owned ? "#f7ebcb" : "#e6d2a0"} />
        <path d="M9 22V8H19V22Z" fill={owned ? "#f7ebcb" : "#e6d2a0"} />
        <path d="M2.5 11L7 5L11 11ZM17 11L21 5L25.5 11Z" fill={owned ? "#c4532f" : "#e6d2a0"} />
        <path d="M7.5 8L14 1L20.5 8Z" fill={owned ? "#a3361f" : "#e6d2a0"} />
        <path d="M12 22V17Q14 14.5 16 17V22" fill={owned ? INK : "none"} />
      </g>
    </svg>
  );
}

/** The scrap of a treasure map: from the gate, past hills and a brook, to the cross. */
export function TreasureScrap({ sold }: { sold: boolean }) {
  return (
    <svg viewBox="0 0 320 118" aria-hidden className={`block w-full ${sold ? "opacity-45" : ""}`}>
      <defs>
        <radialGradient id="cross-glow">
          <stop offset="0" stopColor="#f0a020" stopOpacity="0.75" />
          <stop offset="1" stopColor="#f0a020" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g stroke={FAINT} strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M96 40L110 18L124 40M116 29L125 15L140 40M110 18L113 28M125 15L129 27" />
        <path d="M216 98L227 80L239 98M227 80L230 90" />
        <path d="M178 8Q166 32 180 54T172 112M185 8Q173 32 187 54T179 112" stroke="#5f8794" strokeWidth="1.8" />
        {[[70, 98], [84, 104], [204, 30], [218, 24], [232, 34], [300, 96]].map(([x, y]) => (
          <path key={x} d={`M${x} ${y + 7}V${y}M${x} ${y - 9}Q${x + 7} ${y - 5} ${x + 5} ${y}Q${x} ${y + 3} ${x - 5} ${y}Q${x - 7} ${y - 5} ${x} ${y - 9}Z`} />
        ))}
      </g>
      <g transform="translate(18 40) scale(1.5)">
        <path d="M4 22V11H10V22M18 22V11H24V22M9 22V8H19V22Z" fill="#f7ebcb" stroke={INK} strokeWidth="1.1" />
        <path d="M2.5 11L7 5L11 11ZM17 11L21 5L25.5 11ZM7.5 8L14 1L20.5 8Z" fill="#a3361f" stroke={INK} strokeWidth="1.1" />
        <path d="M12 22V17Q14 14.5 16 17V22" fill={INK} />
      </g>
      <path d="M66 74Q92 88 118 72T168 68T220 62T262 58" stroke={INK} strokeWidth="2.6" strokeDasharray="7 6" strokeLinecap="round" fill="none" />
      {!sold && <circle className="tp-pulse" cx="280" cy="56" r="38" fill="url(#cross-glow)" />}
      <path d="M270 45Q279 54 291 67M291 44Q281 55 269 68" stroke={RED} strokeWidth="6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

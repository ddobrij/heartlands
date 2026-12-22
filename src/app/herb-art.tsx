// Small drawings for the Herbalist's Stall: a sprig for each herb it sells and
// a bottle in three sizes. Drawn here, in fixed colours that read on every theme.

import type { ReactNode } from "react";

const STEM = "#5f9e57";
const LEAF = "#6fb765";
const DARK = "#3f7d45";

/** A leaf from (x, y), turned by `a` degrees (0 = straight up), `l` long. */
const leaf = (x: number, y: number, a: number, l: number, fill = LEAF, w = 0.32) => (
  <path key={`${x},${y},${a}`} d={`M0 0C${l * w} ${-l * 0.3} ${l * w} ${-l * 0.7} 0 ${-l}C${-l * w} ${-l * 0.7} ${-l * w} ${-l * 0.3} 0 0Z`} fill={fill} transform={`translate(${x} ${y}) rotate(${a})`} />
);
const stem = (d: string, color = STEM, w = 1.6) => <path d={d} stroke={color} strokeWidth={w} fill="none" strokeLinecap="round" />;
const dots = (list: [number, number][], r: number, fill: string) => list.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r={r} fill={fill} />);

const SPRIGS: Record<string, ReactNode> = {
  // Heart-shaped pods up the stem, tiny white flowers on top.
  shepherds_purse: (
    <>
      {stem("M24 45V9M24 33L13 27M24 28L35 22M24 22L15 16M24 17L32 12")}
      {[[13, 26, -30], [35, 21, 30], [15, 15, -30], [32, 11, 30]].map(([x, y, a]) => (
        <path key={x} d="M0 3L-4.5 -3Q-2.5 -6 0 -3.4Q2.5 -6 4.5 -3Z" fill={LEAF} transform={`translate(${x} ${y}) rotate(${a})`} />
      ))}
      {leaf(24, 44, -62, 14, DARK)}
      {leaf(24, 44, 62, 14, DARK)}
      {dots([[21.5, 7], [26.5, 7], [24, 4.5]], 2, "#f3efe2")}
    </>
  ),
  // A yellow daisy.
  marsh_arnica: (
    <>
      {stem("M24 45V20")}
      {leaf(24, 38, -55, 14, DARK)}
      {leaf(24, 34, 55, 14, DARK)}
      {Array.from({ length: 12 }, (_, i) => leaf(24, 16, i * 30, 12.5, i % 2 ? "#f2b632" : "#f9cf4e", 0.22))}
      <circle cx="24" cy="16" r="4.6" fill="#b9741c" />
    </>
  ),
  // Broad leaves in pairs.
  wild_mint: (
    <>
      {stem("M24 46V10")}
      {leaf(24, 40, -62, 17, DARK, 0.4)}
      {leaf(24, 40, 62, 17, DARK, 0.4)}
      {leaf(24, 29, -54, 15, LEAF, 0.4)}
      {leaf(24, 29, 54, 15, LEAF, 0.4)}
      {leaf(24, 19, -40, 12, "#8fd483", 0.4)}
      {leaf(24, 19, 40, 12, "#8fd483", 0.4)}
      {leaf(24, 13, 0, 10, "#a5e399", 0.4)}
    </>
  ),
  // Scaly cones hanging from a vine.
  wild_hops: (
    <>
      {stem("M6 10Q22 2 42 9M15 7V14M33 6.5V18")}
      {leaf(24, 6, 160, 13, DARK, 0.42)}
      {[[15, 14, 1], [33, 18, 1.15]].map(([x, y, s]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          <path d="M0 0C9 2 9 13 0 21C-9 13 -9 2 0 0Z" fill="#a9c65a" />
          <path d="M-6.5 5Q-3 9 0 5Q3 9 6.5 5M-6.5 10Q-3 14 0 10Q3 14 6.5 10M-4 15Q-2 18 0 15Q2 18 4 15" stroke="#6f8f34" strokeWidth="1.3" fill="none" />
        </g>
      ))}
    </>
  ),
  // Rows of small leaflets and a purple flower head.
  milkvetch: (
    <>
      {stem("M24 46V14M24 38Q14 36 8 26M24 34Q34 32 40 22")}
      {[[20, 37], [15, 34], [11, 30]].map(([x, y]) => [leaf(x, y, -10, 8, LEAF), leaf(x, y, -120, 8, DARK)])}
      {[[28, 33], [33, 30], [37, 26]].map(([x, y]) => [leaf(x, y, 10, 8, LEAF), leaf(x, y, 120, 8, DARK)])}
      {[-60, 60, -30, 30, 0].map((a) => leaf(24, 17, a, 12, a % 60 ? "#b48be6" : "#9566cf", 0.3))}
    </>
  ),
  // A flat white head on branching stalks, feathery leaves.
  yarrow: (
    <>
      {stem("M24 46V24M24 30L10 15M24 27L17 13M24 25V12M24 27L31 13M24 30L38 15")}
      {dots([[10, 14], [17, 11.5], [24, 10.5], [31, 11.5], [38, 14]], 4.6, "#e9e3cf")}
      {dots([[7, 12], [13.5, 9.5], [20.5, 8], [27.5, 8], [34.5, 9.5], [41, 12]], 2.6, "#fffaf0")}
      {dots([[10, 14], [17, 11.5], [24, 10.5], [31, 11.5], [38, 14]], 1.2, "#d9a93a")}
      {[44, 40, 36].map((y) => [leaf(24, y, -58, 11, DARK, 0.14), leaf(24, y, 58, 11, DARK, 0.14)])}
    </>
  ),
  // Sword-like blades with a golden spike.
  sweet_flag: (
    <>
      {leaf(20, 46, -22, 40, DARK, 0.07)}
      {leaf(28, 46, 20, 40, DARK, 0.07)}
      {leaf(22, 46, -7, 44, LEAF, 0.07)}
      {leaf(27, 46, 7, 38, "#8fd483", 0.07)}
      {stem("M25 34L34 22")}
      <rect x="-2.6" y="-14" width="5.2" height="15" rx="2.6" fill="#d8a441" transform="translate(34 22) rotate(24)" />
    </>
  ),
  // Pale umbels on a purple-blotched stem.
  hemlock: (
    <>
      {stem("M24 46V22", "#8aa84a", 2.4)}
      {dots([[24, 42], [23.4, 36], [24.6, 30]], 1.3, "#7b3f7d")}
      {stem("M24 24L9 14M24 24L16 9M24 24V7M24 24L32 9M24 24L39 14", "#8aa84a", 1.2)}
      {[[9, 13], [16, 8], [24, 6], [32, 8], [39, 13]].map(([x, y]) => dots([[x - 2.5, y], [x + 2.5, y], [x, y - 2.2]], 2, "#d3e59a"))}
      {leaf(24, 40, -60, 13, "#6d8c3a", 0.2)}
      {leaf(24, 35, 60, 13, "#6d8c3a", 0.2)}
    </>
  ),
};

/** A drawing of a herb the stall sells. */
export function Sprig({ herb, className = "" }: { herb: string; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={`shrink-0 ${className}`}>
      {SPRIGS[herb]}
    </svg>
  );
}

const LIQUID: Record<string, [string, string]> = {
  life: ["#e2485a", "#ff8b93"],
  mana: ["#3f86e8", "#8fc1ff"],
  stamina: ["#7fb52e", "#c3ea6a"],
};

/** A corked bottle: size 0 is a small vial, 1 a round flask, 2 a big jug. */
export function Bottle({ part, size, className = "" }: { part: string; size: number; className?: string }) {
  const [deep, light] = LIQUID[part] ?? LIQUID.life;
  const s = [0.62, 0.8, 1][size] ?? 1;
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={`shrink-0 ${className}`}>
      <g transform={`translate(24 46) scale(${s}) translate(-24 -46)`}>
        <rect x="19.5" y="3" width="9" height="7" rx="1.5" fill="#a9743f" />
        <path d="M19 10H29V18C37 21 41 27 41 33C41 41 34 46 24 46C14 46 7 41 7 33C7 27 11 21 19 18Z" fill="#cfe3ea" fillOpacity="0.28" stroke="#a9c3cc" strokeWidth="1.6" />
        <path d="M9.5 30Q17 27 24 30T38.5 30C39.5 38 34 43.5 24 43.5C14 43.5 8.5 38 9.5 30Z" fill={deep} />
        <path d="M9.5 30Q17 27 24 30T38.5 30Q31 34 24 32T9.5 30Z" fill={light} />
        {dots([[18, 37], [29, 39], [25, 35.5]], 1.4, light)}
        <path d="M13 26Q15 22.5 19 21" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}

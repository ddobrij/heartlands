"use client";

// What every master's workshop is built of: the sign with its own light, the tabs, the tray of
// things, the bench with the work in hand. One way of working for all (tap a thing, choose how
// many, press the button), and a look of its own for each master. No pictures, only light and stuff:
// velvet at the Jeweller's, iron and embers at the Forge, steam at the Alchemist's, planks at the
// Bowyer's, stitched leather at the Tanner's, green baize behind brass bars at the Pawnshop, a striped
// awning and evening lanterns in Market Row. Wanderer's Rest, the Guild Hall and the Engraver also have
// a picture over the sign (town-art.tsx).

import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { GEAR_ICON, itemIcon } from "@/content/icons";
import { gemOf } from "@/server/game/jewels";
import { Icon } from "./ui";

export type Laid = Record<string, number>;

type Look = {
  /** The sign over the door: its frame, the light on it (does it flicker?) and the bright edge. */
  sign: string;
  light: string;
  flicker?: boolean;
  /** A striped awning over the sign: its two cloths (the same in every theme, like real cloth). */
  awning?: [string, string];
  /** A seam along the edge of leather. */
  seam?: string;
  edge: string;
  title: string;
  rule: string;
  tabs: string;
  tab: string;
  tabOn: string;
  tabOff: string;
  heading: string;
  thread: string;
  tray: string;
  tile: string;
  tileOn: string;
  tileOff: string;
  count: string;
  bench: string;
  main: string;
  small: string;
  round: string;
  box: string;
  link: string;
  empty: string;
  hand: string;
  strong: string;
  fill: string;
  answer: string;
};

/** A palette colour, thinned: follows the chosen theme. */
const thin = (color: string, pct: number) => `color-mix(in oklab, var(--color-${color}) ${pct}%, transparent)`;

const LOOKS = {
  // Lamplight on dark velvet, a gold thread along the edge.
  jeweller: {
    sign: "rounded-xl border border-violet-800/60 bg-violet-950/40",
    light: `radial-gradient(ellipse 75% 120% at 82% -25%, ${thin("amber-400", 24)}, transparent 70%)`,
    edge: "h-px bg-gradient-to-r from-transparent via-amber-400/80 to-transparent",
    title: "text-amber-200",
    rule: "border-violet-900/70",
    tabs: "border-b border-violet-900/70",
    tab: "-mb-px border-b-2",
    tabOn: "border-amber-400 font-bold text-amber-200",
    tabOff: "border-transparent text-zinc-400 hover:text-violet-200",
    heading: "text-violet-200",
    thread: "from-amber-600/60",
    tray: "rounded-xl border border-violet-900/60 bg-violet-950/25",
    tile: "rounded-lg border",
    tileOn: "border-amber-400 bg-amber-950/50",
    tileOff: "border-violet-900/60 bg-zinc-950/40 hover:border-violet-500",
    count: "rounded-full bg-amber-400",
    bench: "rounded-xl border border-amber-700/50 bg-gradient-to-b from-violet-950/50 to-zinc-950/40",
    main: "rounded-lg border border-amber-500 bg-amber-950 text-amber-200",
    small: "rounded-lg border border-violet-600 bg-violet-950/70 text-violet-100 hover:border-violet-400",
    round: "rounded-full border border-violet-600 bg-violet-950/70 text-violet-100",
    box: "rounded-lg border border-violet-800 focus:border-amber-400",
    link: "text-violet-300",
    empty: "rounded-xl border border-dashed border-violet-900",
    hand: "rounded-xl border border-amber-600/60 bg-amber-950/25",
    strong: "text-amber-200",
    fill: "bg-amber-400",
    answer: "border-amber-600/60",
  },
  // Cold iron plates with square corners; the only warmth comes up from the coals.
  smithing: {
    sign: "rounded-sm border-2 border-zinc-600 bg-zinc-900",
    light: `radial-gradient(ellipse 85% 95% at 12% 118%, ${thin("orange-500", 52)}, ${thin("red-600", 20)} 45%, transparent 75%)`,
    flicker: true,
    edge: "h-1 bg-gradient-to-r from-red-500 via-orange-400 to-zinc-700",
    title: "text-orange-200",
    rule: "border-zinc-700",
    tabs: "gap-1.5",
    tab: "rounded-sm border-2",
    tabOn: "border-orange-500 bg-orange-950/70 font-bold text-orange-200",
    tabOff: "border-zinc-700 bg-zinc-900/70 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200",
    heading: "text-zinc-200",
    thread: "from-orange-500/80",
    tray: "rounded-sm border-2 border-zinc-700 bg-zinc-900/60",
    tile: "rounded-sm border",
    tileOn: "border-orange-400 bg-orange-950/60",
    tileOff: "border-zinc-700 bg-zinc-950/50 hover:border-zinc-500",
    count: "rounded-sm bg-orange-400",
    bench: "rounded-sm border-2 border-zinc-600 border-b-orange-600 bg-gradient-to-t from-orange-950/60 to-zinc-900/60",
    main: "rounded-sm border-2 border-orange-500 bg-orange-950 text-orange-200",
    small: "rounded-sm border-2 border-zinc-600 bg-zinc-900 text-zinc-200 hover:border-orange-500",
    round: "rounded-sm border-2 border-zinc-600 bg-zinc-900 text-zinc-100",
    box: "rounded-sm border-2 border-zinc-700 focus:border-orange-400",
    link: "text-orange-300",
    empty: "rounded-sm border-2 border-dashed border-zinc-700",
    hand: "rounded-sm border-2 border-orange-600/70 bg-orange-950/40",
    strong: "text-orange-200",
    fill: "bg-orange-400",
    answer: "border-orange-500",
  },
  // Round glass and a glow rising from the cauldron in the middle.
  alchemy: {
    sign: "rounded-3xl border border-teal-800/70 bg-teal-950/40",
    light: `radial-gradient(ellipse 60% 85% at 50% 112%, ${thin("lime-400", 32)}, ${thin("teal-400", 18)} 50%, transparent 78%), radial-gradient(circle at 88% 12%, ${thin("fuchsia-400", 16)}, transparent 34%)`,
    flicker: true,
    edge: "mx-auto h-px w-2/3 bg-gradient-to-r from-transparent via-teal-300/70 to-transparent",
    title: "text-teal-200",
    rule: "border-teal-900/80",
    tabs: "gap-1 rounded-full border border-teal-900/70 bg-teal-950/30 p-1",
    tab: "rounded-full border",
    tabOn: "border-teal-400 bg-teal-900/60 font-bold text-teal-100",
    tabOff: "border-transparent text-zinc-400 hover:text-teal-200",
    heading: "text-teal-200",
    thread: "from-lime-500/60",
    tray: "rounded-3xl border border-teal-900/70 bg-teal-950/25",
    tile: "rounded-2xl border",
    tileOn: "border-lime-400 bg-lime-950/50",
    tileOff: "border-teal-900/60 bg-zinc-950/40 hover:border-teal-500",
    count: "rounded-full bg-lime-400",
    bench: "rounded-3xl border border-teal-700/60 bg-gradient-to-t from-teal-950/90 to-zinc-950/40",
    main: "rounded-full border border-lime-500 bg-lime-950 text-lime-200",
    small: "rounded-full border border-teal-600 bg-teal-950/70 text-teal-100 hover:border-teal-400",
    round: "rounded-full border border-teal-600 bg-teal-950/70 text-teal-100",
    box: "rounded-full border border-teal-800 focus:border-lime-400",
    link: "text-teal-300",
    empty: "rounded-3xl border border-dashed border-teal-900",
    hand: "rounded-3xl border border-lime-600/60 bg-lime-950/25",
    strong: "text-lime-200",
    fill: "bg-lime-400",
    answer: "border-lime-500/70",
  },
  // Planks with the grain showing, morning light through a side window.
  carpentry: {
    sign: "rounded-md border border-yellow-800/60 bg-yellow-950/40",
    light: `linear-gradient(112deg, ${thin("yellow-300", 26)}, transparent 26%, transparent 33%, ${thin("yellow-300", 13)} 34%, transparent 58%), repeating-linear-gradient(178deg, transparent 0 9px, ${thin("yellow-700", 20)} 9px 10px, transparent 10px 23px, ${thin("yellow-700", 13)} 23px 24px)`,
    edge: "h-0.5 bg-gradient-to-r from-yellow-300/80 via-yellow-700/60 to-yellow-900/40",
    title: "text-yellow-200",
    rule: "border-yellow-900/80",
    tabs: "border-b-4 border-yellow-900/70",
    tab: "rounded-t-md border border-b-0",
    tabOn: "border-yellow-700 bg-yellow-900/50 font-bold text-yellow-200",
    tabOff: "border-transparent text-zinc-400 hover:text-yellow-200",
    heading: "text-yellow-200",
    thread: "from-yellow-700/80",
    tray: "rounded-md border border-b-4 border-yellow-900/70 bg-yellow-950/25",
    tile: "rounded-md border",
    tileOn: "border-yellow-400 bg-yellow-900/40",
    tileOff: "border-yellow-900/60 bg-zinc-950/40 hover:border-yellow-600",
    count: "rounded-md bg-yellow-400",
    bench: "rounded-md border border-t-4 border-yellow-800/70 bg-yellow-950/40",
    main: "rounded-md border border-b-4 border-yellow-600 bg-yellow-950 text-yellow-200",
    small: "rounded-md border border-b-2 border-yellow-700 bg-yellow-950/70 text-yellow-100 hover:border-yellow-500",
    round: "rounded-md border border-b-2 border-yellow-700 bg-yellow-950/70 text-yellow-100",
    box: "rounded-md border border-yellow-800 focus:border-yellow-400",
    link: "text-yellow-300",
    empty: "rounded-md border border-dashed border-yellow-900",
    hand: "rounded-md border border-yellow-600/60 bg-yellow-950/40",
    strong: "text-yellow-200",
    fill: "bg-yellow-400",
    answer: "border-yellow-600",
  },
  // Dark leather sewn with a waxed thread; the hearth glows low on the right.
  tailoring: {
    sign: "rounded-2xl border border-rose-900/80 bg-rose-950/40",
    light: `radial-gradient(ellipse 70% 110% at 100% 105%, ${thin("orange-400", 24)}, transparent 70%), radial-gradient(ellipse 60% 80% at 0% 0%, ${thin("rose-700", 20)}, transparent 70%)`,
    seam: "rounded-xl border-orange-200/35",
    edge: "hidden",
    title: "text-orange-200",
    rule: "border-dashed border-rose-800/80",
    tabs: "gap-1.5",
    tab: "rounded-xl rounded-t-md border",
    tabOn: "border-dashed border-orange-300 bg-rose-950/80 font-bold text-orange-200",
    tabOff: "border-rose-900/60 bg-rose-950/20 text-zinc-400 hover:border-rose-700 hover:text-rose-200",
    heading: "text-rose-200",
    thread: "from-orange-400/60",
    tray: "rounded-2xl border border-rose-900/70 bg-rose-950/25",
    tile: "rounded-xl border",
    tileOn: "border-dashed border-orange-300 bg-rose-950/80",
    tileOff: "border-rose-900/50 bg-zinc-950/40 hover:border-rose-600",
    count: "rounded-full bg-orange-300",
    bench: "rounded-2xl border-2 border-dashed border-rose-800/80 bg-gradient-to-br from-rose-950/60 to-zinc-950/40",
    main: "rounded-xl border-2 border-dashed border-orange-400 bg-rose-950 text-orange-200",
    small: "rounded-xl border border-dashed border-rose-500 bg-rose-950/70 text-rose-100 hover:border-orange-300",
    round: "rounded-full border border-dashed border-rose-500 bg-rose-950/70 text-rose-100",
    box: "rounded-xl border border-rose-800 focus:border-orange-300",
    link: "text-rose-300",
    empty: "rounded-2xl border border-dashed border-rose-900",
    hand: "rounded-2xl border border-dashed border-orange-400/70 bg-rose-950/40",
    strong: "text-orange-200",
    fill: "bg-orange-300",
    answer: "border-orange-400/70",
  },
  // Green baize under a lamp, brass bars between you and the pawnbroker.
  pawnshop: {
    sign: "rounded-lg border-2 border-amber-700/60 bg-green-950/50",
    light: `linear-gradient(90deg, ${thin("green-950", 85)} 35%, transparent), radial-gradient(ellipse 60% 120% at 88% -10%, ${thin("amber-300", 34)}, transparent 72%), repeating-linear-gradient(90deg, transparent 0 17px, ${thin("amber-500", 42)} 17px 19px, transparent 19px 22px)`,
    edge: "h-1 bg-gradient-to-r from-amber-700/70 via-amber-300/90 to-amber-600/70",
    title: "text-amber-200",
    rule: "border-amber-700/40",
    tabs: "gap-1.5",
    tab: "rounded-t-lg rounded-b-sm border border-b-2",
    tabOn: "border-amber-500 bg-green-900/50 font-bold text-amber-200",
    tabOff: "border-green-900/70 bg-green-950/30 text-zinc-400 hover:border-green-700 hover:text-green-200",
    heading: "text-green-200",
    thread: "from-amber-500/70",
    tray: "rounded-lg border-2 border-green-900/70 bg-green-950/35",
    tile: "rounded-md border",
    tileOn: "border-amber-400 bg-amber-950/50",
    tileOff: "border-green-900/60 bg-zinc-950/40 hover:border-green-600",
    count: "rounded-full bg-amber-400",
    bench: "rounded-lg border border-t-4 border-amber-700/60 bg-gradient-to-b from-green-950/80 to-zinc-950/40",
    main: "rounded-lg border-2 border-amber-500 bg-amber-950 text-amber-200",
    small: "rounded-lg border border-green-700 bg-green-950/70 text-green-100 hover:border-amber-400",
    round: "rounded-full border border-green-700 bg-green-950/70 text-green-100",
    box: "rounded-lg border border-green-800 focus:border-amber-400",
    link: "text-green-300",
    empty: "rounded-lg border border-dashed border-green-900",
    hand: "rounded-lg border border-amber-600/60 bg-amber-950/25",
    strong: "text-amber-200",
    fill: "bg-amber-400",
    answer: "border-amber-500/70",
  },
  // A striped awning at dusk, lanterns lit over the stalls.
  market: {
    sign: "rounded-xl rounded-t-md border border-t-0 border-indigo-800/70 bg-indigo-950/50",
    light: `radial-gradient(circle at 90% 34%, ${thin("amber-300", 34)}, transparent 30%), radial-gradient(circle at 64% 22%, ${thin("orange-400", 18)}, transparent 24%), radial-gradient(ellipse 90% 70% at 50% 118%, ${thin("indigo-500", 24)}, transparent 72%)`,
    awning: ["#b23a34", "#f2e2c4"],
    edge: "hidden",
    title: "text-amber-200",
    rule: "border-indigo-800/70",
    tabs: "gap-1.5",
    tab: "rounded-xl border",
    tabOn: "border-amber-400 bg-indigo-900/60 font-bold text-amber-200",
    tabOff: "border-indigo-900/70 bg-indigo-950/30 text-zinc-400 hover:border-indigo-600 hover:text-indigo-200",
    heading: "text-indigo-200",
    thread: "from-amber-500/60",
    tray: "rounded-xl border border-indigo-900/70 bg-indigo-950/25",
    tile: "rounded-xl border",
    tileOn: "border-amber-400 bg-indigo-900/40",
    tileOff: "border-indigo-900/60 bg-zinc-950/40 hover:border-indigo-500",
    count: "rounded-full bg-amber-400",
    bench: "rounded-xl border border-indigo-700/60 bg-gradient-to-b from-indigo-950/70 to-zinc-950/40",
    main: "rounded-xl border border-amber-500 bg-amber-950 text-amber-200",
    small: "rounded-lg border border-indigo-600 bg-indigo-950/70 text-indigo-100 hover:border-amber-400",
    round: "rounded-full border border-indigo-600 bg-indigo-950/70 text-indigo-100",
    box: "rounded-lg border border-indigo-800 focus:border-amber-400",
    link: "text-indigo-300",
    empty: "rounded-xl border border-dashed border-indigo-900",
    hand: "rounded-xl border border-amber-600/60 bg-amber-950/25",
    strong: "text-amber-200",
    fill: "bg-amber-400",
    answer: "border-amber-500/70",
  },
  // Rough planks and a hearth on a rainy night.
  shelter: {
    sign: "rounded-2xl border border-orange-900/70 bg-stone-900/60",
    light: `radial-gradient(ellipse 80% 100% at 50% 0%, ${thin("orange-500", 24)}, transparent 75%)`,
    flicker: true,
    edge: "h-0.5 bg-gradient-to-r from-cyan-700/60 via-orange-400/90 to-orange-800/50",
    title: "text-orange-200",
    rule: "border-orange-900/60",
    tabs: "gap-1.5",
    tab: "rounded-2xl border",
    tabOn: "border-orange-400 bg-orange-950/70 font-bold text-orange-200",
    tabOff: "border-stone-700/80 bg-stone-900/50 text-zinc-400 hover:border-orange-700 hover:text-orange-200",
    heading: "text-orange-200",
    thread: "from-orange-500/60",
    tray: "rounded-2xl border border-stone-700/80 bg-stone-900/50",
    tile: "rounded-xl border",
    tileOn: "border-orange-400 bg-orange-950/60",
    tileOff: "border-stone-700/80 bg-zinc-950/40 hover:border-orange-700",
    count: "rounded-full bg-orange-400",
    bench: "rounded-2xl border border-orange-800/60 bg-gradient-to-t from-orange-950/60 to-stone-900/50",
    main: "rounded-2xl border border-orange-500 bg-orange-950 text-orange-200",
    small: "rounded-xl border border-stone-600 bg-stone-900 text-stone-200 hover:border-orange-400",
    round: "rounded-full border border-stone-600 bg-stone-900 text-stone-100",
    box: "rounded-xl border border-stone-700 focus:border-orange-400",
    link: "text-orange-300",
    empty: "rounded-2xl border border-dashed border-stone-700",
    hand: "rounded-2xl border border-orange-600/60 bg-orange-950/30",
    strong: "text-orange-200",
    fill: "bg-orange-400",
    answer: "border-orange-500/70",
  },
  // Blue cloth and gold thread of the guild's banners.
  guild: {
    sign: "rounded-lg border border-blue-800/70 bg-blue-950/50",
    light: `radial-gradient(ellipse 70% 110% at 50% 0%, ${thin("amber-300", 18)}, transparent 72%)`,
    edge: "h-0.5 bg-gradient-to-r from-amber-600/50 via-amber-300/90 to-amber-600/50",
    title: "text-amber-200",
    rule: "border-blue-900/80",
    tabs: "gap-1.5",
    tab: "rounded-lg border",
    tabOn: "border-amber-400 bg-blue-900/50 font-bold text-amber-200",
    tabOff: "border-blue-900/70 bg-blue-950/30 text-zinc-400 hover:border-blue-600 hover:text-blue-200",
    heading: "text-blue-200",
    thread: "from-amber-500/60",
    tray: "rounded-lg border border-blue-900/70 bg-blue-950/25",
    tile: "rounded-lg border",
    tileOn: "border-amber-400 bg-blue-900/40",
    tileOff: "border-blue-900/60 bg-zinc-950/40 hover:border-blue-500",
    count: "rounded-full bg-amber-400",
    bench: "rounded-lg border border-t-4 border-blue-800/70 border-t-amber-500/70 bg-gradient-to-b from-blue-950/70 to-zinc-950/40",
    main: "rounded-lg border border-amber-500 bg-amber-950 text-amber-200",
    small: "rounded-lg border border-blue-600 bg-blue-950/70 text-blue-100 hover:border-amber-400",
    round: "rounded-full border border-blue-600 bg-blue-950/70 text-blue-100",
    box: "rounded-lg border border-blue-800 focus:border-amber-400",
    link: "text-blue-300",
    empty: "rounded-lg border border-dashed border-blue-900",
    hand: "rounded-lg border border-amber-600/60 bg-amber-950/25",
    strong: "text-amber-200",
    fill: "bg-amber-400",
    answer: "border-amber-500/70",
  },
  // Brushed steel under one lamp.
  engraver: {
    sign: "rounded-md border border-slate-600/80 bg-slate-900/60",
    light: `radial-gradient(ellipse 55% 110% at 50% 0%, ${thin("amber-300", 22)}, transparent 72%), repeating-linear-gradient(92deg, transparent 0 3px, ${thin("slate-400", 7)} 3px 4px)`,
    edge: "h-px bg-gradient-to-r from-slate-600 via-slate-200/90 to-slate-600",
    title: "text-slate-100",
    rule: "border-slate-700",
    tabs: "gap-1.5",
    tab: "rounded-md border",
    tabOn: "border-slate-300 bg-slate-800/70 font-bold text-slate-100",
    tabOff: "border-slate-700 bg-slate-900/40 text-zinc-400 hover:border-slate-500 hover:text-slate-200",
    heading: "text-slate-200",
    thread: "from-slate-400/70",
    tray: "rounded-md border border-slate-700 bg-slate-900/50",
    tile: "rounded-md border",
    tileOn: "border-amber-400 bg-slate-800/70",
    tileOff: "border-slate-700/80 bg-zinc-950/40 hover:border-slate-400",
    count: "rounded-md bg-amber-400",
    bench: "rounded-md border border-slate-600 bg-gradient-to-b from-slate-800/60 to-zinc-950/40",
    main: "rounded-md border-2 border-amber-500 bg-amber-950 text-amber-200",
    small: "rounded-md border border-slate-500 bg-slate-900 text-slate-100 hover:border-amber-400",
    round: "rounded-md border border-slate-500 bg-slate-900 text-slate-100",
    box: "rounded-md border border-slate-600 focus:border-amber-400",
    link: "text-slate-300",
    empty: "rounded-md border border-dashed border-slate-700",
    hand: "rounded-md border border-slate-500 bg-slate-800/50",
    strong: "text-slate-100",
    fill: "bg-amber-400",
    answer: "border-amber-500/70",
  },
} satisfies Record<string, Look>;

export type Master = keyof typeof LOOKS;

const LookOf = createContext<Look>(LOOKS.jeweller);
const useLook = () => useContext(LookOf);

/** A master's room: the sign with the name, a few words, the skills; everything inside takes its look. */
export function Workshop({ master, name, words, skills, scene, children }: {
  master: Master;
  name: string;
  words: string;
  skills: [string, ReactNode][];
  /** A drawing over the name. */
  scene?: ReactNode;
  children: ReactNode;
}) {
  const look: Look = LOOKS[master];
  return (
    <LookOf.Provider value={look}>
      <div className="flex flex-col gap-4">
        <header className={`relative isolate overflow-hidden ${look.sign}`}>
          <div aria-hidden className={`absolute inset-0 -z-10 ${look.flicker ? "tp-pulse" : ""}`} style={{ backgroundImage: look.light }} />
          {look.seam && <div aria-hidden className={`pointer-events-none absolute inset-1 border border-dashed ${look.seam}`} />}
          {look.awning && <Awning cloth={look.awning} />}
          {scene}
          <div aria-hidden className={look.edge} />
          <div className="flex flex-col gap-2 p-3.5">
            <h2 className={`text-lg font-bold ${look.title}`}>{name}</h2>
            <p className="text-sm text-zinc-300 italic">{words}</p>
            <div className={`flex flex-wrap gap-x-5 gap-y-1 border-t pt-2 text-sm ${look.rule}`}>
              {skills.map(([label, value]) => (
                <span key={label} className="flex items-baseline gap-1.5">
                  <span className="text-zinc-400">{label}</span>
                  <span className={`font-bold tabular-nums ${look.title}`}>{value}</span>
                </span>
              ))}
            </div>
          </div>
        </header>
        {children}
      </div>
    </LookOf.Provider>
  );
}

/** A striped awning with a scalloped edge: each stripe ends in its own half-circle. */
function Awning({ cloth: [a, b] }: { cloth: [string, string] }) {
  const mask = "linear-gradient(#000 0 0), radial-gradient(circle 12px at 12px 0, #000 96%, transparent)";
  const size = "100% 11px, 24px 12px";
  const place = "0 0, 0 10px";
  const repeat = "no-repeat, repeat-x";
  return (
    <div
      aria-hidden
      className="h-[22px]"
      style={{
        backgroundImage: `linear-gradient(rgb(0 0 0 / 0.32), transparent 45%, rgb(0 0 0 / 0.16)), repeating-linear-gradient(90deg, ${a} 0 24px, ${b} 24px 48px)`,
        maskImage: mask,
        maskSize: size,
        maskPosition: place,
        maskRepeat: repeat,
        WebkitMaskImage: mask,
        WebkitMaskSize: size,
        WebkitMaskPosition: place,
        WebkitMaskRepeat: repeat,
      }}
    />
  );
}

/** A price: the coins and the number. */
export function Coins({ gold }: { gold: number }) {
  return (
    <span className="font-bold whitespace-nowrap text-amber-300 tabular-nums">
      <Icon name="two-coins" size="1em" className="mr-1" />
      <span>{gold.toLocaleString("en")}</span>
    </span>
  );
}

/** The tabs of a workshop: a picture over a word. */
export function Tabs<K extends string>({ tabs, tab, onTab }: { tabs: readonly (readonly [K, string, string])[]; tab: K; onTab: (key: K) => void }) {
  const look = useLook();
  const cols: CSSProperties = { gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` };
  return (
    <div className={`grid ${look.tabs}`} style={cols} role="tablist">
      {tabs.map(([key, icon, label]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={tab === key}
          onClick={() => onTab(key)}
          className={`flex min-w-0 flex-col items-center gap-1 px-0.5 pt-1.5 pb-2 text-center text-[11px] leading-tight transition-colors ${look.tab} ${tab === key ? look.tabOn : look.tabOff}`}
        >
          <Icon name={icon} size="1.5rem" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

export function Heading({ title, note }: { title: string; note?: ReactNode }) {
  const look = useLook();
  return (
    <div className="flex flex-col gap-0.5">
      <h3 className={`flex items-center gap-2 font-bold ${look.heading}`}>
        <span>{title}</span>
        <span aria-hidden className={`h-px flex-1 bg-gradient-to-r to-transparent ${look.thread}`} />
      </h3>
      {note && <p className="text-xs text-zinc-400">{note}</p>}
    </div>
  );
}

/** A thing's picture; the bigger the gem, the bigger it is drawn. */
export function Pic({ k, base = 1.5 }: { k: string; base?: number }) {
  const { name, tint } = itemIcon(k);
  const size = gemOf(k)?.size;
  return <Icon name={name} className={tint} size={`${size === undefined ? base : base * (0.75 + size * 0.17)}rem`} />;
}

/** The tray: everything you may take, three in a row. A bright number shows how many are taken. */
export function Tray({
  things,
  taken,
  onTap,
  note,
  tint,
  iconOf,
}: {
  things: { key: string; name: string; quantity: number }[];
  taken: Laid;
  onTap: (key: string) => void;
  note?: (key: string) => ReactNode;
  /** The colour of the note. */
  tint?: (key: string) => string;
  /** The picture, for things the item list does not know (elixirs). */
  iconOf?: (key: string) => { name: string; tint: string };
}) {
  const look = useLook();
  return (
    <div className={`max-h-66 overflow-y-auto p-2 ${look.tray}`}>
      <div className="grid grid-cols-3 gap-2">
        {things.map((t) => {
          const n = taken[t.key] ?? 0;
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={n > 0}
              onClick={() => onTap(t.key)}
              className={`relative flex min-w-0 flex-col items-center gap-1 px-1 pt-2.5 pb-1.5 text-center transition active:scale-[0.97] ${look.tile} ${n > 0 ? look.tileOn : look.tileOff}`}
            >
              <span className="flex h-9 items-center">
                {iconOf ? <Icon name={iconOf(t.key).name} className={iconOf(t.key).tint} size="1.7rem" /> : <Pic k={t.key} base={1.7} />}
              </span>
              <span className="flex min-h-7 items-center text-xs leading-tight font-bold text-zinc-100">{t.name}</span>
              {note && <span className={`text-[11px] leading-tight ${tint?.(t.key) ?? "text-zinc-400"}`}>{note(t.key)}</span>}
              <span className="text-xs text-zinc-400 tabular-nums">×{t.quantity}</span>
              {n > 0 && (
                <span className={`absolute top-1 right-1 min-w-5 px-1 text-center text-xs font-bold tabular-nums ${look.count}`} style={{ color: "#1c1200" }}>
                  {n}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Pieces of gear to choose from, one per line: tap one to take it in hand. */
export function Rack({ pieces, picked, onPick }: {
  /** `side`: what stands at the end of the line (a price). */
  pieces: { id: string; kind: string; name: string; notes: string[]; side?: ReactNode }[];
  /** The piece already taken, when the rack stays in sight. */
  picked?: string;
  onPick: (id: string) => void;
}) {
  const look = useLook();
  return (
    <div className={`flex max-h-66 flex-col gap-1.5 overflow-y-auto p-2 ${look.tray}`}>
      {pieces.map((p) => (
        <button key={p.id} type="button" aria-pressed={picked === p.id} onClick={() => onPick(p.id)} className={`flex min-h-12 shrink-0 items-center gap-3 px-3 py-1.5 text-left transition active:scale-[0.99] ${look.tile} ${picked === p.id ? look.tileOn : look.tileOff}`}>
          <Icon name={GEAR_ICON[p.kind] ?? "swap-bag"} className="text-zinc-300" size="1.6rem" />
          <span className="flex min-w-0 flex-col">
            <span className="text-sm leading-tight font-bold text-zinc-100">{p.name}</span>
            <span className="flex flex-wrap gap-x-3 text-xs text-zinc-400">
              {p.notes.map((n) => (
                <span key={n}>{n}</span>
              ))}
            </span>
          </span>
          {p.side && <span className="ml-auto shrink-0 text-sm">{p.side}</span>}
        </button>
      ))}
    </div>
  );
}

/** One thing on a stall: a line with its price. Tap it and it unfolds right there, so the eye never leaves it. */
export function Ware({ icon, tint, name, count, notes, side, open, onTap, children }: {
  icon: string;
  tint: string;
  name: string;
  /** How many there are; nothing for a single piece. */
  count?: number;
  notes: ReactNode;
  side: ReactNode;
  open: boolean;
  onTap: () => void;
  children?: ReactNode;
}) {
  const look = useLook();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  }, [open]);
  return (
    <div ref={box} className={`scroll-my-4 transition-colors ${look.tile} ${open ? look.tileOn : look.tileOff}`}>
      <button type="button" aria-expanded={open} onClick={onTap} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left">
        <Icon name={icon} className={tint} size="1.8rem" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-sm leading-tight font-bold text-zinc-100">
            <span>{name}</span>
            {count !== undefined && <span className="font-normal whitespace-nowrap text-zinc-400 tabular-nums">{` ×${count}`}</span>}
          </span>
          <span className="flex flex-col text-xs leading-snug text-zinc-400">{notes}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end text-sm">{side}</span>
      </button>
      {open && <div className={`mx-3 flex flex-col gap-3 border-t py-3 ${look.rule}`}>{children}</div>}
    </div>
  );
}

/** A box for a word or a name. */
export function WordBox({ label, value, max, placeholder, onChange }: { label: string; value: string; max: number; placeholder?: string; onChange: (v: string) => void }) {
  const look = useLook();
  return (
    <label className="flex flex-col gap-1">
      <span className="flex items-baseline justify-between gap-2 text-sm text-zinc-400">
        <span>{label}</span>
        <span className="text-xs tabular-nums">
          {value.length}/{max}
        </span>
      </span>
      <input
        type="text"
        autoComplete="off"
        spellCheck={false}
        value={value}
        maxLength={max}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`h-11 w-full bg-zinc-950 px-3 text-base font-bold text-zinc-100 placeholder:font-normal placeholder:text-zinc-500 focus:outline-none ${look.box}`}
      />
    </label>
  );
}

/** A box for a price in gold. */
export function GoldBox({ label, value, max, placeholder, onChange }: { label: string; value: string; max: number; placeholder?: string; onChange: (v: string) => void }) {
  const look = useLook();
  return (
    <label className="flex items-center justify-between gap-2">
      <span className="text-sm text-zinc-400">{label}</span>
      <span className="relative">
        <Icon name="two-coins" size="1.1rem" className="pointer-events-none absolute top-3 left-3 text-amber-300" />
        <input
          type="text"
          inputMode="numeric"
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").replace(/^0+/, "");
            onChange(digits && String(Math.min(max, Number(digits))));
          }}
          className={`h-10 w-40 bg-zinc-950 pr-3 pl-9 text-right text-base font-bold text-zinc-100 tabular-nums placeholder:font-normal placeholder:text-zinc-500 focus:outline-none ${look.box}`}
        />
      </span>
    </label>
  );
}

/** − [how many] + and Max: tap or type the number. */
export function Stepper({ value, min = 0, max, onChange }: { value: number; min?: number; max: number; onChange: (n: number) => void }) {
  const look = useLook();
  /** What is being typed (null when not typing): lets the box be empty for a moment. */
  const [draft, setDraft] = useState<string | null>(null);
  const round = `size-10 shrink-0 text-lg font-bold active:scale-95 disabled:opacity-30 ${look.round}`;
  const set = (n: number) => {
    setDraft(null);
    onChange(Math.max(min, Math.min(max, n)));
  };
  return (
    <span className="flex items-center gap-1.5">
      <button type="button" aria-label="Less" className={round} disabled={value <= min} onClick={() => set(value - 1)}>
        −
      </button>
      <input
        type="text"
        inputMode="numeric"
        aria-label="Amount"
        value={draft ?? String(value)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
          if (digits === "") return setDraft("");
          const n = Math.max(min, Math.min(max, Number(digits)));
          setDraft(String(n));
          onChange(n);
        }}
        onBlur={() => setDraft(null)}
        className={`h-10 w-13 bg-zinc-950 px-1 text-center text-base font-bold text-zinc-100 tabular-nums focus:outline-none ${look.box}`}
      />
      <button type="button" aria-label="More" className={round} disabled={value >= max} onClick={() => set(value + 1)}>
        +
      </button>
      <button type="button" className={`h-10 px-1.5 text-sm disabled:opacity-30 ${look.link}`} disabled={value >= max} onClick={() => set(max)}>
        Max
      </button>
    </span>
  );
}

/** The one main button of a panel. */
export function Do({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  const look = useLook();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-h-12 w-full px-3 py-2 text-base font-bold transition active:scale-[0.99] disabled:border-zinc-700 disabled:bg-zinc-900 disabled:text-zinc-500 ${look.main}`}
    >
      {children}
    </button>
  );
}

/** A smaller button at the end of a line. */
export function Small({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  const look = useLook();
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`min-h-10 shrink-0 px-3 text-sm font-bold active:scale-95 disabled:opacity-40 ${look.small}`}>
      {children}
    </button>
  );
}

/** The work in hand, under the tray. Once something is taken (`awake`), the screen slides down to show it. */
export function Bench({ awake, children }: { awake: boolean; children: ReactNode }) {
  const look = useLook();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!awake) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  }, [awake]);
  return (
    <div ref={box} className={`flex scroll-mb-4 flex-col gap-3 p-3 ${look.bench}`}>
      {children}
    </div>
  );
}

/** A part of the bench under a line. */
export function Part({ children }: { children: ReactNode }) {
  return <div className={`flex flex-col gap-2.5 border-t pt-3 ${useLook().rule}`}>{children}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className={`px-3 py-5 text-center text-sm text-zinc-400 ${useLook().empty}`}>{children}</p>;
}

/** The piece of gear being worked on, with a way to take another. */
export function InHand({ name, level, note, onChange }: { name: string; level: number; note?: ReactNode; onChange: () => void }) {
  const look = useLook();
  return (
    <div className={`flex items-center justify-between gap-2 px-3 py-2 ${look.hand}`}>
      <p className="min-w-0">
        <span className={`font-bold ${look.strong}`}>{name}</span> <span className="text-sm text-zinc-400">{`level ${level}`}</span>
        {note && <span className="block text-sm text-zinc-300">{note}</span>}
      </p>
      <Small onClick={onChange}>Another piece</Small>
    </div>
  );
}

/** What comes out of the work: a picture, a name, a line about it. */
export function Outcome({ icon, tint, name, children }: { icon: string; tint?: string; name: ReactNode; children?: ReactNode }) {
  const look = useLook();
  return (
    <div className="flex items-center gap-3">
      <span className="flex w-12 shrink-0 justify-center">
        <Icon name={icon} className={tint ?? look.strong} size="2.3rem" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={`font-bold ${look.strong}`}>{name}</span>
        {children && <span className="text-sm text-zinc-300">{children}</span>}
      </span>
    </div>
  );
}

/** Materials laid out for the work: how full the anvil or the pot is, and how many of each. */
export function Materials({ title, hint, laid, names, have, limit, onChange, onClear }: {
  title: string;
  /** Said while nothing is laid. */
  hint: string;
  laid: Laid;
  names: (key: string) => string;
  have: (key: string) => number;
  /** At most this many pieces together. */
  limit: number;
  onChange: (key: string, n: number) => void;
  onClear: () => void;
}) {
  const look = useLook();
  const keys = Object.keys(laid);
  const count = keys.reduce((sum, k) => sum + laid[k], 0);
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <p className="font-bold text-zinc-100">
            <span>{title}</span>{" "}
            <span className="text-sm font-normal text-zinc-400 tabular-nums">
              {count} / {limit}
            </span>
          </p>
          {count > 0 && (
            <button type="button" className={`min-h-8 px-1 text-sm hover:underline ${look.link}`} onClick={onClear}>
              Clear the table
            </button>
          )}
        </div>
        <div aria-hidden className="h-1 overflow-hidden rounded-full bg-zinc-800">
          <div className={`h-full transition-[width] ${look.fill}`} style={{ width: `${Math.min(100, (count / limit) * 100)}%` }} />
        </div>
      </div>
      {count === 0 && <p className="text-sm text-zinc-400">{hint}</p>}
      {keys.map((k) => (
        <div key={k} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <span className="flex min-w-0 items-center gap-2 text-sm">
            <span className="flex w-8 shrink-0 justify-center">
              <Pic k={k} base={1.4} />
            </span>
            <span className="leading-tight text-zinc-100">{names(k)}</span>
          </span>
          <span className="ml-auto">
            <Stepper value={laid[k]} max={Math.min(have(k), laid[k] + Math.max(0, limit - count))} onChange={(n) => onChange(k, n)} />
          </span>
        </div>
      ))}
    </>
  );
}

/**
 * What lies on the bench, never more than is in the bag nor than the work takes.
 * `things` are the materials that fit this work.
 */
export function useLaid(things: { key: string; name: string; quantity: number }[], limit: number) {
  const [picked, setPicked] = useState<Laid>({});
  const have = (key: string) => things.find((t) => t.key === key)?.quantity ?? 0;
  const laid: Laid = {};
  let count = 0;
  // Whatever was used up by the last work has left the bag, so it leaves the bench too.
  for (const [key, n] of Object.entries(picked)) {
    const left = Math.min(n, have(key), limit - count);
    if (left > 0) {
      laid[key] = left;
      count += left;
    }
  }
  const put = (key: string, n: number) => {
    const room = limit - count + (laid[key] ?? 0);
    setPicked({ ...laid, [key]: Math.max(0, Math.min(have(key), room, n)) });
  };
  return {
    laid,
    count,
    have,
    put,
    add: (key: string) => put(key, (laid[key] ?? 0) + 1),
    clear: () => setPicked({}),
    names: (key: string) => things.find((t) => t.key === key)?.name ?? key,
  };
}

function Answer({ children }: { children: ReactNode }) {
  return (
    <div role="status" className={`flex flex-col gap-1 border-l-2 pl-2 text-sm ${useLook().answer}`}>
      {children}
    </div>
  );
}

/** The master's answer shows right under the button that was pressed; while a new try is on its way it is hidden. */
export function useAnswer(busy: boolean, messages: ReactNode) {
  const [at, setAt] = useState<string | null>(null);
  return { setAt, here: (where: string) => (at === where && !busy ? <Answer>{messages}</Answer> : null) };
}

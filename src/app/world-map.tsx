"use client";

// The whole world map on one canvas: drag to move, wheel or buttons to zoom.
// Names are drawn as page text over the canvas, so the translator can reach them.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { CITY_DEFS, PLACES, WORLD_LIMIT, type CityKey } from "@/content/world";
import { LANDMARKS } from "@/content/ahead";
import { ARENA } from "@/content/arena";
import { CASTLES } from "@/content/castles";
import { PATCHES } from "@/content/nature";
import { EDGE, MONSTERS, WILD_ZONES } from "@/content/monsters";
import { CLASSES, MASTERIES, UNBINDER } from "@/content/classes";
import { TRADER_GROUPS } from "@/content/quests";
import { formatCoords, worldTile } from "@/server/game/world";
import { CityIcon } from "./city-icon";
import { Btn } from "./ui";

const SIZE = WORLD_LIMIT * 2 + 1;
const MAX_ZOOM = 32;

/** Terrain kinds as stored per tile; colours are soft, map-like tones. */
const TERRAIN_KINDS = ["Meadow", "Fields", "Forest", "Woods", "Hills", "Heath"] as const;
const ROAD = 6;
const RIVER = 7;
const SPOT = 8;
const PALETTE: [number, number, number][] = [
  [122, 146, 70], // Meadow
  [182, 162, 96], // Fields
  [44, 82, 52], // Forest
  [76, 112, 64], // Woods
  [138, 120, 92], // Hills
  [128, 104, 122], // Heath
  [204, 184, 142], // road
  [50, 116, 168], // river
  [176, 156, 120], // towns and camps
];

/** The map's edge (EDGE.from–300) is drawn as part of the last ring: its monsters are ordinary ones, with no mark of their own. */
const MAP_ZONES = WILD_ZONES.filter((z) => z.upTo !== EDGE.from).map((z) =>
  z.upTo === WILD_ZONES[WILD_ZONES.length - 1].upTo ? { ...z, monsters: [...WILD_ZONES.flatMap((w) => (w.upTo === EDGE.from ? w.monsters : [])), ...z.monsters] } : z,
);

/** Danger rings: monsters get stronger the further you go. */
const RINGS = MAP_ZONES.map((zone, i) => {
  const levels = zone.monsters.map((k) => MONSTERS[k].level);
  return { from: i === 0 ? 0 : MAP_ZONES[i - 1].upTo, upTo: zone.upTo, min: Math.min(...levels), max: Math.max(...levels) };
});

function hash01(x: number, y: number, seed: number) {
  let h = (x * 374761393 + y * 668265263 + seed * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Smooth value noise, so the land gets hills, valleys and regions instead of a flat carpet. */
function smooth(x: number, y: number, scale: number, seed: number) {
  const fx = x / scale;
  const fy = y / scale;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = hash01(x0, y0, seed);
  const b = hash01(x0 + 1, y0, seed);
  const c = hash01(x0, y0 + 1, seed);
  const d = hash01(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const elevation = (x: number, y: number) => smooth(x, y, 80, 1) * 0.6 + smooth(x, y, 30, 2) * 0.3 + smooth(x, y, 11, 3) * 0.1;
const step = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (p: number[], q: number[], t: number) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];

/** The colour of the region around a tile. */
function biome(x: number, y: number): number[] {
  const wet = smooth(x, y, 95, 7) * 0.75 + smooth(x, y, 33, 8) * 0.25;
  const heather = smooth(x, y, 140, 13);
  const e = elevation(x, y);
  let c = mix([196, 172, 104], [120, 152, 70], step(0.32, 0.46, wet)); // fields → meadows
  c = mix(c, [46, 88, 52], step(0.56, 0.7, wet)); // forests
  c = mix(c, [132, 100, 128], step(0.62, 0.78, heather) * 0.7); // heaths
  c = mix(c, [146, 126, 98], step(0.58, 0.68, e)); // highlands
  c = mix(c, [196, 192, 184], step(0.74, 0.84, e) * 0.8); // bare peaks
  return c;
}

/** What kind of ground each tile is (filled once, with the picture). */
let KINDS: Uint8Array | null = null;
function kinds(): Uint8Array {
  if (KINDS) return KINDS;
  const k = new Uint8Array(SIZE * SIZE);
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const t = worldTile(col - WORLD_LIMIT, WORLD_LIMIT - row);
      const i = TERRAIN_KINDS.indexOf(t.title as (typeof TERRAIN_KINDS)[number]);
      k[row * SIZE + col] = t.river ? RIVER : i >= 0 ? i : t.title === "Old Road" ? ROAD : SPOT;
    }
  }
  KINDS = k;
  return k;
}

type Kind = "city" | "mine" | "arena" | "castle" | "landmark" | "trainer" | "trader" | "glade" | "grove" | "nuts";
type Mark = { x: number; y: number; name: string; kind: Kind; city?: CityKey };

const KIND_STYLE: Record<Kind, string> = {
  city: "bg-amber-400",
  mine: "bg-sky-400",
  arena: "bg-red-500",
  castle: "bg-stone-300",
  landmark: "bg-violet-400",
  trainer: "bg-pink-400",
  trader: "bg-orange-400",
  glade: "bg-lime-300",
  grove: "bg-emerald-700",
  nuts: "bg-yellow-700",
};

const KIND_LABEL: Record<Kind, string> = {
  city: "Cities",
  mine: "Mines",
  arena: "Arena",
  castle: "Castles",
  landmark: "Opens later",
  trainer: "Trainers",
  trader: "Trademasters",
  glade: "Herb glades",
  grove: "Woodcutting groves",
  nuts: "Nut Grove",
};

function marks(): Mark[] {
  const list: Mark[] = (Object.keys(CITY_DEFS) as CityKey[]).map((city) => ({ x: CITY_DEFS[city].x, y: CITY_DEFS[city].y, name: CITY_DEFS[city].name, kind: "city", city }));
  for (const p of PATCHES) list.push({ x: p.x, y: p.y, name: p.name, kind: p.kind });
  for (const p of PLACES) list.push({ x: p.x, y: p.y, name: p.name, kind: "mine" });
  list.push({ x: ARENA.x, y: ARENA.y, name: ARENA.name, kind: "arena" });
  for (const c of Object.values(CASTLES)) list.push({ x: c.x, y: c.y, name: c.name, kind: "castle" });
  for (const l of LANDMARKS) list.push({ x: l.x, y: l.y, name: l.name, kind: "landmark" });
  list.push({ x: UNBINDER.x, y: UNBINDER.y, name: UNBINDER.name, kind: "trainer" });
  for (const c of Object.values(CLASSES)) list.push({ x: c.trainer.x, y: c.trainer.y, name: c.trainer.name, kind: "trainer" });
  for (const m of Object.values(MASTERIES)) list.push({ x: m.trainer.x, y: m.trainer.y, name: m.trainer.name, kind: "trainer" });
  for (const g of Object.values(TRADER_GROUPS)) list.push({ x: g.master.x, y: g.master.y, name: g.master.name, kind: "trader" });
  return list;
}

/** Small places first, so cities and the arena are drawn on top. */
const ALL_MARKS = marks().sort((a, b) => Number(a.kind === "city" || a.kind === "arena") - Number(b.kind === "city" || b.kind === "arena"));

/** The terrain of every tile, drawn once into a small canvas: colour, regions and hill shading. */
function terrainImage(): HTMLCanvasElement {
  const k = kinds();
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(SIZE, SIZE);
  const near = (row: number, col: number, kind: number) =>
    (row > 0 && k[(row - 1) * SIZE + col] === kind) ||
    (row < SIZE - 1 && k[(row + 1) * SIZE + col] === kind) ||
    (col > 0 && k[row * SIZE + col - 1] === kind) ||
    (col < SIZE - 1 && k[row * SIZE + col + 1] === kind);
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const kind = k[row * SIZE + col];
      let [r, g, b] = PALETTE[kind];
      if (kind < ROAD) {
        // Wide regions, so the land reads like a map: fields, meadows, forests, heaths and highlands.
        const [br, bg, bb] = biome(col, row);
        r = r * 0.3 + br * 0.7;
        g = g * 0.3 + bg * 0.7;
        b = b * 0.3 + bb * 0.7;
        if (near(row, col, RIVER)) {
          r = r * 0.55 + 196 * 0.45;
          g = g * 0.55 + 180 * 0.45;
          b = b * 0.55 + 132 * 0.45;
        }
      } else if (kind === RIVER) {
        const ripple = smooth(col, row, 5, 9) * 26 - 13;
        r += ripple * 0.4;
        g += ripple * 0.7;
        b += ripple;
      }
      // Light from the north-west over the hills.
      const slope = elevation(col + 1, row + 1) - elevation(col - 1, row - 1);
      const shade = Math.max(0.78, Math.min(1.22, 1 + slope * 4 + (elevation(col, row) - 0.5) * 0.2));
      const jitter = (hash01(col, row, 5) - 0.5) * 8;
      const i = (row * SIZE + col) * 4;
      img.data[i] = Math.max(0, Math.min(255, r * shade + jitter));
      img.data[i + 1] = Math.max(0, Math.min(255, g * shade + jitter));
      img.data[i + 2] = Math.max(0, Math.min(255, b * shade + jitter * 0.6));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Close up, every tile gets a little drawing: trees, hills, grass, crops, heather, waves. */
function drawDetails(ctx: CanvasRenderingContext2D, ox: number, oy: number, z: number, width: number, height: number) {
  const k = kinds();
  const c0 = Math.max(0, Math.floor(-ox / z));
  const c1 = Math.min(SIZE - 1, Math.ceil((width - ox) / z));
  const r0 = Math.max(0, Math.floor(-oy / z));
  const r1 = Math.min(SIZE - 1, Math.ceil((height - oy) / z));
  ctx.save();
  ctx.globalAlpha = Math.min(1, 0.4 + (z - 7) / 10);
  ctx.lineCap = "round";
  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      const kind = k[row * SIZE + col];
      const x = ox + col * z;
      const y = oy + row * z;
      const h = hash01(col, row, 11);
      const u = z / 10;
      ctx.beginPath();
      if (kind === 2) {
        // Forest: two dark pines.
        for (const [dx, dy, s] of [[0.32, 0.62, 1], [0.66, 0.78, 0.8]] as const) {
          const px = x + (dx + (h - 0.5) * 0.12) * z;
          const py = y + dy * z;
          ctx.moveTo(px, py - 4.2 * u * s);
          ctx.lineTo(px + 2.1 * u * s, py);
          ctx.lineTo(px - 2.1 * u * s, py);
          ctx.closePath();
        }
        ctx.fillStyle = "#1b3523";
        ctx.fill();
      } else if (kind === 3) {
        // Woods: round leafy trees.
        for (const [dx, dy, s] of [[0.33, 0.45, 1], [0.68, 0.62, 0.85]] as const) {
          ctx.moveTo(x + dx * z + 1.6 * u * s, y + dy * z);
          ctx.arc(x + dx * z, y + dy * z, 1.6 * u * s, 0, Math.PI * 2);
        }
        ctx.fillStyle = "#2e5532";
        ctx.fill();
      } else if (kind === 4) {
        // Hills: a bump.
        ctx.arc(x + z * 0.5, y + z * 0.75, z * 0.3, Math.PI * 1.1, Math.PI * 1.9);
        ctx.strokeStyle = "#5a4a38";
        ctx.lineWidth = Math.max(1, u * 0.9);
        ctx.stroke();
      } else if (kind === 0) {
        // Meadow: tufts of grass.
        for (const dx of [0.3, 0.5, 0.7]) {
          const px = x + (dx + (h - 0.5) * 0.2) * z;
          ctx.moveTo(px, y + z * 0.7);
          ctx.lineTo(px + (dx - 0.5) * u * 2, y + z * 0.5);
        }
        ctx.strokeStyle = "#57772f";
        ctx.lineWidth = Math.max(1, u * 0.5);
        ctx.stroke();
      } else if (kind === 1) {
        // Fields: rows of crops.
        for (const d of [0.3, 0.55, 0.8]) {
          ctx.moveTo(x + z * 0.15, y + z * d);
          ctx.lineTo(x + z * 0.85, y + z * (d - 0.12));
        }
        ctx.strokeStyle = "#8c7638";
        ctx.lineWidth = Math.max(1, u * 0.45);
        ctx.stroke();
      } else if (kind === 5) {
        // Heath: heather dots.
        for (const [dx, dy] of [[0.3, 0.4], [0.62, 0.32], [0.48, 0.68]] as const) {
          ctx.moveTo(x + dx * z + u, y + dy * z);
          ctx.arc(x + dx * z, y + dy * z, u, 0, Math.PI * 2);
        }
        ctx.fillStyle = "#875a8a";
        ctx.fill();
      } else if (kind === RIVER) {
        // River: a wave.
        ctx.moveTo(x + z * 0.2, y + z * 0.5);
        ctx.quadraticCurveTo(x + z * 0.35, y + z * 0.35, x + z * 0.5, y + z * 0.5);
        ctx.quadraticCurveTo(x + z * 0.65, y + z * 0.65, x + z * 0.8, y + z * 0.5);
        ctx.strokeStyle = "rgba(220,240,255,0.45)";
        ctx.lineWidth = Math.max(1, u * 0.5);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function WorldMap({ you }: { you: { x: number; y: number } }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const base = useRef<HTMLCanvasElement | null>(null);
  const [width, setWidth] = useState(0);
  const height = Math.min(width, 520);
  const fit = width ? Math.min(width, height) / SIZE : 1;
  const [zoom, setZoom] = useState(0); // pixels per tile; 0 = fit the whole map
  const [centre, setCentre] = useState({ x: 0, y: 0 });
  const [hover, setHover] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<{ px: number; py: number; cx: number; cy: number; moved: boolean } | null>(null);
  const z = zoom || fit;

  // Follow the container's width.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // Draw the visible part of the map.
  useEffect(() => {
    const el = canvas.current;
    if (!el || !width) return;
    if (!base.current) base.current = terrainImage();
    const dpr = window.devicePixelRatio || 1;
    el.width = Math.round(width * dpr);
    el.height = Math.round(height * dpr);
    const ctx = el.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0b0f14";
    ctx.fillRect(0, 0, width, height);
    // Screen position of the map's top-left corner.
    const ox = width / 2 - (centre.x + WORLD_LIMIT + 0.5) * z;
    const oy = height / 2 - (WORLD_LIMIT - centre.y + 0.5) * z;
    // Smooth when the whole map is squeezed in, crisp tiles when close.
    ctx.imageSmoothingEnabled = z < 2;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(base.current, ox, oy, SIZE * z, SIZE * z);
    if (z >= 7) drawDetails(ctx, ox, oy, z, width, height);
    if (z >= 16) {
      ctx.strokeStyle = "rgba(0,0,0,0.12)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let sx = ((ox % z) + z) % z; sx < width; sx += z) {
        ctx.moveTo(Math.round(sx) + 0.5, 0);
        ctx.lineTo(Math.round(sx) + 0.5, height);
      }
      for (let sy = ((oy % z) + z) % z; sy < height; sy += z) {
        ctx.moveTo(0, Math.round(sy) + 0.5);
        ctx.lineTo(width, Math.round(sy) + 0.5);
      }
      ctx.stroke();
    }
    // Danger rings: dashed borders where stronger monsters begin.
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 1.5;
    for (const ring of RINGS.slice(0, -1)) {
      const side = (ring.upTo * 2 + 1) * z;
      if (side < 24) continue;
      const cx = ox + (WORLD_LIMIT - ring.upTo) * z;
      const cy = oy + (WORLD_LIMIT - ring.upTo) * z;
      ctx.strokeStyle = "rgba(20,10,10,0.55)";
      ctx.strokeRect(cx + 1, cy + 1, side, side);
      ctx.strokeStyle = "rgba(255,210,150,0.55)";
      ctx.strokeRect(cx, cy, side, side);
    }
    ctx.restore();
    // A golden frame round the world and a soft vignette.
    ctx.strokeStyle = "rgba(212,175,55,0.7)";
    ctx.lineWidth = 2;
    ctx.strokeRect(ox - 1, oy - 1, SIZE * z + 2, SIZE * z + 2);
    const v = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.35, width / 2, height / 2, Math.max(width, height) * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, width, height);
  }, [width, height, z, centre]);

  const toScreen = (x: number, y: number) => ({
    left: width / 2 + (x - centre.x) * z,
    top: height / 2 - (y - centre.y) * z,
  });
  const toWorld = (sx: number, sy: number) => ({
    x: Math.round(centre.x + (sx - width / 2) / z),
    y: Math.round(centre.y - (sy - height / 2) / z),
  });
  const clamp = (v: number) => Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, v));

  const zoomAt = (factor: number, sx = width / 2, sy = height / 2) => {
    const next = Math.max(fit, Math.min(MAX_ZOOM, z * factor));
    // Keep the tile under the pointer where it is.
    const wx = centre.x + (sx - width / 2) / z;
    const wy = centre.y - (sy - height / 2) / z;
    setCentre({ x: clamp(wx - (sx - width / 2) / next), y: clamp(wy + (sy - height / 2) / next) });
    setZoom(next <= fit ? 0 : next);
  };

  // The wheel zooms (a passive listener could not stop the page from scrolling).
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  const describe = (sx: number, sy: number) => {
    const p = toWorld(sx, sy);
    if (Math.abs(p.x) > WORLD_LIMIT || Math.abs(p.y) > WORLD_LIMIT) return null;
    return `[${formatCoords(p.x, p.y)}] ${worldTile(p.x, p.y).title}`;
  };
  // A tapped tile: framed on the map, its name in the corner until another tap.
  const pick = (sx: number, sy: number) => {
    const p = toWorld(sx, sy);
    const text = describe(sx, sy);
    setPicked(text ? p : null);
    setHover(text);
  };

  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, cx: centre.x, cy: centre.y, moved: false };
  };
  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const d = drag.current;
    if (d) {
      const dx = e.clientX - d.px;
      const dy = e.clientY - d.py;
      // A finger wobbles a little on a tap: only a real slide drags the map.
      if (Math.abs(dx) + Math.abs(dy) > (e.pointerType === "mouse" ? 4 : 10)) d.moved = true;
      if (d.moved) setCentre({ x: clamp(d.cx - dx / z), y: clamp(d.cy + dy / z) });
    } else if (e.pointerType === "mouse" && !picked) {
      setHover(describe(e.clientX - r.left, e.clientY - r.top));
    }
  };
  const onUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    drag.current = null;
    if (d && !d.moved) {
      const r = e.currentTarget.getBoundingClientRect();
      pick(e.clientX - r.left, e.clientY - r.top);
    }
  };

  // Cities and the arena always show their names (above); the rest once you zoom in.
  const showName = (m: Mark) => m.kind === "nuts" || z >= 6;
  const me = toScreen(you.x, you.y);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Btn onClick={() => zoomAt(0.5)} label="Zoom out" className="w-10">
          −
        </Btn>
        <Btn onClick={() => zoomAt(2)} label="Zoom in" className="w-10">
          +
        </Btn>
        <Btn onClick={() => { setZoom(0); setCentre({ x: 0, y: 0 }); }}>Whole map</Btn>
        <Btn onClick={() => { setCentre({ x: you.x, y: you.y }); setZoom(Math.max(z, 12)); }}>Find me</Btn>
        <span className="text-xs text-zinc-500">×{(z / fit).toFixed(z / fit < 10 ? 1 : 0)}</span>
      </div>
      <div ref={wrap} className="relative w-full overflow-hidden rounded border border-zinc-800" style={{ height: height || 300 }}>
        <canvas
          ref={canvas}
          style={{ width, height, touchAction: "none" }}
          className="block cursor-grab active:cursor-grabbing"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => (drag.current = null)}
          onPointerLeave={(e) => e.pointerType === "mouse" && !drag.current && !picked && setHover(null)}
          onDoubleClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            zoomAt(2, e.clientX - r.left, e.clientY - r.top);
          }}
        />
        <div className="pointer-events-none absolute inset-0">
          {ALL_MARKS.map((m) => {
            const p = toScreen(m.x, m.y);
            if (p.left < -80 || p.left > width + 80 || p.top < -20 || p.top > height + 20) return null;
            const dot = Math.max(4, Math.min(z, 12));
            if (m.kind === "arena") {
              // The Proving Grounds sit right next to the capital: a big crossed-swords badge, name always shown, below the dot.
              const big = Math.max(16, Math.min(z * 1.5, 22));
              return (
                <div key={`${m.kind}-${m.name}`} className="absolute" style={{ left: p.left, top: p.top }}>
                  <span
                    className="absolute flex items-center justify-center rounded-full bg-red-600 ring-2 ring-amber-300 shadow-[0_0_8px_#ef4444]"
                    style={{ width: big, height: big, left: -big / 2, top: -big / 2, fontSize: big * 0.6 }}
                  >
                    ⚔
                  </span>
                  <span
                    className="absolute whitespace-nowrap text-[11px] font-bold leading-none text-red-300 [text-shadow:0_0_3px_#000,0_0_3px_#000]"
                    style={{ left: big / 2 + 3, top: big / 2 - 4 }}
                  >
                    {m.name}
                  </span>
                </div>
              );
            }
            if (m.city) {
              // Far away the castle stands on its tile, so the arena and "You" do not hide it; close up it fills the tile.
              const big = Math.max(22, Math.min(z * 1.6, 44));
              const up = z >= 14 ? big / 2 : big * 0.8;
              return (
                <div key={`${m.kind}-${m.name}`} className="absolute" style={{ left: p.left, top: p.top }}>
                  <CityIcon city={m.city} size={big} className="absolute max-w-none drop-shadow-[0_0_2px_#000]" style={{ left: -big / 2, top: -up }} />
                  <span
                    className="absolute text-[11px] leading-none font-bold whitespace-nowrap text-zinc-100 [text-shadow:0_0_3px_#000,0_0_3px_#000]"
                    style={{ left: big / 2 + 1, top: big / 2 - up - 5 }}
                  >
                    {m.name}
                  </span>
                </div>
              );
            }
            return (
              <div key={`${m.kind}-${m.name}`} className="absolute" style={{ left: p.left, top: p.top }}>
                <span
                  className={`absolute rounded-full ring-1 ring-black ${KIND_STYLE[m.kind]}`}
                  style={{ width: dot, height: dot, left: -dot / 2, top: -dot / 2 }}
                />
                {showName(m) && (
                  <span className="absolute left-2 -top-2 whitespace-nowrap text-[11px] leading-none text-zinc-100 [text-shadow:0_0_3px_#000,0_0_3px_#000]">
                    {m.name}
                  </span>
                )}
              </div>
            );
          })}
          {RINGS.map((ring) => {
            const side = (ring.upTo * 2 + 1) * z;
            if (side < 150) return null;
            const p = toScreen(-ring.upTo - 0.5, ring.upTo + 0.5);
            if (p.left < -10 || p.left > width - 40 || p.top < -10 || p.top > height - 20) return null;
            return (
              <span
                key={ring.upTo}
                className="absolute whitespace-nowrap text-[10px] leading-none text-amber-200/90 [text-shadow:0_0_3px_#000,0_0_3px_#000]"
                style={{ left: Math.max(2, p.left + 4), top: Math.max(2, p.top + 4) }}
              >
                ☠ {ring.min}–{ring.max}
              </span>
            );
          })}
          {picked && (() => {
            const p = toScreen(picked.x, picked.y);
            const side = Math.max(z, 10);
            return (
              <span
                className="absolute rounded-sm border-2 border-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.8)]"
                style={{ left: p.left - side / 2, top: p.top - side / 2, width: side, height: side }}
              />
            );
          })()}
          <div className="absolute" style={{ left: me.left, top: me.top }}>
            <span className="absolute -left-2 -top-2 h-4 w-4 animate-pulse rounded-full border-2 border-emerald-300 bg-emerald-500" />
            <span className="absolute -left-3 top-3 whitespace-nowrap text-[11px] font-bold leading-none text-emerald-300 [text-shadow:0_0_3px_#000,0_0_3px_#000]">
              You
            </span>
          </div>
          <p className="absolute bottom-1 left-1 rounded bg-black/70 px-1 text-xs text-zinc-200">{hover ?? "Tap a tile to see what is there"}</p>
        </div>
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-400">
        {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
          <span key={k} className="flex items-center gap-1">
            {k === "city" ? <CityIcon city="hearthmere" size={16} /> : <span className={`inline-block h-2 w-2 rounded-full ${KIND_STYLE[k]}`} />}
            {KIND_LABEL[k]}
          </span>
        ))}
        {TERRAIN_KINDS.map((t, i) => (
          <span key={t} className="flex items-center gap-1">
            <span className="inline-block h-2 w-2" style={{ backgroundColor: `rgb(${PALETTE[i].join(",")})` }} />
            {t}
          </span>
        ))}
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 bg-sky-600" />
          River
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 bg-stone-400" />
          Road
        </span>
      </p>
      <p className="text-xs text-zinc-500">☠ Dashed rings: monster levels grow the further you go from the capital.</p>
      <p className="text-xs text-zinc-500">Drag to move, wheel, double-click or the buttons to zoom. Your position: [{formatCoords(you.x, you.y)}].</p>
    </div>
  );
}

"use client";

// A painted trainer portrait. Still before the hero joins; once they have,
// it comes alive: a slow camera drift, weather, glowing magic. At the moment
// of joining it flashes awake.

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Glow, PortraitFx } from "@/content/trainer-lore";

function seq(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Small things that float: fireflies, embers, snow, souls. */
function Motes({ fx, color, seed }: { fx: PortraitFx; color: string; seed: string }) {
  const dots = useMemo(() => {
    const r = seq(seed + fx);
    return Array.from({ length: 18 }, (_, i) => ({ i, x: r() * 100, y: 20 + r() * 80, s: 2 + r() * 3, d: r() * 6, t: 5 + r() * 6 }));
  }, [fx, seed]);
  const look =
    fx === "snow" ? "#f8fafc" : fx === "embers" ? "#fb923c" : fx === "souls" ? color : color;
  const anim = fx === "snow" ? "lp-fall" : fx === "fireflies" ? "lp-wander" : "lp-rise";
  return (
    <>
      {dots.map((d) => (
        <span
          key={d.i}
          className={`lp-mote ${anim}`}
          style={{
            left: `${d.x}%`,
            top: `${d.y}%`,
            width: d.s,
            height: d.s,
            background: look,
            boxShadow: `0 0 ${d.s * 3}px ${d.s}px ${look}`,
            animationDelay: `${d.d}s`,
            animationDuration: `${d.t}s`,
          }}
        />
      ))}
    </>
  );
}

export function LivingPortrait({
  src,
  glows,
  fx,
  color,
  alive,
  seed,
}: {
  src: string;
  glows: Glow[];
  fx: PortraitFx[];
  color: string;
  alive: boolean;
  seed: string;
}) {
  // Flash awake only when "alive" turns on while the panel is open (the rite itself).
  const was = useRef(alive);
  const [waking, setWaking] = useState(false);
  useEffect(() => {
    if (alive && !was.current) {
      setWaking(true);
      const t = setTimeout(() => setWaking(false), 2600);
      was.current = alive;
      return () => clearTimeout(t);
    }
    was.current = alive;
  }, [alive]);

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ ["--lp-glow" as string]: color }}>
      <div className={`absolute inset-0 ${alive ? "lp-drift" : ""} ${waking ? "lp-awaken" : ""}`}>
        <Image src={src} alt="" fill sizes="18rem" className="object-cover" priority />
      </div>

      {alive && (
        <>
          {glows.map((g, i) => (
            <span
              key={i}
              className="lp-glow"
              style={{ left: `${g.x}%`, top: `${g.y}%`, width: `${g.r * 2}%`, aspectRatio: "1", animationDelay: `${i * 0.7}s` }}
            />
          ))}
          {fx.includes("fog") && (
            <>
              <span className="lp-fog" />
              <span className="lp-fog lp-fog-2" />
            </>
          )}
          {fx.includes("rain") && <span className="lp-rain" />}
          {fx.includes("lightning") && <span className="lp-lightning" />}
          {fx
            .filter((f) => f === "fireflies" || f === "embers" || f === "snow" || f === "souls")
            .map((f) => (
              <Motes key={f} fx={f} color={color} seed={seed} />
            ))}
        </>
      )}

      {waking && <span className="lp-flash" />}
    </div>
  );
}

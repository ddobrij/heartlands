"use client";

// The door of the game: a film-poster scene for heroes who are not signed in yet.
// The valley, the castle and the heroes are pictures in public/welcome; the dragon and the sparks are drawn live (welcome-sky.ts).

import { Alegreya, Grenze_Gotisch } from "next/font/google";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { LangSwitch } from "./lang-switch";
import { startSky } from "./welcome-sky";
import s from "./welcome.module.css";

// Only this screen uses these letters: not preloaded, so signed-in heroes never download them.
const title = Grenze_Gotisch({ variable: "--w-title", subsets: ["latin"], weight: "600", preload: false });
const text = Alegreya({ variable: "--w-text", subsets: ["latin", "cyrillic"], preload: false });

// From the back row to the front. The size is the picture's own; the place is in welcome.module.css.
const PARTY = [
  { id: "grovekeeper", w: 370, h: 753 },
  { id: "gravecaller", w: 493, h: 653 },
  { id: "spellweaver", w: 552, h: 763 },
  { id: "wildborn", w: 464, h: 780 },
  { id: "lightwarden", w: 455, h: 705 },
  { id: "sworn_blade", w: 531, h: 671 },
] as const;

type Props = { players: number; signingIn: boolean; disabled: boolean; error: string | null; onSignIn: () => void };

export function Welcome({ players, signingIn, disabled, error, onSignIn }: Props) {
  const root = useRef<HTMLElement>(null);
  const valley = useRef<HTMLDivElement>(null);
  const far = useRef<HTMLCanvasElement>(null);
  const near = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (root.current && valley.current && far.current && near.current) return startSky(root.current, valley.current, far.current, near.current);
  }, []);

  return (
    <section ref={root} className={`${s.root} ${title.variable} ${text.variable}`}>
      <div className={s.scene} aria-hidden="true">
        <div ref={valley} className={s.valley} />
        <canvas ref={far} className={s.canvas} />
        <div className={s.mist} />
        <div className={s.party}>
          {PARTY.map((h) => (
            <div key={h.id} className={`${s.hero} ${s[h.id]}`}>
              <Image src={`/welcome/${h.id}.webp`} alt="" width={h.w} height={h.h} unoptimized loading="eager" draggable={false} />
            </div>
          ))}
        </div>
        <div className={s.ground} />
        <canvas ref={near} className={s.canvas} />
      </div>

      <div className={s.lang}>
        <LangSwitch />
      </div>

      <div className={s.words}>
        <h1 className={s.title} data-notr>
          Heartlands
        </h1>
        <p className={s.lead}>A text RPG in the spirit of the old browser classics. Fight, dig, forge your own blade and trade with other heroes.</p>
        <button type="button" onClick={onSignIn} disabled={disabled} className={s.enter}>
          {signingIn ? "Signing in…" : "Sign in"}
        </button>
        {error && (
          <p role="alert" className={s.error}>
            {error}
          </p>
        )}
        <p className={s.players}>Players: {players}</p>
        <p className={s.note}>Open test: the realm is young, things may change or break. Found a bug? Tell us in Info → Report a problem.</p>
      </div>
    </section>
  );
}

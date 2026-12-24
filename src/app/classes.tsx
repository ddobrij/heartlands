"use client";

// A class trainer, a mastery trainer or the Unbinder on your tile.

import { CLASSES, CLASS_RULES, MASTERIES, TRIAL_SCENES, UNBINDER, bonusLine, classTrainerAt, freeRespecOn, trialMonster, type ClassBonus, type TrialScene } from "@/content/classes";
import { MONSTERS } from "@/content/monsters";
import type { CharacterView } from "@/server/game/character-view";
import { LivingPortrait } from "./living-portrait";
import { TRAINER_IMAGES, TRAINER_LORE, type TrainerKey } from "@/content/trainer-lore";
import { TrainerPortrait } from "./trainer-portrait";
import { Btn } from "./ui";
import { useState } from "react";

const n = (v: number) => v.toLocaleString("en");

/** "Become a Grovekeeper" as one text, so the translator sees the whole line. */
const becomeLine = (name: string) => `Become ${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}`;

/**
 * Portrait, name and what the trainer says. After the rite the picture glows and the trainer says the rite words.
 * foe: before the trial is won. The trainer then stands first, small, and the painted foe below in a frame of his own:
 * players took the big picture for the trainer and thought they had to fight the trainer.
 */
function TrainerHead({ k, name, icon, title, done, foe }: { k: TrainerKey; name: string; icon: string; title: string; done: boolean; foe?: TrialScene }) {
  const lore = TRAINER_LORE[k];
  const image = TRAINER_IMAGES[k];
  const speech = (
    <p className="rounded border border-zinc-700 bg-zinc-900/70 p-2 text-zinc-200 italic">
      <span>{done ? lore.rite : lore.greet}</span>
    </p>
  );
  const portrait = image ? (
    <LivingPortrait src={image.src} glows={image.glows} fx={image.fx} color={image.glow ?? lore.look.glow} alive={done} seed={k} />
  ) : (
    <TrainerPortrait k={k} look={lore.look} glowing={done} style="shadow" className="absolute inset-0 h-full w-full" />
  );

  if (foe) {
    const foeName = MONSTERS[foe.monster].name;
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <div className="relative aspect-[3/4] w-20 shrink-0 overflow-hidden rounded border border-zinc-800">
            {/* A painted trainer stands at full height: come closer, so the face is seen. */}
            {image ? <div className="absolute h-[190%] w-[190%]" style={{ left: `${50 - 1.9 * (image.faceX ?? 50)}%`, top: `${Math.min(0, 38 - 1.9 * (image.faceY ?? 0))}%` }}>{portrait}</div> : portrait}
          </div>
          <div>
            <p className="text-base font-bold" style={{ color: lore.look.trim }}>
              {name}
            </p>
            <p className="text-xs text-zinc-400">
              {icon} <span>{title}</span>
            </p>
            <p className="mt-1 text-xs text-emerald-400">You do not fight the trainer.</p>
          </div>
        </div>
        {speech}
        <div className="rounded border border-zinc-700 bg-zinc-900/70 p-2">
          <p className="font-bold text-amber-200">How to take the mastery</p>
          <ol className="list-decimal pl-5 text-zinc-300">
            <li>Defeat your foe in the trial: {foeName}.</li>
            <li>Come back here to your trainer: {name}.</li>
            <li>The trainer gives you the mastery.</li>
          </ol>
        </div>
        <div className="rounded border border-red-900 p-2">
          <p className="mb-2 text-center font-bold text-red-400">⚔ Your foe in the trial</p>
          <div className="relative mx-auto aspect-[3/4] w-full max-w-[18rem] overflow-hidden rounded border border-zinc-800">
            <LivingPortrait src={foe.before} glows={[]} fx={[]} color={foe.glow} alive={false} seed={k} />
            <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent px-3 pt-10 pb-2 font-bold text-red-300">{foeName}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        className={`relative mx-auto aspect-[3/4] w-full max-w-[18rem] overflow-hidden rounded border border-zinc-800 ${done ? "tp-rite" : ""}`}
        style={{ ["--tp-glow" as string]: lore.look.glow }}
      >
        {portrait}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent px-3 pt-10 pb-2">
          <p className="font-bold" style={{ color: lore.look.trim }}>
            <span>{name}</span>
          </p>
          <p className="text-xs text-zinc-400">
            {icon} <span>{title}</span>
          </p>
        </div>
      </div>
      {speech}
    </div>
  );
}

function Masteries({ list }: { list: string[] }) {
  return (
    <>
      {list.map((m, i) => (
        <span key={m}>
          {i > 0 && <span> or </span>}
          <span className="text-amber-200">{m}</span>
        </span>
      ))}
    </>
  );
}

/** "+20% attack, −20% magic power" with each part in its own span, so the translator can reach it. */
export function BonusLine({ b }: { b: ClassBonus }) {
  return (
    <>
      {bonusLine(b)
        .split(", ")
        .filter(Boolean)
        .map((part, i) => (
          <span key={part}>
            {i > 0 && ", "}
            <span>{part}</span>
          </span>
        ))}
    </>
  );
}

/** Maelis. After the reset the portrait comes alive, he says the rite words and a line closes it. */
function Unbinder({ c, busy, act }: { c: CharacterView; busy: boolean; act: (url: string, body?: unknown) => Promise<boolean> }) {
  const [freed, setFreed] = useState(false);
  const gold = c.level * CLASS_RULES.resetGoldPerLevel;
  return (
    <div className="flex flex-col gap-2 rounded border border-violet-800 p-2 text-sm">
      <TrainerHead k="unbinder" name={UNBINDER.name} icon="🕯" title="The Unbinder" done={freed} />
      {freed ? (
        <p className="py-1 text-center font-serif tracking-wide text-amber-200/90">
          ✦ <span>The old path is forgotten. The road is yours again.</span> ✦
        </p>
      ) : (
        <>
          {freeRespecOn() && (
            <div className="flex flex-col gap-1 rounded border border-amber-700/70 bg-amber-950/30 p-2">
              <p className="text-center font-serif text-amber-200">✦ <span>{"Maelis's gift"}</span> ✦</p>
              <p className="text-zinc-300">For one day I take nothing: I will free your stat points. Your class and mastery stay.</p>
              <Btn onClick={() => act("/api/class", { action: "respec" })} disabled={busy} tone="gold" className="w-full py-2">
                Reset stat points for free
              </Btn>
            </div>
          )}
          <p className="text-zinc-300">I can undo what you have become. Your stat points come back, and you are a Commoner again.</p>
          <p className="text-zinc-500">
            Price: {n(gold)} gold (level × {n(CLASS_RULES.resetGoldPerLevel)}). Gear, skills and items stay. You are now: {c.classTitle}.
          </p>
          <Btn
            onClick={async () => setFreed(await act("/api/class", { action: "reset" }))}
            disabled={busy || c.gold < gold}
            tone="gold"
            className="mt-1 w-full py-2"
          >
            Reset stats and class
          </Btn>
        </>
      )}
    </div>
  );
}

export function ClassTrainer({ c, busy, act }: { c: CharacterView; busy: boolean; act: (url: string, body?: unknown) => Promise<boolean> }) {
  if (c.inCity || c.insideMine) return null;
  const who = classTrainerAt(c.x, c.y);
  if (!who) return null;

  if (who.kind === "unbinder") return <Unbinder c={c} busy={busy} act={act} />;

  if (who.kind === "class") {
    const def = CLASSES[who.key];
    const gold = c.level * CLASS_RULES.classGoldPerLevel;
    const ok = !c.heroClass && c.xp >= CLASS_RULES.classXp && c.gold >= gold;
    return (
      <div className="flex flex-col gap-2 rounded border border-amber-800 p-2 text-sm">
        <TrainerHead k={who.key} name={def.trainer.name} icon="⚔" title={`${def.name} trainer`} done={c.heroClass === who.key} />
        <p className="text-zinc-300">{def.description}</p>
        <p className="text-emerald-400/90">
          <BonusLine b={def.bonus} />
          {def.perk && (
            <>
              ; <span>{def.perk}</span>
            </>
          )}
        </p>
        <p className="text-zinc-500">
          <span>Later: </span>
          <Masteries list={def.masteries.map((m) => MASTERIES[m].name)} />
          <span>.</span>{" "}
          <span>
            Needs {n(CLASS_RULES.classXp)} experience (you have {n(c.xp)}) and {n(gold)} gold.
          </span>
        </p>
        <p className="text-zinc-500">Your stat points come back when you take the class: spend them again on the hero page.</p>
        {c.heroClass ? (
          <p className={c.heroClass === who.key ? "text-amber-300" : "text-zinc-500"}>
            {c.heroClass === who.key ? "✦ You are one of us. ✦" : "You already follow another path. The Unbinder can free you."}
          </p>
        ) : (
          <Btn onClick={() => act("/api/class", { action: "choose" })} disabled={busy || !ok} tone="gold" className="mt-1 w-full py-2">
            {becomeLine(def.name)}
          </Btn>
        )}
      </div>
    );
  }

  const def = MASTERIES[who.key];
  const ready = c.heroClass === def.from && !c.mastery && c.level >= CLASS_RULES.masteryLevel;
  const passed = c.trialPassed === who.key;
  const ok = ready && passed;
  const bare = !c.gear.some((g) => g.equipped) && !c.worn.art1 && !c.worn.art2 && !c.worn.art3;
  return (
    <div className="flex flex-col gap-2 rounded border border-amber-800 p-2 text-sm">
      <TrainerHead k={who.key} name={def.trainer.name} icon="★" title={`${def.name} trainer`} done={c.mastery === who.key} foe={c.mastery === who.key || passed ? undefined : TRIAL_SCENES[who.key]} />
      <p className="text-zinc-300">{def.description}</p>
      <p className="text-emerald-400/90">
        <BonusLine b={def.bonus} />
        {def.perk && (
          <>
            ; <span>{def.perk}</span>
          </>
        )}
      </p>
      <p className="text-zinc-500">
        Only for: {CLASSES[def.from].name}. Needs level {CLASS_RULES.masteryLevel} (you are level {c.level}). No gold: the trial is the price.
      </p>
      <p className="text-zinc-500">
        First win the trial. Your foe is {MONSTERS[trialMonster(who.key)].name}: fight with nothing on, no gear and no artifacts, at full health. Blows
        barely scratch him and he hits terribly hard: you get two moves at most. Bring the strongest poison vials from the Alchemist. Losing is a death like any other. Your
        stat points come back when you take the mastery.
      </p>
      {c.mastery === who.key ? (
        <p className="text-amber-300">✦ You have mastered this path. ✦</p>
      ) : !passed ? (
        <>
          {ready && !bare && <p className="text-amber-300">Take off all your gear and artifacts first.</p>}
          <Btn onClick={() => act("/api/class", { action: "trial" })} disabled={busy || !ready || !bare || c.hp < c.maxHp} tone="danger" className="mt-1 w-full py-2">
            ⚔ Face the trial
          </Btn>
        </>
      ) : (
        <Btn onClick={() => act("/api/class", { action: "master" })} disabled={busy || !ok} tone="gold" className="mt-1 w-full py-2">
          {becomeLine(def.name)}
        </Btn>
      )}
    </div>
  );
}

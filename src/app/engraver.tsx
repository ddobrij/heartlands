"use client";

// The Engraver's Workshop: choose a piece of gear, write its name and see it on the steel
// before paying (the look is in workshop.tsx, the picture and the plate in town-art.tsx).

import { useState } from "react";
import { CITY } from "@/content/city";
import { GEAR_ICON } from "@/content/icons";
import { buildingName, cityOf } from "@/server/game/world";
import type { Props } from "./city";
import { EngraverScene, NamePlate } from "./town-art";
import { Icon } from "./ui";
import { Bench, Coins, Do, Empty, Heading, Outcome, Part, Rack, WordBox, Workshop, useAnswer } from "./workshop";

const NAME_MAX = 24;
/** The same rule as on the server (forge-actions.ts). */
const GOOD_NAME = /^[A-Za-z0-9][A-Za-z0-9 '\-]{1,23}$/;

export function Engraver({ c, busy, act, messages }: Props) {
  const free = c.gear.filter((g) => !g.title && !g.listed);
  const named = c.gear.filter((g) => g.title);
  const [picked, setPicked] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const { setAt, here } = useAnswer(busy, messages);

  const piece = free.find((g) => g.id === picked) ?? null;
  const title = draft.trim().replace(/\s+/g, " ");
  const strange = /[^A-Za-z0-9 '\-]/.test(title) || /^['\-]/.test(title);
  const short = CITY.nameGold - c.gold;
  const gradeOf = (g: { name: string; grade: number }) => `${g.name}${g.grade ? ` +${g.grade}` : ""}`;
  const answer = here("name");

  return (
    <Workshop
      master="engraver"
      name={buildingName("engraver", cityOf(c))}
      words="One lamp, one burin, a curl of steel on the bench. “A blade without a name is only iron.”"
      scene={<EngraverScene />}
      skills={[
        ["One name", <Coins key="price" gold={CITY.nameGold} />],
        ["Your gold", <Coins key="gold" gold={c.gold} />],
      ]}
    >
      <section className="flex min-w-0 flex-col gap-3">
        <Heading title="Gear without a name" note="A piece gets a name only once, and the name stays through upgrades. Gear on the market cannot be named." />
        {free.length === 0 ? (
          <Empty>No gear without a name in your bag.</Empty>
        ) : (
          <Rack
            pieces={free.map((g) => ({ id: g.id, kind: g.kind, name: gradeOf(g), notes: [`level ${g.level}`, `power ${g.power}`, ...(g.equipped ? ["worn"] : [])] }))}
            picked={piece?.id}
            onPick={(id) => {
              setPicked(id === piece?.id ? null : id);
              setAt(null);
            }}
          />
        )}
        {(free.length > 0 || answer) && (
          <Bench awake={!!piece}>
            {!piece && !answer && <p className="text-sm text-zinc-400">The vice is empty. Tap a piece above.</p>}
            {piece && (
              <>
                <Outcome icon={GEAR_ICON[piece.kind] ?? "swap-bag"} name={gradeOf(piece)}>
                  <span>{`level ${piece.level}`}</span>
                </Outcome>
                <NamePlate name={strange ? "" : title} ghost="Your name here" />
                <WordBox
                  label="What shall it be called?"
                  value={draft}
                  max={NAME_MAX}
                  placeholder="For example: Dawnbreaker"
                  onChange={(v) => {
                    setDraft(v);
                    setAt(null);
                  }}
                />
                <p className={`text-xs ${strange ? "text-rose-300" : "text-zinc-400"}`}>2–24 characters: English letters, digits, spaces, &apos; or -.</p>
                <Part>
                  <p className="text-sm text-amber-200">Look twice: a name cannot be changed later.</p>
                  <Do
                    disabled={busy || !GOOD_NAME.test(title) || short > 0}
                    onClick={async () => {
                      setAt("name");
                      if (await act("/api/gear", { action: "rename", id: piece.id, title })) {
                        setDraft("");
                        setPicked(null);
                      }
                    }}
                  >
                    <span className="inline-flex flex-wrap items-center justify-center gap-x-2.5">
                      <span>Cut the name</span>
                      <Coins gold={CITY.nameGold} />
                    </span>
                  </Do>
                  {short > 0 && <p className="text-center text-sm text-rose-300">{`You are ${short.toLocaleString("en")} gold short.`}</p>}
                </Part>
              </>
            )}
            {answer}
          </Bench>
        )}
      </section>

      {named.length > 0 && (
        <section className="flex min-w-0 flex-col gap-3">
          <Heading title="Your gear with names" />
          <ul className="flex flex-col gap-2.5">
            {named.map((g) => (
              <li key={g.id} className="flex items-center gap-3">
                <span className="min-w-0 flex-1">
                  <NamePlate brass name={g.title!} />
                </span>
                <span className="flex w-2/5 shrink-0 items-center gap-2 text-sm">
                  <Icon name={GEAR_ICON[g.kind] ?? "swap-bag"} className="text-zinc-300" size="1.4rem" />
                  <span className="min-w-0 leading-tight text-zinc-300">{gradeOf(g)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Workshop>
  );
}

"use client";

import { CityIcon, cityOnTile } from "./city-icon";
import { useForumSeen } from "./forum-seen";
import { useChatFresh } from "./chat-seen";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BUILDINGS,
  CAPITAL_NAME,
  CITIES,
  CITY_DEFS,
  INN_PRICE,
  OPEN_RADIUS,
  PLACES,
  STAMINA_REGEN_SECONDS,
  STAMINA_REST_CAP,
  isCityKey,
  type CityKey,
} from "@/content/world";
import type { CharacterView } from "@/server/game/character-view";
import {
  DIRECTIONS,
  buildingName,
  cityHas,
  cityOf,
  cityTile,
  isCityTile,
  worldTile,
  type Pos,
  describeTile,
  exits,
  formatCoords,
  type Direction,
} from "@/server/game/world";
import { NoAnswer, postJson } from "./lib/api";
import { Building, Teleport, TreasureMapList } from "./city";
import { Kit } from "./alchemy";
import { Forge } from "./forge";
import { Ahead } from "./ahead";
import { freeScroll, holdScroll, useArrowKeys } from "./walk";
import { HeroMenu } from "./hero";
import { TREASURE } from "@/content/treasure";
import { MAP_RADIUS, NATURE, waitText } from "@/content/nature";
import type { Craft } from "@/content/smithing";
import type { DisplayKey } from "@/content/display";
import { MINES, SKILLS, type MineKey } from "@/content/gathering";
import { TraderStall } from "./quests";
import { ClassTrainer } from "./classes";
import { ArenaPanel } from "./arena";
import { SpellPicker } from "./spells";
import { CLASSES, MASTERIES, TRIAL_SCENES, UNBINDER, heroMark, isMasteryKey, type TrialScene } from "@/content/classes";
import { LivingPortrait } from "./living-portrait";
import { ARENA } from "@/content/arena";
import { CASTLES, SIEGE } from "@/content/castles";
import { CastlePanel } from "./castle";
import { HousePanel, useHouses } from "./house";
import { GuildLine } from "./guild";
import { TRADER_GROUPS, traderAt } from "@/content/quests";
import { Inventory } from "./inventory";
import { BagWarning } from "./bag-meter";
import { BAG } from "@/content/bag";
import { PlaceFeed, PlayersHere, PvpScreen, type Foe } from "./place";
import { LootLine, type Loot } from "./loot";
import { Equipment } from "./equipment";
import { Talk, preloadInfoIcons } from "./talk";
import { WorldMap } from "./world-map";
import { ScrollDown } from "./scroll-down";
import { Act, Btn, Divider, GoHome, Icon, Menu } from "./ui";
import { skillText } from "./lib/skills";
import { BUILDING_ICON, BUILDING_TINT, UI_ICON, monsterIcon } from "@/content/icons";

type CharacterResponse = { character: CharacterView; log?: string[]; loot?: Loot[]; scene?: string };
type View =
  | "here"
  | "hero"
  | "bag"
  | "world"
  | "map"
  | "talk"
  | "forge"
  | "building"
  | "ahead"
  | "teleport";

/** Buildings with their own screen (see city.tsx). */
/** Which craft the workshop you stand in does. */
function workshopCraft(c: CharacterView): Craft {
  const b = c.inCity ? cityTile(c.x, c.y, c.city).building : undefined;
  return b === "tailor"
    ? "tailoring"
    : b === "carpenter"
      ? "carpentry"
      : "smithing";
}

const BUILDING_SCREENS = [
  "tavern",
  "bank",
  "pawnshop",
  "market",
  "engraver",
  "shelter",
  "cartographer",
  "alchemist",
  "jeweller",
  "guild",
  "herbshop",
] as const;

/** Main game view: classic text-game layout, one screen at a time. */
export function GameScreen({
  c,
  sheet,
}: {
  c: CharacterView;
  sheet: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [view, setView] = useState<View>("here");
  /** Bumped by the ✉ mark: opens Info straight on the Mail page (a new key starts it afresh). */
  const [mailOpen, setMailOpen] = useState(0);
  /** Whether Info was opened by the ✉ mark (then it starts on Mail) or from the menu. */
  const [toPage, setToPage] = useState<"mail" | "clanchat" | null>(null);
  const [toForum, setToForum] = useState<{ id: string; section: string } | null>(null);
  // Inside a house: only the house is shown; stepping anywhere leaves it.
  const [houseAt, setHouseAt] = useState<string | null>(null);
  // The hero you tapped: their screen replaces the place until you act or go back.
  const [foe, setFoe] = useState<Foe | null>(null);
  // "» Equipment" opened from a workshop: the gear page stands in for that workshop until "« Back".
  const [gearFrom, setGearFrom] = useState<View | null>(null);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [loot, setLoot] = useState<Loot[]>([]);
  // A won trial with a painted scene (its mastery key).
  const [picture, setPicture] = useState<string | null>(null);
  // A new fight result closes any open loot details.
  const [lootId, setLootId] = useState(0);
  const [error, setError] = useState<string | null>(null);
  useEffect(preloadInfoIcons, []);
  useEffect(freeScroll, [view]);

  const inHouse = houseAt === `${c.city}:${c.x}:${c.y}` && c.inCity && !c.insideMine;
  // Where the direction keys are on screen, notices go below them, so that the keys never move.
  const walking = !c.fight && view === "here" && !foe && !inHouse && !c.insideMine;

  async function act(
    url: string,
    body?: unknown,
    done?: string,
  ): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setError(null);
    try {
      const data = await postJson<CharacterResponse>(url, body);
      if (data.character) queryClient.setQueryData(["character"], { character: data.character });
      setLog(data.log?.length ? data.log : done ? [done] : []);
      setLoot(data.loot ?? []);
      setPicture(data.scene ?? null);
      setLootId((n) => n + 1);
      return true;
    } catch (err) {
      setLog([]);
      setLoot([]);
      setPicture(null);
      setError(err instanceof Error ? err.message : String(err));
      // The action may have gone through all the same: show the hero as they are now.
      if (err instanceof NoAnswer) void queryClient.invalidateQueries({ queryKey: ["character"] });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const messages = (
    <>
      {picture && isMasteryKey(picture) && TRIAL_SCENES[picture] && (
        <TrialScenePicture key={picture + lootId} scene={TRIAL_SCENES[picture]!} seed={picture} />
      )}
      {log.length > 0 && (
        <div className="flex flex-col gap-1 text-amber-300">
          {log.map((line, i) => (
            <LogLine key={i} line={line} />
          ))}
        </div>
      )}
      <LootLine key={lootId} loot={loot} level={c.level} />
      {error && <p className="text-red-400">{error}</p>}
    </>
  );

  /** Leaving a screen: its answers stay behind, they do not follow you into the city. */
  const clearMessages = () => {
    setLog([]);
    setLoot([]);
    setPicture(null);
    setError(null);
  };

  const goHome = () => {
    clearMessages();
    setGearFrom(null);
    setView("here");
    setFoe(null);
    window.scrollTo({ top: 0 });
  };

  const back = (
    <Menu>
      <Act
        onClick={() => {
          clearMessages();
          setGearFrom(null);
          setView("here");
        }}
      >
        « Back
      </Act>
    </Menu>
  );

  // Workshops where gear is made: a link to put it on or take it off without leaving.
  const gearOpen = gearFrom === view;
  const openGear = () => {
    setGearFrom(view);
    window.scrollTo({ top: 0 });
  };
  const workshopBack = (
    <Menu>
      <Act onClick={openGear}>» Equipment</Act>
      <Act
        onClick={() => {
          clearMessages();
          setGearFrom(null);
          setView("here");
        }}
      >
        « Back
      </Act>
    </Menu>
  );
  const gearPage = (
    <>
      {messages}
      <Equipment c={c} busy={busy} act={act} onBag={() => setView("bag")} />
      <Divider />
      <Menu>
        <Act
          onClick={() => {
            setGearFrom(null);
            window.scrollTo({ top: 0 });
          }}
        >
          « Back
        </Act>
      </Menu>
    </>
  );

  return (
    <GoHome.Provider value={!c.fight && view !== "here" ? goHome : null}>
    <section data-game-page className="flex flex-col gap-3">
      <StatusLine
        c={c}
        walking={walking}
        onMail={() => {
          setMailOpen((n) => n + 1);
          setToForum(null);
          setToPage("mail");
          setView("talk");
          window.scrollTo({ top: 0 });
        }}
        onClanChat={() => {
          setMailOpen((n) => n + 1);
          setToForum(null);
          setToPage("clanchat");
          setView("talk");
          window.scrollTo({ top: 0 });
        }}
        onForum={(t) => {
          setMailOpen((n) => n + 1);
          setToPage(null);
          setToForum(t);
          setView("talk");
          window.scrollTo({ top: 0 });
        }}
      />
      <Divider />

      {!c.fight && view === "hero" && (
        <HeroMenu
          c={c}
          sheet={sheet}
          back={back}
          gearAndBag={
            <Inventory c={c} busy={busy} messages={messages} act={act} />
          }
          equipment={
            <>
              {messages}
              <Equipment
                c={c}
                busy={busy}
                act={act}
                onBag={() => setView("bag")}
              />
            </>
          }
        />
      )}

      {!c.fight && view === "bag" && (
        <>
          <Inventory c={c} busy={busy} messages={messages} act={act} />
          <Divider />
          {back}
        </>
      )}

      {!c.fight && view === "forge" && gearOpen && gearPage}

      {!c.fight && view === "forge" && !gearOpen && (
        <>
          <Forge
            c={c}
            busy={busy}
            onForge={(kind, metals) => act("/api/forge", { kind, metals })}
            messages={messages}
            onUpgrade={(id, metals) =>
              act("/api/gear", { action: "upgrade", id, metals })
            }
            onSmelt={() => act("/api/forge", { action: "smelt" })}
            craft={workshopCraft(c)}
          />
          <Divider />
          {workshopBack}
        </>
      )}

      {!c.fight && view === "building" && gearOpen && gearPage}

      {!c.fight &&
        view === "building" &&
        !gearOpen &&
        c.inCity &&
        cityTile(c.x, c.y, c.city).building && (
          <>
            <Building
              kind={cityTile(c.x, c.y, c.city).building!}
              c={c}
              busy={busy}
              act={act}
              messages={messages}
            />
            <Divider />
            {cityTile(c.x, c.y, c.city).building === "jeweller" ? workshopBack : back}
          </>
        )}

      {!c.fight && view === "talk" && (
        <Talk
          key={mailOpen}
          start={toPage ?? (toForum ? { topic: toForum.id, section: toForum.section } : undefined)}
          c={c}
          busy={busy}
          act={act}
          messages={messages}
          back={<Act onClick={() => setView("here")}>« Back</Act>}
        />
      )}

      {!c.fight && view === "ahead" && <Ahead back={back} />}

      {!c.fight && view === "teleport" && (
        <>
          <Teleport
            c={c}
            busy={busy}
            act={async (url, body) => {
              const ok = await act(url, body);
              if (ok) setView("here");
              return ok;
            }}
            messages={messages}
          />
          <Divider />
          {back}
        </>
      )}

      {!c.fight && view === "map" && (
        <>
          <h2 className="font-bold">Map of the Heartlands</h2>
          <WorldMap
            you={
              c.inCity
                ? CITY_DEFS[isCityKey(c.city) ? c.city : "hearthmere"]
                : c
            }
          />
          <Divider />
          {back}
        </>
      )}

      {!c.fight && view === "world" && (
        <>
          <WorldList pos={c} />
          <Divider />
          {back}
          <ScrollDown />
        </>
      )}

      {c.fight && (
        <FightView
          fight={c.fight}
          busy={busy}
          messages={messages}
          onAttack={() => act("/api/fight/attack")}
          onFlee={() => act("/api/fight/flee")}
          onTame={() => act("/api/fight/tame")}
          pet={c.pet?.name ?? null}
          players={<PlayersHere c={c} />}
          feed={<PlaceFeed c={c} />}
          spells={<SpellPicker c={c} busy={busy} act={act} />}
          kit={
            !c.hiddenUi.includes(
              c.fight.street ? "kit_beasts" : "kit_wild",
            ) && <Kit c={c} busy={busy} act={act} inFight />
          }
        />
      )}

      {!c.fight && view === "here" && foe && (
        <>
          {messages}
          <PvpScreen c={c} foe={foe} busy={busy} act={act} onDone={() => setFoe(null)} />
        </>
      )}

      {!c.fight && view === "here" && !foe && (
        <Here
          kit={
            <>
              <SpellPicker c={c} busy={busy} act={act} outside />
              {!c.hiddenUi.includes("kit_here") && (
                <Kit c={c} busy={busy} act={act} />
              )}
            </>
          }
          stall={
            <>
              <TraderStall c={c} busy={busy} act={act} />
              <ClassTrainer c={c} busy={busy} act={act} />
              <ArenaPanel c={c} busy={busy} act={act} />
              <CastlePanel c={c} busy={busy} act={act} />
            </>
          }
          players={<PlayersHere c={c} onPick={setFoe} />}
          place={<PlaceFeed c={c} />}
          house={(inside) => (
            <HousePanel
              c={c}
              busy={busy}
              act={act}
              inside={inside}
              messages={messages}
              onEnter={() => setHouseAt(`${c.city}:${c.x}:${c.y}`)}
            />
          )}
          inHouse={inHouse}
          onLeaveHouse={() => setHouseAt(null)}
          c={c}
          busy={busy}
          messages={messages}
          onMove={(d) => act("/api/world/move", { direction: d })}
          onInn={() =>
            act("/api/world/inn", undefined, "You sleep well. Fully rested.")
          }
          onHunt={(slot) => act("/api/fight/start", { slot })}
          onDig={() => act("/api/gather")}
          onPlace={(action) => act("/api/world/place", { action })}
          onSkipGuide={() => act("/api/tutorial", { action: "skip" })}
          onReleasePet={() => act("/api/pet", { action: "release" })}
          onTreasure={() => act("/api/treasure")}
          onWild={(action) => act("/api/wild", { action })}
          onView={(v) => {
            setToPage(null);
            setToForum(null);
            setView(v);
          }}
        />
      )}
    </section>
    </GoHome.Provider>
  );
}

/** Your pet walks with you and fights beside you until its time is up. */
function PetLine({
  pet,
  busy,
  onRelease,
}: {
  pet: NonNullable<CharacterView["pet"]>;
  busy: boolean;
  onRelease: () => void;
}) {
  const [sure, setSure] = useState(false);
  const left =
    pet.minutesLeft >= 60
      ? `${Math.floor(pet.minutesLeft / 60)} h ${pet.minutesLeft % 60} min`
      : `${pet.minutesLeft} min`;
  return (
    <p className="text-sm">
      <span className="text-emerald-300">🐾 Your pet: {pet.name}</span>{" "}
      <span className="text-zinc-500">
        [level {pet.level}] · stays {left} ·{" "}
      </span>
      {sure ? (
        <>
          <button
            type="button"
            className="text-red-400 underline"
            onClick={onRelease}
            disabled={busy}
          >
            yes, let it go
          </button>{" "}
          <button
            type="button"
            className="text-zinc-400 underline"
            onClick={() => setSure(false)}
          >
            no
          </button>
        </>
      ) : (
        <button
          type="button"
          className="text-zinc-400 underline"
          onClick={() => setSure(true)}
        >
          let go
        </button>
      )}
    </p>
  );
}

/** The newcomer's guide: the current task with a hint. */
function Guide({
  task,
  busy,
  onSkip,
}: {
  task: NonNullable<CharacterView["tutorial"]>;
  busy: boolean;
  onSkip: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [sure, setSure] = useState(false);
  return (
    <div className="rounded border border-amber-600 bg-amber-950/40 px-3 py-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full text-left"
      >
        <span className="text-amber-400">
          📜 Task {task.number} of {task.total}:{" "}
        </span>
        <span className="font-bold text-amber-100">{task.title}</span>
        <span className="text-amber-600"> {open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <>
          <p className="mt-1 text-sm text-zinc-300">{task.hint}</p>
          <p className="mt-1 text-xs text-amber-500">
            Reward: {task.reward} gold ·{" "}
            {sure ? (
              <>
                <button
                  type="button"
                  className="text-red-400 underline"
                  onClick={onSkip}
                  disabled={busy}
                >
                  yes, skip the whole guide
                </button>{" "}
                <button
                  type="button"
                  className="underline"
                  onClick={() => setSure(false)}
                >
                  no
                </button>
              </>
            ) : (
              <button
                type="button"
                className="underline"
                onClick={() => setSure(true)}
              >
                skip the guide
              </button>
            )}
          </p>
        </>
      )}
    </div>
  );
}

/** One line of the action log; level-ups, guide tasks and skill growth stand out. */
/** A won trial: the fallen foe, coming alive with a flash, brought into view once. */
function TrialScenePicture({ scene, seed }: { scene: TrialScene; seed: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [alive, setAlive] = useState(false);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    const t = setTimeout(() => setAlive(true), 400);
    return () => clearTimeout(t);
  }, []);
  return (
    <div
      ref={ref}
      style={{ aspectRatio: scene.ratio }}
      className="relative mx-auto w-full max-w-[18rem] overflow-hidden rounded border-2 border-amber-600 shadow-lg shadow-amber-900/40"
    >
      <LivingPortrait src={scene.after} glows={scene.glows} fx={scene.fx} color={scene.glow} alive={alive} seed={seed} />
    </div>
  );
}

function LogLine({ line }: { line: string }) {
  if (
    line.startsWith("Task done:") ||
    line.startsWith("You finished the newcomer")
  ) {
    return (
      <p className="rounded border border-amber-500 bg-amber-950 px-3 py-2 font-bold text-amber-200">
        📜 {line}
      </p>
    );
  }
  if (line.startsWith("Next task:"))
    return <p className="text-amber-400">{line}</p>;
  if (line.startsWith("Level up!")) {
    return (
      <p className="rounded border-2 border-emerald-400 bg-emerald-950 px-3 py-2 text-center font-bold text-emerald-200">
        ★ {line} ★
      </p>
    );
  }
  if (/ grows to \d+!/.test(line)) {
    return (
      <p className="rounded border border-red-700 bg-red-950 px-2 py-1 font-bold text-red-300">
        ▲ {line}
      </p>
    );
  }
  return <p>{line}</p>;
}

/** Underline a value green, yellow or red by how much is left. */
function levelMark(value: number, max: number) {
  const share = max > 0 ? value / max : 0;
  const color =
    share > 0.66
      ? "decoration-emerald-500"
      : share > 0.33
        ? "decoration-amber-400"
        : "decoration-rose-500";
  return `underline decoration-2 underline-offset-4 ${color}`;
}

/** Stamina counted on in the browser between server updates: 1 point every STAMINA_REGEN_SECONDS, up to STAMINA_REST_CAP. */
function useLiveStamina(c: CharacterView) {
  const [now, setNow] = useState(() => Date.now());
  const [base, setBase] = useState({ at: now, c });
  if (base.c !== c) setBase({ at: now, c });
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const cap = Math.min(c.maxStamina, STAMINA_REST_CAP);
  const t0 = c.secondsToNextStamina;
  if (c.stamina >= cap || t0 <= 0) return { stamina: c.stamina, next: 0 };
  const elapsed = Math.max(0, Math.floor((now - base.at) / 1000));
  if (elapsed < t0) return { stamina: c.stamina, next: t0 - elapsed };
  const stamina = Math.min(cap, c.stamina + 1 + Math.floor((elapsed - t0) / STAMINA_REGEN_SECONDS));
  return {
    stamina,
    next: stamina >= cap ? 0 : STAMINA_REGEN_SECONDS - ((elapsed - t0) % STAMINA_REGEN_SECONDS),
  };
}

/** A picture for the tile you stand on: a building, a castle, a mine, a house… */
function TileIcon({ tile }: { tile: ReturnType<typeof describeTile> }) {
  const t = tile as {
    building?: string;
    castle?: string;
    house?: boolean;
    mine?: string;
    city?: CityKey;
    title?: string;
    river?: boolean;
    herbs?: boolean;
    trees?: boolean;
  };
  if (t.city && !t.building) return <CityIcon city={t.city} size="2em" />;
  const name = t.building
    ? BUILDING_ICON[t.building]
    : t.castle
      ? UI_ICON.castle
      : t.house
        ? UI_ICON.house
        : t.mine
          ? UI_ICON.mine
          : t.title === "Proving Grounds"
            ? UI_ICON.arena
            : null;
  if (!name) return null;
  return <Icon name={name} size="1.6em" className="text-amber-300" />;
}

/** Top line: health, mana, stamina (and experience, if shown). */
/** The Town Crier's call before a tournament; the × hides it until the next tournament. */
function CrierLine({ minutes }: { minutes: number }) {
  // One key per tournament: its start, rounded to the hour.
  const [key] = useState(() => `crier:${Math.round((Date.now() + minutes * 60_000) / 3_600_000)}`);
  const [hidden, setHidden] = useState(() => typeof window !== "undefined" && localStorage.getItem("crier-hidden") === key);
  if (hidden) return null;
  return (
    <p className="flex items-start justify-between gap-2 text-amber-200" title="Town Crier">
      <span>
        📣 Town Crier: the tournament at the Proving Grounds starts in {minutes} min! Sign up at the arena.
      </span>
      <button
        type="button"
        aria-label="Close"
        onClick={() => {
          localStorage.setItem("crier-hidden", key);
          setHidden(true);
        }}
        className="shrink-0 px-1 text-zinc-500 hover:text-zinc-200"
      >
        ×
      </button>
    </p>
  );
}

/** Warnings and things at work: low stamina, a full bag, elixirs, the Town Crier, an aura. */
function Notices({ c, stamina }: { c: CharacterView; stamina: number }) {
  return (
    <>
      {stamina <= 10 && (
        <p className="text-red-400">
          ⚠ Stamina is running out ({stamina} left). Rest at an inn, drink
          something or wait a little.
        </p>
      )}
      <BagWarning bag={c.bag} />
      {(c.buffs.attack > 0 || c.buffs.defense > 0) && (
        <p
          className="text-amber-200"
          title="From elixirs, until the end of your next fight"
        >
          🧪 {c.buffs.attack > 0 && `+${c.buffs.attack} attack `}
          {c.buffs.defense > 0 && `+${c.buffs.defense} defense`} for the next
          fight
        </p>
      )}
      {c.tournamentIn !== null && <CrierLine minutes={c.tournamentIn} />}
      {c.aura && (
        <p className="text-violet-300" title="Aura">
          ✦ {c.aura.name}: {c.aura.text} · {c.aura.minutesLeft} min left
        </p>
      )}
    </>
  );
}

/** The same notices below the direction keys, where they push nothing you click on. */
function WalkNotices({ c }: { c: CharacterView }) {
  const { stamina } = useLiveStamina(c);
  return (
    <div className="flex flex-col gap-1 text-sm empty:hidden">
      <Notices c={c} stamina={stamina} />
    </div>
  );
}

function StatusLine({ c, walking, onMail, onClanChat, onForum }: { c: CharacterView; walking: boolean; onMail: () => void; onClanChat: () => void; onForum: (t: { id: string; section: string }) => void }) {
  const colors = !c.hiddenUi.includes("stat_colors");
  const live = useLiveStamina(c);
  const clanFresh = useChatFresh("clan", c.name, c.clanTalk);
  const seen = useForumSeen();
  // Before the first visit on this device, only the day before the newest post counts as new.
  const since = seen || (c.forumPosts[0]?.at ?? 0) - 86_400_000;
  const fresh = c.forumPosts.filter((p) => p.at > since);
  return (
    <div className="flex flex-col gap-1 text-sm">
      {/* While walking, always two lines tall: the stamina countdown and the ✉ marks come and go. */}
      <p className={`flex flex-wrap content-start gap-x-4 ${walking ? "min-h-[2.75rem]" : ""}`}>
        <span className="text-rose-400" title="Health">
          <Icon name={UI_ICON.health} />{" "}
          <span className={colors ? levelMark(c.hp, c.maxHp) : ""}>
            {c.hp}/{c.maxHp}
          </span>
        </span>
        <span className="text-indigo-300" title="Mana">
          <Icon name={UI_ICON.mana} />{" "}
          <span className={colors ? levelMark(c.mana, c.maxMana) : ""}>
            {c.mana}/{c.maxMana}
          </span>
        </span>
        <span className="text-emerald-400" title="Stamina">
          <Icon name={UI_ICON.stamina} />{" "}
          <span className={colors ? levelMark(live.stamina, c.maxStamina) : ""}>
            {live.stamina}/{c.maxStamina}
          </span>
          {live.next > 0 && (
            <span className="text-zinc-500"> +1 in {live.next}s</span>
          )}
        </span>
        {c.unreadMail > 0 && (
          <button
            type="button"
            onClick={onMail}
            title="New letters"
            aria-label={`New letters: ${c.unreadMail}`}
            className="inline-flex items-center gap-1 rounded-full border border-amber-500/60 bg-amber-950/50 px-2 font-bold text-amber-300 hover:border-amber-400 active:scale-95"
          >
            <span aria-hidden>✉</span>
            <span>+{c.unreadMail}</span>
          </button>
        )}
        {clanFresh > 0 && (
          <button
            type="button"
            onClick={onClanChat}
            title="You were answered in the clan chat"
            aria-label={`You were answered in the clan chat: ${clanFresh}`}
            className="inline-flex items-center gap-1 rounded-full border border-sky-500/70 bg-sky-950/60 px-2 font-bold text-sky-400 hover:border-sky-400 active:scale-95"
          >
            <span aria-hidden>✉</span>
            <span>+{clanFresh}</span>
          </button>
        )}
        {fresh.length > 0 && (
          <button
            type="button"
            onClick={() => onForum({ id: fresh[0].topicId, section: fresh[0].section })}
            title="New on the forum"
            aria-label={`New on the forum: ${fresh.length}`}
            className="inline-flex items-center gap-1 rounded-full border border-red-500/70 bg-red-950/60 px-2 font-bold text-red-400 hover:border-red-400 active:scale-95"
          >
            <span aria-hidden>✉</span>
            <span>+{fresh.length}</span>
          </button>
        )}
      </p>
      {!walking && <Notices c={c} stamina={live.stamina} />}
      {!c.hiddenUi.includes("xp_line") && (
        <p className="text-amber-300" title="Experience">
          {/* One text node: the translator rewrites it in place and never has to glue pieces together. */}
          {`★ Level ${c.level} · ${
            c.xpForNextLevel ? `${c.xpIntoLevel.toLocaleString("en")}/${c.xpForNextLevel.toLocaleString("en")} xp` : "max level"
          }`}
        </p>
      )}
    </div>
  );
}

function Here({
  c,
  busy,
  messages,
  onMove,
  onInn,
  onHunt,
  onDig,
  onPlace,
  onSkipGuide,
  onReleasePet,
  onTreasure,
  onWild,
  onView,
  kit,
  place,
  players,
  stall,
  house,
  inHouse,
  onLeaveHouse,
}: {
  c: CharacterView;
  busy: boolean;
  messages: ReactNode;
  onMove: (d: Direction) => void;
  onInn: () => void;
  onHunt: (slot: number) => void;
  onDig: () => void;
  onPlace: (
    action: "leave_city" | "enter_city" | "enter_mine" | "leave_mine",
  ) => void;
  onSkipGuide: () => void;
  onReleasePet: () => void;
  onTreasure: () => void;
  onWild: (action: "herbs" | "wood" | "fish") => void;
  onView: (v: View) => void;
  kit?: ReactNode;
  place?: ReactNode;
  /** Who is here; shown above your own log. */
  players?: ReactNode;
  stall?: ReactNode;
  house: (inside: boolean) => ReactNode;
  inHouse: boolean;
  onLeaveHouse: () => void;
}) {
  const tile = describeTile(c);
  const show = (key: DisplayKey) => !c.hiddenUi.includes(key);
  const open = exits(c);
  const common = (
    <>
      {show("hero") ? (
        <Act onClick={() => onView("hero")}>
          <Icon name={UI_ICON.character} className="mr-1 text-zinc-300" />» Hero
          {c.statPoints > 0 && (
            <span className="text-amber-400"> (+{c.statPoints} points)</span>
          )}
        </Act>
      ) : (
        <Act onClick={() => onView("hero")}>» Display settings</Act>
      )}
      {show("bag") && (
        <Act onClick={() => onView("bag")}>
          <Icon name={UI_ICON.inventory} className="mr-1 text-amber-600" />»
          Inventory{" "}
          <span className={c.bag.used >= c.bag.size ? "text-red-400" : c.bag.size - c.bag.used <= BAG.warnAt ? "text-amber-400" : "text-zinc-500"}>
            ({c.bag.used}/{c.bag.size})
          </span>
        </Act>
      )}
      {show("talk") && (
        <Act onClick={() => onView("talk")}>
          <Icon name={UI_ICON.talk} className="mr-1 text-sky-300" />»
          Info
          {c.unreadMail > 0 && (
            <span className="text-amber-400">
              {" "}
              ({c.unreadMail} new {c.unreadMail === 1 ? "letter" : "letters"})
            </span>
          )}
          {c.clanRequests > 0 && (
            <span className="text-amber-400">
              {" "}
              (🛡 {c.clanRequests} {c.clanRequests === 1 ? "request" : "requests"} to your clan)
            </span>
          )}
        </Act>
      )}
    </>
  );

  // On the field of the Proving Grounds: only the field, until you walk out.
  if (c.ring) {
    return (
      <>
        {/* The field first: its direction keys must not move when a line appears. */}
        {stall}
        <WalkNotices c={c} />
        {messages}
        {c.tutorial && (
          <Guide task={c.tutorial} busy={busy} onSkip={onSkipGuide} />
        )}
        {kit}
        <Divider />
        <Menu>{common}</Menu>
      </>
    );
  }

  if (inHouse) {
    return (
      <>
        <div>
          <h2 className="flex items-center gap-2 font-bold">
            <Icon name={UI_ICON.house} className="text-amber-300" />
            <span>Inside the house</span>
          </h2>
          <p className="text-zinc-400">
            A quiet room behind a closed door. The street noise is far away.
          </p>
        </div>
        {c.tutorial && (
          <Guide task={c.tutorial} busy={busy} onSkip={onSkipGuide} />
        )}
        {messages}
        {house(true)}
        <Divider />
        <Menu>
          {common}
          <Act onClick={onLeaveHouse} disabled={busy}>
            » Go out into the street
          </Act>
        </Menu>
      </>
    );
  }

  if (c.insideMine && c.mine) {
    return (
      <>
        <div>
          <h2 className="font-bold">Inside the {tile.title}</h2>
          <p className="text-zinc-400">
            Lamps flicker on the damp walls. Somewhere a pick is ringing.
          </p>
        </div>
        {c.tutorial && (
          <Guide task={c.tutorial} busy={busy} onSkip={onSkipGuide} />
        )}
        {players}
        {messages}
        <Divider />
        <Menu>
          <DigAction key={c.digReadyAt} c={c} busy={busy} onDig={onDig} />
        </Menu>
        {place}
        <Divider />
        <Menu>
          {common}
          <Act onClick={() => onPlace("leave_mine")} disabled={busy}>
            » Leave the mine
          </Act>
        </Menu>
        <p className="text-xs text-zinc-600">
          No monsters down here. Each dig costs 1 stamina, like a step, and a
          short rest between digs. Skill grows as you dig and gives experience.
        </p>
      </>
    );
  }

  return (
    <>
      {/* Above the direction keys only what is always the same height: everything that comes and goes is below them. */}
      <h2 className="flex h-10 items-center gap-2 font-bold leading-5">
        <TileIcon tile={tile} />
        <span className="line-clamp-2">
          {tile.title}{" "}
          <span className="font-normal text-zinc-500">
            [{formatCoords(c.x, c.y)}]
          </span>
        </span>
      </h2>
      <Compass
        open={open}
        busy={busy}
        onMove={onMove}
        diagonal={show("diagonal")}
      />
      {show("map") && <MiniMap pos={c} mark={heroMark(c.heroClass, c.mastery)} felled={c.regrow.felled} />}
      <WalkNotices c={c} />
      <div>
        <p className="text-zinc-400">{tile.description}</p>
        {tile.opensInStep && (
          <p className="text-xs text-amber-500">Opens soon.</p>
        )}
      </div>

      {c.tutorial && (
        <Guide task={c.tutorial} busy={busy} onSkip={onSkipGuide} />
      )}

      {c.pet && <PetLine pet={c.pet} busy={busy} onRelease={onReleasePet} />}
      <GuildLine c={c} />

      {tile.city && (
        <Btn
          onClick={() => onPlace("enter_city")}
          disabled={busy}
          tone="go"
          className="w-full py-3"
        >
          <CityIcon city={tile.city} size="1.9em" className="mr-2" style={{ verticalAlign: "-0.55em" }} />
          <span>{`Enter the city of ${tile.title}`}</span>
        </Btn>
      )}
      {tile.building === "gate" && (
        <Btn
          onClick={() => onPlace("leave_city")}
          disabled={busy || c.cityLock > 0}
          tone="go"
          className="w-full py-3"
        >
          {c.cityLock > 0 ? (
            <span>{`You may leave the city in ${Math.ceil(c.cityLock / 60)} min`}</span>
          ) : (
            "🚪 Leave the city"
          )}
        </Btn>
      )}
      {tile.building === "inn" && (
        <Btn onClick={onInn} disabled={busy} tone="go" className="w-full py-3">
          🛏 Rent a room, full rest ({INN_PRICE} gold)
        </Btn>
      )}
      {(tile.building === "smithy" || tile.building === "tailor" || tile.building === "carpenter") && (
        <Btn onClick={() => onView("forge")} disabled={busy} tone="go" className="w-full py-3">
          🚪 Enter {tile.title}
        </Btn>
      )}
      {BUILDING_SCREENS.some((b) => b === tile.building) && (
        <Btn onClick={() => onView("building")} disabled={busy} tone="go" className="w-full py-3">
          🚪 Enter {tile.title}
        </Btn>
      )}
      {tile.mine && (
        <Btn
          onClick={() => onPlace("enter_mine")}
          disabled={busy}
          tone="go"
          className="w-full py-3"
        >
          ⛏ Go down into the {tile.title}
        </Btn>
      )}
      {stall}
      {house(false)}

      {players}
      {messages}
      {kit}

      <Divider />
      <Menu>
        {tile.river && (
          <WildAction
            key={`f${c.digReadyAt}`}
            c={c}
            busy={busy}
            onGo={() => onWild("fish")}
            text="Fish"
            icon={UI_ICON.fish}
            note={`Fishing ${skillText(c, "fishing")}, ${NATURE.fishStamina} stamina`}
            cost={NATURE.fishStamina}
          />
        )}
        {tile.herbs && (
          <WildAction
            key={`h${c.digReadyAt}${c.regrow.herbs}`}
            c={c}
            busy={busy}
            onGo={() => onWild("herbs")}
            text="Gather herbs"
            icon={UI_ICON.herbs}
            note={`Herbalism ${skillText(c, "herbalism")}`}
            regrow={c.regrow.herbs}
          />
        )}
        {tile.trees && (
          <WildAction
            key={`w${c.digReadyAt}${c.regrow.wood}`}
            c={c}
            busy={busy}
            onGo={() => onWild("wood")}
            text="Chop wood"
            icon={UI_ICON.wood}
            note={`${NATURE.chopStamina} stamina`}
            cost={NATURE.chopStamina}
            regrow={c.regrow.wood}
          />
        )}
        {show("dig") && !c.inCity && !tile.safe && (
          <TreasureAction
            key={c.digReadyAt}
            c={c}
            busy={busy}
            onDig={onTreasure}
          />
        )}
        {!c.inCity && !c.insideMine && <TreasureMapList c={c} />}
        {c.street.animals.map((a) => (
          <Btn
            key={a.slot}
            onClick={() => onHunt(a.slot)}
            disabled={busy}
            tone="danger"
            className="text-left"
          >
            <Icon name={monsterIcon(a.key)} className="mr-1" />⚔ Attack the{" "}
            {a.name} <span className="text-rose-400">[{a.hp}]</span>
          </Btn>
        ))}
        {c.inCity && !tile.building && c.street.animals.length === 0 && (
          <p className="text-zinc-500">
            The street is empty.
            {c.street.nextInSeconds !== null &&
              ` Animals come back in about ${formatWait(c.street.nextInSeconds)}.`}
          </p>
        )}
      </Menu>
      {place}
      <Divider />
      <Menu>
        {common}
        <Act onClick={() => onView("map")}>
          <Icon name={UI_ICON.map} className="mr-1 text-amber-200" />
          » Map
        </Act>
        <Act onClick={() => onView("world")}>
          <Icon name={UI_ICON.world} className="mr-1 text-emerald-300" />
          » World
        </Act>
        {show("teleport") && (
          <Act onClick={() => onView("teleport")}>
            <Icon name={UI_ICON.teleport} className="mr-1 text-violet-300" />
            » Teleport
          </Act>
        )}
        <Act onClick={() => onView("ahead")}>
          <Icon name={UI_ICON.ahead} className="mr-1 text-violet-300" />
          » What&apos;s ahead
        </Act>
      </Menu>
    </>
  );
}

type FightInfo = NonNullable<CharacterView["fight"]>;

function FightView({
  fight,
  busy,
  messages,
  onAttack,
  onFlee,
  onTame,
  pet,
  kit,
  spells,
  players,
  feed,
}: {
  kit?: ReactNode;
  spells?: ReactNode;
  players?: ReactNode;
  feed?: ReactNode;
  fight: FightInfo;
  busy: boolean;
  messages: ReactNode;
  onAttack: () => void;
  onFlee: () => void;
  onTame: () => void;
  pet: string | null;
}) {
  const [study, setStudy] = useState(false);
  return (
    <>
      <div>
        <h2 className="font-bold text-rose-400">⚔ Fight</h2>
        <div className="flex items-center gap-3">
          <Icon
            name={monsterIcon(fight.monster)}
            size="3rem"
            className="text-rose-300"
          />
          <p>
            <span className="font-bold">{fight.name}</span>{" "}
            <span className="text-rose-400">
              [{fight.hp}/{fight.maxHp}]
            </span>{" "}
            <span className="text-zinc-500">level {fight.level}</span>
          </p>
        </div>
        {pet && (
          <p className="text-sm text-emerald-300">
            🐾 Your {pet} fights beside you.
          </p>
        )}
        {fight.summon && (
          <p className="text-sm text-violet-300">
            ✦ Your {fight.summon.name} fights beside you ({fight.summon.turns}{" "}
            rounds left).
          </p>
        )}
        {study && (
          <div className="mt-1 text-zinc-400">
            <p>{fight.description}</p>
            <p>
              Attack {fight.attack[0]}–{fight.attack[1]}, defense{" "}
              {fight.defense[0]}–{fight.defense[1]}, experience {fight.xp}
            </p>
          </div>
        )}
      </div>
      {players}
      {messages}
      <Divider />
      <Menu>
        <Btn onClick={onAttack} disabled={busy} tone="danger" className="py-3">
          ⚔ Attack
        </Btn>
        {spells}
        {kit}
        {fight.tameChance !== null && !pet && (
          <Btn onClick={onTame} disabled={busy} className="py-2">
            🐾 Tame <span className="text-zinc-400">({fight.tameChance}%)</span>
          </Btn>
        )}
        {!fight.trial && (
          <Btn onClick={onFlee} disabled={busy} className="py-2">
            Run away
          </Btn>
        )}
        <Act onClick={() => setStudy((v) => !v)}>
          » {study ? "Hide" : "Study the monster"}
        </Act>
      </Menu>
      {feed}
    </>
  );
}

/** Dig for buried treasure on an open tile (costs stamina, shares the dig pause). */
function TreasureAction({
  c,
  busy,
  onDig,
}: {
  c: CharacterView;
  busy: boolean;
  onDig: () => void;
}) {
  const [wait, setWait] = useState(c.secondsToDig);
  useEffect(() => {
    const id = setInterval(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearInterval(id);
  }, []);
  const tired = c.stamina < TREASURE.staminaCost;
  return (
    <Btn
      onClick={onDig}
      disabled={busy || wait > 0 || tired}
      tone="gold"
      className="text-left"
    >
      ⛏ Dig for treasure{" "}
      <span className="font-normal opacity-70">
        ({TREASURE.staminaCost} stamina{wait > 0 ? `, rest ${wait} s` : ""})
      </span>
    </Btn>
  );
}

/** Herbs, wood, fishing: one button with the shared rest countdown. */
function WildAction({
  c,
  busy,
  onGo,
  text,
  note,
  icon,
  cost = 0,
  regrow = 0,
}: {
  c: CharacterView;
  busy: boolean;
  onGo: () => void;
  text: string;
  note: string;
  icon: string;
  cost?: number;
  regrow?: number;
}) {
  const [wait, setWait] = useState(c.secondsToDig);
  const [grow, setGrow] = useState(regrow);
  useEffect(() => {
    const id = setInterval(() => {
      setWait((w) => Math.max(0, w - 1));
      setGrow((g) => Math.max(0, g - 1));
    }, 1000);
    return () => clearInterval(id);
  }, []);
  if (grow > 0 && icon === UI_ICON.wood) {
    return (
      <p className="text-zinc-500">
        <Icon name={UI_ICON.stump} className="mr-1" />
        <span>{`The tree here is felled. A new one grows in ${waitText(grow)}.`}</span>
      </p>
    );
  }
  if (grow > 0) {
    return (
      <p className="text-zinc-500">
        <Icon name={icon} className="mr-1" />
        <span>{text}</span> <span>{`grows back in ${waitText(grow)}`}</span>
      </p>
    );
  }
  return (
    <Btn
      onClick={onGo}
      disabled={busy || wait > 0 || c.stamina < cost}
      tone="gold"
      className="text-left"
    >
      <Icon name={icon} className="mr-1" />
      <span>{text}</span>{" "}
      <span className="font-normal opacity-70">
        ({note}
        {wait > 0 ? `, rest ${wait} s` : ""})
      </span>
    </Btn>
  );
}

function DigAction({
  c,
  busy,
  onDig,
}: {
  c: CharacterView;
  busy: boolean;
  onDig: () => void;
}) {
  const mine = c.mine!;
  // Remounted (key = digReadyAt) after every dig, so the countdown starts fresh.
  const [wait, setWait] = useState(c.secondsToDig);
  useEffect(() => {
    const id = setInterval(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearInterval(id);
  }, []);
  const skillName = SKILLS[mine.skill].name;
  const unit =
    MINES[mine.key as MineKey]?.kind === "gold"
      ? "gold"
      : MINES[mine.key as MineKey]?.kind === "gem"
        ? "stones"
        : "pieces of ore";

  return (
    <>
      <p className="text-zinc-500">
        {skillName}: {skillText(c, mine.skill)} · Left in the mine: {mine.stock}/
        {mine.max} {unit}
      </p>
      {mine.note && <p className="text-amber-400">{mine.note}</p>}
      <Btn
        onClick={onDig}
        disabled={busy || wait > 0 || mine.stock <= 0}
        tone="gold"
        className="w-full py-3"
      >
        ⛏ {mine.action}
        {wait > 0 && (
          <span className="font-normal opacity-70"> (rest {wait} s)</span>
        )}
      </Btn>
    </>
  );
}

function formatWait(seconds: number) {
  return seconds < 60 ? `${seconds} s` : `${Math.ceil(seconds / 60)} min`;
}

const PAD: (Direction | null)[] = [
  "nw",
  "n",
  "ne",
  "w",
  null,
  "e",
  "sw",
  "s",
  "se",
];
const SHORT: Record<Direction, string> = {
  nw: "NW",
  n: "N",
  ne: "NE",
  w: "W",
  e: "E",
  sw: "SW",
  s: "S",
  se: "SE",
};

/** Eight directions as big keys in a 3×3 grid; their colours follow the theme (globals.css, .compass-key). */
const DIAGONALS: Direction[] = ["nw", "ne", "sw", "se"];

function Compass({
  open,
  busy,
  onMove,
  diagonal = true,
}: {
  open: Record<Direction, boolean>;
  busy: boolean;
  onMove: (d: Direction) => void;
  diagonal?: boolean;
}) {
  const go = (d: Direction) => {
    holdScroll();
    onMove(d);
  };
  useArrowKeys((d) => open[d] && !busy, go);
  return (
    <div
      data-notr
      translate="no"
      className="grid w-fit shrink-0 grid-cols-3 gap-1.5 self-center text-center"
    >
      {PAD.map((d, i) =>
        d && !diagonal && DIAGONALS.includes(d) ? (
          <span key={d} className="h-14 w-14" />
        ) : d ? (
          <button
            key={d}
            type="button"
            onClick={() => go(d)}
            disabled={!open[d] || busy}
            aria-label={`Go ${DIRECTIONS[d].label}`}
            className={`compass-key h-14 w-14 ${DIAGONALS.includes(d) ? "compass-diag" : ""}`}
          >
            {SHORT[d]}
          </button>
        ) : (
          <span key={i} className="compass-hub flex h-14 w-14 items-center justify-center">
            {busy ? "…" : "✦"}
          </span>
        ),
      )}
    </div>
  );
}

/** Class and mastery trainers and the Unbinder, by tile. */
const TRAINER_TILES = new Set(
  [UNBINDER, ...Object.values(CLASSES).map((k) => k.trainer), ...Object.values(MASTERIES).map((m) => m.trainer)].map((t) => `${t.x}:${t.y}`),
);

function cellSymbol(
  x: number,
  y: number,
  you: Pos,
  taken: Map<string, boolean>,
  mark: string,
) {
  if (x === you.x && y === you.y)
    return { s: mark, cls: "text-emerald-400 font-bold" };
  if (you.inCity) {
    if (!isCityTile(x, y)) return { s: "=", cls: "text-zinc-500" }; // the wall
    const t = cityTile(x, y, you.city);
    if (t.house) {
      const owner = taken.get(`${x}:${y}`);
      // Empty house: dim outline; somebody's house: bright; your own: green.
      return owner === undefined
        ? { s: "⌂", cls: "text-amber-800" }
        : owner
          ? { s: "⌂", cls: "text-emerald-400 font-bold" }
          : { s: "⌂", cls: "text-rose-400 font-bold" };
    }
    return t.building
      ? { s: "■", cls: `${BUILDING_TINT[t.building] ?? "text-amber-400"} font-bold`, icon: BUILDING_ICON[t.building] }
      : { s: "▫", cls: "text-zinc-400" };
  }
  if (Math.max(Math.abs(x), Math.abs(y)) > OPEN_RADIUS)
    return { s: "░", cls: "text-zinc-700" };
  if (x === ARENA.x && y === ARENA.y) return { s: "Ω", cls: "text-red-400 font-bold" };
  if (TRAINER_TILES.has(`${x}:${y}`)) return { s: "!", cls: "text-yellow-300 font-bold" };
  if (traderAt(x, y)) return { s: "$", cls: "text-lime-400 font-bold" };
  const city = cityOnTile(x, y);
  if (city) return { s: "■", cls: "text-amber-400", city };
  const tile = worldTile(x, y);
  if (tile.mine) return { s: "◆", cls: "text-sky-400" };
  if (tile.castle) return { s: "♜", cls: "text-stone-300" };
  if (tile.landmark) return { s: "✦", cls: "text-violet-400" };
  if (tile.river) return { s: "~", cls: "text-sky-500" };
  if (tile.title === "Old Road") return { s: "+", cls: "text-zinc-500" };
  if (tile.trees) return { s: "♣", cls: "text-emerald-800" };
  return { s: "·", cls: "text-zinc-600" };
}

/** A stump where a tree was felled; it turns into a tree by itself when the time comes. */
function Stump({ seconds }: { seconds: number }) {
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setGrown(true), seconds * 1000);
    return () => clearTimeout(id);
  }, [seconds]);
  return grown ? "♣" : <Icon name={UI_ICON.stump} size="0.95em" className="align-[-0.1em] text-amber-600" />;
}

function MiniMap({ pos, mark, felled = [] }: { pos: Pos; mark: string; felled?: { x: number; y: number; seconds: number }[] }) {
  const { data } = useHouses(pos.inCity, `map:${pos.city}`, 60_000);
  const taken = new Map(
    (data?.taken ?? []).map((h) => [`${h.x}:${h.y}`, h.mine]),
  );
  const stumps = new Map(felled.map((t) => [`${t.x}:${t.y}`, t.seconds]));
  const rows = [];
  for (let dy = MAP_RADIUS; dy >= -MAP_RADIUS; dy--) {
    const cells = [];
    for (let dx = -MAP_RADIUS; dx <= MAP_RADIUS; dx++) {
      const stump = stumps.get(`${pos.x + dx}:${pos.y + dy}`);
      const cell: { s: string; cls: string; icon?: string; city?: CityKey } = cellSymbol(pos.x + dx, pos.y + dy, pos, taken, mark);
      cells.push(
        <span key={dx} className={`inline-block w-4 text-center ${cell.cls}`}>
          {cell.city ? <CityIcon city={cell.city} size="1.4em" className="-mx-1 -my-1" style={{ verticalAlign: "-0.1em" }} /> : cell.icon ? <Icon name={cell.icon} size="0.95em" className="align-[-0.1em]" /> : cell.s === "♣" && stump ? <Stump key={`${pos.x + dx}:${pos.y + dy}`} seconds={stump} /> : cell.s}
        </span>,
      );
    }
    rows.push(<div key={dy}>{cells}</div>);
  }
  return (
    <div className="self-center font-mono text-sm leading-[1.1rem]" aria-hidden>
      {rows}
    </div>
  );
}

function WorldList({ pos }: { pos: Pos }) {
  // In a city you are at that city's world tile.
  const here = CITY_DEFS[isCityKey(pos.city) ? pos.city : "hearthmere"];
  const x = pos.inCity ? here.x : pos.x;
  const y = pos.inCity ? here.y : pos.y;
  const dist = (px: number, py: number) =>
    Math.max(Math.abs(px - x), Math.abs(py - y));
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="font-bold">
          {pos.inCity ? here.name : CAPITAL_NAME} (city map)
        </h2>
        {(Object.keys(BUILDINGS) as (keyof typeof BUILDINGS)[])
          .filter((k) => !pos.inCity || cityHas(cityOf(pos), k))
          .map((k) => (
            <p key={k}>
              <Icon name={BUILDING_ICON[k] ?? "village"} className={`mr-1.5 ${BUILDING_TINT[k] ?? "text-amber-400"}`} />
              {pos.inCity ? buildingName(k, cityOf(pos)) : BUILDINGS[k].name}{" "}
              <span className="text-zinc-500">
                [{formatCoords(BUILDINGS[k].x, BUILDINGS[k].y)}]
              </span>
            </p>
          ))}
      </div>
      <div>
        <h2 className="font-bold">World map</h2>
        <p>
          <CityIcon city="hearthmere" className="mr-1.5" />
          {CAPITAL_NAME}{" "}
          <span className="text-zinc-500">[0N / 0E] {dist(0, 0)} steps</span>
        </p>
        {PLACES.map((p) => (
          <p key={p.name}>
            {p.name}{" "}
            <span className="text-zinc-500">
              [{formatCoords(p.x, p.y)}] {dist(p.x, p.y)} steps
            </span>
          </p>
        ))}
      </div>
      <div>
        <h2 className="font-bold">{ARENA.name}</h2>
        <p className="text-zinc-500">
          [{formatCoords(ARENA.x, ARENA.y)}] {dist(ARENA.x, ARENA.y)} steps ·
          tournaments and the Horned Champion
        </p>
      </div>
      <div>
        <h2 className="font-bold">Castles</h2>
        {Object.values(CASTLES).map((k) => (
          <p key={k.name}>
            {k.name}{" "}
            <span className="text-zinc-500">
              {`[${formatCoords(k.x, k.y)}] ${dist(k.x, k.y)} steps · level ${k.level}, luck +${k.level}`}
            </span>
          </p>
        ))}
        <p className="text-xs text-zinc-500">
          Sieges: one hour a day, from level {SIEGE.minLevel}. Times are in
          every castle.
        </p>
      </div>
      <div>
        <h2 className="font-bold">Class trainers</h2>
        {[UNBINDER, ...Object.values(CLASSES).map((k) => k.trainer)].map(
          (t) => (
            <p key={t.name}>
              {t.name}{" "}
              <span className="text-zinc-500">
                [{formatCoords(t.x, t.y)}] {dist(t.x, t.y)} steps
              </span>
            </p>
          ),
        )}
        <h2 className="mt-2 font-bold">Mastery trainers</h2>
        {Object.values(MASTERIES).map((m) => (
          <p key={m.name}>
            {m.name}: {m.trainer.name}{" "}
            <span className="text-zinc-500">
              [{formatCoords(m.trainer.x, m.trainer.y)}]{" "}
              {dist(m.trainer.x, m.trainer.y)} steps
            </span>
          </p>
        ))}
      </div>
      <div>
        <h2 className="font-bold">Trademasters</h2>
        {(Object.keys(TRADER_GROUPS) as (keyof typeof TRADER_GROUPS)[]).map(
          (k) => (
            <p key={k}>
              {TRADER_GROUPS[k].master.name}{" "}
              <span className="text-zinc-500">
                [
                {formatCoords(
                  TRADER_GROUPS[k].master.x,
                  TRADER_GROUPS[k].master.y,
                )}
                ] {dist(TRADER_GROUPS[k].master.x, TRADER_GROUPS[k].master.y)}{" "}
                steps · five traders around wait for help
              </span>
            </p>
          ),
        )}
      </div>
      <div>
        <h2 className="font-bold">Other cities</h2>
        {CITIES.map((city) => (
          <p key={city.name}>
            <CityIcon city={city.key} className="mr-1.5" />
            {city.name}{" "}
            <span className="text-zinc-500">
              [{formatCoords(city.x, city.y)}] {dist(city.x, city.y)} steps
            </span>
          </p>
        ))}
      </div>
      <p className="text-xs text-zinc-500">
        The world map is 600 × 600; the capital is its centre [0, 0]. The
        further from it, the stronger the monsters. Legend: @ you (or your
        class sign: ✧ Spellweaver, † Sworn Blade, ✚ Lightwarden, ☠︎ Gravecaller, Ψ Wildborn, ❦ Grovekeeper; masteries: ⛧ Hexlord, ☾ Starseer, ‡ Nightblade, ♞ Ironknight, ☯︎ Duskwarden, ☀︎ Truthseeker, ♰ Bonelord, ⚰︎ Soulbinder, ж Pitfighter, ᛟ Spiritcaller, ➶ Pathfinder, ϟ Stormcaller), ■ building, a little castle of its own for every city, ◆ mine, ♜ castle, Ω the Proving Grounds, ! class trainer, $ trader (merchant quests), ✦ opens later, + road, ~ river, ♣ forest, a stump where a tree was felled, = city wall.
      </p>
    </div>
  );
}

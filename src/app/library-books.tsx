"use client";

// Library books about classes, spells, runes and sets, experience, shops and places.

import { CityIcon } from "./city-icon";
import { H, P, Small } from "./library-ui";
import { TREASURE_MAP, TREASURE_MAPS } from "@/content/treasure";
import { ALCHEMY } from "@/content/alchemy";
import { ARENA, BOSS, TOURNAMENT, RING } from "@/content/arena";
import { PVP } from "@/content/place";
import { COMBAT, HUNTING, MONSTERS, RIPPER, encounterChance } from "@/content/monsters";
import { LOOT } from "@/content/loot";
import { BonusLine } from "./classes";
import { CITY } from "@/content/city";
import { CLASSES, CLASS_RULES, MASTERIES, TRIAL, UNBINDER, type ClassKey, type MasteryKey } from "@/content/classes";
import { ITEMS, type ItemKey } from "@/content/items";
import { BREAKDOWN, RECIPES, recipeId } from "@/content/jewels";
import { RUNECRAFT, SIGNATURES } from "@/content/runes";
import { SETS, SET_PIECES } from "@/content/sets";
import { SHOP_GOODS, goodName } from "@/content/shop";
import { ALL_ORES, POISONING, SMITHING } from "@/content/smithing";
import { FORM, SCROLL_RULES, SCROLL_SPELLS, SPELLS, SPELL_RULES, spellSchool, spellText, type SpellDef } from "@/content/spells";

const XP_AURAS = Object.values(SPELLS as Record<string, SpellDef>).filter((s) => s.kind === "aura" && !s.scroll && s.aura?.xp);
import { BUILDINGS, CITIES, PLACES, STAMINA_REGEN_SECONDS, STAMINA_REST_CAP, TOWN_BUILDINGS } from "@/content/world";
import { NATURE, NUT_GROVE, PATCHES, WILD_SPOT_EVERY } from "@/content/nature";
import { CLAN } from "@/content/clans";
import { CASTLE_KEYS, CASTLE_TRAVEL_STAMINA, GUARDS, SIEGE } from "@/content/castles";
import { HOUSE } from "@/content/houses";
import { BAG } from "@/content/bag";
import { STARTING_STATS } from "@/content/character";
import { bonusText } from "@/server/game/jewels";
import { SPECIAL, SPECIAL_HELP, SPECIAL_STATS, STAT_LABEL } from "@/content/jewels";
import { MAX_LEVEL, STAT_POINTS_PER_LEVEL, totalXpForLevel } from "@/server/game/leveling";
import { goodPrice } from "@/server/game/shop-rules";

const FORM_COSTS = Object.values(SPELLS as Record<string, SpellDef>).filter((s) => s.kind === "form" && !s.beforeMastery).map((s) => s.cost);

export const MORE_BOOKS = {
  stats: "Hero stats",
  experience: "Experience and levels",
  classes: "Classes and masteries",
  spells: "Spells and strikes",
  runes: "Runes, signatures and sets",
  shops: "Shops and crafts in town",
  places: "Places of the world",
  scrolls: "Scrolls, auras and tournaments",
  credits: "Pictures and thanks",
} as const;
export type MoreBookKey = keyof typeof MORE_BOOKS;

const at = (x: number, y: number) => `[${Math.abs(y)}${y >= 0 ? "N" : "S"} / ${Math.abs(x)}${x >= 0 ? "E" : "W"}]`;
const n = (v: number) => v.toLocaleString("en");

export function MoreBook({ book }: { book: MoreBookKey }) {
  if (book === "credits")
    return (
      <>
        <P>
          The icons of things, monsters, buildings and menus are from game-icons.net, by Lorc, Delapouite, Caro Asercion, Sbed, Skoll, Carl Olsen,
          Cathelineau, Faithtoken and others, under the Creative Commons Attribution 3.0 licence. Thank you!
        </P>
        <P>Some of the spell pictures are from Phosphor Icons, under the MIT licence.</P>
        <Small>
          <a href="https://game-icons.net" target="_blank" rel="noreferrer" className="text-sky-400 underline" data-notr>
            game-icons.net
          </a>{" "}
          ·{" "}
          <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer" className="text-sky-400 underline" data-notr>
            CC BY 3.0
          </a>
        </Small>
      </>
    );
  if (book === "stats")
    return (
      <>
        <P>Each level gives {STAT_POINTS_PER_LEVEL} stat points. Spend them in your hero page; things you wear and gems add more.</P>
        <P>Health: how many blows you can take. At 0 you fall. Each point adds 5.</P>
        <P>Mana: paid for spells. It comes back by itself only for a Gravecaller (not Bonelords or Soulbinders); others drink, take elixirs or rest at the inn. Each point adds 5.</P>
        <P>Stamina: paid for each step, for strikes and some work. When it runs low, 1 point comes back every {STAMINA_REGEN_SECONDS} s, but only up to {STAMINA_REST_CAP}; for more eat, drink, take elixirs or rest at the inn. Each point adds 5.</P>
        <P>
          Strength and Attack: your blow is a random number between them, so raise both. Strength also gives more critical hits. A point of Strength
          adds 5 to both.
        </P>
        <P>
          Defense and Agility: the foe&apos;s blow is cut by a random number between them. Agility also makes foes miss more and helps you run away. A
          point of Agility adds 5 to both.
        </P>
        <P>
          Keep enough agility: the more strength outweighs agility, the more often your blows go wide. Hit chance goes by agility&apos;s share of strength +
          agility: {COMBAT.hitFloor}% with no agility, {COMBAT.hitMid}% at {COMBAT.hitMidShare}% agility, {COMBAT.hitMax}% from {COMBAT.hitMaxShare}% (equal strength and agility).
        </P>
        <P>Each point of Accuracy from things you wear adds {SPECIAL.accuracyHit}% to your hit chance, up to {COMBAT.hitMax}% in all.</P>
        <P>Energy: spell power. Every {SPELL_RULES.energyDivisor} Energy makes your spells hit and heal one time stronger (×2 at {SPELL_RULES.energyDivisor}, ×3 at {SPELL_RULES.energyDivisor * 2}). Each point adds 5.</P>
        <P>
          Knowledge: also spell power. Each point of Knowledge from things you wear (chrysolite gems, Owl rings and amulets, runes, class gear) adds{" "}
          {SPECIAL.knowledgeMagic}% to magic, so 20 Knowledge gives +{Math.round(20 * SPECIAL.knowledgeMagic)}%. The 10 Knowledge every hero starts with
          does nothing yet, and stat points cannot raise it.
        </P>
        <P>These come only from things you wear (gems, rings, runes, class gear):</P>
        {SPECIAL_STATS.filter((k) => k !== "knowledge").map((k) => (
          <Small key={k}>
            <span>{STAT_LABEL[k]}</span>: <span>{SPECIAL_HELP[k]}</span>.
          </Small>
        ))}
      </>
    );
  if (book === "experience")
    return (
      <>
        <P>
          Level L needs about L⁴/4 experience in total, 1.5% less than the old table. Each level gives {STAT_POINTS_PER_LEVEL} stat points. The highest level is{" "}
          {MAX_LEVEL}.
        </P>
        <P>
          Experience comes from monsters of the wilds (street animals give none), from growing skills (gathering, crafts, Trading, Hunting, Ripper), from
          guild tasks, merchant quests and the Horned Champion. Auras raise the experience from monsters: War School from a scroll, and the class
          auras (see «Classes and masteries»).
        </P>
        <P>If you fall in a fight you lose only the experience gathered inside your current level; the level itself stays.</P>
        <P>
          A class can be taken from {n(CLASS_RULES.classXp)} experience, a mastery from level {CLASS_RULES.masteryLevel}.
        </P>
        <H>Total experience to reach a level</H>
        {[5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100].map((l) => (
          <Small key={l}>
            level {l}: {n(totalXpForLevel(l))}
          </Small>
        ))}
        <Small>The full table is in your hero page (» Experience table).</Small>
      </>
    );

  if (book === "classes")
    return (
      <>
        <P>
          From {n(CLASS_RULES.classXp)} experience you can choose a class at its trainer ({CLASS_RULES.classGoldPerLevel} gold × your level).
        </P>
        <P>
          From level {CLASS_RULES.masteryLevel} you can take one of its two masteries for free. First you
          must win the trial at the mastery trainer: take off everything, gear and artifacts alike, and at full health beat your mastery&apos;s own foe (level{" "}
          {MONSTERS[TRIAL.monster].level}, {TRIAL.hpMin}–{TRIAL.hpMax} health) bare-handed. No pet helps you there, and there is no running away. His hide lets through only{" "}
          {MONSTERS[TRIAL.monster].hide}% of your blows and spells, so bring the strongest poison vials from the Alchemist and throw them from your first-aid kit:
          poison goes through any hide. He hits terribly hard: {TRIAL.firstStrike}% of the time he strikes as you step in, and half of those blows are critical
          and kill at once. His first blow takes most of your health, the second always kills, whatever you drink or cast: you get two moves at most. Losing the trial is a death like any other: you lose the experience of your current level. Every mastery
          has its own foe, and all of them are equally strong. A Pitfighter-to-be meets Varro the Unbroken, Brakka&apos;s old champion, on the sand; a Spiritcaller-to-be, Ahto the Drum-Keeper and the spirits of his drum; a Pathfinder-to-be, Kell the Silent in the rainy woods; a Stormcaller-to-be, Old Corwen in his tower; a Nightblade-to-be, Vesper the Unseen on the castle roofs; a Hexlord-to-be, Valdric the Renegade in the ruined crypt; a Starseer-to-be, Orian the Grey in the broken observatory; an Ironknight-to-be, Roland the Last Guard on the wall of an empty castle; a Duskwarden-to-be, Kael of the Dusk among the misty ruins; a Truthseeker-to-be, Ignatius the Merciless in the abandoned cathedral; a Bonelord-to-be, Helgar the Unburied on the snowy graveyard; a Soulbinder-to-be, King Mortis in the icy tomb.
        </P>
        <P>
          Whenever you take a class, take a mastery or go to {UNBINDER.name} at {at(UNBINDER.x, UNBINDER.y)}, your stats go back to a fresh
          hero&apos;s and all your stat points come back: spend them again on the hero page. The Unbinder also makes you a Commoner again, for{" "}
          {CLASS_RULES.resetGoldPerLevel} gold × level.
        </P>
        <P>A class changes attack, defense and magic power by a percentage; magic power makes spells stronger. The attack percentage works on the attack stat only, the defense percentage on the defense stat only; strength and agility stay as they are, so hit chance, misses and critical hits do not change with the class. So a Wildborn&apos;s +20% attack raises attack by 20% and leaves strength alone.</P>
        <P>
          Two auras give more experience: cast one and for {XP_AURAS[0]?.minutes ?? 30} minutes every monster you kill gives more. War School is
          known by the Spellweaver, Sworn Blade, Lightwarden, Gravecaller and Grovekeeper lines until they take a mastery (not by the Wildborn), and of the
          masteries only by the Ironknight and the Pitfighter; anyone else can learn it from its scroll. Learning is known by every mastery and never comes on a scroll. Only one aura works at a time.
        </P>
        {XP_AURAS.map((s) => (
          <Small key={s.name}>
            {s.name}: +{s.aura?.xp}% experience from monsters, from level {s.level}, {s.cost} mana.
          </Small>
        ))}
        {(Object.keys(CLASSES) as ClassKey[]).map((k) => {
          const c = CLASSES[k];
          return (
            <div key={k}>
              <H>
                {c.name} <span className="text-zinc-500">— {c.trainer.name} {at(c.trainer.x, c.trainer.y)}</span>
              </H>
              <Small>
                <span>{c.description}</span> <BonusLine b={c.bonus} />
                {c.perk && (
                  <>
                    . <span>{c.perk}</span>
                  </>
                )}
              </Small>
              {c.masteries.map((m) => {
                const d = MASTERIES[m];
                return (
                  <Small key={m}>
                    • <span>{d.name}</span>: <span>{d.description}</span> <BonusLine b={d.bonus} />
                    {d.perk && (
                      <>
                        . <span>{d.perk}</span>
                      </>
                    )}
                    . <span>Trainer</span> <span>{d.trainer.name}</span> {at(d.trainer.x, d.trainer.y)}.
                  </Small>
                );
              })}
            </div>
          );
        })}
      </>
    );

  if (book === "spells")
    return (
      <>
        <P>
          Spell power = (1 + energy / {SPELL_RULES.energyDivisor}) × (1 + magic % / 100). Mana comes back by itself only for Gravecallers without a mastery, 1 point every {SPELL_RULES.manaRegenSeconds / SPELL_RULES.fastMana} s;
          others refill it with drinks, elixirs and the inn. Regeneration heals everyone while it lasts, even those who do not heal by themselves. Battle strikes and Last Stand cost stamina instead of mana.
        </P>
        <P>
          Vampiric strikes heal part of the damage they deal. Last Stand keeps your health at 1 or more for a few turns. Mirror bounces back{" "}
          {SPELL_RULES.mirrorDuel}% of spell damage in duels and {SPELL_RULES.mirrorMonster}% of monster blows. In a fight, pick a spell in the box
          under Attack and press Cast.
        </P>
        <P>
          Sleep spells work on wild monsters only. A sleeping monster does not strike while you hit it, drink or tame it, and you always get away
          from it. After each of your turns it may wake: {SPELL_RULES.wake}% for the base class spells, less for the deeper mastery ones.
        </P>
        <P>
          Scrolls drop from wild monsters ({SPELL_RULES.scrollChance}% a kill, more with Ripper), at most {SPELL_RULES.scrollLevelGap} levels above the
          monster. Read one in Inventory → Scrolls to learn its spell for good; anyone can, from the spell&apos;s level. Auras last some minutes and
          can be cast anywhere; summons work in monster fights only, not in duels. One aura at a time: a new one replaces the old.
        </P>
        {Object.values(SPELLS).map((s: SpellDef) => (
          <div key={s.name}>
            <p>
              {s.name} <span className="text-zinc-500">· level {s.level} · {spellSchool(s)}</span>
            </p>
            <Small>
              <span>{s.description}</span> <span>{`${spellText(s)}.`}</span>
            </Small>
          </div>
        ))}
      </>
    );

  if (book === "scrolls")
    return (
      <>
        <H>Scrolls</H>
        <P>
          Any wild monster may drop a scroll: {SPELL_RULES.scrollChance}% a kill, more with Ripper. A monster drops only scrolls of spells at most{" "}
          {SPELL_RULES.scrollLevelGap} levels above its own level, so strong scrolls come from strong monsters.
        </P>
        <P>
          Open Inventory → Scrolls and press «read». The scroll crumbles and you know the spell for good, whatever your class. You can read it from the
          spell&apos;s level; a spell you already know cannot be read again.
        </P>
        <P>
          The spellbook holds at most {SCROLL_RULES.slots} spells from scrolls. When it is full, forget one in the Spellbook on the hero page, for free;
          to know it again you need a new scroll.
        </P>
        <H>Auras</H>
        <P>
          An aura is cast anywhere, in a fight or on the road, and lasts some minutes. You see it in the top line with the minutes left. One aura at a
          time: a new one replaces the old. Auras work in duels and tournaments too.
        </P>
        <H>Forms</H>
        <P>
          <span>{`Every mastery has a form of its own from level ${FORM.level}, for ${Math.min(...FORM_COSTS)} to ${Math.max(...FORM_COSTS)} mana by the mastery. Cast it before a fight, at full health: it puts more health on top of the full, and that health stays until it is knocked off you. It does not add up with itself, healing does not bring it back, and taking off a thing that gives Life ends it. It works in the wilds, against heroes, at castles and against the Horned Champion, not in tournaments.`}</span>
        </P>
        <P>
          <span>{`Grovekeepers, Lightwardens and Gravecallers have a weaker form from level ${FORM.classLevel}: ${FORM.classPower}% more health for ${FORM.classCost} mana. It works the same way and goes once they take a mastery.`}</span>
        </P>
        <H>Summons</H>
        <P>
          A summoned creature hits the monster after you each round, with a share of your attack, for a few rounds. It works only against monsters: not in
          duels, not in tournaments, not against the Horned Champion. Outside a fight it waits («Save it for a fight»). Scrolls never hold a mastery&apos;s
          spells, auras, forms or strikes.
        </P>
        <H>All scrolls</H>
        {SCROLL_SPELLS.map((k) => {
          const s: SpellDef = SPELLS[k];
          return (
            <div key={k}>
              <p>
                {s.name} <span className="text-zinc-500">· level {s.level} · {s.kind}</span>
              </p>
              <Small>
                <span>{s.description}</span> <span>{`${spellText(s)}.`}</span>
              </Small>
            </div>
          );
        })}
        <H>Tournaments</H>
        <P>
          <span>{`Twice a day, at ${TOURNAMENT.hoursUtc.map((h) => `${h}:00`).join(" and ")} UTC, at the ${ARENA.name} ${at(ARENA.x, ARENA.y)}.`}</span>{" "}
          <span>Go there and sign up before the start; the fee is paid at once. You may take your name off the list before the start and get the fee back. An hour before the
          start the Town Crier calls the tournament out in the top line.</span>
        </P>
        <P>
          Heroes fight only inside their level group. The draw is random; each bout is a duel at full health and mana, so your real health is not touched.
          The loser leaves, the winner goes on; with an odd number one hero waits a round. A group needs at least two heroes, or the fee comes back.
        </P>
        {TOURNAMENT.tiers.map((t) => (
          <Small key={t.name}>
            {t.name}: levels {t.from}–{t.to === 999 ? "+" : t.to} · fee {t.fee} gold · arena prize {t.prize} gold
          </Small>
        ))}
        <P>
          The pot is all fees plus the arena&apos;s prize: {TOURNAMENT.shares[0]}% to the winner, {TOURNAMENT.shares[1]}% to second place and{" "}
          {TOURNAMENT.shares[2]}% to each semi-finalist (what nobody takes goes to the winner). The winner also gets a Victor&apos;s Laurel. Every
          hero gets a letter with the result; the whole bracket is at the arena, and the Town Crier reads the results out in the forum news.
        </P>
      </>
    );

  if (book === "runes")
    return (
      <>
        <P>
          The Jeweller carves letter-runes from rune stones. An enchanter spells a word with them on a weapon, bow, staff, armour or shield that is not
          enhanced yet (no gem, no signature, not tempered, not poisoned). Signing chance = Enchanting / number of runes, at most {RUNECRAFT.signMax}%; after a good signature
          Enchanting grows with a chance of 100 × runes / skill %. The piece grows stronger and gains the word&apos;s bonus plus each rune&apos;s own bonus.
        </P>
        <H>Signatures</H>
        {SIGNATURES.filter((s) => !s.cls).map((s) => (
          <Small key={s.word}>
            {s.word}: <span>{`+${s.boost}% power, ${bonusText(s.bonus)}.`}</span> <span>{s.description}</span>
          </Small>
        ))}
        <H>Class and mastery words</H>
        <P>
          Long words made for one class line. Any hero can sign them, whatever their own class, but only a hero of that class (or its mastery) gets the
          bonus. They do not raise the piece&apos;s level; the piece takes the word as its name.
        </P>
        <H>Rare bonuses</H>
        <P>
          <span>{`Absorption from a class word grows with the level of the piece: a third of it at level ${SPECIAL.absorbLevel / 3}, all of it at level ${SPECIAL.absorbLevel}.`}</span>
        </P>
        {SPECIAL_STATS.map((k) => (
          <Small key={k}>
            <span>{STAT_LABEL[k]}</span>: <span>{SPECIAL_HELP[k]}</span>.
          </Small>
        ))}
        {[...(Object.keys(CLASSES) as ClassKey[]), ...(Object.keys(MASTERIES) as MasteryKey[])].map((k) => {
          const words = SIGNATURES.filter((s) => s.cls === k);
          if (words.length === 0) return null;
          const name = k in CLASSES ? CLASSES[k as ClassKey].name : MASTERIES[k as MasteryKey].name;
          return (
            <div key={k}>
              <p className="text-zinc-300">{name}</p>
              {words.map((s) => (
                <Small key={s.word}>
                  {s.word} ({s.kinds.join(", ")}, {s.word.length} runes): +{s.boost}% power, {bonusText(s.bonus)}
                  {s.absorb && <span>{`, Absorption up to ${s.absorb}%`}</span>}
                </Small>
              ))}
            </div>
          );
        })}
        <H>Gear sets</H>
        <P>
          Weapon (or bow / staff), armour and shield signed with the same word make a set: 2 pieces give half the set bonus, {SET_PIECES} the full
          bonus. Class words work only for heroes of that class line.
        </P>
        {Object.entries(SETS).map(([w, s]) => (
          <Small key={w}>
            {w}: {bonusText(s.bonus)}
            {s.magic ? `, +${s.magic}% magic power` : ""}
            {s.cls ? ` (${CLASSES[s.cls].name} line only)` : ""}. <span>{s.description}</span>
          </Small>
        ))}
      </>
    );

  if (book === "shops")
    return (
      <>
        <P>Every city has the same buildings on its small map:</P>
        {TOWN_BUILDINGS.map((k) => (
          <Small key={k}>
            <span>{BUILDINGS[k].name}</span> {at(BUILDINGS[k].x, BUILDINGS[k].y)}: <span>{BUILDINGS[k].description}</span>
          </Small>
        ))}
        <H>Herbalist&apos;s Stall</H>
        <P>Simple goods, three times dearer than making them yourself, with a daily limit (new at midnight UTC). Sell your own herbs at the Pawnshop.</P>
        {SHOP_GOODS.map((g) => (
          <Small key={g.key}>
            {goodName(g)}: {goodPrice(g)} gold, {g.perDay} a day
          </Small>
        ))}
        <H>Alchemist&apos;s Lab</H>
        <P>
          Herbs and fish make elixirs; each herb gives its power × {ALCHEMY.brewFactor}. Never mix a poisonous herb with others: the pot explodes. Poisonous
          herbs alone make a poison vial instead: their poison adds up (at most {ALCHEMY.vialMaxPoison}), and the stronger the vial, the harder the brew
          (chance = Alchemy × 20 / poison, 10% to 90%). The strongest poisons: Pufferfish (−100), Black Lotus (−80), Death Cap (−50), Wolfsbane (−40).
        </P>
        <P>
          Weapons, bows, staves and gloves can be poisoned here. One coat takes up to {POISONING.maxHerbs} herbs or fish and gives a quarter of their poison: {POISONING.maxHerbs} Pufferfish of 100 give 500. Coat the piece again to make it stronger, up to {POISONING.maxStrength}. Its level grows by poison / {POISONING.levelDivisor}, so 1000 poison adds 100 levels. Chance = Alchemy × 20 / the piece&apos;s poison after the coat, 10% to 90%; a failure loses only the herbs. Signed pieces cannot be poisoned, poisoned ones cannot be signed.
        </P>
        <P>
          In a fight, throw a vial from your first-aid kit. The poison eats the monster at once for the vial&apos;s full strength, through any hide; if it
          lives, it gets a free blow. Vials do nothing outside a fight and in duels.
        </P>
        <P>
          A brew succeeds with a chance of Alchemy / ingredients % ({ALCHEMY.successMin}% to {ALCHEMY.successMax}%). Alchemy grows after a good brew
          with a chance of ingredients × {ALCHEMY.skillUpPerIngredient} / skill % (at most {ALCHEMY.skillUpMax}%): at Alchemy 100 one herb gives 5%,{" "}
          {ALCHEMY.maxIngredients} herbs give 100% but brew only one time in ten. Every next point is harder.
        </P>
        <H>Weaponsmith&apos;s Forge</H>
        <P>
          Gear never wears out. You can give any piece your own name. An Adamant Ingot is smelted from one of each of the {ALL_ORES.length} ores
          (Smithing {SMITHING.adamantSkill}+): power 30, fits blades and armour. Champion&apos;s Hide (leather 125) drops from the Horned Champion.
        </P>
        <Small>{"Tanner's Workshop: a hat, gloves, a cloak or boots get the sum of the pelts' quality / 10: 10 Champion's Hides (125) sew +125, 40 at most give +500. Level = power / 10, rounded up (weapons, armour, shields, bows and staves too). An upgrade, at the forge and the Bowyer's Workshop too, takes any materials of the same kind and adds the power they would give a new piece, up to 5 times; the level follows the whole power. The first has the making chance, each next 35% lower, never under 10%. Gems, runes and poison add their levels on top. Chance: Tailoring / pelts %."}</Small>
        <H>Jeweller</H>
        <P>
          Combine gems, melt three identical rings into a new one, or break a ring, bracelet or amulet into gems of its main stone and shards:
        </P>
        {BREAKDOWN.map((b) => (
          <Small key={b.fromLevel}>
            <span>{`level ${b.fromLevel}+:`}</span> <span>{`${b.size} gems: ${b.gems}`}</span>
            {b.shards ? <span>{`, shards: ${b.shards}`}</span> : null}
          </Small>
        ))}
        <P>
          Each piece of gear takes one enhancement: a gem, a creature&apos;s heart or soul, a dragon&apos;s paw or tongue, a hide, or a rune
          signature. A gem gives its stone&apos;s stat, a creature part only its first stat (Heart of an Angel: Health +75), a hide Defense equal
          to its quality. An enhanced piece takes nothing more.
        </P>
        <P>
          A hero has three artifact slots (Hero → Equipment). Any ring, bracelet, amulet or even a plain gem fits into any of them: three rings or two
          alike bracelets are fine. A unique artifact (the rare recipes below and the Champion&apos;s Horn) can be worn only once.
        </P>
        <P>Rare recipes need exact parts and no Jewelcraft minimum: the chance is your Jewelcraft in % (at most 90%), and a failure breaks one part picked at random.</P>
        {RECIPES.map((r) => (
          <Small key={recipeId(r)}>
            <span>{ITEMS[r.make as ItemKey].name}</span>:{" "}
            {Object.entries(r.parts).map(([k, q], i) => (
              <span key={k}>
                {i > 0 && " + "}
                {q} <span>{ITEMS[k as ItemKey].name}</span>
              </span>
            ))}
          </Small>
        ))}
      </>
    );

  return (
    <>
      <P>The world map is 600 × 600 tiles; the capital Hearthmere is at [0, 0]. Each step costs 1 stamina.</P>
      <P>On a computer you can also walk with the arrow keys of the keyboard: one press is one step.</P>
      <H>Cities</H>
      {CITIES.map((c) => (
        <Small key={c.key}>
          <CityIcon city={c.key} className="mr-1.5" />
          {c.name} {at(c.x, c.y)}
        </Small>
      ))}
      <H>Mines</H>
      {PLACES.map((p) => (
        <Small key={p.name}>
          <span>{p.name}</span> {at(p.x, p.y)}: <span>{p.description}</span>
        </Small>
      ))}
      <H>Herbs and trees</H>
      <Small>
        In the wild only one meadow, field, heath or hill tile in {WILD_SPOT_EVERY} has herbs, and one forest or woods tile in {WILD_SPOT_EVERY} has trees worth
        chopping. Near every city lie a herb glade (a round patch of 17 to 19 tiles) and a grove ({3} × {3} tiles) where every tile has them; they are marked on
        the map. In a herb glade one find in {Math.round(100 / NATURE.gladeAnyHerbPct)} may be any herb of the land, even the rarest, wherever the glade lies.
      </Small>
      <Small>
        A picked herb tile grows back in {NATURE.herbRegrowMinutes} minutes up to Herbalism 10; every point above takes 0.5% off that time (about 8 minutes at
        50, 6½ at 100, 4 at 200, 1 minute from 468; rings and amulets of the trade count too). Which herb you find depends only on how far from the capital you are, not on the skill.
      </Small>
      <Small>
        A felled tree grows back in {NATURE.treeRegrowMinutes} minutes up to Woodcutting 10 and sooner with every point above, in the same proportion as herbs (about 20
        minutes at 50, 16 at 100, 10 at 200, 2½ from 470). Until then a stump stands in its place on the small map, whoever felled it.
      </Small>
      <Small>
        Herbs and nuts can be eaten straight from the bag: a herb gives its own power (health, mana, stamina, or attack or defense for the next fight), a
        nut gives health equal to its oil strength. Poisonous herbs take health for their strength, but never kill.
      </Small>
      <H>Treasure maps</H>
      <Small>
        {`Every city's Cartographer has one treasure map a day: whoever buys it first takes it, and the next one comes at a random moment within ${TREASURE_MAP.restockHours} hours. One hero may buy maps in several cities. The cross lies ${TREASURE_MAP.minSteps}–${TREASURE_MAP.maxSteps} steps from the city; only the buyer can dig the chest up there, and the map burns after ${TREASURE_MAP.days} days. The chest holds gold from half to twice the map's price and one piece of jewellery of that city (up to level 50), sometimes a rare one.`}
      </Small>
      {CITIES.map((c) => (
        <Small key={`tm${c.key}`}>{`${c.name}: treasure map ${TREASURE_MAPS[c.key].price.toLocaleString("en")} gold`}</Small>
      ))}
      <H>The bag</H>
      <Small>
        Every piece of every thing takes one place (30 Copper Ore take 30), and so does every piece of gear you do not wear; arrows take none. A Commoner carries{" "}
        {BAG.commoner} things, a hero with a class {BAG.classed}, a hero with a mastery {BAG.mastery}. Every point of stamina raised above the starting{" "}
        {STARTING_STATS.maxStamina} with stat points adds one more place (stamina from gear does not count). From {BAG.warnAt} free places down you are told how many are left; when the bag
        is full, new loot stays on the ground. Keep the rest in the bank or at home.
      </Small>
      <Small>
        The first-aid kit holds elixirs and poison vials: it is its own space, without a limit, apart from the bag. Keep spare ones in the bank vault or in your house chest
        (there each one takes a place); take them back into the kit before a fight.
      </Small>
      <Small>
        {"In the bank vault and in a house chest two tabs show what is kept there and what you carry. Each row shows the level (red when it is too high for you) and what the thing gives; tap it for the full card. Search by name, filter by kind, sort by kind, level or name. The button on a row moves the whole stack; in the card choose how many."}
      </Small>
      <Small>
        Tick several things on the left and move them all together with the button at the bottom; next to each ticked stack you can type how many. What finds no room stays where it is.
      </Small>
      <Small>
        Elixirs and poison vials from the kit can go to another hero in a parcel (Info), or be sold at Market Row at your own price. A buyer finds them in the
        first-aid kit; the receiver of a parcel gets them into the kit when taking it.
      </Small>
      <Small>
        {"Trading raises what the pawnbroker pays: +1% for each point. Any sale of gear or things at the Pawnshop may raise it, and so may a sale to another hero at Market Row or its auction, with the same chance for the seller and the buyer."}
      </Small>
      <Small>
        {`A sale to a hero counts when the price is at least ${CITY.dealOverPawn}% above what the Pawnshop would pay the seller; the stall shows that price. Both heroes must be level ${CITY.dealMinLevel} or higher. In a day at most ${CITY.dealsPerDay} sales and purchases together count (new at midnight UTC).`}
      </Small>
      {PATCHES.filter((p) => p.kind !== "nuts").map((p) => (
        <Small key={p.name}>
          {p.name} {at(p.x, p.y)}
        </Small>
      ))}
      <Small>
        <span>{NUT_GROVE.name}</span> {at(NUT_GROVE.x, NUT_GROVE.y)}: <span>the farthest grove of all ({5} × {5} tiles), and the only place where hazelnuts, walnuts and cedar
        nuts grow (for nut oil).</span>
      </Small>
      <H>{ARENA.name}</H>
      <Small>
        {at(ARENA.x, ARENA.y)}: {BOSS.name}.{" "}
        {n(BOSS.maxHp)} health shared by everyone, comes back once a day, at a random moment of the next day (UTC); {n(BOSS.rewardXp)}{" "}
        experience and {n(BOSS.rewardGold)} gold are shared by damage. It roams a field of {RING.size} × {RING.size} cells: walk onto it, find the
        Champion, tap it and strike. You strike once every {RING.strikeSeconds} s; after a blow it stays {RING.moveSeconds} s, then walks off one cell, and
        where it stood you see which way it went. Leave the field at its gate. It comes back where it fell.
      </Small>
      <Small>
        {`Tournaments twice a day at ${TOURNAMENT.hoursUtc.map((h) => `${h}:00`).join(" and ")} UTC: see «Scrolls, auras and tournaments».`}
      </Small>
      <H>Here and now</H>
      <P>
        Under every place you see who is here and what happened lately: who dug gold, found a herb, beat a monster or grew a skill. Write a line
        and everyone on this place reads it. Tap a hero&apos;s name to write to them or to attack them.
      </P>
      <H>Fights between heroes</H>
      <P>
        <span>{`In the wilds and in the mines any hero may attack any other (not in cities, at the capital's gate or at the arena). A hero fighting a monster is not seen on the place until the fight is over. Tap a hero: write to them, strike, or cast one of your battle strikes, attack or drain spells. Each press is one blow or one spell; then wait ${PVP.cooldownSeconds} s. Nobody strikes back by themselves: attack, defence, agility and strength decide the damage. Whoever brings the other to 0 health takes all the gold they carry (the bank is safe). The beaten hero wakes up in the capital's Town Square, gets a letter saying who killed them and how much gold they took, and may not leave a city for ${PVP.cityLockMinutes} min.`}</span>
      </P>
      <H>Wild monsters</H>
      <Small>
        Out of town a monster jumps at you on a step with a chance of {HUNTING.factor} × √Hunting % ({encounterChance(HUNTING.startSkill)}% at the start,{" "}
        {encounterChance(100)}% at 100, {encounterChance(HUNTING.maxSkill)}% at the top, {HUNTING.maxSkill}). Stepping back onto the tile you just left is safer: monsters come {100 - COMBAT.backtrackChance}% less often there.
      </Small>
      <H>Lucky finds</H>
      <Small>
        Besides its own loot, any wild monster may drop a gem, a rune, a ring, bracelet or amulet, or a ready piece of gear (herbs, fish, ore and wood are
        only gathered). It is never above the monster&apos;s level: great gems (level 50) fall only from monsters of level 50 and up. The chance is √Ripper % a kill
        (Ripper 25 gives 5%, Ripper 100 gives 10%). Any monster may drop any of these things: only its level counts. There are
        rings, bracelets and amulets for every few levels up to 50, five on each step, each with its own beast: Bear (attack, strength), Tortoise (defense, life), Owl (mana,
        knowledge), Fox (agility, accuracy), Wolf (agility, Ripper), Doe (life, mana), Viper (attack, poison), Stag (defense, block), Hedgehog (life,
        reflect) and Lion (attack, defense, life).
      </Small>
      <Small>{"Great creatures leave parts behind too. Hearts (bracelets): Demon (level 35, strength +50, mana −50), Angel (40, life and strength +75), Seraph (40, mana and agility +75), Unicorn (40, life and mana +75), Phoenix (42, strength and agility +75), Dragon (50, defense +100). Souls (amulets, level 50): Angel (life and strength +100), Seraph (mana and agility +100), Phoenix (strength and agility +100), Unicorn (life and mana +100), Dragon (agility +100), Demon (strength +150, mana −150). Dragon rings, level 50: Dragon Paw (attack +100) and Dragon Tongue (strength +100). Souls go further at the Jeweller: five Souls of a Seraph make a Soul of an Angel; one soul each of Angel, Seraph, Phoenix, Unicorn and Dragon make Tariel's Stone (level 60, strength and agility +150) or a Soul of a Saint (level 60, life and mana +150); Demon, Dragon, Unicorn, Phoenix and Seraph souls make a Soul of a Devil (level 100, attack and defense +250)."}</Small>
      <Small>{"Found weapons, armour, shields, hats, gloves, cloaks and boots of level L have power L × 5: a level-50 monster gives 250 at most. A forged or sewn piece of that level is twice as strong and can be upgraded with any materials of its kind; found ones cannot."}</Small>
      <Small>{"Rare tools fall the same way. Gnome's Pickaxe (weapon, level 50, attack +11): worn, Mining +11 and Delving +11 in the mines."}</Small>
      <Small>
        A kill gives one thing at most. If several would fall at once, you get the rarest: a lucky find first, then a scroll, then the monster&apos;s rarest own loot.
      </Small>
      <Small>
        City street animals may drop an artifact, a gem or a rune too (never gear, at most their level): √Ripper % a kill and {LOOT.cityBonusPercent}% more than in the wilds.
      </Small>
      <H>Ripper</H>
      <Small>
        A skill like Hunting: every point makes monsters drop loot and scrolls 1% more often. It starts at {RIPPER.startSkill} and grows after kills
        that drop something, in the wilds and on city streets alike, with a chance of {RIPPER.upPerSkill} / skill % (at most {RIPPER.maxSkill}), so every next point is harder. Gear and the
        Pathfinder class add more.
      </Small>
      <H>Clans</H>
      <Small>
        Found a clan in any Guild Hall: {CLAN.foundPrice.toLocaleString("en")} gold, from level {CLAN.foundLevel}. A clan has a name, a tag of{" "}
        {CLAN.tagMin}–{CLAN.tagMax} Latin letters or digits shown before every member&apos;s name, any number of heroes, a description and rules, a treasury and its own
        chat (Info → Clan).
      </Small>
      <Small>
        The clan chat is read and spoken from anywhere: Info, Clan chat. Any line can be answered, and whoever is answered sees a blue letter beside their stamina.
      </Small>
      <Small>
        The leader names officers, takes gold from the treasury, hands the clan over or disbands it. The leader and officers invite heroes (an invitation
        waits {CLAN.inviteDays} days) and remove members. Anyone may put gold into the treasury and heal a clanmate standing on the same tile with a
        healing spell. Clan rating: the members&apos; levels plus their arena wins.
      </Small>
      <H>Houses</H>
      <Small>
        Houses line the walls of every city ({HOUSE.price.hearthmere.toLocaleString("en")} gold in the capital, cheaper in far cities). A hero owns only
        one house. At home you rest for free, keep things in a chest (level × {HOUSE.chestPerLevel} things, up to level {HOUSE.maxLevel}) and travel home
        from anywhere for {HOUSE.homeStamina} stamina (Teleport).
      </Small>
      <Small>
        Give keys to up to {HOUSE.maxKeys} friends: they rest for free and open the chest. Let rooms to up to {HOUSE.maxTenants} tenants for a week:
        they only rest, the chest stays shut. Sell the house to another hero at your own price, or back to the city for half of everything you paid.
      </Small>
      <Small>
        On the city map an empty house is a dim ⌂, somebody&apos;s house is red and your own is green. The owner and key holders go inside: the street, its
        animals and the roads are not seen from there until you go out.
      </Small>
      <Small>
        A friend or a tenant with a key travels to that house from anywhere for {HOUSE.homeStamina} stamina, just like the owner (Teleport).
      </Small>
      <Small>
        Inside every house there is a chat by the fireplace. The owner and friends with a key talk there at once; a tenant asks to join, and the owner
        lets them in or turns them down. A tenant who was turned down or removed may ask again after {HOUSE.chatAskHours} hours. When the house gets a new owner,
        the old talk is gone.
      </Small>
      <Small>
        Any line of the house chat can be answered. Read and speak from anywhere: Info, House chat.
      </Small>
      <H>Castles</H>
      <Small>
        {CASTLE_KEYS.length} castles stand on the map, levels 1 to {CASTLE_KEYS.length}. The clan that holds a castle gives every member luck equal to its
        level: that much more chance of success in crafts and gathering (never above {SIEGE.luckCap}%), and luck from several castles adds up. Luck
        never speeds up skills.
      </Small>
      <Small>
        Sieges: one hour a day, all castles at once, a different hour each weekday. Clan heroes from level {SIEGE.minLevel} break the gate first, then
        the citadel (level × {SIEGE.hpPerLevel.toLocaleString("en")} health each); archers on the walls shoot back. The clan whose hero breaks the citadel
        takes the castle. Defenders mend the walls: +{SIEGE.repairHp} for {SIEGE.repairGold} gold. Every siege starts with whole walls.
      </Small>
      <Small>
        Members of the clan that holds a castle travel to its walls from anywhere for {CASTLE_TRAVEL_STAMINA} stamina (Teleport).
      </Small>
      <Small>
        <span>{`Guards: the leader and officers of the clan that holds a castle hire up to ${GUARDS.max} guards for a week, castle level × ${GUARDS.pricePerLevel.toLocaleString("en")} gold each from the clan treasury (not during a siege). In a siege they stand at the gate and fight back; attackers must beat every guard before they can touch the gate. A captured castle loses its guards.`}</span>
      </Small>
      <H>Trainers</H>
      <Small>
        <span>Class and mastery trainers: see «Classes and masteries».</span> <span>{UNBINDER.name}</span> {at(UNBINDER.x, UNBINDER.y)}.
      </Small>
    </>
  );
}

// Display options: players hide parts of the screen they rarely use.
// Everything is shown by default; the hero keeps a list of what is hidden.

export type DisplayKey =
  | "magic_here"
  | "magic_beasts"
  | "magic_wild"
  | "magic_players"
  | "kit_here"
  | "kit_beasts"
  | "kit_wild"
  | "kit_players"
  | "map"
  | "teleport"
  | "talk"
  | "bag"
  | "hero"
  | "dig"
  | "diagonal"
  | "xp_line"
  | "stat_colors";

export const DISPLAY_GROUPS: {
  title: string;
  note: string;
  /** Stage in which this group starts to matter (not yet in the game). */
  stage?: number;
  options: { key: DisplayKey; label: string }[];
}[] = [
  {
    title: "Magic",
    note: "Which spells are ready comes from your Spellbook; here you choose where the magic menu shows up.",
    stage: 3,
    options: [
      { key: "magic_here", label: "Magic menu on the location screen" },
      { key: "magic_beasts", label: "In fights with city animals" },
      { key: "magic_wild", label: "In fights with wild monsters" },
      { key: "magic_players", label: "In fights with players" },
    ],
  },
  {
    title: "First-aid kit",
    note: "A list of the elixirs in your bag. With no elixirs the kit is not shown.",
    stage: 2,
    options: [
      { key: "kit_here", label: "First-aid kit on the location screen" },
      { key: "kit_beasts", label: "In fights with city animals" },
      { key: "kit_wild", label: "In fights with wild monsters" },
      { key: "kit_players", label: "In fights with players" },
    ],
  },
  {
    title: "Location screen",
    note: "What the location screen shows.",
    options: [
      { key: "map", label: "Mini map" },
      { key: "teleport", label: "Teleport" },
      { key: "talk", label: "Communication" },
      { key: "bag", label: "Inventory" },
      { key: "hero", label: "Hero" },
      { key: "dig", label: "Dig for treasure" },
      { key: "diagonal", label: "Diagonal move buttons" },
      { key: "xp_line", label: "Experience line" },
      { key: "stat_colors", label: "Colour health and stamina by how much is left" },
    ],
  },
];

export const DISPLAY_KEYS = DISPLAY_GROUPS.flatMap((g) => g.options.map((o) => o.key));

export function isDisplayKey(value: unknown): value is DisplayKey {
  return typeof value === "string" && (DISPLAY_KEYS as string[]).includes(value);
}

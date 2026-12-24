// What each trainer looks like and says. Our own words and pictures.

import type { ClassKey, MasteryKey } from "./classes";

export type TrainerKey = ClassKey | MasteryKey | "unbinder";

/** How a portrait is drawn (see trainer-portrait.tsx). */
export type Look = {
  /** Sky at the top and at the horizon. */
  sky: [string, string];
  /** Ground colour. */
  ground: string;
  /** Robe or armour, and its trim. */
  robe: string;
  trim: string;
  skin: string;
  head:
    | "hood"
    | "helm"
    | "crown"
    | "antlers"
    | "hat"
    | "mask"
    | "veil"
    | "hair"
    | "horns";
  held:
    | "staff"
    | "sword"
    | "shield"
    | "scythe"
    | "axe"
    | "bow"
    | "orb"
    | "drum"
    | "chain"
    | "lantern"
    | "book"
    | "daggers"
    | "fist";
  /** Glow of magic around the figure, and its sparks. */
  glow: string;
  sparks:
    | "stars"
    | "leaves"
    | "embers"
    | "motes"
    | "snow"
    | "bolts"
    | "souls"
    | "none";
  /** Backdrop: what stands on the horizon. */
  scene:
    | "tower"
    | "forest"
    | "mountains"
    | "ruins"
    | "graves"
    | "arena"
    | "temple"
    | "sea"
    | "camp"
    | "moon";
};

export type Lore = {
  /** Said to a hero who walks up. */
  greet: string;
  /** Said when the hero takes the path; shown afterwards too. */
  rite: string;
  look: Look;
};

export const TRAINER_LORE: Record<TrainerKey, Lore> = {
  spellweaver: {
    greet:
      "Words are older than swords, traveller. Learn the right ones, and the world listens.",
    rite: "Orsen traces a glowing rune on your palm. «Now the old words know your voice. Speak them carefully.»",
    look: {
      sky: ["#1e1b4b", "#6d28d9"],
      ground: "#2e1065",
      robe: "#4c1d95",
      trim: "#c4b5fd",
      skin: "#e7c9a9",
      head: "hat",
      held: "staff",
      glow: "#a78bfa",
      sparks: "stars",
      scene: "tower",
    },
  },
  sworn_blade: {
    greet:
      "Stand straight. Hold the blade like you mean it. I don't train the half-hearted.",
    rite: "Captain Varek touches your shoulder with the flat of his sword. «Rise, Sworn Blade. Your steel is your word now.»",
    look: {
      sky: ["#3f1d0b", "#b45309"],
      ground: "#44200a",
      robe: "#7f1d1d",
      trim: "#fbbf24",
      skin: "#d6a77a",
      head: "helm",
      held: "sword",
      glow: "#f59e0b",
      sparks: "embers",
      scene: "arena",
    },
  },
  lightwarden: {
    greet:
      "Peace to you. The dark is long, but a single lamp can hold it back.",
    rite: "Brother Aldric lays his sword on your shoulder, and the sun on his shield flares bright. «Carry the light where no one else will.»",
    look: {
      sky: ["#0c4a6e", "#fde68a"],
      ground: "#365314",
      robe: "#e5e7eb",
      trim: "#facc15",
      skin: "#f1d3b3",
      head: "hood",
      held: "lantern",
      glow: "#fde047",
      sparks: "motes",
      scene: "temple",
    },
  },
  gravecaller: {
    greet:
      "Hush. They are listening. The dead are never as quiet as people think.",
    rite: "Malgrim breathes cold mist into your face. «Now you hear them too. Answer kindly — or don't.»",
    look: {
      sky: ["#020617", "#334155"],
      ground: "#1e293b",
      robe: "#111827",
      trim: "#5eead4",
      skin: "#cbd5e1",
      head: "hood",
      held: "scythe",
      glow: "#2dd4bf",
      sparks: "souls",
      scene: "graves",
    },
  },
  wildborn: {
    greet:
      "Ha! You smell of towns. The wild will knock that out of you soon enough.",
    rite: "Hrolf smears ash and blood across your brow and howls. Far away, wolves howl back. «They know you now.»",
    look: {
      sky: ["#1f2937", "#9a3412"],
      ground: "#3f2a14",
      robe: "#78350f",
      trim: "#a8a29e",
      skin: "#c68b59",
      head: "horns",
      held: "axe",
      glow: "#fb923c",
      sparks: "embers",
      scene: "mountains",
    },
  },
  grovekeeper: {
    greet:
      "Walk softly. Every root here is older than your grandfather's grandfather.",
    rite: "Elowen presses a seed into your hand and it sprouts at once. «You have learnt the secret speech of the woods. The trees will remember you.»",
    look: {
      sky: ["#052e16", "#4d7c0f"],
      ground: "#14532d",
      robe: "#166534",
      trim: "#bef264",
      skin: "#e0b48a",
      head: "antlers",
      held: "staff",
      glow: "#a3e635",
      sparks: "leaves",
      scene: "forest",
    },
  },
  hexlord: {
    greet: "Ah, a spellweaver who wants more. They always want more. Good.",
    rite: "The Hex Queen kisses your forehead; it burns like frost. «Now your curses will eat through iron. Use them on someone who deserves it.»",
    look: {
      sky: ["#2e1065", "#be185d"],
      ground: "#3b0764",
      robe: "#581c87",
      trim: "#f0abfc",
      skin: "#e9d5ff",
      head: "crown",
      held: "orb",
      glow: "#e879f9",
      sparks: "motes",
      scene: "ruins",
    },
  },
  starseer: {
    greet: "I saw you coming three winters ago. You are late.",
    rite: "Sabeth turns your face to the sky. One star brightens. «That one is yours. Read it, and read everyone else's.»",
    look: {
      sky: ["#020617", "#1e3a8a"],
      ground: "#172554",
      robe: "#1e40af",
      trim: "#fde68a",
      skin: "#e8c7a0",
      head: "hat",
      held: "book",
      glow: "#93c5fd",
      sparks: "stars",
      scene: "moon",
    },
  },
  nightblade: {
    greet:
      "You didn't see me. Remember that feeling — you'll give it to others.",
    rite: "The Masked One puts two black daggers in your hands and is gone. A voice in the dark: «Now you are a shadow too.»",
    look: {
      sky: ["#030712", "#1f2937"],
      ground: "#111827",
      robe: "#0f172a",
      trim: "#ef4444",
      skin: "#9ca3af",
      head: "mask",
      held: "daggers",
      glow: "#f87171",
      sparks: "none",
      scene: "moon",
    },
  },
  ironknight: {
    greet:
      "Steel doesn't bend, and neither will you. Or you'll break. Let's find out.",
    rite: "Sir Gareth strikes his shield against yours until the hills ring. «Iron to iron. You are one of the wall.»",
    look: {
      sky: ["#1e293b", "#94a3b8"],
      ground: "#334155",
      robe: "#64748b",
      trim: "#e2e8f0",
      skin: "#d6a77a",
      head: "helm",
      held: "shield",
      glow: "#cbd5e1",
      sparks: "embers",
      scene: "ruins",
    },
  },
  duskwarden: {
    greet:
      "Between the last light and the first dark — that is where I stand watch.",
    rite: "Dame Ysolde hands you a lantern with a black flame. «Light for the lost, dark for the wicked. Keep both.»",
    look: {
      sky: ["#431407", "#7c3aed"],
      ground: "#1c1917",
      robe: "#44403c",
      trim: "#fdba74",
      skin: "#e5c39d",
      head: "veil",
      held: "lantern",
      glow: "#c084fc",
      sparks: "motes",
      scene: "temple",
    },
  },
  truthseeker: {
    greet: "Speak, and I will know if you lie. Most people stop speaking.",
    rite: "Corvane sets his hand on your head; white fire runs over you and does not burn. «No lie can hide from you now.»",
    look: {
      sky: ["#7c2d12", "#fef3c7"],
      ground: "#78350f",
      robe: "#fef3c7",
      trim: "#dc2626",
      skin: "#efc8a0",
      head: "crown",
      held: "book",
      glow: "#fde047",
      sparks: "embers",
      scene: "temple",
    },
  },
  bonelord: {
    greet: "Your bones are good. Strong. I could use bones like that.",
    rite: "The Pale Rider grips your arm; a dead knight's strength floods into it. «Ride with us now, living one.»",
    look: {
      sky: ["#0f172a", "#4b5563"],
      ground: "#1f2937",
      robe: "#27272a",
      trim: "#e5e7eb",
      skin: "#e5e7eb",
      head: "helm",
      held: "sword",
      glow: "#a3e635",
      sparks: "souls",
      scene: "graves",
    },
  },
  soulbinder: {
    greet: "Every soul has a price. Shall we find out yours?",
    rite: "Vesh wraps a silver chain around your wrist; something unseen struggles in it. «Your first one. Spend it wisely.»",
    look: {
      sky: ["#083344", "#4c1d95"],
      ground: "#164e63",
      robe: "#1e1b4b",
      trim: "#67e8f9",
      skin: "#cbd5e1",
      head: "hood",
      held: "chain",
      glow: "#22d3ee",
      sparks: "souls",
      scene: "ruins",
    },
  },
  pitfighter: {
    greet:
      "You hear that crowd? They want blood. Give them some — just not yours.",
    rite: "Brakka slams her fists together and the crowd roars your name. «Now you never stay down. Never!»",
    look: {
      sky: ["#450a0a", "#ea580c"],
      ground: "#7c2d12",
      robe: "#991b1b",
      trim: "#fcd34d",
      skin: "#b07850",
      head: "hair",
      held: "fist",
      glow: "#fb923c",
      sparks: "embers",
      scene: "arena",
    },
  },
  spiritcaller: {
    greet: "Sit by the fire, child. The spirits are curious about you.",
    rite: "Grandmother Ulla beats her drum and the smoke takes the shape of a beast. «That is your spirit. Call it, and it will come.»",
    look: {
      sky: ["#1c1917", "#c2410c"],
      ground: "#292524",
      robe: "#7c2d12",
      trim: "#fde68a",
      skin: "#a87a52",
      head: "veil",
      held: "drum",
      glow: "#fbbf24",
      sparks: "embers",
      scene: "camp",
    },
  },
  pathfinder: {
    greet:
      "Your tracks told me you were coming. Three hours ago. You walk too loud.",
    rite: "Rhun hands you an arrow fletched with owl feathers. «Every trail, every beast. You will never be lost again.»",
    look: {
      sky: ["#14532d", "#a3e635"],
      ground: "#365314",
      robe: "#3f6212",
      trim: "#d9f99d",
      skin: "#c99a6e",
      head: "hood",
      held: "bow",
      glow: "#bef264",
      sparks: "leaves",
      scene: "forest",
    },
  },
  stormcaller: {
    greet: "Feel the air? It hums before the storm. Most people never notice.",
    rite: "Thessaly raises her hand; lightning strikes the ground at your feet and leaves you unhurt. «Now the storm answers you.»",
    look: {
      sky: ["#0f172a", "#475569"],
      ground: "#1e293b",
      robe: "#1e3a8a",
      trim: "#7dd3fc",
      skin: "#e2c29f",
      head: "hair",
      held: "staff",
      glow: "#38bdf8",
      sparks: "bolts",
      scene: "mountains",
    },
  },
  unbinder: {
    greet: "Every path can be walked back. It costs. It always costs.",
    rite: "Maelis closes the old book and turns down the lantern. For a moment you forget who you were.",
    look: {
      sky: ["#1e1b4b", "#581c87"],
      ground: "#1e1b4b",
      robe: "#3b0764",
      trim: "#e7d3a8",
      skin: "#ddd6fe",
      head: "veil",
      held: "lantern",
      glow: "#f5b759",
      sparks: "motes",
      scene: "moon",
    },
  },
};

/** Face details for the close-up portrait: hair colour, beard, long hair, a scar. */
export type Features = { hair: string; beard?: "long" | "short"; long?: boolean; scar?: boolean; old?: boolean };

export const FEATURES: Record<TrainerKey, Features> = {
  spellweaver: { hair: "#e7e5e4", beard: "long", old: true },
  sworn_blade: { hair: "#7c2d12", long: true, scar: true },
  lightwarden: { hair: "#78350f", beard: "short" },
  gravecaller: { hair: "#0f172a", long: true },
  wildborn: { hair: "#b45309", beard: "long", scar: true },
  grovekeeper: { hair: "#9a3412", long: true },
  hexlord: { hair: "#0a0a0a", long: true },
  starseer: { hair: "#cbd5e1", long: true, old: true },
  nightblade: { hair: "#111827" },
  ironknight: { hair: "#57534e", beard: "short", scar: true },
  duskwarden: { hair: "#e7e5e4", long: true },
  truthseeker: { hair: "#d6d3d1", beard: "short", old: true },
  bonelord: { hair: "#e5e7eb" },
  soulbinder: { hair: "#1e1b4b", beard: "short" },
  pitfighter: { hair: "#1c1917", long: true, scar: true },
  spiritcaller: { hair: "#a8a29e", long: true, old: true },
  pathfinder: { hair: "#44403c", beard: "short", scar: true },
  stormcaller: { hair: "#e0f2fe", long: true },
  unbinder: { hair: "#ddd6fe", long: true },
};

/** A glowing spot on a painted portrait, in percent of its width and height. */
export type Glow = { x: number; y: number; r: number };

/** Weather and magic laid over a painted portrait once the hero has joined. */
export type PortraitFx = "fog" | "rain" | "lightning" | "fireflies" | "embers" | "snow" | "souls";

/**
 * Painted portraits in public/trainers/<key>.webp (about 3:4). A trainer
 * without one gets the drawn portrait instead. Add a key here when its picture is in.
 * glows: where magic shines (a staff crystal, a hand); fx: what moves over the picture;
 * faceX, faceY: where the face is (% of the width and height; faceY only when it is not near the top), for the small close-up shown before the trial is won; the middle if not given;
 * glow: the light's colour when the picture needs another than the trainer's own.
 */
export const TRAINER_IMAGES: Partial<Record<TrainerKey, { src: string; glows: Glow[]; fx: PortraitFx[]; faceX?: number; faceY?: number; glow?: string }>> = {
  grovekeeper: {
    src: "/trainers/grovekeeper-2.webp",
    // The living leaves on his staff and the mistletoe at his belt.
    glows: [
      { x: 22, y: 14, r: 7 },
      { x: 52, y: 53, r: 6 },
    ],
    fx: ["fog", "fireflies"],
    glow: "#bef264",
  },
  spellweaver: {
    // A new name for a new picture, so nobody keeps seeing the old one from the cache.
    src: "/trainers/spellweaver-2.webp",
    // The crystal of his staff.
    glows: [{ x: 18.5, y: 17.5, r: 10 }],
    fx: ["fog", "souls"],
  },
  wildborn: {
    src: "/trainers/wildborn-2.webp",
    // A cold glint on the edge of his axe.
    glows: [{ x: 43, y: 68.3, r: 3 }],
    fx: ["snow", "fog"],
    glow: "#cbd5e1",
  },
  gravecaller: {
    src: "/trainers/gravecaller-2.webp",
    // The ghost fire in his palm and the eye of the bird skull on his staff.
    glows: [
      { x: 74.5, y: 32, r: 10 },
      { x: 18.5, y: 5.5, r: 2.5 },
    ],
    fx: ["fog", "souls"],
    glow: "#86efac",
  },
  sworn_blade: {
    src: "/trainers/sworn_blade-2.webp",
    // A cold glint on the point of his sword.
    glows: [{ x: 69, y: 18.7, r: 2.5 }],
    fx: ["fog", "rain"],
    glow: "#cbd5e1",
  },
  lightwarden: {
    src: "/trainers/lightwarden-2.webp",
    // The light breaking through the clouds and the golden sun on his shield.
    glows: [
      { x: 23, y: 8, r: 13 },
      { x: 69.5, y: 50.8, r: 6 },
    ],
    fx: ["fog", "souls"],
    glow: "#fde68a",
  },
  duskwarden: {
    src: "/trainers/duskwarden.webp",
    // The black flame in her lantern.
    glows: [{ x: 22.5, y: 61, r: 9 }],
    fx: ["fog", "souls"],
    faceX: 41,
  },
  hexlord: {
    src: "/trainers/hexlord.webp",
    // The orb of curses above her palm.
    glows: [{ x: 72.5, y: 31.5, r: 11 }],
    fx: ["fog", "souls"],
    faceX: 50,
  },
  starseer: {
    src: "/trainers/starseer.webp",
    // The crescent moon, and the one star that brightens in her rite.
    glows: [
      { x: 15.5, y: 12.5, r: 8 },
      { x: 83, y: 38, r: 2.5 },
    ],
    fx: ["fog", "fireflies"],
    faceX: 48,
    faceY: 33,
  },
  bonelord: {
    src: "/trainers/bonelord.webp",
    // The rider's eyes and his horse's eye, in the pale green of the ghost lights.
    glows: [
      { x: 40.5, y: 12, r: 5 },
      { x: 82.5, y: 23, r: 3 },
    ],
    fx: ["fog", "souls"],
    glow: "#86efac",
    faceX: 42,
  },
  soulbinder: {
    src: "/trainers/soulbinder.webp",
    // The caged soul on his chain.
    glows: [{ x: 84, y: 74.5, r: 10 }],
    fx: ["fog", "souls"],
    glow: "#67e8f9",
    faceX: 41,
  },
  pitfighter: {
    src: "/trainers/pitfighter.webp",
    // The four torches in the stands.
    glows: [
      { x: 0.5, y: 28, r: 6 },
      { x: 8, y: 26, r: 4 },
      { x: 71, y: 27.5, r: 5 },
      { x: 99, y: 24, r: 7 },
    ],
    fx: ["fog", "embers"],
    glow: "#fb923c",
    faceX: 47,
  },
  spiritcaller: {
    src: "/trainers/spiritcaller.webp",
    // The campfire, and the eye of the wolf spirit in its smoke.
    glows: [
      { x: 77, y: 84, r: 11 },
      { x: 61, y: 11, r: 2.5 },
    ],
    fx: ["fog", "embers"],
    glow: "#fb923c",
    faceX: 37.5,
    faceY: 32,
  },
  pathfinder: {
    src: "/trainers/pathfinder.webp",
    // The beast's tracks in the mud.
    glows: [
      { x: 55.5, y: 77, r: 3 },
      { x: 49.5, y: 83.5, r: 3 },
      { x: 64, y: 84.5, r: 3 },
    ],
    fx: ["fog", "fireflies"],
    glow: "#bef264",
    faceX: 57,
    faceY: 23,
  },
  stormcaller: {
    src: "/trainers/stormcaller.webp",
    // The lightning caught on the tip of her staff.
    glows: [{ x: 28, y: 30.5, r: 9 }],
    fx: ["fog", "rain", "lightning"],
    glow: "#93c5fd",
    faceX: 53,
    faceY: 35,
  },
  nightblade: {
    src: "/trainers/nightblade.webp",
    // The full moon: white, not the red of his own magic.
    glows: [{ x: 78, y: 7, r: 9 }],
    fx: ["fog", "rain"],
    glow: "#dbeafe",
    faceX: 47.5,
  },
  ironknight: {
    src: "/trainers/ironknight.webp",
    // The faded cross on his shield.
    glows: [{ x: 28, y: 50, r: 9 }],
    fx: ["fog", "rain"],
    faceX: 50.5,
  },
  truthseeker: {
    src: "/trainers/truthseeker.webp",
    // The white holy fire in the brazier.
    glows: [{ x: 11.5, y: 47, r: 10 }],
    fx: ["fog", "souls"],
    faceX: 51,
  },
  unbinder: {
    src: "/trainers/unbinder-2.webp",
    // The lantern and the letters fading off the page of his book.
    glows: [
      { x: 67.7, y: 67, r: 6 },
      { x: 28.5, y: 34, r: 5 },
    ],
    fx: ["fog"],
  },
};

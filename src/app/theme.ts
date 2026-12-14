// Colour themes for the screen. Chosen on this device and kept in localStorage;
// themes.css re-colours the same classes, so no screen needs to know about them.

export const THEMES = {
  dark: { name: "Dark theme", note: "The classic: light letters on black.", swatch: ["#0a0a0a", "#fcd34d", "#7dd3fc"] },
  light: { name: "Light theme", note: "Dark letters on white, for bright days.", swatch: ["#f7f7f5", "#b45309", "#0369a1"] },
  parchment: { name: "Parchment", note: "Brown ink on old paper.", swatch: ["#efe3c8", "#92400e", "#3b2a17"] },
  deep: { name: "Deep Sea", note: "Night blue, cool and calm.", swatch: ["#06101d", "#fcd34d", "#93c5fd"] },
  dusk: { name: "Dusk", note: "Plum night, ivory letters and warm gold. Our favourite.", swatch: ["#1a0f29", "#f5c45a", "#f3ead8"] },
} as const;
export type Theme = keyof typeof THEMES;

const KEY = "hl-theme";

export function currentTheme(): Theme {
  if (typeof window === "undefined") return "dark";
  const v = window.localStorage.getItem(KEY);
  return v && v in THEMES ? (v as Theme) : "dark";
}

export function setTheme(theme: Theme) {
  window.localStorage.setItem(KEY, theme);
  document.documentElement.dataset.theme = theme;
}

/** Runs before the page paints, so a chosen theme never flashes dark first. */
export const THEME_BOOT = `try{var t=localStorage.getItem("${KEY}");if(t&&t!=="dark")document.documentElement.dataset.theme=t}catch(e){}`;

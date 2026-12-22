// Every city has its own small castle or palace, the same everywhere: teleport, maps, lists.
// Few big shapes and a dark outline, so it still reads at the size of a letter. Fixed colours in every theme.

import type { CSSProperties, ReactNode } from "react";
import { CITY_DEFS, type CityKey } from "@/content/world";

const ART: Record<CityKey, ReactNode> = {
  // The royal palace: golden walls, blue roofs, a red banner.
  hearthmere: (
    <>
      <path d="M16 6V1L22 3L16 5" fill="#e23b2e" />
      <path d="M3 29V15H9V29M23 29V15H29V29" fill="#e9b949" />
      <path d="M9 29V13H23V29Z" fill="#f7d77c" />
      <path d="M1.5 15L6 7L10.5 15ZM21.5 15L26 7L30.5 15ZM8 13L16 5L24 13Z" fill="#3f7be0" />
      <path d="M13 29V22Q16 18 19 22V29Z" fill="#6b3a16" />
    </>
  ),
  // A timber castle with a tall watchtower, leaf-green roofs and elms at the wall.
  elmswatch: (
    <>
      <path d="M4 29V18H28V29Z" fill="#c98f52" />
      <path d="M2.5 18L7.5 11L12.5 18ZM19.5 18L24.5 11L29.5 18Z" fill="#4fae4a" />
      <path d="M12 29V13H20V29Z" fill="#e0ad6c" />
      <path d="M10 9H22V14H10Z" fill="#b57a42" />
      <path d="M8.5 9L16 1L23.5 9Z" fill="#4fae4a" />
      <path d="M14 29V23Q16 20 18 23V29Z" fill="#4a2a12" />
      <path d="M1 29Q1 23 4.5 23Q8 23 8 29ZM24 29Q24 23 27.5 23Q31 23 31 29Z" fill="#2f7a37" />
    </>
  ),
  // One squat grey keep in a hollow between two hills.
  greyhollow: (
    <>
      <path d="M7 27V8H11V11H14V8H18V11H21V8H25V27Z" fill="#aeb6bf" />
      <path d="M11 15H14V19H11ZM18 15H21V19H18Z" fill="#ffd36b" />
      <path d="M1 29V18Q8 19 12 29ZM31 29V18Q24 19 20 29Z" fill="#6f8f5d" />
    </>
  ),
  // A white palace with sea-green domes over the waves.
  saltmarch: (
    <>
      <path d="M4 25V15H10V25M22 25V15H28V25" fill="#e8f0f2" />
      <path d="M10 25V12H22V25Z" fill="#ffffff" />
      <path d="M3 15Q3 9 7 8Q11 9 11 15ZM21 15Q21 9 25 8Q29 9 29 15ZM9 12Q9 5 16 2Q23 5 23 12Z" fill="#27b3a6" />
      <path d="M14 25V19Q16 16 18 19V25Z" fill="#23515c" />
      <path d="M1 30V25Q4 22 7 25Q10 28 13 25Q16 22 19 25Q22 28 25 25Q28 22 31 25V30Z" fill="#2f86d6" />
    </>
  ),
  // Needle-sharp spires with a rose among the thorns.
  thornvale: (
    <>
      <path d="M3 29L6 9L10 29ZM22 29L26 9L29 29Z" fill="#3f8f55" />
      <path d="M9 29V17L16 1L23 17V29Z" fill="#2c6b45" />
      <path d="M9 20L4 17M23 20L28 17M10 25L5 24M22 25L27 24" />
      <circle cx="16" cy="17" r="4" fill="#f0508a" />
      <path d="M13.5 29V25H18.5V29Z" fill="#11261a" />
    </>
  ),
  // A black castle with a fall of fire down its middle.
  emberfall: (
    <>
      <path d="M3 29V8L6 11L9 8V29M23 29V8L26 11L29 8V29" fill="#857079" />
      <path d="M9 29V13L12 9L16 12L20 9L23 13V29Z" fill="#a08a94" />
      <path d="M13 14H19V22Q23 25 22 29H10Q9 25 13 22Z" fill="#ff7a1f" />
      <path d="M15 14H17V23L18.5 29H13.5L15 23Z" fill="#ffe07a" stroke="none" />
    </>
  ),
  // Two towers of ice and a gate between them.
  frostgate: (
    <>
      <path d="M9 29V15H23V29Z" fill="#8cc9f2" />
      <path d="M2 29V11L6.5 2L11 11V29ZM21 29V11L25.5 2L30 11V29Z" fill="#d6f1ff" />
      <path d="M6.5 2V29L11 29V11ZM25.5 2V29H30V11Z" fill="#a5dbf8" stroke="none" />
      <path d="M12.5 29V22Q16 16 19.5 22V29Z" fill="#1f4f86" />
    </>
  ),
  // A crooked violet tower and the moon.
  duskmoor: (
    <>
      <path d="M27 2Q20 4 22 10Q25 14 30 11Q25 9 27 2Z" fill="#ffe08a" />
      <path d="M8 29L10 14H19L21 29Z" fill="#8a62c4" />
      <path d="M7 14L11 1L22 14Z" fill="#5a3596" />
      <path d="M20 29V20H27V29Z" fill="#7650b0" />
      <path d="M18.5 20L24 13L28.5 20Z" fill="#5a3596" />
      <path d="M13 17H16V21H13Z" fill="#ffe08a" />
      <path d="M1 29Q5 24 10 27Q16 24 22 27Q27 24 31 29Z" fill="#4d6b52" />
    </>
  ),
  // A steel fortress: spikes along the wall, a barred gate.
  ironreach: (
    <>
      <path d="M2 29V13L4.5 6L7 13L9.5 6L12 13H20L22.5 6L25 13L27.5 6L30 13V29Z" fill="#8397ad" />
      <path d="M11 29V10L16 3L21 10V29Z" fill="#b9c8d8" />
      <path d="M12.5 29V18H19.5V29Z" fill="#1d2733" />
      <path d="M14.8 19V28M17.2 19V28M12.5 23H19.5" stroke="#d5e0ea" />
    </>
  ),
  // Halls inside a mountain, an anvil over the glowing door.
  anvilhold: (
    <>
      <path d="M1 29L10 9L14 13L19 3L31 29Z" fill="#8d6e58" />
      <path d="M19 3L23 12L19.5 10L16 11Z" fill="#f2ede6" />
      <path d="M7 14H23Q22 18 18 18V20H12V18Q8 18 7 14Z" fill="#c3ccd6" />
      <path d="M10 29V22H20V29Z" fill="#ffab2e" />
    </>
  ),
};

export function CityIcon({ city, size = "1.5em", className = "", style }: { city: CityKey; size?: string | number; className?: string; style?: CSSProperties }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden
      data-city={city}
      className={`city-icon inline-block shrink-0 align-[-0.35em] ${className}`}
      style={{ width: size, height: size, ...style }}
      stroke="#17110d"
      strokeWidth="1.3"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="none"
    >
      {ART[city]}
    </svg>
  );
}

const BY_TILE = new Map((Object.keys(CITY_DEFS) as CityKey[]).map((k) => [`${CITY_DEFS[k].x}:${CITY_DEFS[k].y}`, k]));

/** The city standing on this tile of the world map, if any. */
export function cityOnTile(x: number, y: number): CityKey | undefined {
  return BY_TILE.get(`${x}:${y}`);
}

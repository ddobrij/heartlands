// Drawings for the tavern: a cup for each drink. Drawn here, in fixed colours
// that read on every theme.

import type { ReactNode } from "react";
import type { DrinkKey } from "@/content/city";

const steam = (
  <g stroke="#e8e2d4" strokeWidth="1.6" fill="none" strokeLinecap="round">
    {["M19 15Q16 11 19 8T19 2", "M28 15Q25 11 28 8T28 2"].map((d, i) => (
      <path key={d} className="tp-twinkle" style={{ animationDelay: `${i * 1.2}s` }} d={d} />
    ))}
  </g>
);

const CUPS: Record<DrinkKey, ReactNode> = {
  // A wooden mug with iron hoops and a cap of foam.
  ale: (
    <>
      <path d="M34 20Q45 20 44 29Q43 38 34 38" stroke="#8a5a30" strokeWidth="4" fill="none" />
      <path d="M10 14H35L34 44Q22 47 11 44Z" fill="#a9743f" />
      <path d="M16 15L16.5 45M22.5 15V46M29 15L28.5 45" stroke="#6e4522" strokeWidth="1.2" />
      <path d="M10.4 21H34.7V24.5H10.5ZM10.9 36H34.3V39.5H11Z" fill="#9aa3a8" />
      <path d="M8 15Q5 9 11 8Q13 2 20 5Q26 1 30 6Q38 5 37 13Q36 17 32 16V21Q30 24 28 20V16Q18 19 12 17Q9 18 8 15Z" fill="#fff6df" />
      <path d="M13 11Q16 8 19 10M25 9Q28 8 31 11" stroke="#e6d3a4" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </>
  ),
  // A clay cup on a saucer.
  tea: (
    <>
      {steam}
      <path d="M36 25Q44 25 42 32Q40 37 33 36" stroke="#c9694a" strokeWidth="3" fill="none" />
      <ellipse cx="23.5" cy="43" rx="18" ry="3.6" fill="#8f4630" />
      <path d="M9 21H38Q38 41 28 42H19Q9 41 9 21Z" fill="#c9694a" />
      <ellipse cx="23.5" cy="21" rx="14.5" ry="4" fill="#8f4630" />
      <ellipse cx="23.5" cy="21.6" rx="12.5" ry="2.9" fill="#d98a2b" />
      <path d="M11.5 29Q23 34 36 29" stroke="#f0c49a" strokeWidth="1.6" fill="none" />
    </>
  ),
  // A bowl of green-blue brew with a sprig of mint.
  brew: (
    <>
      {steam}
      <path d="M31 21Q35 13 41 10" stroke="#5f9e57" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M35 15Q31 9 36 6Q39 11 35 15ZM38 12Q41 5 46 8Q44 13 38 12ZM34 18Q40 15 43 19Q39 22 34 18Z" fill="#6fb765" />
      <path d="M6 22H41Q40 38 29 41V44H18V41Q7 38 6 22Z" fill="#4c6078" />
      <ellipse cx="23.5" cy="22" rx="17.5" ry="4.6" fill="#34455a" />
      <ellipse cx="23.5" cy="22.6" rx="15" ry="3.4" fill="#4fb0a5" />
      <path d="M15 22Q18 20.5 21 22" stroke="#b6eee2" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <path d="M10 30Q14 34 18 30T26 30T37 30" stroke="#8fb4d8" strokeWidth="1.5" fill="none" />
    </>
  ),
};

/** A drawing of a drink from the bar. */
export function Cup({ drink, className = "" }: { drink: DrinkKey; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={`shrink-0 ${className}`}>
      {CUPS[drink]}
    </svg>
  );
}

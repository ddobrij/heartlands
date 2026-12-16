// One look for every library book: paragraphs, section headings and small notes.

import type { ReactNode } from "react";

export const P = ({ children }: { children: ReactNode }) => <p className="leading-relaxed text-zinc-300">{children}</p>;
export const H = ({ children }: { children: ReactNode }) => (
  <h3 className="mt-3 border-b border-zinc-800 pb-1 font-bold text-amber-400">{children}</h3>
);
export const Small = ({ children }: { children: ReactNode }) => <p className="text-xs leading-relaxed text-zinc-500">{children}</p>;

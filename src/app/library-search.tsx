"use client";

// The library's search box. The books are drawn once out of sight, where the Translator
// puts them into the player's language like any other page, and the search reads them there:
// so it always knows the same words and numbers as the books themselves.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ITEMS } from "@/content/items";
import { SHOP_GOODS } from "@/content/shop";
import { GEAR, GEAR_KINDS } from "@/content/smithing";
import { hits, queryWords, searchPassages, snippet, type Asked, type Passage } from "@/lib/library-search";
import { useDictionary } from "./translator";

/** What can be found in a book: its paragraphs and headings, in order. */
export const PASSAGES = "p, h3";

type Place = { book: string; at: number };
type Found = { places: Passage<Place>[]; things: Passage<string>[] };

const THINGS = [
  ...new Set([
    ...Object.values(ITEMS).map((i) => i.name as string),
    ...GEAR_KINDS.flatMap((k) => GEAR[k].names.map((n) => n.name as string)),
    ...SHOP_GOODS.flatMap((g) => (g.kind === "elixir" ? [g.name as string] : [])),
  ]),
];

const words = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim();

/** Reads the hidden books: a name and the line under it are one passage, a heading belongs to the text below it. */
function readBooks(root: Element): Passage<Place>[] {
  const out: Passage<Place>[] = [];
  for (const box of root.querySelectorAll<HTMLElement>("[data-book]")) {
    const book = box.dataset.book!;
    const name = words(box.querySelector("h2") ?? box);
    let heading: { text: string; at: number } | null = null;
    const all = [...box.querySelectorAll(PASSAGES)];
    for (let i = 0; i < all.length; i++) {
      const el = all[i];
      if (el.tagName === "H3") {
        heading = { text: words(el), at: i };
        continue;
      }
      const pair = el.parentElement!;
      if (pair.children.length === 2 && el === pair.children[0] && pair.children[1] === all[i + 1]) {
        out.push({ id: { book, at: i }, title: words(el), text: words(all[i + 1]), book: name, card: true });
        i++;
      } else {
        out.push({ id: { book, at: heading?.at ?? i }, title: heading?.text ?? "", text: words(el), book: name, card: el.classList.contains("text-xs") && words(el).length < 140 });
      }
      heading = null;
    }
  }
  return out;
}

function Marked({ text, marks }: { text: string; marks: Asked[] }) {
  const parts: ReactNode[] = [];
  let from = 0;
  for (const [a, b] of hits(text, marks)) {
    parts.push(text.slice(from, a), <mark key={a} className="bg-transparent font-bold text-amber-300">{text.slice(a, b)}</mark>);
    from = b;
  }
  return (
    <>
      {parts}
      {text.slice(from)}
    </>
  );
}

export function LibrarySearch({
  query,
  setQuery,
  books,
  open,
  openThing,
  children,
}: {
  query: string;
  setQuery: (q: string) => void;
  /** Every book, each inside a [data-book]. */
  books: () => ReactNode;
  open: (book: string, at: number) => void;
  openThing: (name: string) => void;
  /** Shown while nothing is typed. */
  children: ReactNode;
}) {
  const [ready, setReady] = useState(query !== "");
  const [found, setFound] = useState<Found | null>(null);
  const shelf = useRef<HTMLDivElement>(null);
  const tr = useDictionary();
  const things = useMemo(() => THINGS.map((name) => ({ id: name, title: tr?.(name) ?? name, text: name })), [tr]);
  const hidden = useMemo(() => (ready ? books() : null), [ready, books]);
  const asked = query.trim();
  const marks = queryWords(asked);

  useEffect(() => {
    // A short wait: for the player to finish the word, and for the Translator to go over the hidden books.
    const t = setTimeout(() => {
      if (!asked || !shelf.current) return setFound(null);
      setFound({ places: searchPassages(readBooks(shelf.current), asked), things: searchPassages(things, asked, { limit: 8, all: true }) });
    }, 200);
    return () => clearTimeout(t);
  }, [asked, things, ready]);

  return (
    <>
      <input
        type="search"
        value={query}
        onFocus={() => setReady(true)}
        onChange={(e) => {
          setReady(true);
          setQuery(e.target.value);
        }}
        placeholder="Search in all books"
        aria-label="Search in all books"
        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5"
      />
      <div ref={shelf} hidden>
        {hidden}
      </div>
      {!asked && children}
      {asked && found && (
        <div className="flex flex-col gap-3">
          {found.places.length === 0 && found.things.length === 0 && <p className="text-zinc-500">Nothing found. Try another word or a shorter one.</p>}
          {found.things.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="text-xs text-zinc-500">Things</p>
              <p className="flex flex-wrap gap-x-3 gap-y-1">
                {found.things.map((t) => (
                  <button key={t.id} type="button" data-notr onClick={() => openThing(t.title)} className="text-left text-sky-400 hover:underline">
                    {t.title}
                  </button>
                ))}
              </p>
            </div>
          )}
          {found.places.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="text-xs text-zinc-500">In the books</p>
              {found.places.map((p) => (
                <button
                  key={`${p.id.book}:${p.id.at}:${p.text}`}
                  type="button"
                  data-notr
                  onClick={() => open(p.id.book, p.id.at)}
                  className="rounded-lg px-2 py-1.5 text-left hover:bg-zinc-900"
                >
                  <span className="text-sky-400">{p.book}</span>
                  {p.title && (
                    <span className="text-zinc-300">
                      {" · "}
                      <Marked text={p.title} marks={marks} />
                    </span>
                  )}
                  <br />
                  <span className="text-xs leading-relaxed text-zinc-400">
                    <Marked text={snippet(p.text, marks)} marks={marks} />
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}

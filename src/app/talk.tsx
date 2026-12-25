"use client";

// Info: mail (private messages), forum and the library.

import { HeroPage, RatingsPage } from "./hero-page";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { preload } from "react-dom";
import { FORUM_SECTIONS, PLAYER_SECTIONS, TALK_LIMITS, type ForumSection } from "@/content/forum";
import { GATHERING, MINES, SKILLS } from "@/content/gathering";
import { ITEMS } from "@/content/items";
import { GEAR, GEAR_KINDS, SMITHING } from "@/content/smithing";
import { SPECIAL } from "@/content/jewels";
import { CITY_MONSTERS, COMBAT, MONSTERS, WILD_ZONES, type MonsterKey, HUNTING, encounterChance } from "@/content/monsters";
import { COMPANION } from "@/content/taming";
import { LOOT, cityLootChance } from "@/content/loot";
import { CLASS_RULES } from "@/content/classes";
import { SPELL_RULES } from "@/content/spells";
import { INN_PRICE, OPEN_RADIUS, PLACES, STAMINA_REGEN_SECONDS, STAMINA_REST_CAP } from "@/content/world";
import { getJson, postJson } from "./lib/api";
import { Act, Btn, Divider, Icon, Menu, Section, Smileys } from "./ui";
import { UI_ICON, monsterIcon } from "@/content/icons";
import { ThingCatalog } from "./thing-catalog";
import { H, P } from "./library-ui";
import { LibrarySearch, PASSAGES } from "./library-search";
import { MORE_BOOKS, MoreBook, type MoreBookKey } from "./library-books";
import { BathRoom, ParcelForm, type ChatData, type Props as CityProps } from "./city";
import { TavernTalk } from "./tavern";
import { ClanPage } from "./clan";
import { ClanTalk } from "./clan-chat";
import { Online } from "./hero";
import { Top } from "./ahead";
import { ScrollDown } from "./scroll-down";
import { HeroNameField } from "./hero-name-field";
import { markForumSeen } from "./forum-seen";
import { useChatFresh, useHouseFresh } from "./chat-seen";
import { HouseChats, houseTitle, rememberHouseChats, rememberedHouseChats, type HouseChatLink } from "./house-chat";

type Page =
  | { kind: "menu" }
  | { kind: "mail"; to?: string }
  | { kind: "forum" }
  | { kind: "section"; section: ForumSection }
  | { kind: "topic"; id: string; section: ForumSection }
  | { kind: "library" }
  | { kind: "book"; book: BookKey; at?: number; find?: string }
  | { kind: "parcel" }
  | { kind: "gold" }
  | { kind: "friends" }
  | { kind: "ignore" }
  | { kind: "bath" }
  | { kind: "chat" }
  | { kind: "housechat" }
  | { kind: "clan" }
  | { kind: "clanchat" }
  | { kind: "ratings" }
  | { kind: "online" }
  | { kind: "top" }
  | { kind: "hero"; name: string; from: "ratings" | "online" | "top" };

const NO_HOUSES: HouseChatLink[] = [];

const MENU_ICONS = (["talk", "letter", "library", "scroll", "settings", "health", "ignore", "tavern", "house", "clan", "character", "top", "ratings"] as const).map((k) => `/icons/${UI_ICON[k]}.svg`);

/** Fetches the pictures of this menu ahead, so it opens with all of them in place. */
export function preloadInfoIcons() {
  for (const url of MENU_ICONS) preload(url, { as: "image", type: "image/svg+xml", crossOrigin: "anonymous" });
}

export function Talk({ back, start, ...props }: CityProps & { back: ReactNode; start?: "mail" | "clanchat" | { topic: string; section: string } }) {
  const unreadMail = props.c.unreadMail;
  /** Unread answers to this hero in the clan chat: the link glows blue, like the letter by stamina. */
  const clanFresh = useChatFresh("clan", props.c.name, props.c.clanTalk);
  /** Unread answers to this hero in the tavern: the link glows yellow. */
  const answers = useChatFresh("tavern", props.c.name, props.c.tavernReplies);
  const [page, setPage] = useState<Page>(
    start === "mail" || start === "clanchat" ? { kind: start } : start ? { kind: "topic", id: start.topic, section: start.section as ForumSection } : { kind: "menu" },
  );
  /** What was typed in the library, kept while a found book is read. */
  const [asked, setAsked] = useState("");
  const toMenu = <Act home={false} onClick={() => setPage({ kind: "menu" })}>« Info</Act>;
  const chat = useQuery({ queryKey: ["chat", "tavern"], queryFn: () => getJson<ChatData>("/api/chat?room=tavern"), enabled: page.kind === "menu" });
  const clanChat = useQuery({ queryKey: ["chat", "clan"], queryFn: () => getJson<ChatData>("/api/chat?room=clan"), enabled: page.kind === "menu" && props.c.inClan });
  /** The chats of the houses this hero lives in or has a key to. */
  const [keptHouses] = useState(() => rememberedHouseChats(props.c.name));
  const houseChats = useQuery({
    queryKey: ["house", "chats", props.c.name],
    queryFn: async () => {
      const list = await getJson<{ houses: HouseChatLink[] }>("/api/house/chat?list=1");
      rememberHouseChats(props.c.name, list.houses);
      return list;
    },
    placeholderData: keptHouses,
    enabled: page.kind === "menu" || page.kind === "housechat",
  });
  const houses = houseChats.data?.houses ?? NO_HOUSES;
  /** Unread answers to this hero in each house chat: the link glows yellow and names the houses. */
  const houseFresh = useHouseFresh(props.c.name, houses);
  const houseAnswers = houseFresh.reduce((n, k) => n + k, 0);

  return (
    <>
      {page.kind === "menu" && (
        <>
          <h2 className="font-bold">Info</h2>
          <Menu>
            <Act onClick={() => setPage({ kind: "forum" })}><Icon name={UI_ICON.talk} />» Forum</Act>
            <Act onClick={() => setPage({ kind: "mail" })}>
              <Icon name={UI_ICON.letter} />
              » Mail{unreadMail > 0 && <span className="text-amber-400"> ({unreadMail} new)</span>}
            </Act>
            <Act onClick={() => setPage({ kind: "library" })}><Icon name={UI_ICON.library} />» Library</Act>
            <Act onClick={() => setPage({ kind: "section", section: "news" })}><Icon name={UI_ICON.scroll} />» Game news</Act>
            <Act onClick={() => setPage({ kind: "section", section: "help" })}>
              <Icon name={UI_ICON.settings} />
              » Report a problem <span className="text-zinc-500">(forum: Help)</span>
            </Act>
          </Menu>
          <Menu>
            <Act onClick={() => setPage({ kind: "friends" })}><Icon name={UI_ICON.health} />» Friends</Act>
            <Act onClick={() => setPage({ kind: "ignore" })}><Icon name={UI_ICON.ignore} />» Ignore list</Act>
          </Menu>
          <Menu>
            <Act onClick={() => setPage({ kind: "chat" })}>
              <Icon name={UI_ICON.tavern} />
              » <span className={answers > 0 ? "font-bold text-yellow-300" : undefined}>Tavern chat</span>{" "}
              {answers > 0 ? <span className="font-bold text-yellow-300">(answered you: {answers})</span> : chat.data && <span className="text-zinc-500">({chat.data.recent})</span>}
            </Act>
            {houses.length > 0 && (
              <Act onClick={() => setPage({ kind: "housechat" })}>
                <Icon name={UI_ICON.house} />
                » <span className={houseAnswers > 0 ? "font-bold text-yellow-300" : undefined}>House chat</span>{" "}
                {houseAnswers > 0 ? (
                  <span className="font-bold text-yellow-300">(answered you: {houseAnswers})</span>
                ) : (
                  !houseChats.isPlaceholderData && <span className="text-zinc-500">({houses.reduce((n, h) => n + h.recent, 0)})</span>
                )}
                {houses.map((h, i) => houseFresh[i] > 0 && (
                  <span key={h.id} className="block text-sm break-words text-yellow-300/80">
                    {houseTitle(h)}
                  </span>
                ))}
              </Act>
            )}
            {props.c.inClan && (
              <Act onClick={() => setPage({ kind: "clanchat" })}>
                <Icon name={UI_ICON.talk} />
                » <span className={clanFresh > 0 ? "font-bold text-sky-400" : undefined}>Clan chat</span>{" "}
                {clanFresh > 0 ? <span className="font-bold text-sky-400">{`(answered you: ${clanFresh})`}</span> : clanChat.data && <span className="text-zinc-500">({clanChat.data.recent})</span>}
              </Act>
            )}
            <Act onClick={() => setPage({ kind: "clan" })}>
              <Icon name={UI_ICON.clan} />
              » Clan{props.c.clanRequests > 0 && <span className="text-amber-400"> ({props.c.clanRequests} {props.c.clanRequests === 1 ? "request" : "requests"} to join)</span>}
            </Act>
            <Act onClick={() => setPage({ kind: "online" })}><Icon name={UI_ICON.character} />» Online</Act>
            <Act onClick={() => setPage({ kind: "top" })}><Icon name={UI_ICON.top} />» Top heroes</Act>
            <Act onClick={() => setPage({ kind: "ratings" })}><Icon name={UI_ICON.ratings} />» Ratings: crafters and classes</Act>
          </Menu>
        </>
      )}
      {page.kind === "ratings" && (
        <>
          <RatingsPage onOpen={(name) => setPage({ kind: "hero", name, from: "ratings" })} />
        </>
      )}
      {page.kind === "online" && <Online onOpen={(name) => setPage({ kind: "hero", name, from: "online" })} />}
      {page.kind === "top" && (
        <div className="flex flex-col gap-2">
          <h2 className="font-bold">Top heroes</h2>
          <Top onOpen={(name) => setPage({ kind: "hero", name, from: "top" })} />
        </div>
      )}
      {page.kind === "hero" && <HeroPage name={page.name} c={props.c} onBack={() => setPage({ kind: page.from })} />}
      {(page.kind === "mail" || page.kind === "gold" || page.kind === "parcel") && (
        <>
          <h2 className="font-bold">Mail</h2>
          <PostTabs on={page.kind} unread={unreadMail} go={(kind) => setPage({ kind })} />
        </>
      )}
      {page.kind === "parcel" && <ParcelForm {...props} />}
      {page.kind === "gold" && <ParcelForm {...props} goldOnly />}
      {(page.kind === "friends" || page.kind === "ignore") && (
        <Contacts kind={page.kind === "friends" ? "friend" : "ignore"} onWrite={(to) => setPage({ kind: "mail", to })} />
      )}
      {page.kind === "bath" && <BathRoom busy={props.busy} act={props.act} />}
      {page.kind === "chat" && <TavernTalk {...props} />}
      {page.kind === "housechat" && houseChats.data && !houseChats.isPlaceholderData && (
        <>
          {props.messages}
          <HouseChats houses={houses} hero={props.c.name} busy={props.busy} act={props.act} />
        </>
      )}
      {page.kind === "clan" && <ClanPage {...props} />}
      {page.kind === "clanchat" && (
        <>
          {props.messages}
          <ClanTalk hero={props.c.name} busy={props.busy} act={props.act} />
        </>
      )}
      {page.kind === "mail" && <Mail to={page.to} />}
      {page.kind === "forum" && <ForumSections open={(section) => setPage({ kind: "section", section })} />}
      {page.kind === "section" && (
        <ForumTopics section={page.section} open={(id) => setPage({ kind: "topic", id, section: page.section })} />
      )}
      {page.kind === "topic" && <ForumTopic id={page.id} onWrite={(to) => setPage({ kind: "mail", to })} />}
      {page.kind === "library" && <Library asked={asked} setAsked={setAsked} open={(book, to) => setPage({ kind: "book", book, ...to })} />}
      {page.kind === "book" && <Book book={page.book} at={page.at} find={page.find} />}
      {(page.kind === "library" || page.kind === "book" || page.kind === "mail" || page.kind === "gold" || page.kind === "parcel" || page.kind === "forum" || page.kind === "section" || page.kind === "topic") && <ScrollDown />}

      <Divider />
      <Menu>
        {page.kind === "section" && <Act home={false} onClick={() => setPage({ kind: "forum" })}>« Forum</Act>}
        {page.kind === "topic" && (
          <Act home={false} onClick={() => setPage({ kind: "section", section: page.section })}>
            « {FORUM_SECTIONS[page.section].name}
          </Act>
        )}
        {page.kind === "clanchat" && <Act home={false} onClick={() => setPage({ kind: "clan" })}>« Clan</Act>}
        {page.kind === "book" && <Act home={false} onClick={() => setPage({ kind: "library" })}>« Library</Act>}
        {page.kind !== "menu" && toMenu}
        {back}
      </Menu>
    </>
  );
}

export function when(at: string) {
  const d = new Date(at);
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { day: "numeric", month: "short" });
}

export function Field({
  value,
  onChange,
  placeholder,
  max,
  rows,
  id,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  max: number;
  rows?: number;
  id?: string;
}) {
  const cls = "w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-zinc-100 placeholder:text-zinc-600 focus:border-sky-500 focus:outline-none";
  return rows ? (
    <textarea id={id} className={cls} rows={rows} maxLength={max} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
  ) : (
    <input id={id} className={cls} maxLength={max} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
  );
}

function useSend() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string[]>([]);
  async function send<T>(url: string, body: unknown, ok?: (data: T) => void) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNote([]);
    try {
      const data = await postJson<T & { log?: string[] }>(url, body);
      // Each line on its own, so each is translated whole.
      if (data.log?.length) setNote(data.log);
      ok?.(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }
  const messages = (
    <>
      {note.map((line, i) => (
        <p key={i} className="text-amber-300">
          {line}
        </p>
      ))}
      {error && <p className="text-red-400">{error}</p>}
    </>
  );
  function clear() {
    setError(null);
    setNote([]);
  }
  return { busy, send, messages, clear };
}

// ---------- Mail ----------

type MailData = {
  inbox: {
    id: string;
    name: string;
    level: number;
    text: string;
    parcel: string | null;
    gold: number;
    waiting: boolean;
    taken: boolean;
    at: string;
    unread: boolean;
  }[];
  sent: { id: string; name: string; level: number; text: string; parcel: string | null; gold: number; waiting: boolean; taken: boolean; at: string }[];
};

/** The three doors of the post: letters, gold, parcels. */
function PostTabs({ on, unread, go }: { on: "mail" | "gold" | "parcel"; unread: number; go: (kind: "mail" | "gold" | "parcel") => void }) {
  return (
    <div className="grid grid-cols-3 gap-2" role="tablist">
      {(
        [
          ["mail", "✉", "Letters"],
          ["gold", "🪙", "Send gold"],
          ["parcel", "📦", "Send a parcel"],
        ] as const
      ).map(([kind, icon, label]) => (
        <button
          key={kind}
          type="button"
          role="tab"
          aria-selected={on === kind}
          onClick={() => go(kind)}
          className={`relative flex flex-col items-center gap-1 rounded-lg border px-1 py-2.5 text-center text-sm ${
            on === kind ? "border-sky-400 bg-sky-900/60 font-bold text-sky-50 shadow-[0_0_10px_rgba(56,189,248,0.25)]" : "border-zinc-700 bg-zinc-900/50 text-zinc-300 hover:border-sky-600"
          }`}
        >
          <span aria-hidden className="text-xl leading-none">
            {icon}
          </span>
          <span>{label}</span>
          {kind === "mail" && unread > 0 && <span className="absolute right-1.5 top-1.5 rounded-full bg-amber-500 px-1.5 text-xs font-bold text-zinc-950">{unread}</span>}
        </button>
      ))}
    </div>
  );
}

function Mail({ to: initialTo }: { to?: string }) {
  const queryClient = useQueryClient();
  const mail = useQuery({ queryKey: ["mail"], queryFn: () => getJson<MailData>("/api/mail") });
  // Opening the mail reads the letters: refresh the hero so the ✉ mark on top goes away at once.
  useEffect(() => {
    if (mail.dataUpdatedAt) queryClient.invalidateQueries({ queryKey: ["character"] });
  }, [mail.dataUpdatedAt, queryClient]);
  const [to, setTo] = useState(initialTo ?? "");
  const [text, setText] = useState("");
  const [tab, setTab] = useState<"inbox" | "sent">("inbox");
  const { busy, send, messages } = useSend();
  // Cleaning up: a hero picked by tapping their name, a letter waiting for the second tap on 🗑, "delete all?" asked.
  const [hero, setHero] = useState<string | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const [askAll, setAskAll] = useState(false);
  const clean = useSend();

  function submit() {
    send("/api/mail", { to, text }, () => {
      setText("");
      queryClient.invalidateQueries({ queryKey: ["mail"] });
      queryClient.invalidateQueries({ queryKey: ["character"] });
    });
  }

  function take(id: string) {
    send("/api/parcel", { id }, () => {
      queryClient.invalidateQueries({ queryKey: ["mail"] });
      queryClient.invalidateQueries({ queryKey: ["character"] });
    });
  }

  function write(name: string) {
    setTo(name);
    // The letter form is at the top: bring it into view and put the cursor in it.
    const box = document.getElementById("mail-text");
    box?.scrollIntoView({ behavior: "smooth", block: "center" });
    box?.focus({ preventScroll: true });
  }

  function pick(name: string | null) {
    setHero(name);
    setAskAll(false);
    setArmed(null);
    clean.clear();
    if (name) document.getElementById("mail-list")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function remove(body: { id: string } | { with: string }) {
    clean.send("/api/mail/delete", body, () => {
      setArmed(null);
      setAskAll(false);
      queryClient.invalidateQueries({ queryKey: ["mail"] });
      queryClient.invalidateQueries({ queryKey: ["character"] });
    });
  }

  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const all = tab === "inbox" ? mail.data?.inbox : mail.data?.sent;
  const list = hero ? all?.filter((m) => same(m.name, hero)) : all;
  // Letters with this hero on both tabs, so "delete all" says how many go.
  const withHero = hero ? [...(mail.data?.inbox ?? []), ...(mail.data?.sent ?? [])].filter((m) => same(m.name, hero)).length : 0;
  const fresh = mail.data?.inbox.filter((m) => m.unread).length ?? 0;
  return (
    <div className="flex flex-col gap-3">
      <Section icon="✉" title="Write a letter">
        <HeroNameField value={to} onChange={setTo} placeholder="To: hero's name" max={20} />
        <Field id="mail-text" value={text} onChange={setText} placeholder="Your letter" max={TALK_LIMITS.messageLength} rows={3} />
        <div className="flex items-center justify-between gap-2">
          <Smileys onPick={(e) => setText((t) => (t + e).slice(0, TALK_LIMITS.messageLength))} />
          <span className="text-xs text-zinc-600 tabular-nums">
            {text.length}/{TALK_LIMITS.messageLength}
          </span>
        </div>
        <Btn onClick={submit} disabled={busy || !to.trim() || !text.trim()} tone="go" className="w-full py-2.5">
          <span aria-hidden>📨</span> <span>Send</span>
        </Btn>
        {messages}
      </Section>

      <div className="grid grid-cols-2 gap-2" role="tablist">
        {(["inbox", "sent"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`rounded-lg border px-3 py-2 font-bold ${tab === k ? "border-sky-500 bg-sky-950/60 text-sky-100" : "border-zinc-700 text-zinc-400 hover:border-zinc-500"}`}
          >
            <span aria-hidden>{k === "inbox" ? "📥" : "📤"}</span> <span>{k === "inbox" ? "Inbox" : "Sent"}</span>
            {k === "inbox" && fresh > 0 && <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 text-xs text-zinc-950">{fresh}</span>}
          </button>
        ))}
      </div>
      <div id="mail-list" className="scroll-mt-4" />
      {hero ? (
        <div className="flex flex-col gap-2 rounded-lg border border-sky-700 bg-sky-950/40 p-3">
          <p>
            <span className="text-zinc-400">Letters with </span>
            <span className="font-bold text-sky-300" data-notr>
              {hero}
            </span>
            <span className="text-zinc-400">{`: ${withHero}`}</span>
          </p>
          {askAll ? (
            <div className="flex flex-col gap-2 rounded border border-red-800 bg-red-950/40 p-2">
              <p className="text-sm text-red-200">Delete all letters with this hero? They go only from your mail; the other hero keeps theirs.</p>
              <div className="grid grid-cols-2 gap-2">
                <Btn onClick={() => remove({ with: hero })} disabled={clean.busy} tone="danger">
                  <span aria-hidden>🗑</span> <span>Yes, delete</span>
                </Btn>
                <Btn onClick={() => setAskAll(false)} disabled={clean.busy}>
                  No
                </Btn>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <Btn onClick={() => write(hero)} className="text-sm">
                <span aria-hidden>✉</span> <span>Write</span>
              </Btn>
              <Btn onClick={() => setAskAll(true)} disabled={withHero === 0} tone="danger" className="text-sm">
                <span aria-hidden>🗑</span> <span>Delete all</span>
              </Btn>
              <Btn onClick={() => pick(null)} className="text-sm">
                <span aria-hidden>✕</span> <span>All letters</span>
              </Btn>
            </div>
          )}
          {clean.messages}
        </div>
      ) : (
        <>
          {!!all?.length && <p className="text-center text-xs text-zinc-500">Tap a hero&apos;s name to see all your letters with them and clean them up. 🗑 deletes one letter.</p>}
          {clean.messages}
        </>
      )}
      {mail.isLoading && <p className="text-zinc-500">Loading…</p>}
      {mail.error && <p className="text-red-400">{mail.error.message}</p>}
      {list?.length === 0 && <p className="py-4 text-center text-zinc-500">{hero ? "No letters with this hero here." : "No letters yet."}</p>}
      {list?.map((m) => {
        const unread = "unread" in m && m.unread === true;
        return (
          <article
            key={m.id}
            className={`flex flex-col gap-1.5 rounded-lg border p-3 ${unread ? "border-amber-600/70 bg-amber-950/20" : "border-zinc-800 bg-zinc-900/40"}`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate">
                <span className="text-zinc-500">{tab === "inbox" ? "From" : "To"} </span>
                <button
                  type="button"
                  onClick={() => pick(hero ? null : m.name)}
                  aria-label={hero ? "All letters" : `Letters with ${m.name}`}
                  className="font-bold text-sky-300 underline decoration-sky-700 decoration-dotted underline-offset-4 hover:text-sky-200"
                  data-notr
                >
                  {m.name}
                </button>{" "}
                <span className="text-zinc-500">[{m.level}]</span>
                {unread && <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 text-xs font-bold text-zinc-950">new</span>}
              </p>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="text-xs text-zinc-500">{when(m.at)}</span>
                {!(tab === "inbox" && m.waiting) &&
                  (armed === m.id ? (
                    <button
                      type="button"
                      onClick={() => remove({ id: m.id })}
                      disabled={clean.busy}
                      className="rounded border border-red-600 bg-red-900/60 px-2 py-0.5 text-xs font-bold text-red-100"
                    >
                      Delete?
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setArmed(m.id)}
                      aria-label="Delete the letter"
                      title="Delete the letter"
                      className="rounded px-1.5 py-0.5 text-zinc-500 hover:bg-zinc-800 hover:text-red-300"
                    >
                      🗑
                    </button>
                  ))}
              </span>
            </div>
            {m.text && <p className="whitespace-pre-wrap break-words text-zinc-200">{m.text}</p>}
            {"parcel" in m && typeof m.parcel === "string" && (
              <div className="flex flex-col gap-1.5 rounded border border-emerald-800/80 bg-emerald-950/30 p-2">
                <p className="text-emerald-300">
                  <span aria-hidden>📦</span> <span>{`Parcel: ${m.parcel}`}</span>
                </p>
                {tab === "inbox" && m.gold > 0 && (
                  <p className="text-sm text-amber-300">
                    <span aria-hidden>🏦</span> <span>{`${m.gold} gold went to your bank.`}</span>
                  </p>
                )}
                {tab === "sent" && m.gold > 0 && (
                  <p className="text-sm text-amber-300">
                    <span aria-hidden>🏦</span> <span>{`${m.gold} gold went to their bank.`}</span>
                  </p>
                )}
                {tab === "sent" && m.waiting && <p className="text-xs text-zinc-400">⏳ Not taken yet</p>}
                {tab === "sent" && m.taken && <p className="text-xs text-emerald-400">✓ Taken</p>}
                {tab === "inbox" && m.waiting && (
                  <Btn onClick={() => take(m.id)} disabled={busy} tone="go" className="w-full">
                    <span aria-hidden>🎒</span> <span>Take into the bag</span>
                  </Btn>
                )}
                {tab === "inbox" && m.taken && <p className="text-xs text-zinc-500">✓ In your bag</p>}
              </div>
            )}
            {tab === "inbox" && (
              <button
                type="button"
                onClick={() => write(m.name)}
                className="self-start rounded border border-sky-800 px-3 py-1 text-sm text-sky-300 hover:border-sky-500 active:bg-sky-900"
              >
                <span aria-hidden>↩</span> <span>Reply</span>
              </button>
            )}
          </article>
        );
      })}
      <MailStatus />
    </div>
  );
}

// ---------- Forum ----------

type SectionsData = { sections: { key: ForumSection; name: string; description: string; topics: number; open: boolean; lastPostAt: string | null }[] };
type TopicsData = { topics: { id: string; title: string; name: string; posts: number; lastPostAt: string }[] };
type TopicData = {
  topic: { id: string; section: ForumSection; title: string; posts: { id: string; name: string; level: number; text: string; at: string }[] };
};

/** Each section's picture and colour, so it is found at a glance. */
const SECTION_LOOK: Record<ForumSection, { icon: string; tint: string; ring: string }> = {
  news: { icon: "scroll-unfurled", tint: "text-amber-300", ring: "bg-amber-900/40" },
  general: { icon: "beer-stein", tint: "text-orange-300", ring: "bg-orange-900/40" },
  help: { icon: "chat-bubble", tint: "text-sky-300", ring: "bg-sky-900/40" },
  trade: { icon: "scales", tint: "text-emerald-300", ring: "bg-emerald-900/40" },
  ideas: { icon: "sparkles", tint: "text-violet-300", ring: "bg-violet-900/40" },
};

/** A round mark with the first letter of a name, its colour fixed by the name. */
function Avatar({ name }: { name: string }) {
  const tones = ["bg-sky-800 text-sky-100", "bg-emerald-800 text-emerald-100", "bg-amber-800 text-amber-100", "bg-violet-800 text-violet-100", "bg-rose-800 text-rose-100", "bg-teal-800 text-teal-100", "bg-indigo-800 text-indigo-100"];
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span aria-hidden className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${tones[h % tones.length]}`}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** A clear button for the forum: "Reply", "New topic", "Post". */
function ForumBtn({ onClick, disabled, children, tone = "sky", small = false }: { onClick: () => void; disabled?: boolean; children: ReactNode; tone?: "sky" | "plain"; small?: boolean }) {
  const colors = tone === "sky" ? "border-sky-500/80 bg-sky-900/60 text-sky-100 hover:border-sky-300" : "border-zinc-700 bg-zinc-900/60 text-zinc-300 hover:border-zinc-500";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${small ? "h-8 rounded-md px-2.5 text-xs" : "min-h-10 rounded-lg px-4 text-sm"} inline-flex items-center justify-center gap-1.5 border font-semibold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${colors}`}
    >
      {children}
    </button>
  );
}

/** A text box with a letter counter under it; Ctrl/⌘+Enter sends. */
function Composer({
  value,
  onChange,
  placeholder,
  rows,
  onSend,
  areaRef,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  rows: number;
  onSend: () => void;
  areaRef?: React.Ref<HTMLTextAreaElement>;
}) {
  const max = TALK_LIMITS.postLength;
  return (
    <div className="flex flex-col gap-1">
      <textarea
        ref={areaRef}
        rows={rows}
        maxLength={max}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            onSend();
          }
        }}
        className="w-full resize-y rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-zinc-100 placeholder:text-zinc-600 focus:border-sky-500 focus:outline-none"
      />
      <p className={`self-end text-xs ${value.length > max * 0.9 ? "text-amber-400" : "text-zinc-600"}`}>
        {value.length}/{max}
      </p>
    </div>
  );
}

function ForumSections({ open }: { open: (s: ForumSection) => void }) {
  const q = useQuery({ queryKey: ["forum"], queryFn: () => getJson<SectionsData>("/api/forum") });
  useForumSeen(q.dataUpdatedAt);
  return (
    <div className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <span aria-hidden>💬</span>
        <span>Forum</span>
      </h2>
      <p className="text-sm text-zinc-500">Talk with other heroes, ask for help and share ideas. Pick a section.</p>
      {q.isLoading && <p className="text-zinc-500">Loading…</p>}
      {q.error && <p className="text-red-400">{q.error.message}</p>}
      <div className="flex flex-col gap-2">
        {q.data?.sections.map((s) => {
          const look = SECTION_LOOK[s.key];
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => open(s.key)}
              className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/40 p-3 text-left transition hover:border-zinc-600 active:scale-[0.99]"
            >
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${look.ring}`}>
                <Icon name={look.icon} size="1.5em" className={look.tint} />
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block font-semibold ${look.tint}`}>{s.name}</span>
                <span className="block text-xs text-zinc-500">{s.description}</span>
                {s.lastPostAt && <span className="block text-[11px] text-zinc-600">{`Last post ${when(s.lastPostAt)}`}</span>}
              </span>
              <span className="shrink-0 rounded-full bg-zinc-800 px-2 py-0.5 text-xs font-bold text-zinc-300">{`${s.topics} topics`}</span>
              <span aria-hidden className="shrink-0 text-zinc-600">
                ›
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ForumTopics({ section, open }: { section: ForumSection; open: (id: string) => void }) {
  const q = useQuery({
    queryKey: ["forum", section],
    queryFn: () => getJson<TopicsData>(`/api/forum?section=${section}`),
  });
  useForumSeen(q.dataUpdatedAt);
  const [writing, setWriting] = useState(false);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const { busy, send, messages } = useSend();
  const canWrite = PLAYER_SECTIONS.includes(section);
  const look = SECTION_LOOK[section];
  const post = () => {
    if (busy || !title.trim() || !text.trim()) return;
    send<{ topicId: string }>("/api/forum", { section, title, text }, (d) => open(d.topicId));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${look.ring}`}>
          <Icon name={look.icon} size="1.5em" className={look.tint} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold leading-tight">{FORUM_SECTIONS[section].name}</h2>
          <p className="text-xs text-zinc-500">{FORUM_SECTIONS[section].description}</p>
        </div>
      </div>
      {canWrite && !writing && (
        <ForumBtn onClick={() => setWriting(true)}>
          <span aria-hidden>＋</span> <span>New topic</span>
        </ForumBtn>
      )}
      {writing && (
        <div className="flex flex-col gap-2 rounded-xl border border-sky-800/70 bg-sky-950/20 p-3">
          <p className="font-semibold">New topic</p>
          <input
            maxLength={TALK_LIMITS.titleLength}
            value={title}
            placeholder="Title: what is it about?"
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-zinc-100 placeholder:text-zinc-600 focus:border-sky-500 focus:outline-none"
          />
          <Composer value={text} onChange={setText} placeholder="Your message" rows={5} onSend={post} />
          <div className="flex gap-2">
            <ForumBtn onClick={post} disabled={busy || !title.trim() || !text.trim()}>
              Post the topic
            </ForumBtn>
            <ForumBtn tone="plain" onClick={() => setWriting(false)}>
              Cancel
            </ForumBtn>
          </div>
          {messages}
        </div>
      )}
      {!canWrite && <p className="text-xs text-zinc-500">Only the Town Crier posts here. Questions go to Help &amp; Questions.</p>}
      {q.isLoading && <p className="text-zinc-500">Loading…</p>}
      {q.error && <p className="text-red-400">{q.error.message}</p>}
      {q.data?.topics.length === 0 && (
        <p className="rounded-xl border border-dashed border-zinc-800 p-4 text-center text-zinc-500">No topics yet. Be the first!</p>
      )}
      {!!q.data?.topics.length && (
        <div className="divide-y divide-zinc-800/80 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/30">
          {q.data.topics.map((t) => {
            const replies = Math.max(0, t.posts - 1);
            return (
              <button key={t.id} type="button" onClick={() => open(t.id)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-zinc-800/40">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 font-semibold leading-snug text-zinc-100">{t.title}</p>
                  <p className="truncate text-xs text-zinc-500">
                    <span className="text-zinc-400">{t.name}</span> · <span>{when(t.lastPostAt)}</span>
                  </p>
                </div>
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-zinc-800 px-2 py-0.5 text-xs font-bold text-zinc-300" title="Replies">
                  <span aria-hidden>💬</span>
                  {replies}
                </span>
                <span aria-hidden className="shrink-0 text-zinc-600">
                  ›
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Opening the forum clears the red forum mark: ask for the character again once the forum answers. */
function useForumSeen(updatedAt: number) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!updatedAt) return;
    markForumSeen();
    queryClient.invalidateQueries({ queryKey: ["character"] });
  }, [updatedAt, queryClient]);
}

function ForumTopic({ id, onWrite }: { id: string; onWrite: (name: string) => void }) {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ["forum", "topic", id], queryFn: () => getJson<TopicData>(`/api/forum?topic=${id}`) });
  useForumSeen(q.dataUpdatedAt);
  const [text, setText] = useState("");
  const { busy, send, messages } = useSend();
  const box = useRef<HTMLTextAreaElement>(null);
  const composer = useRef<HTMLDivElement>(null);
  /** The last post before we replied: when a newer one shows up, it is ours, and we scroll to it. */
  const postedAfter = useRef<string | null>(null);

  /** Scroll to the reply box and put the cursor in it; with a name, start the reply with it. */
  function replyTo(name?: string) {
    if (name) setText((t) => (t.startsWith(`${name}, `) ? t : `${name}, ${t}`));
    composer.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => box.current?.focus({ preventScroll: true }), 350);
  }
  function post() {
    if (busy || !text.trim()) return;
    send("/api/forum", { topicId: id, text }, () => {
      setText("");
      postedAfter.current = q.data?.topic.posts.at(-1)?.id ?? "";
      queryClient.invalidateQueries({ queryKey: ["forum"] });
    });
  }
  const posts = q.data?.topic.posts ?? [];
  const author = posts[0]?.name;
  const canReply = q.data && q.data.topic.section !== "news";

  // After our reply comes back, show it: scroll to the last post.
  const lastId = posts.at(-1)?.id;
  useEffect(() => {
    if (postedAfter.current === null || !lastId || lastId === postedAfter.current) return;
    postedAfter.current = null;
    document.getElementById(`post-${lastId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [lastId]);

  return (
    <div className="flex flex-col gap-3">
      {q.isLoading && <p className="text-zinc-500">Loading…</p>}
      {q.error && <p className="text-red-400">{q.error.message}</p>}
      {q.data && (
        <>
          <div className="flex flex-col gap-2">
            <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${SECTION_LOOK[q.data.topic.section].ring} ${SECTION_LOOK[q.data.topic.section].tint}`}>
              <Icon name={SECTION_LOOK[q.data.topic.section].icon} size="1.1em" />
              <span>{FORUM_SECTIONS[q.data.topic.section].name}</span>
            </span>
            <h2 className="text-lg font-bold leading-snug">{q.data.topic.title}</h2>
            <p className="text-xs text-zinc-500">{`${posts.length} messages`}</p>
            {canReply && posts.length > 2 && (
              <ForumBtn onClick={() => replyTo()}>
                <span aria-hidden>↩</span> <span>Reply</span>
              </ForumBtn>
            )}
          </div>

          <div className="flex flex-col gap-2">
            {posts.map((p, n) => (
              <article id={`post-${p.id}`} key={p.id} className={`rounded-xl border p-3 ${n === 0 ? "border-sky-800/70 bg-sky-950/20" : "border-zinc-800 bg-zinc-900/40"}`}>
                <header className="flex items-center gap-2.5">
                  <Avatar name={p.name} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-1.5 leading-tight">
                      <button type="button" className="font-semibold text-sky-300 hover:underline" onClick={() => onWrite(p.name)} title="Write a letter">
                        {p.name}
                      </button>
                      <span className="text-xs text-zinc-500">[{p.level}]</span>
                      {p.name === author && <span className="rounded-full bg-sky-900/60 px-1.5 text-[10px] font-semibold text-sky-200">author</span>}
                    </p>
                    <p className="text-[11px] text-zinc-600">{when(p.at)}</p>
                  </div>
                </header>
                <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed text-zinc-200">{p.text}</p>
                <div className="mt-2 flex gap-2">
                  {canReply && (
                    <ForumBtn small onClick={() => replyTo(p.name)}>
                      <span aria-hidden>↩</span> <span>Reply</span>
                    </ForumBtn>
                  )}
                  <ForumBtn small tone="plain" onClick={() => onWrite(p.name)}>
                    <span aria-hidden>✉</span> <span>Letter</span>
                  </ForumBtn>
                </div>
              </article>
            ))}
          </div>

          {canReply && (
            <div ref={composer} className="flex flex-col gap-2 rounded-xl border border-sky-800/70 bg-sky-950/20 p-3">
              <p className="font-semibold">Your reply</p>
              <Composer value={text} onChange={setText} placeholder="Write your reply…" rows={4} onSend={post} areaRef={box} />
              <ForumBtn onClick={post} disabled={busy || !text.trim()}>
                <span aria-hidden>↩</span> <span>Reply</span>
              </ForumBtn>
              {messages}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ---------- Library ----------

const BOOKS = {
  basics: "First steps",
  combat: "Fighting",
  monsters: "Monsters of the wilds",
  animals: "City animals",
  gathering: "Gold and ore",
  ores: "Ores",
  smithing: "Smithing and gear",
  items: "All things",
  ...MORE_BOOKS,
} as const;
type BookKey = keyof typeof BOOKS;

/** Each book's picture, colour and what is inside, so the right one is found at a glance. */
const BOOK_LOOK: Record<BookKey, { icon: string; tint: string; about: string }> = {
  basics: { icon: "compass", tint: "text-sky-300", about: "Maps, stamina, health and the first steps." },
  combat: { icon: "sword-clash", tint: "text-red-300", about: "How blows, misses, criticals and running away work." },
  monsters: { icon: "daemon-skull", tint: "text-rose-300", about: "Every wild monster by distance, with its drops." },
  animals: { icon: "rat", tint: "text-amber-300", about: "Street animals of the capital." },
  gathering: { icon: "mining", tint: "text-yellow-300", about: "Mines, digging and gathering skills." },
  ores: { icon: "ore", tint: "text-stone-300", about: "Every ore: attack or defense, power 1 to 10." },
  smithing: { icon: "anvil", tint: "text-red-300", about: "Forging gear, its power, level and names." },
  items: { icon: "backpack", tint: "text-amber-500", about: "Everything in the game: filters, search, details." },
  stats: { icon: "person", tint: "text-emerald-300", about: "Strength, agility, life, mana and the rest." },
  experience: { icon: "laurel-crown", tint: "text-yellow-300", about: "Levels and how much experience each takes." },
  classes: { icon: "teacher", tint: "text-violet-300", about: "Classes, masteries and their trainers." },
  spells: { icon: "spell-book", tint: "text-indigo-300", about: "Spells, strikes, auras and their costs." },
  runes: { icon: "rune-stone", tint: "text-violet-300", about: "Runes, signed words and gear sets." },
  shops: { icon: "village", tint: "text-amber-300", about: "Every shop and workshop in town." },
  places: { icon: "world", tint: "text-sky-300", about: "Cities, mines, glades, the arena and castles." },
  scrolls: { icon: "scroll-unfurled", tint: "text-amber-200", about: "Scrolls, auras and tournaments." },
  credits: { icon: "hearts", tint: "text-pink-300", about: "Who drew the pictures, and thanks." },
};

/** All the books for the search to read; the things have a search of their own. */
const allBooks = () =>
  (Object.keys(BOOKS) as BookKey[])
    .filter((b) => b !== "items" && b !== "credits")
    .map((b) => (
      <div key={b} data-book={b}>
        <Book book={b} textOnly />
      </div>
    ));

function Library({ asked, setAsked, open }: { asked: string; setAsked: (q: string) => void; open: (b: BookKey, to?: { at?: number; find?: string }) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">
        <Icon name={UI_ICON.library} className="mr-1.5 text-amber-300" />
        Library
      </h2>
      <p className="text-zinc-400">Dusty shelves with everything a hero should know.</p>
      <LibrarySearch query={asked} setQuery={setAsked} books={allBooks} open={(b, at) => open(b as BookKey, { at })} openThing={(find) => open("items", { find })}>
        <div className="flex flex-col gap-1">
          {(Object.keys(BOOKS) as BookKey[]).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => open(b)}
              className="flex items-start gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-zinc-900"
            >
              <Icon name={BOOK_LOOK[b].icon} size="1.6em" className={`mt-0.5 ${BOOK_LOOK[b].tint}`} />
              <span>
                <span className="text-sky-400">{BOOKS[b]}</span>
                <br />
                <span className="text-xs text-zinc-500">{BOOK_LOOK[b].about}</span>
              </span>
            </button>
          ))}
        </div>
      </LibrarySearch>
    </div>
  );
}

function MonsterRow({ k }: { k: MonsterKey }) {
  const m = MONSTERS[k];
  return (
    <div>
      <p>
        <Icon name={monsterIcon(k)} className="mr-1 text-rose-300" />
        {m.name} <span className="text-rose-400">[{m.hp}]</span> <span className="text-zinc-500">level {m.level}</span>
      </p>
      <p className="text-xs text-zinc-500">
        <span>{m.description}</span>{" "}
        <span>
          {m.xp > 0
            ? `Attack ${m.strength}–${m.attack}, defense ${m.agility}–${m.defense}, ${m.xp} experience.`
            : `Attack ${m.strength}–${m.attack}, defense ${m.agility}–${m.defense}.`}
        </span>
        {"drops" in m && m.drops && m.drops.length > 0 && (
          <>
            {" "}
            <span>Drops:</span>{" "}
            {m.drops.map((d, i) => (
              <span key={d.item}>
                {i > 0 && ", "}
                <span>{ITEMS[d.item].name}</span> {d.chance}%
              </span>
            ))}
          </>
        )}
      </p>
    </div>
  );
}

/** `at` is the passage the search found: the book opens there. `textOnly` leaves out the lists of things. */
function Book({ book, at, find, textOnly }: { book: BookKey; at?: number; find?: string; textOnly?: boolean }) {
  const cityAnimals = CITY_MONSTERS;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (at === undefined) return;
    // After the Translator: the translated text has another height.
    const t = setTimeout(() => {
      const el = box.current?.querySelectorAll(PASSAGES)[at];
      el?.scrollIntoView({ block: "center" });
      el?.animate([{ backgroundColor: "rgb(251 191 36 / 0.3)" }, { backgroundColor: "transparent" }], 2500);
    }, 50);
    return () => clearTimeout(t);
  }, [at]);
  return (
    <div ref={box} className="flex flex-col gap-2">
      <h2 className="font-bold">
        <Icon name={BOOK_LOOK[book].icon} className={`mr-1.5 ${BOOK_LOOK[book].tint}`} />
        {BOOKS[book]}
      </h2>
      {book in MORE_BOOKS && <MoreBook book={book as MoreBookKey} />}
      {book === "basics" && (
        <>
          <P>There are two maps. The capital has its own small map of streets and buildings; each step there costs 1 stamina too.</P>
          <P>
            Leave through the City Gate and you are on the world map, 600 × 600 tiles, where the whole capital is one
            tile at [0, 0]. The lands up to {OPEN_RADIUS} steps from the capital are open, with ten cities to visit.
          </P>
          <P>
            Each step costs 1 stamina, in the city and on the world map, and so does each dig in a mine and each cast when fishing. When stamina runs low, 1 point comes back every {STAMINA_REGEN_SECONDS} s, but only up to {STAMINA_REST_CAP}; food, drinks, elixirs, the inn, your own bed or the bench for newcomers restore more. Health comes back by itself only for a Wildborn (1 point every {COMBAT.hpRegenSeconds / CLASS_RULES.fastHealing} s), mana only
            for a Gravecaller (1 point every {SPELL_RULES.manaRegenSeconds / SPELL_RULES.fastMana} s), not for their masteries; everyone else heals with drinks, elixirs, spells, the Regeneration scroll and the inn. A room at the inn ({INN_PRICE}{" "}
            gold) restores everything at once.
          </P>
          <P>Experience comes from monsters of the wilds and from growing your gathering skills. Each level gives 5 stat points.</P>
          <P>More in the books on experience, classes, spells, runes, shops and places below.</P>
        </>
      )}
      {book === "combat" && (
        <>
          <P>
            Each round you strike, then the enemy strikes back. Your attack is rolled between strength and attack;
            the defense between agility and defense. A blow can miss: {COMBAT.missBase}% + √(foe&apos;s agility) − √(your agility), at most {COMBAT.missMax}%. It can be critical:{" "}
            {COMBAT.critBase}% + √(your strength) − √(foe&apos;s strength), at most {COMBAT.critMax}% (×{COMBAT.critMultiplier}).
          </P>
          <P>
            Before that, your own blow can go wide: the more your strength outweighs your agility, the more often. Your hit chance goes by agility&apos;s
            share of strength + agility: {COMBAT.hitFloor}% with no agility, {COMBAT.hitMid}% at {COMBAT.hitMidShare}% agility, {COMBAT.hitMax}% from {COMBAT.hitMaxShare}% (equal strength and agility). Class bonuses count: strength and agility are taken with gear and class.
          </P>
          <P>Each point of Accuracy from things you wear adds {SPECIAL.accuracyHit}% to your hit chance, up to {COMBAT.hitMax}% in all.</P>
          <P>One blow never takes more than 60% of your full health. A bow with arrows adds +10% chance of a critical hit. A tamed pet fights beside you, even against the Horned Champion.</P>
          <P>
            In a fight the menu goes top to bottom: Attack, the spell box (choose a spell or strike, then Cast), Tame, Run away. See «Spells and
            strikes» for vampiric strikes, Last Stand and Mirror.
          </P>
          <P>Running away works about half the time; agility helps.</P>
          <P>
            If you fall, you wake up in the Town Square with a quarter of your health and lose the experience of the
            current level (the level itself stays).
          </P>
          <P>Monsters never attack on the capital&apos;s tile, at the mines or at other cities.</P>
          <P>
            Hunting is a skill: the more of it, the more often a monster jumps at you on a step outside town. The chance is {HUNTING.factor} × √Hunting %
            ({encounterChance(HUNTING.startSkill)}% at the start, {encounterChance(100)}% at 100, {encounterChance(HUNTING.maxSkill)}% at the top, {HUNTING.maxSkill}). After each win over a wild monster the skill grows with
            chance 100 / skill, and each new point gives skill × {GATHERING.xpPerSkillPoint} experience, like every other skill. Stepping back onto the
            tile you just left meets monsters {100 - COMBAT.backtrackChance}% less often. Your Hunting is on the hero page.
          </P>
        </>
      )}
      {book === "monsters" &&
        WILD_ZONES.map((z, i) => (
          <div key={i} className="flex flex-col gap-2">
            <H>Up to {z.upTo} steps from the capital</H>
            {z.monsters.map((k) => (
              <MonsterRow key={k} k={k} />
            ))}
          </div>
        ))}
      {book === "monsters" && (
        <div className="flex flex-col gap-2">
          <H>Rare companions</H>
          <p className="text-xs text-zinc-500">
            <span>{`Far from the capital, now and then (${COMPANION.appearChance}% of meetings) one of these comes instead. Taming them is ${COMPANION.tameDivider} times harder, but a tamed companion stays ${COMPANION.hours} hours and hits harder than a pet.`}</span>
          </p>
          {(Object.keys(COMPANION.from) as MonsterKey[]).map((k) => (
            <div key={k} className="flex flex-col">
              <MonsterRow k={k} />
              <span className="text-xs text-zinc-500">{`from ${COMPANION.from[k]} steps`}</span>
            </div>
          ))}
        </div>
      )}
      {book === "animals" && (
        <>
          <P>
            Animals stand in the streets of the capital. You strike first. They give no experience, only a little
            gold and things. A killed animal is gone for everyone and comes back in {Math.round(COMBAT.cityRespawnSeconds / 60)} minutes. Now and then one
            drops an artifact, a gem or a rune of its level: √Ripper % a kill and {LOOT.cityBonusPercent}% more than in the wilds (Ripper 100 gives {cityLootChance(100)}%), never gear.
          </P>
          {cityAnimals.map((k) => (
            <MonsterRow key={k} k={k} />
          ))}
        </>
      )}
      {book === "gathering" && (
        <>
          {PLACES.filter((p) => p.mine).map((p) => {
            const m = MINES[p.mine!];
            return (
              <div key={p.name}>
                <p>
                  {p.name} <span className="text-zinc-500">[{Math.abs(p.y)}{p.y >= 0 ? "N" : "S"} / {Math.abs(p.x)}{p.x >= 0 ? "E" : "W"}]</span>
                </p>
                <p className="text-xs text-zinc-500">
                  {p.description} Skill: {SKILLS[m.skill].name}. Stock {m.stock}, refills every {m.refillHours} h.
                </p>
              </div>
            );
          })}
          <P>
            Go down into a mine and dig. Each dig needs a {GATHERING.cooldownSeconds} s rest (from skill 100 a little less: {GATHERING.cooldownSeconds} − √skill) and 1 stamina, like a step. Ore and gem mines of a kind are all the same.
          </P>
          <P>
            {SKILLS.prospecting.name}: a nugget of 0 to as much gold as your skill (twice and three times that in the far gold mines), so a skilled prospector digs far more.{" "}
            {SKILLS.mining.name} and {SKILLS.delving.name}: success chance is your skill in % up to {GATHERING.mineChanceCap}%, then{" "}
            {GATHERING.mineChanceCap}% until skill {GATHERING.sureFromSkill - 1}, and every dig succeeds from skill {GATHERING.sureFromSkill}. Every ore
            mine, the Pit too, gives any ore on any day. Gem mines give only tiny stones, shards, crystal, rune stones and coal: bigger stones
            are made at the jeweller, five of one size into one of the next.
          </P>
          <P>
            Skills start at {GATHERING.startSkill} and go up to {GATHERING.maxSkill}. After a good dig the skill grows
            with chance 100 / skill (10% at 10, 1% at 100). Each new point gives skill × {GATHERING.xpPerSkillPoint}{" "}
            experience.
          </P>
        </>
      )}
      {book === "ores" && (
        <>
          <P>Attack metals go into blades, defense metals into armor. Every ore mine gives any of these ores, each as likely as the next, on any day; Mining only makes a good dig more likely.</P>
          {!textOnly && <ThingCatalog only="ore" />}
        </>
      )}
      {book === "smithing" && (
        <>
          <P>
            At the Weaponsmith&apos;s Forge in the capital you melt ore into gear. Weapons take attack metals; armor and
            shields take defense metals. The power of the piece is the sum of the metals&apos; power.
          </P>
          <P>
            Success chance = Smithing / number of ore pieces, from {SMITHING.chanceMin}% to {SMITHING.chanceMax}%. On a
            failure the ore is lost. Up to {SMITHING.maxMetals} pieces at once.
          </P>
          <P>
            After a success Smithing may grow: chance = {SMITHING.skillUpPerPiece} × pieces / skill (at most 100%). Each new point gives skill ×{" "}
            {SMITHING.xpPerSkillPoint} experience.
          </P>
          <P>
            Item level = power / {SMITHING.powerPerLevel} (rounded up); you can wear it from that level. Every piece
            carries the smith&apos;s name.
          </P>
          <P>
            Gear never wears out: no repairs needed. You can give any piece your own name and temper it with nut oil. An upgrade takes any ore of the same kind and adds the power it would give a new piece, up to 5 times; the level follows the whole power: 40 ore of 10 make a sword +400 of level 40, the same again five times makes it +2400, level 240. The first upgrade has the forging chance, each next 35% lower, never under 10%.
          </P>
          <P>
            Strongest materials: Adamant Ingot (power 30, from one of each of the 20 ores, Smithing {SMITHING.adamantSkill}+) and Champion&apos;s Hide
            (leather 125, from the Horned Champion). Gear sets: see «Runes, signatures and sets».
          </P>
          {GEAR_KINDS.map((k) => (
            <p key={k} className="text-xs text-zinc-500">
              <span>{GEAR[k].label}</span>:{" "}
              {GEAR[k].names.map((n, i) => (
                <span key={n.name}>
                  {i > 0 && ", "}
                  <span>{n.name}</span> {n.from}+
                </span>
              ))}
            </p>
          ))}
        </>
      )}
      {book === "items" && <ThingCatalog find={find} />}
    </div>
  );
}

// ---------- Friends, ignore list and mail status ----------

type ContactsData = {
  mailMode: "all" | "friends" | "none";
  friends: { name: string; level: number; online: boolean }[];
  ignored: { name: string; level: number; online: boolean }[];
};

function Contacts({ kind, onWrite }: { kind: "friend" | "ignore"; onWrite: (name: string) => void }) {
  const queryClient = useQueryClient();
  const data = useQuery({ queryKey: ["contacts"], queryFn: () => getJson<ContactsData>("/api/contacts") });
  const [name, setName] = useState("");
  const { busy, send, messages } = useSend();
  const friends = kind === "friend";
  const list = [...((friends ? data.data?.friends : data.data?.ignored) ?? [])].sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
  const online = list.filter((h) => h.online).length;
  const done = () => queryClient.invalidateQueries({ queryKey: ["contacts"] });
  const add = () => {
    if (busy || !name.trim()) return;
    send("/api/contacts", { action: "add", kind, name: name.trim() }, () => {
      setName("");
      done();
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-xl ${friends ? "bg-emerald-900/40" : "bg-rose-900/40"}`} aria-hidden>
          {friends ? "🤝" : "🚫"}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold leading-tight">{friends ? "Friends" : "Ignore list"}</h2>
          <p className="text-xs text-zinc-500">
            {friends ? "See who is online. If your mail is set to friends only, only they can write to you." : "Heroes here cannot send you letters or parcels."}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-zinc-800 bg-zinc-900/40 p-3">
        <p className="text-sm font-semibold">{friends ? "Add a friend" : "Add to the ignore list"}</p>
        <div className="flex gap-2">
          <HeroNameField value={name} onChange={setName} max={20} className="min-w-0 flex-1" onEnter={add} />
          <button
            type="button"
            onClick={add}
            disabled={busy || !name.trim()}
            className={`h-10 shrink-0 rounded-lg border px-4 text-sm font-semibold transition active:scale-95 disabled:opacity-40 ${
              friends ? "border-emerald-600/80 bg-emerald-900/50 text-emerald-100" : "border-rose-600/80 bg-rose-900/50 text-rose-100"
            }`}
          >
            ＋ Add
          </button>
        </div>
        {messages}
      </div>

      {data.isPending && <p className="text-zinc-500">Loading…</p>}
      {data.isSuccess && list.length === 0 && (
        <p className="rounded-xl border border-dashed border-zinc-800 p-4 text-center text-zinc-500">
          {friends ? "No friends yet. Add someone by name above." : "Nobody here. That is good."}
        </p>
      )}
      {list.length > 0 && (
        <>
          {friends && <p className="text-xs text-zinc-500">{`Online: ${online} of ${list.length}`}</p>}
          <div className="divide-y divide-zinc-800/80 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/30">
            {list.map((h) => (
              <div key={h.name} className="flex items-center gap-3 px-3 py-2.5">
                <span className="relative">
                  <Avatar name={h.name} />
                  <span className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-zinc-950 ${h.online ? "bg-emerald-400" : "bg-zinc-600"}`} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold leading-tight">
                    <span data-notr>{h.name}</span> <span className="text-xs font-normal text-zinc-500">[{h.level}]</span>
                  </p>
                  <p className={`text-xs ${h.online ? "text-emerald-400" : "text-zinc-600"}`}>{h.online ? "online" : "offline"}</p>
                </div>
                {friends && (
                  <button
                    type="button"
                    onClick={() => onWrite(h.name)}
                    className="h-8 shrink-0 rounded-md border border-sky-600/70 bg-sky-950/60 px-2.5 text-xs font-semibold text-sky-200 active:scale-95"
                  >
                    ✉ Write
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Remove ${h.name}`}
                  title="Remove"
                  onClick={() => send("/api/contacts", { action: "remove", name: h.name }, done)}
                  disabled={busy}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-zinc-700 text-zinc-400 hover:border-rose-500 hover:text-rose-300 disabled:opacity-40"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function MailStatus() {
  const queryClient = useQueryClient();
  const data = useQuery({ queryKey: ["contacts"], queryFn: () => getJson<ContactsData>("/api/contacts") });
  const { busy, send, messages } = useSend();
  const modes: [ContactsData["mailMode"], string, string][] = [
    ["all", "🌍", "Open to everyone"],
    ["friends", "🤝", "Friends only"],
    ["none", "🔒", "Closed"],
  ];
  return (
    <Section icon="⚙" title="Your mail status:">
      <div className="grid grid-cols-3 gap-1.5" role="radiogroup">
        {modes.map(([mode, icon, label]) => {
          const on = data.data?.mailMode === mode;
          return (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={busy || !data.data}
              onClick={() => !on && send("/api/contacts", { action: "mailMode", mode }, () => queryClient.invalidateQueries({ queryKey: ["contacts"] }))}
              className={`flex flex-col items-center gap-0.5 rounded-lg border px-1 py-2 text-center text-xs ${
                on ? "border-sky-400 bg-sky-900/60 font-bold text-sky-50" : "border-zinc-700 text-zinc-400 hover:border-zinc-500"
              }`}
            >
              <span aria-hidden className="text-lg leading-none">
                {icon}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </div>
      {messages}
    </Section>
  );
}

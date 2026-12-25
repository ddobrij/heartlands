// The newest news of the Town Crier, in English; RU and ES are in the dictionaries (tests/news.test.ts checks).
// After the version with the translations is live, scripts/post-news.mts posts it and writes to every hero.

type News = {
  id: string;
  title: string;
  text: string;
  /** A topic where heroes answer (players cannot write to the Town Crier or in the news); not every news has one. */
  ask?: { id: string; section: string; title: string; text: string };
};

export const NEWS: News = {
  id: "news-2026-12-25-keys",
  title: "Realm news",
  text: "The direction keys now stay in one place, and on a computer you can walk with the arrow keys of the keyboard. The spellbook now has icons. Fishing now costs stamina.\n\nThe Pathfinder is a little weaker: \"Spirit of the Wilds\" gives +85% health instead of +95%, and the Pathfinder's signature on a bow gives +20 to Accuracy instead of +50.",
};

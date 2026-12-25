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
  id: "news-2026-12-25-trade",
  title: "Realm news: trade between heroes",
  text: "Now you can get +1 to your Trading skill by trading with each other at Market Row.\n\nThese points only affect the prices at the Pawnshop.",
};

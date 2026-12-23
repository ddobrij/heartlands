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
  id: "news-2026-12-24-address",
  title: "Heartlands has a new address: heartlands.quest",
  text: "The game is moving to an address of its own. Your heroes, items and gold stay with you.\n\nYou can already play at heartlands.quest. On the evening of December 25 the old link will start opening the new address by itself. You will need to sign in there once more, the same way as before, for example with the same email or through Google. If the game offers to create a new hero, you signed in another way: sign out and try the one you used before.\n\nYou may have to choose the theme, the language and the order of spells again. If the game is on your phone's home screen, replace the old icon with a new one.",
};

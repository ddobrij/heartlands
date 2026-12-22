// The newest news of the Town Crier, in English; RU and ES are in the dictionaries (tests/news.test.ts checks).
// After the version with the translations is live, scripts/post-news.mts posts it and writes to every hero.

export const NEWS = {
  id: "news-2026-12-22-herbalist",
  title: "Realm news: stamina, elixirs and the Herbalist's Stall",
  text: "Hear ye, heroes!\n\n⚡ Stamina\nIf your strength runs out, you will not be stuck on the road any more. Below 11, stamina slowly comes back by itself: 1 point every 30 seconds, up to 11 at most. That is enough for a few steps. More comes from food, drinks, elixirs, the inn and your own bed.\n\n🧪 New elixirs\nThe Herbalist's Stall now has weak and strong elixirs of life, mana and stamina: +20 for 30 gold and +80 for 120 gold. There are 9 kinds in all, up to 10 of each a day.\n\n🌿 The Herbalist's Stall has a new look\nHerbs with drawings, shelves of bottles, buying in a couple of taps. If yours still looks the old way, refresh the page.\n\n💬 Your opinion matters\nDo you like the new Herbalist's Stall? Shall we do the same for the weaponsmith, the jeweller and the other masters? Answer on the forum: section \"Ideas & Bugs\", topic \"How do you like the new Herbalist's Stall?\". A couple of words is enough.",
  /** A topic where heroes answer (players cannot write to the Town Crier or in the news). */
  ask: {
    id: "ask-2026-12-22-herbalist",
    section: "ideas",
    title: "How do you like the new Herbalist's Stall?",
    text: "Heroes, tell us what you think!\n\n1. Do you like how the Herbalist's Stall looks now?\n2. Shall we do the same for the weaponsmith, the jeweller and the other masters? Whom first?\n\nAnswer right here. If something is awkward or hard to find, write that too.",
  },
};

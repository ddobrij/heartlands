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
  id: "news-2026-12-23-forms",
  title: "Realm news: forms and Absorption",
  text: "Hear ye, heroes!\n\n🛡 Every mastery now has a form of its own\nIt opens at level 100 and gives health above the full. Each mastery's form has its own name, and its strength and price in mana depend on the mastery:\n\n• Pathfinder, \"Spirit of the Wilds\": +95% health, 145 mana\n• Ironknight, \"Walking Bastion\": +70%, 130 mana\n• Duskwarden, \"Night Colossus\": +70%, 130 mana\n• Bonelord, \"Wall of Bones\": +70%, 130 mana\n• Nightblade, \"Flesh of Shadow\": +50%, 110 mana\n• Hexlord, \"Hide of Hexes\": +40%, 120 mana\n• Pitfighter, \"Blood of the Arena\": +40%, 100 mana\n• Starseer, \"Starlit Mantle\": +30%, 100 mana\n• Stormcaller, \"Heart of the Storm\": +30%, 100 mana\n• Soulbinder, \"Borrowed Souls\": +30%, 100 mana\n• Spiritcaller, \"Bear Spirit\": +30%, 100 mana\n• Truthseeker, \"Armour of Faith\": +30%, 100 mana\n\n🌿 Forms for the Grovekeeper, Lightwarden and Gravecaller\nThey open at level 50: +20% health for 40 mana.\n\n• Grovekeeper, \"Oaken Hide\"\n• Lightwarden, \"Dawnlit Mail\"\n• Gravecaller, \"Grave Shroud\"\n\nWhen you take a mastery, this form goes, and at level 100 the mastery's form opens.\n\n❓ How it works\nTake the form before a fight, at full health. The extra health stays until it is knocked off you. Healing does not bring it back, and taking off a thing that gives Life ends it. Forms work in the wilds, against heroes, at castles and against the Horned Champion, but not in tournaments.\n\n✨ Absorption\nArmour with a class word now takes away part of the spell damage when other heroes attack you in the wilds. The higher the level of the armour, the stronger the Absorption:\n\n• Ironknight, Duskwarden, Bonelord and Pathfinder: 20% on armour of level 100, 40% on 200, 60% on 300\n• Nightblade: 7%, 13% and 20%\n\nMore is in the Library. Good luck in battle!",
};

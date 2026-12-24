// City buildings: tavern, bank, pawnshop, market, engraver, shelter.
// Our own names and numbers. Change balance here.

export const DRINKS = {
  ale: { name: "Mug of Ale", price: 10, restores: "hp", amount: 30, line: "You drink the ale. Warmth spreads through you." },
  tea: { name: "Strong Tea", price: 10, restores: "stamina", amount: 20, line: "Bitter and hot. Your legs feel lighter." },
  brew: { name: "Herbal Brew", price: 10, restores: "mana", amount: 20, line: "It smells of mint and moss. Your mind clears." },
} as const;
export type DrinkKey = keyof typeof DRINKS;

export const CITY = {
  /** Naming a piece of gear at the Engraver: once per piece, for this much gold. */
  nameGold: 11_111,
  chatLength: 200,
  chatCooldownSeconds: 3,
  chatShown: 40,

  /** Pawnshop price = item price × (1 + Trading / 100), rounded down; gear = power × gearPricePerPower. */
  gearPricePerPower: 3,
  /** Gear made at a workshop, by its material: a few percent over the materials at the best chance (90%), no more,
   *  or making and selling it would print gold (tests/craft-prices.test.ts). Sewn gear and finds keep the price above. */
  madePricePerPower: { ore: 2.8, bow: 1.16, staff: 1.9 },
  tradingMax: 250,
  /** Chance (%) of +1 Trading per sale: tradingUpFactor / skill. */
  tradingUpFactor: 20,
  tradingXpPerPoint: 100,
  /** The same for a deal between heroes (Market Row and its auction), for each side: factor / skill. */
  dealUpFactor: { seller: 500, buyer: 250 },
  /** Which deals count: both heroes from this level, goods worth this much gold at the pawnshop and not sold for less,
   *  one deal a day (UTC) with the same hero and at most this many a day in all. */
  dealMinLevel: 20,
  dealMinWorth: 100,
  dealsPerDay: 20,

  /** Market: as many lots per seller as they like (owner's word); a buyer gets this many of the newest at once. */
  marketShown: 1000,
  maxPrice: 1_000_000,

  /** Auction: lots per seller, how long they run, the fee and the smallest raise. */
  auctionLotsPerSeller: 5,
  auctionHours: [1, 6, 24] as const,
  /** Fee to open an auction: this % of the start price (at least 1 gold), never returned. */
  auctionFeePercent: 2,
  /** A new bid beats the last by at least this % (and at least 1 gold). */
  auctionRaisePercent: 5,

  /** Post: a parcel costs this much gold to send. */
  parcelFee: 1,

  /** Shelter: free full rest up to this level. */
  shelterRestMaxLevel: 5,
};

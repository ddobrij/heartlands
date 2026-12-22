"use client";

// The Herbalist's Stall: buy simple herbs, weak elixirs and a weak poison.

import { ELIXIR_LABEL, ELIXIR_PARTS } from "@/content/alchemy";
import { SHOP_GOODS, goodName } from "@/content/shop";
import { goodPrice } from "@/server/game/shop-rules";
import type { Props } from "./city";
import { Act } from "./ui";

export function HerbShop({ c, busy, act, messages }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="font-bold">Herbalist&apos;s Stall</h2>
      <p className="text-xs text-zinc-500">
        Simple goods, three times dearer than gathering or brewing them yourself. Each has a daily limit (new at midnight UTC). Sell your own herbs at the
        Pawnshop.
      </p>
      {messages}
      {SHOP_GOODS.map((g) => {
        const price = goodPrice(g);
        const left = g.perDay - (c.shopBought[g.key] ?? 0);
        const poison = g.kind === "item" && g.item === "hemlock";
        return (
          <p key={g.key}>
            <span className={g.kind === "elixir" ? "text-sky-300" : poison ? "text-lime-400" : "text-emerald-400"}>{goodName(g)}</span>{" "}
            {g.kind === "elixir" &&
              ELIXIR_PARTS.filter((p) => g.stats[p]).map((p) => (
                <span key={p} className="text-emerald-300">
                  <span>{ELIXIR_LABEL[p]}</span> +{g.stats[p]}{" "}
                </span>
              ))}
            <span className="text-zinc-500">
              {price} gold · {left} left today
            </span>{" "}
            {[1, 5].map((n) => (
              <span key={n}>
                <Act onClick={() => act("/api/shop", { good: g.key, quantity: n })} disabled={busy || left < n || c.gold < price * n}>
                  » buy {n}
                </Act>{" "}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

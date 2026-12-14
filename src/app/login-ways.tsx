"use client";

// Hero → Ways to sign in: add Google, Discord, email or another wallet to the same hero,
// so the hero can be reached through any of them. Privy keeps the list; the game knows the hero by the Privy user.

import { useLinkAccount, usePrivy } from "@privy-io/react-auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { getJson, postJson } from "./lib/api";
import { Act, Menu } from "./ui";

type Way = { kind: string; label: string; detail: string; remove: () => Promise<unknown> };

export function LoginWays() {
  const { ready, authenticated, user, logout, unlinkEmail, unlinkGoogle, unlinkDiscord, unlinkWallet } = usePrivy();
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: () => getJson<{ loggedIn: boolean; privyId?: string | null }>("/api/auth/me") });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { linkEmail, linkGoogle, linkDiscord, linkWallet } = useLinkAccount({
    onSuccess: ({ linkMethod }) => {
      setError(null);
      setDone(`Added: ${LABEL[linkMethod] ?? linkMethod}. You can now sign in with it too.`);
    },
    onError: (e) => {
      setDone(null);
      setError(
        e === "exited_link_flow"
          ? null
          : String(e).includes("linked_to_another_user")
            ? "This account already belongs to another hero. Sign in with it and play that hero instead."
            : "Could not add it. This way may not be switched on yet; try another one.",
      );
    },
  });

  async function signOut() {
    setBusy(true);
    await postJson("/api/auth/logout").catch(() => {});
    await logout().catch(() => {});
    queryClient.removeQueries({ queryKey: ["character"] });
    await queryClient.invalidateQueries({ queryKey: ["me"] });
  }

  if (!ready || me.isPending) return <p className="text-zinc-500">Loading…</p>;
  // Only add ways to the Privy user this hero belongs to.
  if (!authenticated || !user || !me.data?.privyId || me.data.privyId !== user.id) {
    return (
      <div className="flex flex-col gap-2">
        <h2 className="font-bold">Ways to sign in</h2>
        <p className="text-zinc-400">Your sign-in has gone to sleep. Sign out and sign in again with the way you use now, then come back here.</p>
        <Menu>
          <Act onClick={signOut} disabled={busy}>
            » Sign out
          </Act>
        </Menu>
      </div>
    );
  }

  const ways: Way[] = [
    ...(user.email ? [{ kind: "email", label: "Email", detail: user.email.address, remove: () => unlinkEmail(user.email!.address) }] : []),
    ...(user.google ? [{ kind: "google", label: "Google", detail: user.google.email, remove: () => unlinkGoogle(user.google!.subject) }] : []),
    ...(user.discord ? [{ kind: "discord", label: "Discord", detail: user.discord.username ?? "", remove: () => unlinkDiscord(user.discord!.subject) }] : []),
    ...user.linkedAccounts
      .filter((a) => a.type === "wallet" && a.walletClientType !== "privy")
      .map((a) => {
        const address = (a as { address: string }).address;
        return { kind: "wallet", label: "Wallet", detail: `${address.slice(0, 6)}…${address.slice(-4)}`, remove: () => unlinkWallet(address) };
      }),
  ];
  const has = (k: string) => ways.some((w) => w.kind === k);

  async function remove(w: Way) {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      await w.remove();
      setDone(`Removed: ${w.label}.`);
    } catch {
      setError("Could not remove it. Try again later.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Ways to sign in</h2>
      <p className="text-sm text-zinc-400">
        Add another way to reach this hero: if you started with a wallet, add Google, Discord or email, and you can sign in with any of them. All
        of them lead to the same hero.
      </p>
      <div className="flex flex-col gap-1">
        {ways.map((w) => (
          <p key={`${w.kind}:${w.detail}`}>
            <span className="text-emerald-300">✓ {w.label}</span>{" "}
            <span data-notr className="text-zinc-500">
              {w.detail}
            </span>{" "}
            {ways.length > 1 && (
              <Act onClick={() => remove(w)} disabled={busy}>
                remove
              </Act>
            )}
          </p>
        ))}
        {ways.length === 0 && <p className="text-zinc-500">No ways yet besides this session.</p>}
      </div>
      <Menu>
        {!has("google") && <Act onClick={linkGoogle}>» Add Google</Act>}
        {!has("discord") && <Act onClick={linkDiscord}>» Add Discord</Act>}
        {!has("email") && <Act onClick={linkEmail}>» Add email</Act>}
        <Act onClick={() => linkWallet()}>» Add a wallet</Act>
      </Menu>
      {ways.length === 1 && <p className="text-xs text-zinc-500">The last way cannot be removed: add another one first.</p>}
      {done && <p className="text-emerald-400">{done}</p>}
      {error && <p className="text-red-400">{error}</p>}
    </div>
  );
}

const LABEL: Record<string, string> = { email: "Email", google_oauth: "Google", discord_oauth: "Discord", siwe: "Wallet", wallet: "Wallet" };

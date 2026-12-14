"use client";

import { useIdentityToken, usePrivy, useUser } from "@privy-io/react-auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { CharacterPanel } from "./character-panel";
import { getJson, postJson } from "./lib/api";

type Me =
  | { loggedIn: false; players: number }
  | { loggedIn: true; address: string; gameAddress: string | null; players: number };

function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function AuthPanel() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: () => getJson<Me>("/api/auth/me") });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { ready, authenticated, login, logout } = usePrivy();
  const loggedIn = me.data?.loggedIn;

  // After a Privy login, hand the signed identity token to our server. The token updates by
  // itself (no extra requests to Privy); the game wallet is made right after the first login,
  // so a "wallet pending" answer just waits for the next token, with one nudge to Privy.
  const { identityToken } = useIdentityToken();
  const { refreshUser } = useUser();
  useEffect(() => {
    if (!authenticated || loggedIn !== false || !identityToken) return;
    let stop = false;
    let nudge: ReturnType<typeof setTimeout> | undefined;
    postJson("/api/auth/privy", { idToken: identityToken })
      .then(() => (stop ? undefined : queryClient.invalidateQueries({ queryKey: ["me"] })))
      .catch((e: unknown) => {
        if (stop) return;
        const text = e instanceof Error ? e.message : String(e);
        if (/wallet pending/.test(text)) nudge = setTimeout(() => void refreshUser().catch(() => {}), 3000);
        else setError(text);
      });
    return () => {
      stop = true;
      if (nudge) clearTimeout(nudge);
    };
  }, [authenticated, loggedIn, identityToken, queryClient, refreshUser]);

  // Signed in to Privy but no identity token for a long time: the dashboard setting is off.
  useEffect(() => {
    if (!authenticated || loggedIn !== false || identityToken) return;
    const t = setTimeout(() => setError("Sign-in is not finished: no identity token from Privy. Reload the page and try again."), 10_000);
    return () => clearTimeout(t);
  }, [authenticated, loggedIn, identityToken]);

  function signIn() {
    setError(null);
    login();
  }

  async function signOut() {
    setBusy(true);
    setError(null);
    try {
      await postJson("/api/auth/logout");
      await logout().catch(() => {});
      queryClient.removeQueries({ queryKey: ["character"] });
      await queryClient.invalidateQueries({ queryKey: ["me"] });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (me.isPending) return <p className="text-sm text-zinc-500">Loading…</p>;
  if (me.isError) return <p className="text-sm text-red-600">{me.error.message}</p>;

  return (
    <section className="flex flex-col gap-3">
      {me.data.loggedIn ? (
        <CharacterPanel />
      ) : (
        <>
          <div className="flex flex-col gap-2 text-zinc-400">
            <p>A text RPG in the spirit of the old browser classics. Fight, dig, forge your own blade and trade with other heroes.</p>
            <p className="text-sm text-amber-300/80">
              Open test: the realm is young, things may change or break. Found a bug? Tell us in Communication → Report a problem.
            </p>
          </div>
          <button
            type="button"
            onClick={signIn}
            disabled={busy || !ready || authenticated}
            className="rounded bg-zinc-100 px-4 py-3 font-bold text-black disabled:opacity-50"
          >
            {authenticated ? "Signing in…" : "Sign in"}
          </button>
          <p className="text-xs text-zinc-500">
            With a wallet, email, Google, Apple or X. Every hero gets their own game wallet on Base: no seed phrase, no fees.
          </p>
        </>
      )}
      {error && <p className="text-sm text-red-500">{error}</p>}
      <footer className="mt-4 flex flex-wrap justify-between gap-2 border-t border-zinc-800 pt-2 text-xs text-zinc-600">
        <span>Players: {me.data.players}</span>
        {me.data.loggedIn && (
          <span>
            <span data-notr title={me.data.gameAddress ? "Your game wallet on Base" : "The wallet you signed in with"}>
              {shortAddress(me.data.gameAddress ?? me.data.address)}
            </span>{" "}
            ·{" "}
            <button type="button" onClick={signOut} disabled={busy} className="underline">
              sign out
            </button>
          </span>
        )}
      </footer>
    </section>
  );
}

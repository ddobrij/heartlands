"use client";

import { useIdentityToken, usePrivy, useUser } from "@privy-io/react-auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { CharacterPanel } from "./character-panel";
import { LangSwitch } from "./lang-switch";
import { getJson, postJson } from "./lib/api";
import { Welcome } from "./welcome";

type Me =
  | { loggedIn: false; players: number }
  | { loggedIn: true; address: string; gameAddress: string | null; privyId: string | null; players: number };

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

  if (me.data && !me.data.loggedIn) {
    return (
      <Welcome players={me.data.players} signingIn={authenticated} disabled={busy || !ready || authenticated} error={error} onSignIn={signIn} />
    );
  }

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-bold tracking-wide text-amber-400">HEARTLANDS</h1>
        <LangSwitch />
      </div>
      {me.isPending ? (
        <p className="text-sm text-zinc-500">Loading…</p>
      ) : me.isError ? (
        <p className="text-sm text-red-600">{me.error.message}</p>
      ) : (
        <section className="flex flex-col gap-3">
          <CharacterPanel />
          {error && <p className="text-sm text-red-500">{error}</p>}
          <footer className="mt-4 flex flex-wrap justify-between gap-2 border-t border-zinc-800 pt-2 text-xs text-zinc-600">
            <span>Players: {me.data.players}</span>
            <span>
              <span data-notr title={me.data.gameAddress ? "Your game wallet on Base" : "The wallet you signed in with"}>
                {shortAddress(me.data.gameAddress ?? me.data.address)}
              </span>{" "}
              ·{" "}
              <button type="button" onClick={signOut} disabled={busy} className="underline">
                sign out
              </button>
            </span>
          </footer>
        </section>
      )}
    </>
  );
}

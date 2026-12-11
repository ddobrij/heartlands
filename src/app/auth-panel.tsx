"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  useConnect,
  useConnection,
  useDisconnect,
  useSignMessage,
} from "wagmi";
import { createSiweMessage } from "viem/siwe";
import { CharacterPanel } from "./character-panel";
import { getJson, postJson } from "./lib/api";

type Me =
  | { loggedIn: false; players: number }
  | { loggedIn: true; address: string; players: number };

function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function AuthPanel() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: () => getJson<Me>("/api/auth/me") });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noWallet, setNoWallet] = useState(false);

  const connection = useConnection();
  const { connectors, mutateAsync: connect } = useConnect();
  const { mutateAsync: signMessage } = useSignMessage();
  const { mutateAsync: disconnect } = useDisconnect();

  async function signIn() {
    setBusy(true);
    setError(null);
    try {
      let address: `0x${string}`;
      let chainId: number;

      if (connection.status === "connected") {
        // The wallet app may reconnect to the page on its own.
        address = connection.address;
        chainId = connection.chainId;
      } else {
        if (!("ethereum" in window)) {
          setNoWallet(true);
          throw new Error("No wallet in this browser. Open the game in your wallet app:");
        }
        const connector = connectors.find((c) => c.type === "injected");
        if (!connector) throw new Error("No wallet found.");
        const result = await connect({ connector });
        address = result.accounts[0];
        chainId = result.chainId;
      }

      const { nonce } = await postJson<{ nonce: string }>("/api/auth/nonce");
      const message = createSiweMessage({
        domain: window.location.host,
        uri: window.location.origin,
        address,
        chainId,
        nonce,
        version: "1",
        issuedAt: new Date(),
        statement:
          "Sign in to Heartlands. This is free and does not send a transaction.",
      });
      const signature = await signMessage({ message, account: address });

      await postJson("/api/auth/verify", { message, signature });
      await queryClient.invalidateQueries({ queryKey: ["me"] });
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      setError(/reject|denied|cancel/i.test(text) ? "Sign-in cancelled." : text);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setError(null);
    try {
      await postJson("/api/auth/logout");
      await disconnect().catch(() => {});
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
            disabled={busy}
            className="rounded bg-zinc-100 px-4 py-3 font-bold text-black disabled:opacity-50"
          >
            {busy ? "Waiting for wallet…" : "Sign in with wallet"}
          </button>
        </>
      )}
      {error && <p className="text-sm text-red-500">{error}</p>}
      {noWallet && !me.data.loggedIn && <OpenInWallet />}
      <footer className="mt-4 flex flex-wrap justify-between gap-2 border-t border-zinc-800 pt-2 text-xs text-zinc-600">
        <span>Players: {me.data.players}</span>
        {me.data.loggedIn && (
          <span>
            {shortAddress(me.data.address)} ·{" "}
            <button type="button" onClick={signOut} disabled={busy} className="underline">
              sign out
            </button>
          </span>
        )}
      </footer>
    </section>
  );
}

/** Deep links that open this page inside a wallet app's own browser. */
function OpenInWallet() {
  const url = window.location.href;
  const hostAndPath = url.replace(/^https?:\/\//, "");
  const links = [
    { name: "Base App / Coinbase Wallet", href: `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(url)}` },
    { name: "MetaMask", href: `https://metamask.app.link/dapp/${hostAndPath}` },
  ];
  return (
    <div className="flex flex-col gap-2">
      {links.map((l) => (
        <a key={l.name} href={l.href} className="rounded border border-sky-600 bg-sky-950 px-4 py-3 text-center font-bold text-sky-100">
          Open in {l.name}
        </a>
      ))}
      <p className="text-xs text-zinc-500">On a computer, install a wallet browser extension instead.</p>
    </div>
  );
}

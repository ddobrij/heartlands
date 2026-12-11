"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { createConfig, http, WagmiProvider } from "wagmi";
import { base } from "wagmi/chains";
import { injected } from "wagmi/connectors";

// Wallet connection setup. It only connects and signs messages;
// no transactions are ever sent from the game.
const wagmiConfig = createConfig({
  chains: [base],
  // The wallet built into the Coinbase Wallet / Base App browser
  // (and wallet extensions in desktop browsers).
  connectors: [injected()],
  transports: { [base.id]: http() },
  ssr: true,
});

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}

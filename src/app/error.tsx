"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-3 p-4 font-mono">
      <h1 className="font-bold text-amber-400">HEARTLANDS</h1>
      <p>Something went wrong on our side.</p>
      <p className="text-sm text-zinc-500">Your hero is safe: everything is kept on the server. Try again; if it keeps happening, tell us in the forum (Help).</p>
      <button type="button" onClick={() => retry()} className="rounded border border-sky-600 bg-sky-950 px-4 py-2 font-bold text-sky-200">
        Try again
      </button>
    </main>
  );
}

// Small helpers for calling our own server from the browser.

/**
 * Reads our server's answer. Every answer of ours is a JSON object, so anything else
 * (an empty or cut-off body, a hosting page shown while a new version goes live) is an
 * error, never an empty answer: an empty answer would look like "you have no hero".
 */
async function readAnswer<T>(res: Response): Promise<T> {
  reloadIfOutdated(res);
  const data: unknown = await res.json().catch(() => undefined);
  const object = typeof data === "object" && data !== null && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  if (!res.ok) throw new Error(typeof object?.error === "string" ? object.error : `Request failed (${res.status})`);
  if (!object) throw new Error("The server did not answer properly. Try again in a moment.");
  return object as T;
}

/** No answer came at all: the internet blinked, the phone slept. The browser's own words for it ("Load failed", "Failed to fetch") tell a player nothing. */
export class NoAnswer extends Error {}

async function ask(url: string, init: RequestInit, words: string): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new NoAnswer(words);
  }
}

/** The build this page came with, and the key that remembers which newer build we already reloaded for. */
const PAGE_BUILD = process.env.BUILD_VERSION ?? "dev";
const RELOADED_FOR = "reloadedForBuild";

/**
 * A new version went live while this page stayed open: the server stamps its build on every answer, and when it
 * is not ours the page reloads itself, so nobody plays with old screens. Only once per new build (if the
 * reload still brings the old page, we do not loop), and never on a computer ("dev").
 */
function reloadIfOutdated(res: Response) {
  const server = res.headers.get("x-build");
  if (!server || server === "dev" || PAGE_BUILD === "dev" || server === PAGE_BUILD) return;
  if (typeof window === "undefined") return;
  try {
    if (sessionStorage.getItem(RELOADED_FOR) === server) return;
    sessionStorage.setItem(RELOADED_FOR, server);
  } catch {
    // No storage (private mode): still reload once now.
  }
  window.location.reload();
}

export async function getJson<T>(url: string): Promise<T> {
  const res = await ask(url, { cache: "no-store" }, "No connection to the server. Check the internet and try again.");
  return readAnswer<T>(res);
}

export async function postJson<T = Record<string, unknown>>(
  url: string,
  body?: unknown,
): Promise<T> {
  // Never sent again by itself: the server may have done it already, only its answer got lost.
  const res = await ask(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    "The connection broke off. Check whether it worked before you try again.",
  );
  return readAnswer<T>(res);
}

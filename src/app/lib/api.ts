// Small helpers for calling our own server from the browser.

/**
 * Reads our server's answer. Every answer of ours is a JSON object, so anything else
 * (an empty or cut-off body, a hosting page shown while a new version goes live) is an
 * error, never an empty answer: an empty answer would look like "you have no hero".
 */
async function readAnswer<T>(res: Response): Promise<T> {
  const data: unknown = await res.json().catch(() => undefined);
  const object = typeof data === "object" && data !== null && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  if (!res.ok) throw new Error(typeof object?.error === "string" ? object.error : `Request failed (${res.status})`);
  if (!object) throw new Error("The server did not answer properly. Try again in a moment.");
  return object as T;
}

export async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  return readAnswer<T>(res);
}

export async function postJson<T = Record<string, unknown>>(
  url: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return readAnswer<T>(res);
}

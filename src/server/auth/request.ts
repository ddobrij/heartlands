import "server-only";

/**
 * Host names this game is served from. They come from trusted server
 * settings, never from request headers (headers can be forged):
 * - APP_DOMAINS: optional, comma-separated (e.g. a custom domain later)
 * - Vercel's own variables for the production and preview addresses
 * - localhost while developing
 */
export function allowedHosts(env: NodeJS.ProcessEnv = process.env): string[] {
  const hosts = [
    ...(env.APP_DOMAINS ?? "").split(","),
    env.VERCEL_PROJECT_PRODUCTION_URL,
    env.VERCEL_BRANCH_URL,
    env.VERCEL_URL,
  ];
  if (env.NODE_ENV !== "production") hosts.push("localhost:3000");
  return [...new Set(hosts.map((h) => h?.trim()).filter((h): h is string => !!h))];
}

/**
 * Blocks requests sent from other websites (CSRF protection):
 * the browser's Origin header must be one of our own hosts.
 */
export function isSameOrigin(request: Request, hosts = allowedHosts()): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return hosts.includes(new URL(origin).host);
  } catch {
    return false;
  }
}

export function jsonError(message: string, status: number) {
  return Response.json({ ok: false, error: message }, { status });
}

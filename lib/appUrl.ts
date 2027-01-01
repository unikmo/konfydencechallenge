const DEFAULT_APP_URL = "https://konfydence.com";

/** Canonical public origin. Never derive this from request.url or Host. */
export function canonicalBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim() || DEFAULT_APP_URL;
  return raw.replace(/\/$/, "");
}

/** Absolute URL on the canonical public origin. Path must be relative. */
export function canonicalUrl(path: string): URL {
  const safePath = path.startsWith("/") && !path.startsWith("//") ? path : `/${path.replace(/^\/+/, "")}`;
  return new URL(safePath, `${canonicalBaseUrl()}/`);
}

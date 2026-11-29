/** Only allow same-site relative redirects after auth. */
export function safeNextPath(raw: unknown, fallback = "/dashboard"): string {
  if (typeof raw !== "string" || raw.length > 2048) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || /[\\\u0000-\u0020\u007f]/.test(raw)) return fallback;
  const origin = "https://canvasly.invalid";
  const url = new URL(raw, origin);
  if (url.origin !== origin || url.pathname.startsWith("//")) return fallback;
  try {
    const decoded = decodeURIComponent(url.pathname);
    if (decoded.startsWith("//") || decoded.includes("\\")) return fallback;
  } catch {
    return fallback;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

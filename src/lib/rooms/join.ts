import { isValidRoomId, normalizeRoomId } from "./id";

export type JoinParseError = "empty" | "invalid";
export type JoinParseResult =
  | { ok: true; roomId: string }
  | { ok: false; error: JoinParseError };

/**
 * Accepts either a raw room ID ("a1b2c3d4e5f6") or a full/partial board link
 * ("https://host/r/a1b2c3d4e5f6?x=1", "host/r/a1b2c3d4e5f6/"). Keeps the
 * join-by-ID input forgiving without allowing arbitrary path traversal.
 */
export function parseRoomJoinInput(raw: string): JoinParseResult {
  const input = raw.trim();
  if (!input) return { ok: false, error: "empty" };
  if (/\s/.test(input)) return { ok: false, error: "invalid" };

  let candidate = input;

  // Full URL (also handles query strings and trailing slashes).
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(input)) {
    try {
      const url = new URL(input);
      const segments = url.pathname.split("/").filter(Boolean);
      const rIndex = segments.lastIndexOf("r");
      if (rIndex >= 0 && segments[rIndex + 1]) candidate = segments[rIndex + 1];
      else return { ok: false, error: "invalid" };
    } catch {
      return { ok: false, error: "invalid" };
    }
  } else {
    // Partial link: host/r/<id>, /r/<id>, r/<id>, or just <id>.
    const match = input.match(/(?:^|\/)r\/([^/?#]+)\/?(?:[?#].*)?$/i);
    if (match) candidate = match[1];
    else candidate = input.split(/[?#]/, 1)[0].replace(/^\/+|\/+$/g, "");
  }

  candidate = normalizeRoomId(candidate);
  if (!isValidRoomId(candidate)) return { ok: false, error: "invalid" };
  return { ok: true, roomId: candidate };
}

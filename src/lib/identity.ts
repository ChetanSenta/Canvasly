/**
 * Identity helpers shared by server (Better Auth user creation) and client
 * (guest presence, avatars). Pure + DOM-optional so both sides can import it.
 */

export const IDENTITY_COLORS = [
  "#ef4444",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
  "#6366f1",
] as const;

export const GUEST_PALETTE = IDENTITY_COLORS;

export function initialsForName(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9\s]/g, " ").trim();
  if (!cleaned) return "?";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return cleaned.slice(0, 2).toUpperCase();
}

export function randomIdentityColor(): string {
  return IDENTITY_COLORS[Math.floor(Math.random() * IDENTITY_COLORS.length)];
}

export interface LocalIdentity {
  name: string;
  color: string;
  initials: string;
}

export function guestIdentityFor(roomId: string): LocalIdentity {
  const fallback = () => {
    const n = Math.floor(1000 + Math.random() * 9000);
    return {
      name: `Guest ${n}`,
      color: GUEST_PALETTE[Math.floor(Math.random() * GUEST_PALETTE.length)],
      initials: `G${String(n).slice(-1)}`,
    };
  };

  if (typeof window === "undefined") return fallback();

  const key = `live-board:guest:${roomId}`;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalIdentity>;
      if (parsed.name && parsed.color && parsed.initials) {
        return parsed as LocalIdentity;
      }
    }
    const generated = fallback();
    window.sessionStorage.setItem(key, JSON.stringify(generated));
    return generated;
  } catch {
    return fallback();
  }
}

/** Choose the higher-contrast foreground for a six-digit identity color. */
export function identityForeground(color: string): string {
  const channels = /^#([0-9a-f]{6})$/i.exec(color)?.[1].match(/../g);
  if (!channels) return "#000000";
  const linear = channels.map((channel) => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  return luminance > 0.179 ? "#000000" : "#ffffff";
}

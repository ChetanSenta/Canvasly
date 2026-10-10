"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Dices } from "lucide-react";
import { randomRoomName, sanitizeRoomName } from "@/lib/collab/roomName";

/**
 * Lobby (Phase 9): pick or create a room name — it's both the share link
 * and the WebRTC room. Joining = opening the same name.
 */
export default function Lobby() {
  const router = useRouter();
  const [name, setName] = useState(() => randomRoomName());

  const open = (raw: string) => {
    const slug = sanitizeRoomName(raw) || randomRoomName();
    router.push(`/r/${encodeURIComponent(slug)}`);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    open(name);
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-canvas flex items-center justify-center">
      <div className="w-full max-w-sm mx-4 bg-surface border border-border rounded-2xl shadow-md p-8 space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-xl font-semibold text-text-strong">live_board</h1>
          <p className="text-sm text-text-muted">
            Real-time collaborative whiteboard.
            <br />
            Share the link — anyone with it joins the room.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <label htmlFor="room-name" className="block text-xs font-medium text-text-muted">
            Room name
          </label>
          <input
            id="room-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. brisk-otter-42"
            autoComplete="off"
            spellCheck={false}
            className="w-full h-10 px-3 rounded-lg bg-surface-2 border border-border text-sm text-text-strong placeholder:text-text-muted focus:outline-none focus:border-border-active"
          />
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="Generate a random room name"
              title="Generate a random room name"
              onClick={() => setName(randomRoomName())}
              className="w-10 h-10 shrink-0 rounded-lg bg-surface-2 border border-border flex items-center justify-center text-text-muted hover:text-text-strong hover:bg-surface-active transition-colors"
            >
              <Dices className="w-4 h-4" />
            </button>
            <button
              type="submit"
              className="flex-1 h-10 rounded-lg bg-text-strong text-surface text-sm font-medium flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
            >
              Open board
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

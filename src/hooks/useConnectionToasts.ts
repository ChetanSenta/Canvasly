"use client";

import { useEffect, useRef } from "react";
import { useRoomStore } from "@/lib/store/roomStore";
import { toast } from "@/lib/store/toastStore";

/**
 * Toasts when the collaboration connection is lost or restored.
 * Skips the initial "connecting → live" transition (that's just joining).
 */
export function useConnectionToasts(): void {
  const status = useRoomStore((s) => s.status);
  const prev = useRef(status);
  const everLive = useRef(false);

  useEffect(() => {
    const from = prev.current;
    prev.current = status;
    if (status === from) return;

    if (status === "live") {
      if (from === "offline") toast("Reconnected — you're back live", "success");
      everLive.current = true;
    } else if (status === "offline" && everLive.current) {
      toast("Connection lost — trying to reconnect…", "error");
    }
  }, [status]);
}

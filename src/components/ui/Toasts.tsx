"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useToastStore, type ToastKind } from "@/lib/store/toastStore";

const ICONS: Record<ToastKind, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  error: AlertTriangle,
};

const COLORS: Record<ToastKind, string> = {
  info: "text-text",
  success: "text-success",
  error: "text-danger",
};

/** Bottom-center toast stack (z-toast). Auto-dismiss lives in the store. */
export function Toasts() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-20 px-3 z-toast flex flex-col items-center gap-2 lg:bottom-16"
    >
      {toasts.map((t) => {
        const Icon = ICONS[t.kind];
        return (
          <div
            key={t.id}
            className="pointer-events-auto flex max-w-full items-center gap-2.5 rounded-full border border-border bg-surface py-2 pl-3.5 pr-2 text-sm text-text-strong shadow-menu animate-in fade-in-0 slide-in-from-bottom-2 duration-200"
          >
            <Icon className={`h-4 w-4 shrink-0 ${COLORS[t.kind]}`} aria-hidden />
            <span className="min-w-0 break-words">{t.message}</span>
            <button
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-2 hover:text-text-strong"
            >
              <X aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

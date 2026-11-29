"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { parseRoomJoinInput } from "@/lib/rooms/join";
import { cn } from "@/lib/utils";

/** Join a board by raw ID or full share link. Used on /, dashboard and 404s. */
export function JoinRoomForm({
  compact = false,
  className,
  inputId,
}: {
  compact?: boolean;
  className?: string;
  inputId?: string;
}) {
  const router = useRouter();
  const generatedId = useId();
  const id = inputId ?? generatedId;
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const [navigating, startNavigation] = useTransition();
  const loading = resolving || navigating;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!value.trim() || loading) return;
    const parsed = parseRoomJoinInput(value);
    if (!parsed.ok) {
      setError("Enter a valid room ID or board link.");
      return;
    }

    setError(null);
    setResolving(true);
    try {
      const response = await fetch("/api/rooms/resolve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: parsed.roomId }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        roomId?: string;
        error?: string;
      };
      if (!response.ok || !data.roomId) {
        setError(data.error ?? "Could not join that room");
        return;
      }
      startNavigation(() => router.push(`/r/${data.roomId}`));
    } catch {
      setError("Network error — please try again");
    } finally {
      setResolving(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} className={cn("space-y-1.5", className)} aria-busy={loading} noValidate>
      <label htmlFor={id} className={cn("text-xs font-medium text-text-muted", compact && "sr-only")}>
        Join with room ID or link
      </label>
      <div className={cn("flex gap-2", !compact && "flex-col sm:flex-row")}>
        <Input
          id={id}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            if (error) setError(null);
          }}
          placeholder="Room ID or link"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-11 min-w-0 flex-1 scroll-mt-24"
        />
        <Button aria-label="Join board" type="submit" disabled={loading || !value.trim()} className="h-11 shrink-0 motion-reduce:[&_svg]:animate-none">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <ArrowRight className="h-4 w-4" aria-hidden />
          )}
          <span className={compact ? "sr-only" : ""}>{loading ? "Joining…" : "Join"}</span>
        </Button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </form>
  );
}

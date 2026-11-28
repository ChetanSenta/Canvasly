"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!value.trim() || loading) return;
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/rooms/resolve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: value }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        roomId?: string;
        error?: string;
      };
      if (!response.ok || !data.roomId) {
        setError(data.error ?? "Could not join that room");
        return;
      }
      router.push(`/r/${data.roomId}`);
    } catch {
      setError("Network error — please try again");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} className={cn("space-y-1.5", className)} noValidate>
      <label htmlFor={id} className={cn("text-xs font-medium text-text-muted", compact && "sr-only")}>
        Join with room ID or link
      </label>
      <div className="flex gap-2">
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
          className="h-10 flex-1 font-mono text-xs"
        />
        <Button aria-label="Join board" type="submit" disabled={loading || !value.trim()} className="h-10 shrink-0 max-md:h-11">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <ArrowRight className="h-4 w-4" aria-hidden />
          )}
          <span className={compact ? "sr-only" : ""}>Join</span>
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

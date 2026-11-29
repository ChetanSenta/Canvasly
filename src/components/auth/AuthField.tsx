"use client";

import { useId, useState, type ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { CircleAlert, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface AuthFieldProps {
  label: string;
  autoComplete: string;
  placeholder?: string;
  type?: "email" | "password";
  field: UseFormRegisterReturn;
  error?: string;
  hint?: ReactNode;
}

export function AuthField({ label, autoComplete, placeholder, type, field, error, hint }: AuthFieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const isPassword = type === "password";
  const describedBy = [
    hint && `${id}-hint`,
    error && `${id}-error`,
    capsLock && `${id}-caps`,
  ].filter(Boolean).join(" ") || undefined;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="block text-text-strong">{label}</Label>
      <div className="relative">
        <Input
          {...field}
          id={id}
          type={isPassword && visible ? "text" : type}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoCapitalize={isPassword || type === "email" ? "none" : "words"}
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onKeyDown={isPassword ? (event) => setCapsLock(event.getModifierState("CapsLock")) : undefined}
          onKeyUp={isPassword ? (event) => setCapsLock(event.getModifierState("CapsLock")) : undefined}
          onBlur={(event) => {
            setCapsLock(false);
            void field.onBlur(event);
          }}
          className={cn(
            "auth-field h-11 border-[color-mix(in_srgb,var(--border-strong)_86%,var(--surface))] hover:border-border-strong",
            error && "border-danger hover:border-danger",
            isPassword && "pr-12",
          )}
        />
        {isPassword && (
          <Button
            type="button"
            variant="ghost"
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
            className="auth-password-toggle absolute end-0 top-0 size-11 rounded-md p-0 text-text-muted"
          >
            {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </Button>
        )}
      </div>
      {hint && <div id={`${id}-hint`}>{hint}</div>}
      {capsLock && <p id={`${id}-caps`} role="status" className="text-xs text-text-muted">Caps Lock is on.</p>}
      {error && (
        <p id={`${id}-error`} className="flex items-center gap-1.5 text-xs font-medium text-danger">
          <CircleAlert aria-hidden="true" className="size-3.5 shrink-0" />{error}
        </p>
      )}
    </div>
  );
}

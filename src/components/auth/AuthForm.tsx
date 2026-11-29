"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, Circle, CircleAlert, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { PASSWORD_RULES, PASSWORD_STRENGTH_LABELS, passwordStrength } from "@/lib/password";
import { signInSchema, signUpSchema } from "@/lib/rooms/schemas";
import { Button } from "@/components/ui/button";
import { AuthField } from "./AuthField";
import { AuthLayout } from "./AuthLayout";

const loginSchema = signInSchema.extend({ name: z.string(), confirmPassword: z.string() });
const signupSchema = signUpSchema.extend({ confirmPassword: z.string().min(1, "Confirm your password") })
  .refine(({ password, confirmPassword }) => !confirmPassword || password === confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
type AuthValues = z.infer<typeof loginSchema>;

const loadingClass = "motion-safe:animate-spin";
const authLinkClass = "inline-flex min-h-11 items-center rounded font-medium text-text-strong underline-offset-4 hover:underline";

const strengthColors = ["", "bg-danger", "bg-[color-mix(in_srgb,var(--warning)_60%,var(--text-strong))]", "bg-border-active", "bg-success"];

function PasswordRequirements({ password }: { password: string }) {
  const strength = passwordStrength(password);
  const strengthLabel = PASSWORD_STRENGTH_LABELS[strength];

  return (
    <div className="grid gap-2 text-xs text-text-muted sm:grid-cols-[1fr_6rem]">
      <ul aria-label="Password requirements" className="flex flex-wrap gap-x-2 gap-y-0.5">
        {PASSWORD_RULES.map(({ label, test }) => {
          const met = test(password);
          const Icon = met ? Check : Circle;
          return <li key={label} className="inline-flex items-center gap-1">
            <Icon aria-hidden="true" className={`size-3 shrink-0 ${met ? "text-success" : ""}`} />
            <span className="sr-only">{met ? "Met: " : "Required: "}</span>{label}
          </li>;
        })}
      </ul>
      <div className="space-y-1">
        <div role="meter" aria-label="Estimated password strength" aria-valuemin={0} aria-valuemax={4}
          aria-valuenow={strength} aria-valuetext={strengthLabel} className="grid grid-cols-4 gap-1">
          {[1, 2, 3, 4].map((segment) => (
            <span key={segment} aria-hidden="true" className={`h-1.5 rounded-full ${segment <= strength ? strengthColors[strength] : "bg-border-strong"}`} />
          ))}
        </div>
        <p aria-live="polite" aria-atomic="true" className="text-xs font-medium text-text-strong">{strengthLabel}</p>
      </div>
    </div>
  );
}

export function AuthForm({ mode, nextPath, googleEnabled }: {
  mode: "login" | "signup";
  nextPath: string;
  googleEnabled: boolean;
}) {
  const isLogin = mode === "login";
  const destination = isLogin ? nextPath : "/dashboard";
  const [announcement, setAnnouncement] = useState("");
  const [serverError, setServerError] = useState<{ message: string; duplicate?: boolean } | null>(null);
  const [socialLoading, setSocialLoading] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const inFlight = useRef(false);
  const { control, register, handleSubmit, formState: { errors, isSubmitting } } = useForm<AuthValues>({
    resolver: zodResolver(isLogin ? loginSchema : signupSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
    mode: "onBlur",
    reValidateMode: "onChange",
  });
  const [password, confirmPassword] = useWatch({ control, name: ["password", "confirmPassword"] });
  const pending = isSubmitting || navigating;
  const locked = pending || socialLoading;
  const signInHref = `/sign-in?next=${encodeURIComponent(nextPath)}`;

  const submit = async ({ name, email, password }: AuthValues) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setAnnouncement("");
    setServerError(null);
    let leaving = false;
    try {
      const { error } = isLogin
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ name, email, password });
      if (error) {
        const duplicate = !isLogin && error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL";
        const message = error.status === 429
          ? "Too many attempts. Try again in a minute."
          : duplicate ? "An account already exists for this email."
          : !isLogin && error.code === "PASSWORD_REQUIREMENTS" ? "Use at least 8 characters, a number, and upper and lower case letters."
          : isLogin ? "Incorrect email or password" : "Could not create your account. Try again.";
        setServerError({ message, duplicate });
        setAnnouncement(message);
        return;
      }
      setNavigating(true);
      window.location.assign(destination);
      leaving = true;
    } catch {
      const message = "Could not connect. Check your connection and try again.";
      setServerError({ message });
      setAnnouncement(message);
      setNavigating(false);
    } finally {
      if (!leaving) inFlight.current = false;
    }
  };

  const google = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setServerError(null);
    setAnnouncement("");
    setSocialLoading(true);
    try {
      const { error } = await authClient.signIn.social({ provider: "google", callbackURL: destination });
      if (!error) return;
    } catch {
      // The same error covers a failed request and an unavailable provider.
    }
    const message = "Google sign-in is unavailable right now.";
    setServerError({ message });
    setAnnouncement(message);
    setSocialLoading(false);
    inFlight.current = false;
  };

  return (
    <AuthLayout isLogin={isLogin}>
      {googleEnabled && (
        <div className="mb-4 space-y-2">
          <Button type="button" variant="outline" className="h-11 w-full" onClick={() => void google()} disabled={locked}>
            {socialLoading ? <Loader2 className={loadingClass} aria-hidden="true" /> : <GoogleMark />}
            Continue with Google
          </Button>
          <div aria-hidden="true" className="flex items-center gap-2 text-xs text-text-muted">
            <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
          </div>
        </div>
      )}

      <div aria-live="polite" aria-atomic="true" className="sr-only">{announcement}</div>
      {serverError && (
        <div className="mb-3 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          <p className="flex items-start gap-2"><CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{serverError.message}</p>
          {serverError.duplicate && <Link href={signInHref} className={authLinkClass}>Sign in instead</Link>}
        </div>
      )}
      <form
        method="post"
        noValidate
        aria-busy={locked}
        onSubmit={(event) => {
          if (locked || inFlight.current) {
            event.preventDefault();
            return;
          }
          void handleSubmit(submit, () => {
            setServerError(null);
            setAnnouncement("Check the highlighted fields and try again.");
          })(event);
        }}
      >
        <div className="space-y-4">
          {!isLogin && <AuthField label="Name" autoComplete="name" placeholder="Your name" field={register("name")} error={errors.name?.message} />}
          <AuthField label="Email" type="email" autoComplete="email" placeholder="you@example.com" field={register("email")} error={errors.email?.message} />
          <AuthField
            label="Password" type="password" autoComplete={isLogin ? "current-password" : "new-password"}
            field={register("password", isLogin ? undefined : { deps: "confirmPassword" })} error={errors.password?.message}
            hint={!isLogin && <PasswordRequirements password={password} />}
          />
          {!isLogin && <AuthField
            label="Confirm password" type="password" autoComplete="new-password" field={register("confirmPassword")}
            error={errors.confirmPassword?.message}
            hint={confirmPassword && !errors.confirmPassword && (
              <p className="flex items-center gap-1.5 text-xs text-text-muted" aria-live="polite">
                {password === confirmPassword ? <Check aria-hidden="true" className="size-3.5" /> : <CircleAlert aria-hidden="true" className="size-3.5" />}
                {password === confirmPassword ? "Passwords match" : "Passwords do not match"}
              </p>
            )}
          />}
        </div>
        <Button
          type="submit" className="mt-6 h-11 w-full" disabled={locked}
          // Keep blur errors from moving the button between mousedown and click.
          onMouseDown={(event) => event.preventDefault()}
        >
          {pending && <Loader2 className={loadingClass} aria-hidden="true" />}
          {isLogin ? (pending ? "Signing in…" : "Sign in") : (pending ? "Creating account…" : "Create account")}
        </Button>
      </form>
      {!isLogin && (
        <p className="mt-2 text-center text-[13px] leading-snug text-balance text-text-muted">
          By creating an account you agree to the{" "}
          <Link href="/terms" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center rounded underline underline-offset-4 hover:text-text-strong">Terms</Link> and{" "}
          <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center rounded whitespace-nowrap underline underline-offset-4 hover:text-text-strong">Privacy Policy</Link>.
        </p>
      )}
      <p className="text-center text-sm text-text-muted">
        {isLogin ? "New to Canvasly?" : "Already have an account?"}{" "}
        <Link href={isLogin ? "/sign-up" : signInHref} className={authLinkClass}>{isLogin ? "Create an account" : "Sign in"}</Link>
      </p>
    </AuthLayout>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.1-4 1.1a7 7 0 0 1-6.6-4.8h-4v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.4 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1A7 7 0 0 1 12 4.8Z"
      />
    </svg>
  );
}

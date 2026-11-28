"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Loader2, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { signInSchema, signUpSchema } from "@/lib/rooms/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

const signUpFormSchema = signUpSchema
  .extend({ confirmPassword: z.string() })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type LoginValues = z.infer<typeof signInSchema>;
type SignupValues = z.infer<typeof signUpFormSchema>;

/** Email+password auth form with inline zod validation and Google OAuth. */
export function AuthForm({
  mode,
  nextPath,
  googleEnabled,
}: {
  mode: "login" | "signup";
  nextPath: string;
  googleEnabled: boolean;
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [socialLoading, setSocialLoading] = useState(false);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const signupForm = useForm<SignupValues>({
    resolver: zodResolver(signUpFormSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });

  const finish = () => {
    router.push(nextPath);
    router.refresh();
  };

  const onLogin = async (values: LoginValues) => {
    setFormError(null);
    const { error } = await authClient.signIn.email({
      email: values.email,
      password: values.password,
    });
    if (error) {
      // Generic on purpose — never reveal whether the email exists.
      setFormError("Invalid email or password.");
      return;
    }
    toast.success("Welcome back");
    finish();
  };

  const onSignup = async (values: SignupValues) => {
    setFormError(null);
    const { error } = await authClient.signUp.email({
      name: values.name,
      email: values.email,
      password: values.password,
    });
    if (error) {
      setFormError(
        "Could not create your account. Try signing in if you already have one."
      );
      return;
    }
    toast.success("Account created");
    finish();
  };

  const google = async () => {
    setFormError(null);
    setSocialLoading(true);
    try {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: nextPath,
      });
      if (error) setFormError("Google sign-in is unavailable right now.");
    } catch {
      setFormError("Google sign-in is unavailable right now.");
    } finally {
      setSocialLoading(false);
    }
  };

  const isLogin = mode === "login";
  const otherHref = `${isLogin ? "/signup" : "/login"}?next=${encodeURIComponent(nextPath)}`;

  return (
    <main className="flex min-h-dvh items-center justify-center overflow-y-auto bg-canvas px-4 py-10">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-border bg-surface p-6 shadow-menu sm:p-8">
        <div className="space-y-2 text-center">
          <Link
            href="/"
            className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-text-strong text-surface"
            aria-label="Live Board home"
          >
            <span className="text-lg font-black">L</span>
          </Link>
          <h1 className="text-xl font-semibold text-text-strong">
            {isLogin ? "Welcome back" : "Create your account"}
          </h1>
          <p className="text-sm text-text-muted">
            {isLogin
              ? "Sign in to save boards, invite people and keep your work across devices."
              : "Save your boards to the cloud and control who can edit them."}
          </p>
        </div>

        {googleEnabled && (
          <>
            <Button
              type="button"
              variant="outline"
              className="h-10 w-full"
              onClick={() => void google()}
              disabled={socialLoading}
            >
              {socialLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <GoogleMark />
              )}
              Continue with Google
            </Button>
            <div className="flex items-center gap-3 text-[11px] uppercase tracking-wide text-text-muted">
              <span className="h-px flex-1 bg-border" />
              or
              <span className="h-px flex-1 bg-border" />
            </div>
          </>
        )}

        {formError && (
          <p
            role="alert"
            className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {formError}
          </p>
        )}

        {isLogin ? (
          <Form {...loginForm}>
            <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4" noValidate>
              <FormField
                control={loginForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type="email" autoComplete="email" placeholder="you@example.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={loginForm.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <Input type="password" autoComplete="current-password" placeholder="••••••••" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="h-10 w-full" disabled={loginForm.formState.isSubmitting}>
                {loginForm.formState.isSubmitting && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                )}
                Sign in
              </Button>
            </form>
          </Form>
        ) : (
          <Form {...signupForm}>
            <form onSubmit={signupForm.handleSubmit(onSignup)} className="space-y-4" noValidate>
              <FormField
                control={signupForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input autoComplete="name" placeholder="Ada Lovelace" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={signupForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type="email" autoComplete="email" placeholder="you@example.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={signupForm.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <Input type="password" autoComplete="new-password" placeholder="At least 8 characters" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={signupForm.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirm password</FormLabel>
                    <FormControl>
                      <Input type="password" autoComplete="new-password" placeholder="Repeat password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="h-10 w-full" disabled={signupForm.formState.isSubmitting}>
                {signupForm.formState.isSubmitting && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                )}
                Create account
              </Button>
            </form>
          </Form>
        )}

        <div className="space-y-3 text-center text-sm text-text-muted">
          <p>
            {isLogin ? "New to Live Board?" : "Already have an account?"}{" "}
            <Link href={otherHref} className="font-medium text-text-strong underline-offset-4 hover:underline">
              {isLogin ? "Create an account" : "Sign in"}
            </Link>
          </p>
          <p className="flex items-center justify-center gap-1.5 text-xs">
            <LockKeyhole className="h-3.5 w-3.5" aria-hidden />
            Passwords are hashed with scrypt; sessions use secure httpOnly cookies.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-medium text-text-muted hover:text-text-strong"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Back to home
          </Link>
        </div>
      </div>
    </main>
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

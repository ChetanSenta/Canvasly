"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, LayoutDashboard, LogIn, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authClient } from "@/lib/auth-client";
import { identityForeground, initialsForName } from "@/lib/identity";
import { cn } from "@/lib/utils";
import type { BoardUser } from "@/lib/user";

/**
 * Top-bar account menu. Works in the board chrome and on the dashboard:
 * guests see sign-in actions; signed-in users see My boards + Sign out.
 */
export function UserMenu({
  user,
  isGuest,
  nextPath = "/",
  compact = false,
}: {
  user: BoardUser | null;
  isGuest: boolean;
  nextPath?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const loginHref = `/sign-in?next=${encodeURIComponent(nextPath)}`;

  const signOut = async () => {
    const { error } = await authClient.signOut();
    if (error) {
      toast.error("Could not sign out");
      return;
    }
    toast.success("Signed out");
    router.push("/");
    router.refresh();
  };

  if (!user) {
    return (
      <Link
        href={loginHref}
        aria-label="Sign in"
        className="pointer-events-auto flex h-9 max-md:h-11 max-md:min-w-11 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs font-semibold text-text-strong transition-colors hover:bg-surface-2"
      >
        <LogIn className="h-4 w-4" aria-hidden />
        {!compact && <span>Sign in</span>}
      </Link>
    );
  }

  const label = isGuest ? "Guest" : user.name;
  const initials = initialsForName(label);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={compact ? `${initials}, account menu for ${label}` : undefined}
          className={cn(
            "pointer-events-auto flex shrink-0 items-center rounded-full border border-border bg-surface text-xs font-semibold text-text-strong shadow-toolbar transition-colors hover:bg-surface-2",
            compact
              ? "size-10 justify-center max-md:size-11"
              : "h-9 max-w-[8rem] gap-2 py-0.5 pl-0.5 pr-2.5 max-md:h-11 max-md:min-w-11 sm:max-w-[13rem]",
          )}
        >
          <Avatar aria-hidden="true" className="h-8 w-8 rounded-full">
            {user.image ? <AvatarImage src={user.image} alt="" /> : null}
            <AvatarFallback
              className="text-[11px] font-semibold text-white"
              style={{ backgroundColor: user.color, color: identityForeground(user.color) }}
            >
              {initials}
            </AvatarFallback>
          </Avatar>
          {!compact && <span className="truncate">{label}</span>}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[220px]">
        <DropdownMenuLabel>
          <span className="block truncate text-sm">{label}</span>
          <span className="block truncate text-xs font-normal text-text-muted">
            {isGuest ? "Not signed in" : user.email}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/" className="cursor-pointer">
            <LayoutDashboard className="h-4 w-4" aria-hidden />
            My boards
          </Link>
        </DropdownMenuItem>
        {isGuest ? (
          <>
            <DropdownMenuItem asChild>
              <Link href={loginHref} className="cursor-pointer">
                <LogIn className="h-4 w-4" aria-hidden />
                Sign in
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/sign-up" className="cursor-pointer">
                <UserPlus className="h-4 w-4" aria-hidden />
                Create account
              </Link>
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void signOut()} tone="danger">
              <LogOut className="h-4 w-4" aria-hidden />
              Sign out
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

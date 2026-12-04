"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useThemeStore } from "@/lib/store/themeStore";

export function ThemeToggle() {
  const dark = useThemeStore((state) => state.theme === "dark");
  const toggle = useThemeStore((state) => state.toggle);
  const title = dark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <Button type="button" variant="ghost" className="size-11 shrink-0 p-0"
      aria-label="Dark mode" aria-pressed={dark} title={title} onClick={toggle}>
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  );
}

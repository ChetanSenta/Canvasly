"use client";

import { useEffect } from "react";
import { useThemeStore } from "@/lib/store/themeStore";

/** Applies the stored/system theme on every route (board, auth, dashboard). */
export function ThemeInit() {
  useEffect(() => {
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => useThemeStore.getState().init();
    applyTheme();
    preference.addEventListener("change", applyTheme);
    return () => preference.removeEventListener("change", applyTheme);
  }, []);
  return null;
}

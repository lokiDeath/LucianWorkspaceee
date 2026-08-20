"use client";

import { useEffect } from "react";
import { useWorkspaceStore } from "@/store/workspace";
import { applyTheme, getTheme } from "@/lib/workspace/themes";
import { applyAccent } from "@/lib/workspace/accents";

/**
 * Applies the persisted background theme AND accent color on mount and
 * whenever either changes. Theme first (sets base variables), then accent
 * (overrides --primary / --ring). Rendered once near the top of the tree.
 */
export function ThemeInitializer() {
  const theme = useWorkspaceStore((s) => s.theme);
  const accent = useWorkspaceStore((s) => s.accent);

  useEffect(() => {
    applyTheme(theme);
    applyAccent(accent, getTheme(theme).dark);
  }, [theme, accent]);

  return null;
}

// Accent color system — independent from the background theme.
// The background theme (themes.ts) sets surfaces/borders/text; the accent
// overrides --primary / --ring (and keeps readable foregrounds) so the user
// can mix any background with any accent (Charcoal + Orange, White + Black...).

export type AppAccent =
  | "default"
  | "orange"
  | "purple"
  | "blue"
  | "teal"
  | "green"
  | "red"
  | "white"
  | "black";

export interface AccentDefinition {
  id: AppAccent;
  label: string;
  /** Swatch color for the picker. */
  swatch: string;
  /** null = keep the background theme's own primary. */
  vars: Record<string, string> | null;
  /** Variant used on dark backgrounds (auto-selected). */
  darkVars?: Record<string, string>;
}

export const ACCENTS: AccentDefinition[] = [
  { id: "default", label: "Theme default", swatch: "linear-gradient(135deg,#888,#ccc)", vars: null },
  {
    id: "orange",
    label: "Orange",
    swatch: "#f97316",
    vars: {
      "--primary": "oklch(0.70 0.19 45)",
      "--primary-foreground": "oklch(0.15 0.02 45)",
      "--ring": "oklch(0.70 0.19 45)",
    },
  },
  {
    id: "purple",
    label: "Purple",
    swatch: "#a855f7",
    vars: {
      "--primary": "oklch(0.65 0.22 300)",
      "--primary-foreground": "oklch(0.98 0 0)",
      "--ring": "oklch(0.65 0.22 300)",
    },
  },
  {
    id: "blue",
    label: "Blue",
    swatch: "#3b82f6",
    vars: {
      "--primary": "oklch(0.62 0.19 255)",
      "--primary-foreground": "oklch(0.98 0 0)",
      "--ring": "oklch(0.62 0.19 255)",
    },
  },
  {
    id: "teal",
    label: "Teal",
    swatch: "#14b8a6",
    vars: {
      "--primary": "oklch(0.70 0.13 185)",
      "--primary-foreground": "oklch(0.15 0.02 185)",
      "--ring": "oklch(0.70 0.13 185)",
    },
  },
  {
    id: "green",
    label: "Green",
    swatch: "#22c55e",
    vars: {
      "--primary": "oklch(0.70 0.17 150)",
      "--primary-foreground": "oklch(0.15 0.02 150)",
      "--ring": "oklch(0.70 0.17 150)",
    },
  },
  {
    id: "red",
    label: "Red",
    swatch: "#ef4444",
    vars: {
      "--primary": "oklch(0.62 0.22 25)",
      "--primary-foreground": "oklch(0.98 0 0)",
      "--ring": "oklch(0.62 0.22 25)",
    },
  },
  {
    id: "white",
    label: "White",
    swatch: "#fafafa",
    // On dark backgrounds: white primary with dark text. On light
    // backgrounds this would be invisible, so we use near-black instead —
    // handled by applyAccent based on the active theme's darkness.
    vars: {
      "--primary": "oklch(0.97 0 0)",
      "--primary-foreground": "oklch(0.15 0 0)",
      "--ring": "oklch(0.97 0 0)",
    },
    darkVars: {
      "--primary": "oklch(0.97 0 0)",
      "--primary-foreground": "oklch(0.15 0 0)",
      "--ring": "oklch(0.97 0 0)",
    },
  },
  {
    id: "black",
    label: "Black",
    swatch: "#0a0a0a",
    vars: {
      "--primary": "oklch(0.15 0 0)",
      "--primary-foreground": "oklch(0.98 0 0)",
      "--ring": "oklch(0.35 0 0)",
    },
  },
];

export function getAccent(id: AppAccent): AccentDefinition {
  return ACCENTS.find((a) => a.id === id) ?? ACCENTS[0];
}

/**
 * Apply the accent on top of the current background theme.
 * Must be called AFTER applyTheme (theme sets the base vars; accent overrides).
 * For "white" on light backgrounds and "black" on dark backgrounds we flip
 * to the readable variant so buttons never disappear.
 */
export function applyAccent(id: AppAccent, backgroundIsDark: boolean): void {
  if (typeof document === "undefined") return;
  const accent = getAccent(id);
  const root = document.documentElement;
  if (!accent.vars) return; // theme default — applyTheme already set primary

  let vars = accent.vars;
  if (id === "white" && !backgroundIsDark) {
    // White accent on a light background would be invisible — use soft black.
    vars = {
      "--primary": "oklch(0.20 0 0)",
      "--primary-foreground": "oklch(0.98 0 0)",
      "--ring": "oklch(0.40 0 0)",
    };
  }
  if (id === "black" && backgroundIsDark) {
    // Black accent on a dark background would be invisible — use soft white.
    vars = {
      "--primary": "oklch(0.90 0 0)",
      "--primary-foreground": "oklch(0.15 0 0)",
      "--ring": "oklch(0.70 0 0)",
    };
  }
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
}

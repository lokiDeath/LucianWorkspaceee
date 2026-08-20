"use client";

import { useState } from "react";
import { Settings, Check, Palette } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useWorkspaceStore } from "@/store/workspace";
import { THEMES } from "@/lib/workspace/themes";
import { ACCENTS } from "@/lib/workspace/accents";
import { cn } from "@/lib/utils";
import type { AppTheme } from "@/types/workspace";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}

export function SettingsDialog({ open, onOpenChange }: Props) {
  const { theme, setTheme, accent, setAccent } = useWorkspaceStore();
  const [hoveredTheme, setHoveredTheme] = useState<AppTheme | null>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" /> Settings
          </DialogTitle>
          <DialogDescription>
            Customize the appearance of DevWorkspace. The selected theme is
            saved to your browser and applied across the entire application.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Palette className="h-4 w-4" />
            <span>Theme</span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {THEMES.map((t) => {
              const isActive = theme === t.id;
              const isHovered = hoveredTheme === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTheme(t.id)}
                  onMouseEnter={() => setHoveredTheme(t.id)}
                  onMouseLeave={() => setHoveredTheme(null)}
                  className={cn(
                    "group relative flex flex-col items-start gap-2 rounded-lg border-2 p-3 text-left transition-all",
                    isActive
                      ? "border-primary ring-2 ring-primary/20"
                      : "border-border hover:border-primary/40",
                  )}
                >
                  {/* Swatch row */}
                  <div className="flex w-full gap-1">
                    {t.swatch.map((color, i) => (
                      <div
                        key={i}
                        className="h-6 flex-1 rounded"
                        style={{ background: color }}
                      />
                    ))}
                  </div>
                  <div className="flex w-full items-center justify-between">
                    <span className="text-xs font-medium">{t.label}</span>
                    {isActive && (
                      <Check className="h-3.5 w-3.5 text-primary" />
                    )}
                  </div>
                  {isHovered && !isActive && (
                    <span className="text-[10px] text-muted-foreground">
                      Click to apply
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pt-2 text-sm font-medium">
            <Palette className="h-4 w-4" />
            <span>Accent color</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {ACCENTS.map((a) => {
              const isActive = accent === a.id;
              return (
                <button
                  key={a.id}
                  onClick={() => setAccent(a.id)}
                  title={a.label}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border-2 px-2.5 py-1.5 text-xs font-medium transition-all",
                    isActive
                      ? "border-primary ring-2 ring-primary/20"
                      : "border-border hover:border-primary/40",
                  )}
                >
                  <span
                    className="h-4 w-4 rounded-full border border-border"
                    style={{ background: a.swatch }}
                  />
                  {a.label}
                  {isActive && <Check className="h-3 w-3 text-primary" />}
                </button>
              );
            })}
          </div>

          <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Background + accent</p>
            <p className="mt-1">
              Pick any background theme and any accent color independently —
              Charcoal + Orange, Deep Black + Orange, Natural White + Black, or
              any other mix. White/black accents automatically flip on
              backgrounds where they would be invisible. Selections are saved
              in your browser and applied instantly across the entire app.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

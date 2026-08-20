"use client";

import { FolderOpen, Code2, Repeat, HardDrive, Settings } from "lucide-react";
import { useWorkspaceStore } from "@/store/workspace";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { estimateStorage } from "@/lib/workspace/db";
import { formatBytes } from "@/lib/workspace/filesystem";
import { SettingsDialog } from "./settings-dialog";

const NAV_ITEMS = [
  { id: "library" as const, label: "Project Library", icon: FolderOpen },
  { id: "workspace" as const, label: "Workspace", icon: Code2 },
  { id: "converter" as const, label: "Code Converter", icon: Repeat },
];

export function TopNavigation() {
  const view = useWorkspaceStore((s) => s.view);
  const setView = useWorkspaceStore((s) => s.setView);
  const activeProject = useWorkspaceStore((s) => s.activeProject);
  const [storage, setStorage] = useState({ usage: 0, quota: 0 });
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    estimateStorage().then(setStorage);
    const interval = setInterval(() => estimateStorage().then(setStorage), 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <>
      <header className="flex h-14 shrink-0 items-center justify-between border-b bg-card px-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Code2 className="h-4 w-4" />
          </div>
          <span className="text-base font-semibold tracking-tight">DevWorkspace</span>
          {activeProject && (
            <span className="ml-3 hidden text-sm text-muted-foreground md:inline">
              <span className="text-foreground/60">/</span>{" "}
              <span className="font-medium text-foreground">{activeProject.name}</span>
            </span>
          )}
        </div>

        <nav className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = view === item.id;
            return (
              <Button
                key={item.id}
                variant={isActive ? "default" : "ghost"}
                size="sm"
                className={cn("gap-2", isActive ? "" : "text-muted-foreground")}
                onClick={() => setView(item.id)}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{item.label}</span>
              </Button>
            );
          })}

          <Button
            variant="ghost"
            size="icon"
            className="ml-1"
            onClick={() => setSettingsOpen(true)}
            title="Settings"
          >
            <Settings className="h-4 w-4" />
          </Button>
        </nav>

        <div className="hidden items-center gap-2 text-xs text-muted-foreground lg:flex">
          <HardDrive className="h-3.5 w-3.5" />
          <span>
            {formatBytes(storage.usage)}
            {storage.quota > 0 && ` / ${formatBytes(storage.quota)}`}
          </span>
        </div>
      </header>

      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </>
  );
}

"use client"

// LUCIAN WORKSPACE — Dev Workspace module.
// This wraps the full DevWorkspace core (Project Library, Live Workspace,
// Code Converter) as a module inside the LUCIAN shell. The module keeps its
// own internal navigation and Zustand store, exactly as designed originally.

import { useEffect } from "react"
import { useWorkspaceStore } from "@/store/workspace"
import { ProjectLibraryView } from "@/components/devspace/library/project-library-view"
import { WorkspaceView } from "@/components/devspace/workspace/workspace-view"
import { CodeConverterView } from "@/components/devspace/converter/code-converter-view"
import { TopNavigation } from "@/components/devspace/workspace/top-navigation"

export function DevWorkspaceModule() {
  const view = useWorkspaceStore((s) => s.view)
  const refreshProjects = useWorkspaceStore((s) => s.refreshProjects)

  useEffect(() => {
    refreshProjects()
  }, [refreshProjects])

  return (
    <div className="flex h-full w-full flex-col bg-background text-foreground">
      <TopNavigation />
      <main className="flex-1 overflow-hidden">
        {view === "library" && <ProjectLibraryView />}
        {view === "workspace" && <WorkspaceView />}
        {view === "converter" && <CodeConverterView />}
      </main>
    </div>
  )
}

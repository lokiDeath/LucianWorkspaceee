"use client"

// Browser module (blueprint §94) — real browser tabs, desktop only.
// Normal tabs = persistent session; Private tabs = isolated, wiped on close.
// Tor tabs are a later desktop phase and are labeled honestly as such.
// In the web version this module shows a clear "desktop only" explanation.

import { useCallback, useEffect, useRef, useState } from "react"
import {
  Globe, Plus, X, ArrowLeft, ArrowRight, Shield, EyeOff, Monitor,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

interface BrowserTab {
  id: number
  url: string
  title: string
  isPrivate: boolean
  canGoBack: boolean
  canGoForward: boolean
}

interface LucianDesktopApi {
  version: string
  browser: {
    openTab: (url: string, isPrivate: boolean) => Promise<{ id: number }>
    closeTab: (id: number) => Promise<void>
    navigate: (id: number, url: string) => Promise<void>
    goBack: (id: number) => Promise<void>
    goForward: (id: number) => Promise<void>
    listTabs: () => Promise<BrowserTab[]>
    showTab: (id: number, bounds: { x: number; y: number; width: number; height: number }) => Promise<void>
    hideAll: () => Promise<void>
    onTabsChanged: (cb: (tabs: BrowserTab[]) => void) => () => void
  }
}

function getDesktopApi(): LucianDesktopApi | null {
  if (typeof window === "undefined") return null
  return (window as unknown as { lucianDesktop?: LucianDesktopApi }).lucianDesktop ?? null
}

export function BrowserModule() {
  const api = getDesktopApi()
  const [tabs, setTabs] = useState<BrowserTab[]>([])
  const [activeId, setActiveId] = useState<number | null>(null)
  const [urlInput, setUrlInput] = useState("")
  const viewportRef = useRef<HTMLDivElement>(null)

  const refresh = useCallback(async () => {
    if (!api) return
    setTabs(await api.browser.listTabs())
  }, [api])

  useEffect(() => {
    if (!api) return
    refresh()
    const unsub = api.browser.onTabsChanged(setTabs)
    return () => { unsub(); api.browser.hideAll() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Position the native view over our viewport area.
  const positionActive = useCallback(() => {
    if (!api || activeId === null || !viewportRef.current) return
    const r = viewportRef.current.getBoundingClientRect()
    api.browser.showTab(activeId, { x: r.left, y: r.top, width: r.width, height: r.height })
  }, [api, activeId])

  useEffect(() => {
    positionActive()
    window.addEventListener("resize", positionActive)
    const iv = setInterval(positionActive, 500) // follow layout shifts
    return () => { window.removeEventListener("resize", positionActive); clearInterval(iv) }
  }, [positionActive])

  const openTab = async (isPrivate: boolean) => {
    if (!api) return
    const { id } = await api.browser.openTab("https://duckduckgo.com", isPrivate)
    setActiveId(id)
  }

  const closeTab = async (id: number) => {
    if (!api) return
    await api.browser.closeTab(id)
    if (activeId === id) {
      const remaining = tabs.filter((t) => t.id !== id)
      setActiveId(remaining.length > 0 ? remaining[remaining.length - 1].id : null)
      if (remaining.length === 0) api.browser.hideAll()
    }
  }

  const navigate = async () => {
    if (!api || activeId === null || !urlInput.trim()) return
    await api.browser.navigate(activeId, urlInput.trim())
    setUrlInput("")
  }

  if (!api) return <DesktopOnlyNotice />

  const active = tabs.find((t) => t.id === activeId) ?? null

  return (
    <div className="flex h-[calc(100vh-8rem)] min-h-[480px] flex-col overflow-hidden rounded-lg border bg-card">
      <TabStrip
        tabs={tabs} activeId={activeId} setActiveId={setActiveId}
        openTab={openTab} closeTab={closeTab}
      />
      {/* Address bar */}
      <div className="flex items-center gap-1.5 border-b px-2 py-1.5">
        <Button size="icon" variant="ghost" className="h-7 w-7" disabled={!active?.canGoBack} onClick={() => activeId !== null && api.browser.goBack(activeId)}>
          <ArrowLeft className="h-3.5 w-3.5" />
        </Button>
        <Button size="icon" variant="ghost" className="h-7 w-7" disabled={!active?.canGoForward} onClick={() => activeId !== null && api.browser.goForward(activeId)}>
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
        <Input
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && navigate()}
          placeholder={active ? active.url : "Open a tab to browse…"}
          className="h-7 flex-1 text-xs"
          disabled={activeId === null}
        />
        {active?.isPrivate && (
          <Badge variant="outline" className="border-violet-500/40 text-[9px] text-violet-500">
            Private — session wiped on close
          </Badge>
        )}
      </div>
      {/* Native view viewport (the WebContentsView is positioned over this) */}
      <div ref={viewportRef} className="flex-1 bg-background">
        {activeId === null && (
          <div className="flex h-full items-center justify-center text-center text-sm text-muted-foreground">
            <div>
              <Globe className="mx-auto h-10 w-10 opacity-30" />
              <p className="mt-2">Open a tab to start browsing — any website loads here, no iframe restrictions.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function TabStrip({
  tabs, activeId, setActiveId, openTab, closeTab,
}: {
  tabs: BrowserTab[]
  activeId: number | null
  setActiveId: (id: number) => void
  openTab: (isPrivate: boolean) => void
  closeTab: (id: number) => void
}) {
  return (
    <div className="flex items-center gap-1 border-b px-2 py-1.5">
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => setActiveId(t.id)}
          className={cn(
            "flex max-w-44 items-center gap-1.5 rounded-md border px-2 py-1 text-xs",
            activeId === t.id ? "border-primary bg-primary/10" : "hover:bg-accent",
            t.isPrivate && "border-dashed",
          )}
        >
          {t.isPrivate ? <EyeOff className="h-3 w-3 shrink-0 text-violet-500" /> : <Globe className="h-3 w-3 shrink-0" />}
          <span className="truncate">{t.title || t.url}</span>
          <span
            role="button"
            tabIndex={0}
            className="shrink-0 rounded p-0.5 hover:bg-destructive/20"
            onClick={(e) => { e.stopPropagation(); closeTab(t.id) }}
          >
            <X className="h-3 w-3" />
          </span>
        </button>
      ))}
      <Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-xs" onClick={() => openTab(false)}>
        <Plus className="h-3.5 w-3.5" /> Tab
      </Button>
      <Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-xs text-violet-500" onClick={() => openTab(true)}>
        <EyeOff className="h-3.5 w-3.5" /> Private
      </Button>
      <Badge variant="outline" className="ml-auto text-[9px] text-muted-foreground" title="Tor routing is a planned later phase — requires bundling the Tor client">
        Tor: coming later
      </Badge>
    </div>
  )
}

function DesktopOnlyNotice() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
        <Monitor className="h-10 w-10 text-muted-foreground/40" />
        <h3 className="text-base font-semibold">Browser is a desktop feature</h3>
        <p className="max-w-md text-sm text-muted-foreground">
          Real browser tabs (any website, true private sessions, and later Tor routing)
          require the LUCIAN WORKSPACE desktop app — web pages cannot host a real browser.
          Build it with <code className="rounded bg-muted px-1">npm run desktop:build</code> and
          install the generated .exe.
        </p>
        <div className="flex gap-2 text-[11px] text-muted-foreground">
          <Badge variant="outline"><Globe className="mr-1 h-3 w-3" /> Normal tabs</Badge>
          <Badge variant="outline"><EyeOff className="mr-1 h-3 w-3" /> Private tabs</Badge>
          <Badge variant="outline"><Shield className="mr-1 h-3 w-3" /> Tor (later phase)</Badge>
        </div>
      </CardContent>
    </Card>
  )
}

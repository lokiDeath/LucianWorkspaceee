"use client"

// LUCIAN Economic Agent — main module view.
// Three-panel layout (blueprint section 101):
//   Chat History | Current Conversation | Agent Context (collapsible)
// Honest states: disabled agent and missing provider keys are surfaced
// clearly with a path to fix them — never faked.

import { useCallback, useEffect, useRef, useState } from "react"
import { Plus, Search, Settings2, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import { AgentSettingsDialog } from "./agent-settings-dialog"
import { AddContextDialog, MemoryViewerDialog } from "./agent-context-dialogs"
import { extractToolCalls, executeWorkspaceTool, WORKSPACE_TOOL_NAMES } from "@/lib/agent/workspace-tools"
import { executeTradingTool, TRADING_TOOL_NAMES } from "@/lib/agent/trading-tools"
import { executeResearchTool, RESEARCH_TOOL_NAMES } from "@/lib/agent/research-tools"
import { executeHostTool, HOST_TOOL_NAMES } from "@/lib/agent/host-tools"
import { ChatColumn, ContextPanel, type AgentStatus, type ChatMessage } from "./agent-chat-panels"

interface Conversation {
  id: string
  title: string
  summary: string | null
  updatedAt: string
  defaultModel: string | null
}

export function EconomicAgent() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState("")
  const [streaming, setStreaming] = useState(false)
  const [streamText, setStreamText] = useState("")
  const [search, setSearch] = useState("")
  const [contextOpen, setContextOpen] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [status, setStatus] = useState<AgentStatus | null>(null)
  const [model, setModel] = useState("auto")
  const [addContextOpen, setAddContextOpen] = useState(false)
  const [memoryOpen, setMemoryOpen] = useState(false)
  const [attachedContext, setAttachedContext] = useState<{ label: string; text: string } | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/agent/settings")
      if (!res.ok) {
        // Session expired or server error — show a definite state, not "…".
        setStatus({ enabled: false, operatingMode: "UNKNOWN", anyKeyConfigured: false })
        return
      }
      const data = await res.json()
      const s = data.settings
      setStatus({
        enabled: s.enabled,
        operatingMode: s.operatingMode,
        anyKeyConfigured: Object.values(s.keys).some((k) => (k as { configured: boolean }).configured),
      })
    } catch {
      setStatus({ enabled: false, operatingMode: "UNKNOWN", anyKeyConfigured: false })
    }
  }, [])

  const refreshConversations = useCallback(async (q?: string) => {
    const res = await fetch(`/api/agent/conversations${q ? `?q=${encodeURIComponent(q)}` : ""}`)
    if (!res.ok) return
    const data = await res.json()
    setConversations(data.conversations)
  }, [])

  useEffect(() => {
    refreshStatus()
    refreshConversations()
  }, [refreshStatus, refreshConversations])

  useEffect(() => {
    const t = setTimeout(() => refreshConversations(search || undefined), 300)
    return () => clearTimeout(t)
  }, [search, refreshConversations])

  // Auto-scroll on new content.
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, streamText])

  const openConversation = async (id: string) => {
    setActiveId(id)
    setMessages([])
    const res = await fetch(`/api/agent/conversations/${id}`)
    if (!res.ok) return
    const data = await res.json()
    setMessages(data.messages)
    if (data.conversation.defaultModel) setModel(data.conversation.defaultModel)
  }

  const newChat = async () => {
    const res = await fetch("/api/agent/conversations", { method: "POST", body: JSON.stringify({}) })
    if (!res.ok) return
    const data = await res.json()
    await refreshConversations()
    setActiveId(data.conversation.id)
    setMessages([])
  }

  const deleteChat = async (id: string) => {
    await fetch(`/api/agent/conversations/${id}`, { method: "DELETE" })
    if (activeId === id) { setActiveId(null); setMessages([]) }
    refreshConversations()
  }

  /** Stream one model turn; returns the full text (or null on error). */
  const streamTurn = async (payload: Record<string, unknown>): Promise<{ text: string; model: string | null } | null> => {
    const controller = new AbortController()
    abortRef.current = controller
    let res: Response
    try {
      res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      })
    } catch (err) {
      if ((err as Error).name !== "AbortError") toast.error("Network error — check your connection.")
      abortRef.current = null
      return null
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: `Error ${res.status}` }))
      toast.error(err.message ?? "Chat failed")
      if (err.error === "AGENT_DISABLED" || err.error === "NO_PROVIDER") setSettingsOpen(true)
      abortRef.current = null
      return null
    }
    const reader = res.body!.getReader()
    const decoder = new TextDecoder()
    let acc = ""
    try {
      for (;;) {
        // Watchdog: if no chunk arrives for 90s, treat the stream as dead
        // instead of hanging forever. The server persists what it received.
        let watchdog: ReturnType<typeof setTimeout> | undefined
        const chunk = await Promise.race([
          reader.read(),
          new Promise<never>((_, reject) => {
            watchdog = setTimeout(() => reject(new Error("STREAM_STALLED")), 90000)
          }),
        ]).finally(() => {
          if (watchdog) clearTimeout(watchdog)
        })
        const { done, value } = chunk
        if (done) break
        acc += decoder.decode(value, { stream: true })
        setStreamText(acc)
      }
    } catch (err) {
      const name = (err as Error).name
      const msg = (err as Error).message
      if (name === "AbortError") {
        // User pressed Stop — keep what streamed so far.
      } else if (msg === "STREAM_STALLED") {
        toast.error("The response stalled. The full reply is saved server-side — reopen the chat to see it.")
      } else {
        toast.error("Stream interrupted — reopen the chat to see the saved reply.")
      }
    } finally {
      abortRef.current = null
    }
    return { text: acc, model: res.headers.get("X-Model-Used") }
  }

  const stopStreaming = () => {
    abortRef.current?.abort()
  }

  /** Run a full exchange (initial payload + tool loop). */
  const runExchange = async (convId: string, initialPayload: Record<string, unknown>) => {
    setStreaming(true)
    setStreamText("")
    try {
      let payload = initialPayload

      // Tool loop: model may request one tool per turn; cap at 8 rounds.
      for (let round = 0; round < 8; round++) {
        const turn = await streamTurn(payload)
        if (!turn) return
        const { cleaned, calls } = extractToolCalls(turn.text)
        if (cleaned.trim()) {
          setMessages((m) => [...m, { id: `a-${Date.now()}-${round}`, role: "ASSISTANT", content: cleaned, modelUsed: turn.model, createdAt: new Date().toISOString() }])
        }
        setStreamText("")
        if (calls.length === 0) break

        // Execute the first requested tool (permission-checked).
        const permRes = await fetch("/api/agent/settings")
        const permData = permRes.ok ? await permRes.json() : null
        const perms = permData?.settings?.permissions ?? {}
        const call = calls[0]
        setMessages((m) => [...m, { id: `t-${Date.now()}-${round}`, role: "TOOL", content: `⚙ Running tool: ${call.name}…`, createdAt: new Date().toISOString() }])
        const isTradingTool = (TRADING_TOOL_NAMES as readonly string[]).includes(call.name)
        const isWorkspaceTool = (WORKSPACE_TOOL_NAMES as readonly string[]).includes(call.name)
        const isResearchTool = (RESEARCH_TOOL_NAMES as readonly string[]).includes(call.name)
        const isHostTool = (HOST_TOOL_NAMES as readonly string[]).includes(call.name)
        const result = isTradingTool
          ? await executeTradingTool(call, { allowPaperTrading: perms.allowPaperTrading ?? false })
          : isWorkspaceTool
            ? await executeWorkspaceTool(call, { allowWorkspace: perms.allowWorkspace ?? false })
            : isResearchTool
              ? await executeResearchTool(call, { allowResearch: perms.allowResearch ?? false })
              : isHostTool
                ? await executeHostTool(call, { allowSelfUpdate: perms.allowSelfUpdate ?? false })
                : { ok: false, output: `Unknown tool "${call.name}".` }
        setMessages((m) => {
          const next = [...m]
          const idx = next.findIndex((msg) => msg.content === `⚙ Running tool: ${call.name}…`)
          if (idx >= 0) next[idx] = { ...next[idx], content: `⚙ ${call.name}: ${result.ok ? "done" : "failed"} — ${result.output.slice(0, 160)}${result.output.length > 160 ? "…" : ""}` }
          return next
        })
        payload = {
          conversationId: convId,
          toolResult: `Tool ${call.name} ${result.ok ? "succeeded" : "FAILED"}:\n${result.output}`,
          model,
        }
      }
      refreshConversations()
    } finally {
      setStreaming(false)
      setStreamText("")
      // Re-sync from the server so local temp IDs are replaced by real IDs
      // (required for Edit) and the view always matches what is persisted.
      try {
        const res = await fetch(`/api/agent/conversations/${convId}`)
        if (res.ok) {
          const data = await res.json()
          setMessages(data.messages)
        }
      } catch { /* keep the local view */ }
    }
  }

  const send = async () => {
    const text = input.trim()
    if (!text || streaming) return
    let convId = activeId
    if (!convId) {
      const res = await fetch("/api/agent/conversations", { method: "POST", body: JSON.stringify({}) })
      const data = await res.json()
      convId = data.conversation.id as string
      setActiveId(convId)
    }
    setInput("")
    setMessages((m) => [...m, { id: `local-${Date.now()}`, role: "USER", content: text, createdAt: new Date().toISOString() }])
    const ctx = attachedContext?.text
    setAttachedContext(null)
    await runExchange(convId!, { conversationId: convId, message: text, model, attachedContext: ctx })
  }

  /** Re-run the model from the last user message (Regenerate button). */
  const regenerate = async () => {
    if (!activeId || streaming) return
    setMessages((m) => {
      const lastUserIdx = m.map((x) => x.role).lastIndexOf("USER")
      return lastUserIdx >= 0 ? m.slice(0, lastUserIdx + 1) : m
    })
    await runExchange(activeId, { conversationId: activeId, regenerate: true, model })
  }

  /** Edit a previously sent user message and resend from that point. */
  const editMessage = async (messageId: string, newText: string) => {
    if (!activeId || streaming || !newText.trim()) return
    setMessages((m) => {
      const idx = m.findIndex((x) => x.id === messageId)
      if (idx < 0) return m
      const next = m.slice(0, idx)
      next.push({ id: `local-${Date.now()}`, role: "USER", content: newText, createdAt: new Date().toISOString() })
      return next
    })
    await runExchange(activeId, { conversationId: activeId, message: newText, editMessageId: messageId, model })
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] min-h-[480px] overflow-hidden rounded-lg border bg-card">
      {/* Chat history panel */}
      <div className="flex w-60 shrink-0 flex-col border-r">
        <div className="flex items-center gap-2 border-b p-2">
          <Button size="sm" className="flex-1 gap-1.5" onClick={newChat}>
            <Plus className="h-3.5 w-3.5" /> New Chat
          </Button>
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setSettingsOpen(true)} title="Agent Settings">
            <Settings2 className="h-4 w-4" />
          </Button>
        </div>
        <div className="border-b p-2">
          <div className="relative">
            <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search chats..." className="h-8 pl-7 text-xs" />
          </div>
        </div>
        <ScrollArea className="flex-1">
          <div className="space-y-0.5 p-1.5">
            {conversations.map((c) => (
              <div
                key={c.id}
                className={cn(
                  "group flex cursor-pointer items-center gap-1 rounded-md px-2 py-1.5 text-xs",
                  activeId === c.id ? "bg-accent font-medium" : "hover:bg-accent/50",
                )}
                onClick={() => openConversation(c.id)}
              >
                <span className="flex-1 truncate">{c.title}</span>
                <button
                  className="hidden shrink-0 rounded p-0.5 text-muted-foreground hover:text-destructive group-hover:block"
                  onClick={(e) => { e.stopPropagation(); deleteChat(c.id) }}
                  title="Delete chat"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
            {conversations.length === 0 && (
              <p className="px-2 py-4 text-center text-[11px] text-muted-foreground">No chats yet</p>
            )}
          </div>
        </ScrollArea>
      </div>

      <ChatColumn
        status={status}
        messages={messages}
        streamText={streamText}
        streaming={streaming}
        input={input}
        setInput={setInput}
        send={send}
        stop={stopStreaming}
        regenerate={regenerate}
        editMessage={editMessage}
        model={model}
        setModel={setModel}
        scrollRef={scrollRef}
        openSettings={() => setSettingsOpen(true)}
        contextOpen={contextOpen}
        setContextOpen={setContextOpen}
        attachedContext={attachedContext?.label ?? null}
        clearAttached={() => setAttachedContext(null)}
        openAddContext={() => setAddContextOpen(true)}
        openMemory={() => setMemoryOpen(true)}
      />

      {contextOpen && <ContextPanel status={status} />}

      <AgentSettingsDialog open={settingsOpen} onOpenChange={(o) => { setSettingsOpen(o); if (!o) refreshStatus() }} />
      <AddContextDialog
        open={addContextOpen}
        onOpenChange={setAddContextOpen}
        currentId={activeId}
        onAttach={(label, text) => setAttachedContext({ label, text })}
      />
      <MemoryViewerDialog open={memoryOpen} onOpenChange={setMemoryOpen} />
    </div>
  )
}

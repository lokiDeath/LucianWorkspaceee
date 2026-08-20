"use client"

// Economic Agent — conversation column + context panel.

import { useCallback, useEffect, useRef, useState, type RefObject } from "react"
import {
  Bot, Send, Loader2, PanelRightClose, PanelRightOpen,
  AlertTriangle, Power, Brain, Paperclip, X,
  Copy, Check, RefreshCw, Pencil, Square,
} from "lucide-react"
import ReactMarkdown from "react-markdown"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { AVAILABLE_MODELS } from "@/lib/agent/providers"

export interface AgentStatus {
  enabled: boolean
  operatingMode: string
  anyKeyConfigured: boolean
}

export interface ChatMessage {
  id: string
  role: string
  content: string
  modelUsed?: string | null
  createdAt: string
}

export function ChatColumn(props: {
  status: AgentStatus | null
  messages: ChatMessage[]
  streamText: string
  streaming: boolean
  input: string
  setInput: (v: string) => void
  send: () => void
  stop: () => void
  regenerate: () => void
  editMessage: (messageId: string, newText: string) => void
  model: string
  setModel: (m: string) => void
  scrollRef: RefObject<HTMLDivElement | null>
  openSettings: () => void
  contextOpen: boolean
  setContextOpen: (o: boolean) => void
  attachedContext: string | null
  clearAttached: () => void
  openAddContext: () => void
  openMemory: () => void
}) {
  const { status } = props
  const blocked = status !== null && (!status.enabled || !status.anyKeyConfigured)

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {/* Header */}
      <div className="flex h-11 shrink-0 items-center justify-between border-b px-3">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Bot className="h-3.5 w-3.5" />
          </div>
          <span className="text-sm font-semibold">Economic Agent</span>
          {status && (
            <Badge
              variant="outline"
              className={cn(
                "text-[10px]",
                status.enabled ? "border-emerald-500/40 text-emerald-600" : "border-zinc-500/40 text-muted-foreground",
              )}
            >
              {status.enabled ? status.operatingMode : "OFF"}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={props.openMemory} title="Economic Memory">
            <Brain className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={() => props.setContextOpen(!props.contextOpen)}
            title={props.contextOpen ? "Hide context panel" : "Show context panel"}
          >
            {props.contextOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Honest status banners */}
      {status && !status.enabled && (
        <div className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          <Power className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1">The Economic Agent is disabled. Everything else in LUCIAN keeps working normally.</span>
          <Button size="sm" variant="outline" className="h-6 text-[11px]" onClick={props.openSettings}>Enable</Button>
        </div>
      )}
      {status && status.enabled && !status.anyKeyConfigured && (
        <div className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1">No AI provider connected — add an OpenRouter, DeepSeek, or OpenAI API key.</span>
          <Button size="sm" variant="outline" className="h-6 text-[11px]" onClick={props.openSettings}>Connect</Button>
        </div>
      )}

      {/* Attached context chip */}
      {props.attachedContext && (
        <div className="flex items-center gap-2 border-b bg-primary/5 px-3 py-1.5">
          <Paperclip className="h-3 w-3 text-primary" />
          <span className="flex-1 truncate text-[11px]">
            Context attached: <strong>{props.attachedContext}</strong> (sent with your next message)
          </span>
          <button onClick={props.clearAttached} className="rounded p-0.5 hover:bg-accent" title="Remove attached context">
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      <ChatBody {...props} blocked={blocked} />
    </div>
  )
}

function ChatBody(props: {
  messages: ChatMessage[]
  streamText: string
  streaming: boolean
  input: string
  setInput: (v: string) => void
  send: () => void
  stop: () => void
  regenerate: () => void
  editMessage: (messageId: string, newText: string) => void
  model: string
  setModel: (m: string) => void
  openAddContext: () => void
  scrollRef: RefObject<HTMLDivElement | null>
  blocked: boolean
}) {
  // Index of the last assistant message — Copy/Regenerate actions live there.
  const lastAssistantId = [...props.messages].reverse().find((m) => m.role === "ASSISTANT")?.id ?? null
  return (
    <>
      {/* Messages */}
      <div ref={props.scrollRef} className="flex-1 overflow-y-auto px-4 py-4">
        {props.messages.length === 0 && !props.streamText ? (
          <div className="flex h-full items-center justify-center">
            <div className="max-w-md text-center">
              <Bot className="mx-auto h-10 w-10 text-muted-foreground/40" />
              <h3 className="mt-3 text-sm font-semibold">LUCIAN Economic Agent</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Research opportunities, analyze markets, plan businesses, and (as
                capabilities roll out) build software and manage capital — all under
                your permissions. Start by asking anything.
              </p>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-4">
            {props.messages.map((m) => (
              <MessageBubble
                key={m.id}
                message={m}
                isLastAssistant={m.id === lastAssistantId && !props.streaming}
                onRegenerate={props.regenerate}
                onEdit={m.role === "USER" && !props.streaming ? props.editMessage : undefined}
              />
            ))}
            {props.streamText && (
              <MessageBubble
                message={{ id: "stream", role: "ASSISTANT", content: props.streamText, createdAt: "" }}
                streaming
              />
            )}
            {props.streaming && !props.streamText && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…
              </div>
            )}
          </div>
        )}
      </div>

      {/* Composer — GitHub "Ask anything" style: one rounded box with the
          textarea on top and the control row (context, model, send) inside. */}
      <div className="shrink-0 border-t p-3">
        <div className="mx-auto max-w-3xl">
          <div className="rounded-xl border bg-background shadow-sm transition-colors focus-within:border-primary/50">
            <Textarea
              value={props.input}
              onChange={(e) => props.setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  props.send()
                }
              }}
              placeholder={props.blocked ? "Enable the agent and connect a provider to chat…" : "Ask anything — the agent can research, build, trade, and update LUCIAN itself…"}
              className="max-h-48 min-h-[52px] resize-none border-0 bg-transparent px-3.5 pt-3 text-sm shadow-none focus-visible:ring-0"
              disabled={props.streaming}
            />
            <div className="flex items-center justify-between gap-2 px-2 pb-2">
              <div className="flex items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-muted-foreground"
                  onClick={props.openAddContext}
                  title="Add context (chats, projects, memory)"
                >
                  <Paperclip className="h-3.5 w-3.5" />
                </Button>
                <select
                  value={props.model}
                  onChange={(e) => props.setModel(e.target.value)}
                  className="h-7 rounded-md border-0 bg-transparent px-1.5 text-xs text-muted-foreground hover:bg-accent"
                  title="Model (Auto = smart routing)"
                >
                  {AVAILABLE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </div>
              {props.streaming ? (
                <Button onClick={props.stop} size="icon" variant="outline" className="h-8 w-8 shrink-0" title="Stop generating">
                  <Square className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <Button onClick={props.send} disabled={!props.input.trim() || props.blocked} size="icon" className="h-8 w-8 shrink-0" title="Send (Enter)">
                  <Send className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
          <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
            Enter to send · Shift+Enter for a new line
          </p>
        </div>
      </div>
    </>
  )
}

function MessageBubble({ message, streaming, isLastAssistant, onRegenerate, onEdit }: {
  message: ChatMessage
  streaming?: boolean
  isLastAssistant?: boolean
  onRegenerate?: () => void
  onEdit?: (messageId: string, newText: string) => void
}) {
  const isUser = message.role === "USER"
  const [copied, setCopied] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState(message.content)
  const editRef = useRef<HTMLTextAreaElement>(null)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* clipboard unavailable */ }
  }

  // Tool execution notices render as a compact status line, not a bubble.
  if (message.role === "TOOL") {
    return (
      <div className="flex justify-center">
        <span className="max-w-[90%] truncate rounded-full border bg-muted/60 px-3 py-1 font-mono text-[10px] text-muted-foreground">
          {message.content}
        </span>
      </div>
    )
  }

  if (isUser && editing) {
    return (
      <div className="flex justify-end">
        <div className="w-[85%] rounded-lg border bg-background p-2">
          <Textarea
            ref={editRef}
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            className="min-h-[60px] resize-none text-sm"
            autoFocus
          />
          <div className="mt-1.5 flex justify-end gap-1.5">
            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { setEditing(false); setEditText(message.content) }}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="h-7 text-xs"
              disabled={!editText.trim()}
              onClick={() => { setEditing(false); onEdit?.(message.id, editText.trim()) }}
            >
              Save & Resend
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={cn("group flex flex-col", isUser ? "items-end" : "items-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm",
          isUser ? "bg-primary text-primary-foreground" : "bg-muted",
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap">{message.content}</p>
        ) : (
          <div className="prose prose-sm dark:prose-invert max-w-none [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-black/80 [&_pre]:p-3 [&_pre]:text-xs [&_pre]:text-green-300 [&_table]:text-xs">
            <ReactMarkdown>{message.content}</ReactMarkdown>
            {streaming && <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-foreground/60" />}
          </div>
        )}
      </div>
      {/* Action row: Copy on all finished messages; Regenerate on the last
          assistant reply; Edit on user messages. Model badge on assistant. */}
      {!streaming && (
        <div className={cn(
          "mt-1 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100",
          isUser ? "flex-row-reverse" : "flex-row",
        )}>
          <button onClick={copy} className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground" title="Copy">
            {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
          </button>
          {!isUser && isLastAssistant && onRegenerate && (
            <button onClick={onRegenerate} className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground" title="Regenerate response">
              <RefreshCw className="h-3 w-3" />
            </button>
          )}
          {isUser && onEdit && (
            <button onClick={() => { setEditText(message.content); setEditing(true) }} className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit & resend">
              <Pencil className="h-3 w-3" />
            </button>
          )}
          {!isUser && message.modelUsed && (
            <span className="ml-1 text-[10px] text-muted-foreground">{message.modelUsed}</span>
          )}
        </div>
      )}
    </div>
  )
}

interface TaskLite {
  id: string
  title: string
  status: string
  progress: number
}

interface ApprovalLite {
  id: string
  actionType: string
  description: string
  amount: number | null
  riskLevel: string
}

export function ContextPanel({ status }: { status: AgentStatus | null }) {
  const [tasks, setTasks] = useState<TaskLite[]>([])
  const [approvals, setApprovals] = useState<ApprovalLite[]>([])
  const [agentCapital, setAgentCapital] = useState<number | null>(null)
  const [host, setHost] = useState<{ available: boolean; sourceRoot: string | null } | null>(null)

  useEffect(() => {
    import("@/lib/agent/host-tools").then(({ hostInfo }) => hostInfo().then(setHost)).catch(() => undefined)
  }, [])

  const refresh = useCallback(async () => {
    const [tRes, aRes, trRes] = await Promise.all([
      fetch("/api/agent/tasks").catch(() => null),
      fetch("/api/agent/approvals").catch(() => null),
      fetch("/api/treasury").catch(() => null),
    ])
    if (tRes?.ok) {
      const d = await tRes.json()
      setTasks(
        (d.tasks as TaskLite[]).filter((t) =>
          ["PLANNING", "RUNNING", "WAITING_FOR_APPROVAL", "PAUSED"].includes(t.status),
        ).slice(0, 6),
      )
    }
    if (aRes?.ok) {
      const d = await aRes.json()
      setApprovals((d.approvals as ApprovalLite[]).slice(0, 5))
    }
    if (trRes?.ok) {
      const d = await trRes.json()
      setAgentCapital(d.agentCapitalTotal ?? 0)
    }
  }, [])

  useEffect(() => {
    refresh()
    const iv = setInterval(refresh, 15000)
    return () => clearInterval(iv)
  }, [refresh])

  const decide = async (id: string, decision: "APPROVED" | "REJECTED") => {
    await fetch("/api/agent/approvals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, decision }),
    })
    refresh()
  }

  return (
    <div className="hidden w-60 shrink-0 flex-col overflow-y-auto border-l lg:flex">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
        <Brain className="h-4 w-4 text-muted-foreground" />
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Agent Context</span>
      </div>
      <div className="space-y-3 p-3 text-xs">
        <ContextRow label="Status" value={status ? (status.enabled ? "Active" : "Disabled") : "…"} />
        <ContextRow label="Mode" value={status?.operatingMode ?? "…"} />
        <ContextRow label="Provider" value={status ? (status.anyKeyConfigured ? "Connected" : "Not connected") : "…"} />

        {/* Approvals needing decision */}
        <div>
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Approvals Needed {approvals.length > 0 && <span className="text-amber-500">({approvals.length})</span>}
          </p>
          {approvals.length === 0 ? (
            <p className="mt-0.5 text-[11px] text-muted-foreground">None pending</p>
          ) : (
            <div className="mt-1 space-y-1.5">
              {approvals.map((a) => (
                <div key={a.id} className="rounded-md border border-amber-500/30 bg-amber-500/5 p-2">
                  <p className="text-[11px] font-medium">{a.actionType}</p>
                  <p className="line-clamp-2 text-[10px] text-muted-foreground">{a.description}</p>
                  {a.amount !== null && <p className="text-[10px] font-semibold">${a.amount.toFixed(2)}</p>}
                  <div className="mt-1 flex gap-1">
                    <button onClick={() => decide(a.id, "APPROVED")} className="flex-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-medium text-white hover:bg-emerald-700">Approve</button>
                    <button onClick={() => decide(a.id, "REJECTED")} className="flex-1 rounded bg-destructive px-1.5 py-0.5 text-[10px] font-medium text-white hover:opacity-90">Reject</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active tasks */}
        <div>
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Current Tasks</p>
          {tasks.length === 0 ? (
            <p className="mt-0.5 text-[11px] text-muted-foreground">No active tasks</p>
          ) : (
            <div className="mt-1 space-y-1.5">
              {tasks.map((t) => (
                <div key={t.id} className="rounded-md border p-2">
                  <p className="line-clamp-1 text-[11px] font-medium">{t.title}</p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${t.progress}%` }} />
                    </div>
                    <span className="text-[9px] text-muted-foreground">{t.status.replace(/_/g, " ").toLowerCase()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <ContextRow
          label="Agent Capital"
          value={agentCapital === null ? "…" : agentCapital > 0 ? `$${agentCapital.toFixed(2)} allocated` : "None allocated (set pools in Treasury)"}
        />
        {/* Host / self-update status — honest per environment. */}
        <div>
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Host Access</p>
          {host === null ? (
            <p className="mt-0.5 text-[11px] text-muted-foreground">Web version — host tools &amp; self-update need the desktop app</p>
          ) : host.available ? (
            <>
              <p className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">Desktop — self-update ready</p>
              <p className="truncate text-[10px] text-muted-foreground" title={host.sourceRoot ?? ""}>{host.sourceRoot}</p>
              <button
                onClick={() => import("@/lib/agent/host-tools").then(({ restartDesktopApp }) => restartDesktopApp())}
                className="mt-1 w-full rounded border px-1.5 py-1 text-[10px] font-medium hover:bg-accent"
                title="Restart LUCIAN to apply source changes"
              >
                Restart App (apply updates)
              </button>
            </>
          ) : (
            <p className="mt-0.5 text-[11px] text-amber-600 dark:text-amber-400">Desktop — LUCIAN source folder not found</p>
          )}
        </div>
        <div className="rounded-md bg-muted/50 p-2.5 text-[11px] leading-relaxed text-muted-foreground">
          Active tools: workspace (build/run projects), research, paper trading
          — and on the desktop app: host commands + LUCIAN self-update. Each is
          gated by its own permission switch in Agent Settings.
        </div>
      </div>
    </div>
  )
}

function ContextRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-medium">{value}</p>
    </div>
  )
}

"use client"

// Add Context dialog (attach another chat's context to the current message)
// and the Economic Memory viewer (inspect / edit / forget).

import { useCallback, useEffect, useState } from "react"
import { MessageSquarePlus, Brain, Trash2, Loader2 } from "lucide-react"
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { toast } from "sonner"

interface ConversationLite { id: string; title: string; summary: string | null }

export function AddContextDialog({
  open, onOpenChange, onAttach, currentId,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  onAttach: (label: string, text: string) => void
  currentId: string | null
}) {
  const [chats, setChats] = useState<ConversationLite[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    fetch("/api/agent/conversations")
      .then((r) => r.json())
      .then((d) => setChats((d.conversations ?? []).filter((c: ConversationLite) => c.id !== currentId)))
      .catch(() => undefined)
  }, [open, currentId])

  const attachChat = async (chat: ConversationLite) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/agent/conversations/${chat.id}`)
      const data = await res.json()
      const messages = (data.messages ?? []) as { role: string; content: string }[]
      const text = [
        `Context from chat "${chat.title}":`,
        chat.summary ? `Summary:\n${chat.summary}` : "",
        "Recent messages:",
        ...messages.slice(-10).map((m) => `${m.role}: ${m.content.slice(0, 500)}`),
      ].filter(Boolean).join("\n\n")
      onAttach(chat.title, text)
      onOpenChange(false)
      toast.success(`Attached context from "${chat.title}"`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquarePlus className="h-4 w-4" /> Add Context
          </DialogTitle>
          <DialogDescription>
            Attach another chat&apos;s context to your next message. The agent will
            see its summary and recent messages.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-72">
          <div className="space-y-1">
            {chats.map((c) => (
              <button
                key={c.id}
                disabled={loading}
                onClick={() => attachChat(c)}
                className="w-full rounded-md border px-3 py-2 text-left text-xs hover:bg-accent"
              >
                <span className="font-medium">{c.title}</span>
                {c.summary && (
                  <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">{c.summary.split("\n").pop()}</p>
                )}
              </button>
            ))}
            {chats.length === 0 && (
              <p className="py-6 text-center text-xs text-muted-foreground">No other chats to attach.</p>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}

interface MemoryRow {
  id: string
  category: string
  key: string
  value: string
  updatedAt: string
}

export function MemoryViewerDialog({
  open, onOpenChange,
}: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [memories, setMemories] = useState<MemoryRow[]>([])
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(false)

  const load = useCallback(async (q?: string) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/agent/memory${q ? `?q=${encodeURIComponent(q)}` : ""}`)
      if (!res.ok) return
      const data = await res.json()
      setMemories(data.memories)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { if (open) load() }, [open, load])
  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => load(search || undefined), 300)
    return () => clearTimeout(t)
  }, [search, open, load])

  const forget = async (id: string) => {
    await fetch(`/api/agent/memory?id=${id}`, { method: "DELETE" })
    load(search || undefined)
    toast.success("Memory removed")
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Brain className="h-4 w-4" /> Economic Memory
          </DialogTitle>
          <DialogDescription>
            Everything the agent has stored about you. You can remove anything —
            the agent forgets it permanently.
          </DialogDescription>
        </DialogHeader>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search memory..."
          className="h-8 text-xs"
        />
        <ScrollArea className="max-h-80">
          {loading ? (
            <div className="flex justify-center py-6"><Loader2 className="h-4 w-4 animate-spin" /></div>
          ) : (
            <div className="space-y-1.5">
              {memories.map((m) => (
                <div key={m.id} className="flex items-start gap-2 rounded-md border px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="secondary" className="text-[9px]">{m.category}</Badge>
                      <span className="truncate text-xs font-medium">{m.key}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{m.value}</p>
                  </div>
                  <Button size="icon" variant="ghost" className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive" onClick={() => forget(m.id)} title="Forget">
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
              {memories.length === 0 && (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No memories yet. The agent stores durable facts as you chat.
                </p>
              )}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}

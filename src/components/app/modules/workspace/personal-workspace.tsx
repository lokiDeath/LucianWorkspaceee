"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  NotebookPen, Plus, Search, Folder, FolderOpen, Trash2, Pin, PinOff,
  Archive, FileText, Lightbulb, BookMarked, Target, Tag,
} from "lucide-react"
import { toast } from "sonner"

type Note = {
  id: string
  title: string
  content: string
  type: string
  tags: string
  pinned: boolean
  archived: boolean
  folderId: string | null
  createdAt: string
  updatedAt: string
}
type Folder_ = {
  id: string
  name: string
  color: string
  icon: string | null
}

const TYPE_META: Record<string, { label: string; icon: any; color: string }> = {
  note: { label: "Note", icon: FileText, color: "text-sky-500" },
  idea: { label: "Idea", icon: Lightbulb, color: "text-amber-500" },
  book: { label: "Book Summary", icon: BookMarked, color: "text-violet-500" },
  goal: { label: "Goal", icon: Target, color: "text-emerald-500" },
}

export function PersonalWorkspace() {
  const [notes, setNotes] = useState<Note[]>([])
  const [folders, setFolders] = useState<Folder_[]>([])
  const [filter, setFilter] = useState<"all" | "pinned" | "archived" | string>("all")
  const [q, setQ] = useState("")
  const [selected, setSelected] = useState<Note | null>(null)
  const [newFolderOpen, setNewFolderOpen] = useState(false)
  const [newFolderName, setNewFolderName] = useState("")

  const load = useCallback(async () => {
    const r = await fetch("/api/notes?archived=0", { cache: "no-store" })
    const f = await fetch("/api/folders", { cache: "no-store" })
    const d = await r.json()
    const fd = await f.json()
    setNotes(d.notes || [])
    setFolders(fd.folders || [])
  }, [])

  useEffect(() => { load() }, [load])

  // filter
  let visible = notes
  if (filter === "pinned") visible = visible.filter((n) => n.pinned)
  else if (filter === "archived") visible = visible.filter((n) => n.archived)
  else if (filter === "all") /* nothing */ {}
  else visible = visible.filter((n) => n.type === filter)
  if (q) {
    const ql = q.toLowerCase()
    visible = visible.filter((n) => n.title.toLowerCase().includes(ql) || n.content.toLowerCase().includes(ql) || n.tags.toLowerCase().includes(ql))
  }

  async function createNote(type: string = "note") {
    const r = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Untitled", content: "", type, tags: "" }),
    })
    if (r.ok) {
      const j = await r.json()
      await load()
      setSelected(j.note)
      toast.success("Note created")
    }
  }

  async function updateNote(id: string, patch: Partial<Note>) {
    // optimistic
    setNotes((ns) => ns.map((n) => (n.id === id ? { ...n, ...patch } : n)))
    setSelected((s) => (s && s.id === id ? { ...s, ...patch } : s))
    await fetch("/api/notes", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    })
  }

  async function deleteNote(id: string) {
    if (!confirm("Delete this note?")) return
    await fetch("/api/notes", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    })
    if (selected?.id === id) setSelected(null)
    load()
    toast.success("Note deleted")
  }

  async function createFolder() {
    if (!newFolderName.trim()) return
    const r = await fetch("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newFolderName }),
    })
    if (r.ok) {
      setNewFolderName("")
      setNewFolderOpen(false)
      load()
      toast.success("Folder created")
    }
  }

  const stats = {
    total: notes.length,
    pinned: notes.filter((n) => n.pinned).length,
    ideas: notes.filter((n) => n.type === "idea").length,
    goals: notes.filter((n) => n.type === "goal").length,
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Personal Knowledge Workspace</h2>
          <p className="text-sm text-muted-foreground">Notes, folders, ideas, book summaries, and goals — all in one place.</p>
        </div>
        <Button onClick={() => createNote("note")} size="sm">
          <Plus className="h-4 w-4 mr-1" />
          New note
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MiniStat label="Total" value={stats.total} icon={NotebookPen} color="text-primary" />
        <MiniStat label="Pinned" value={stats.pinned} icon={Pin} color="text-amber-500" />
        <MiniStat label="Ideas" value={stats.ideas} icon={Lightbulb} color="text-rose-500" />
        <MiniStat label="Goals" value={stats.goals} icon={Target} color="text-emerald-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar: folders & filters */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Library</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <FilterBtn active={filter === "all"} onClick={() => setFilter("all")} icon={FileText} label="All notes" count={notes.length} />
            <FilterBtn active={filter === "pinned"} onClick={() => setFilter("pinned")} icon={Pin} label="Pinned" count={stats.pinned} />
            <FilterBtn active={filter === "idea"} onClick={() => setFilter("idea")} icon={Lightbulb} label="Ideas" count={stats.ideas} />
            <FilterBtn active={filter === "book"} onClick={() => setFilter("book")} icon={BookMarked} label="Books" count={notes.filter((n) => n.type === "book").length} />
            <FilterBtn active={filter === "goal"} onClick={() => setFilter("goal")} icon={Target} label="Goals" count={stats.goals} />
            <FilterBtn active={filter === "archived"} onClick={() => setFilter("archived")} icon={Archive} label="Archived" count={notes.filter((n) => n.archived).length} />

            <div className="border-t my-2" />

            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Folders</span>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setNewFolderOpen((v) => !v)}>
                <Plus className="h-3 w-3" />
              </Button>
            </div>

            {newFolderOpen && (
              <div className="flex gap-1 mb-2">
                <Input
                  placeholder="Folder name"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && createFolder()}
                  className="h-8 text-xs"
                  autoFocus
                />
                <Button size="sm" variant="secondary" className="h-8 px-2" onClick={createFolder}>OK</Button>
              </div>
            )}

            {folders.map((f) => (
              <button
                key={f.id}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Folder className="h-3.5 w-3.5" style={{ color: f.color }} />
                <span className="truncate flex-1 text-left">{f.name}</span>
              </button>
            ))}
          </CardContent>
        </Card>

        {/* Notes list */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} className="h-8 pl-8 text-sm" />
            </div>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[60vh]">
              {visible.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No notes match</p>
              ) : (
                <ul className="space-y-1">
                  {visible.map((n) => {
                    const Icon = TYPE_META[n.type]?.icon || FileText
                    return (
                      <li key={n.id}>
                        <button
                          onClick={() => setSelected(n)}
                          className={`group w-full text-left rounded-md border p-2.5 transition-colors hover:bg-accent/40 ${selected?.id === n.id ? "border-primary bg-primary/5" : ""}`}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <Icon className={`h-3.5 w-3.5 ${TYPE_META[n.type]?.color || ""}`} />
                            <span className="text-sm font-medium truncate flex-1">{n.title || "Untitled"}</span>
                            {n.pinned && <Pin className="h-3 w-3 text-amber-500" />}
                          </div>
                          {n.content && <p className="text-xs text-muted-foreground line-clamp-2">{n.content}</p>}
                          <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
                            <span>{new Date(n.updatedAt).toLocaleDateString()}</span>
                            {n.tags && <span className="truncate">#{n.tags.split(",")[0]}</span>}
                          </div>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Editor */}
        <Card className="lg:col-span-2">
          {!selected ? (
            <CardContent className="py-16 text-center text-muted-foreground">
              <NotebookPen className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">Select a note to edit, or create a new one.</p>
            </CardContent>
          ) : (
            <>
              <CardHeader className="pb-3">
                <div className="flex items-start gap-2">
                  <Input
                    value={selected.title}
                    onChange={(e) => updateNote(selected.id, { title: e.target.value })}
                    className="text-lg font-semibold border-0 px-0 h-auto focus-visible:ring-0"
                  />
                  <Button variant="ghost" size="icon" className="shrink-0" onClick={() => updateNote(selected.id, { pinned: !selected.pinned })}>
                    {selected.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                  </Button>
                  <Button variant="ghost" size="icon" className="shrink-0 text-rose-500" onClick={() => deleteNote(selected.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <Select value={selected.type} onValueChange={(v) => updateNote(selected.id, { type: v })}>
                    <SelectTrigger className="h-7 w-32 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(TYPE_META).map(([k, v]) => (
                        <SelectItem key={k} value={k}>{v.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selected.folderId && (
                    <Badge variant="outline" className="text-[10px]">
                      <FolderOpen className="h-3 w-3 mr-1" />
                      {folders.find((f) => f.id === selected.folderId)?.name}
                    </Badge>
                  )}
                  <span className="text-xs text-muted-foreground ml-auto">
                    Updated {new Date(selected.updatedAt).toLocaleString()}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs flex items-center gap-1"><Tag className="h-3 w-3" /> Tags (comma-separated)</Label>
                  <Input
                    value={selected.tags}
                    onChange={(e) => updateNote(selected.id, { tags: e.target.value })}
                    placeholder="work, idea, todo"
                    className="text-sm"
                  />
                </div>
                <Textarea
                  value={selected.content}
                  onChange={(e) => updateNote(selected.id, { content: e.target.value })}
                  placeholder="Start writing…"
                  className="min-h-[50vh] resize-none text-sm leading-relaxed"
                />
                <div className="flex items-center justify-end gap-2">
                  <Button variant="ghost" size="sm" onClick={() => updateNote(selected.id, { archived: true })}>
                    <Archive className="h-3.5 w-3.5 mr-1" /> Archive
                  </Button>
                </div>
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </div>
  )
}

function MiniStat({ label, value, icon: Icon, color }: { label: string; value: number; icon: any; color: string }) {
  return (
    <Card>
      <CardContent className="p-3 flex items-center gap-3">
        <Icon className={`h-5 w-5 ${color}`} />
        <div>
          <div className="text-xl font-bold leading-none">{value}</div>
          <div className="text-xs text-muted-foreground">{label}</div>
        </div>
      </CardContent>
    </Card>
  )
}

function FilterBtn({ active, onClick, icon: Icon, label, count }: { active: boolean; onClick: () => void; icon: any; label: string; count: number }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}
    >
      <Icon className="h-3.5 w-3.5" />
      <span className="flex-1 text-left">{label}</span>
      <span className="text-xs opacity-70">{count}</span>
    </button>
  )
}

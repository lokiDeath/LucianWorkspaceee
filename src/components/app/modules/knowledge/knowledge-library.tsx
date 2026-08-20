"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { BookOpen, ChevronLeft, ChevronRight, CheckCircle2, Circle, Lightbulb, Quote, Highlighter, Notebook } from "lucide-react"
import { toast } from "sonner"

type Item = {
  id: string
  category: string
  title: string
  author: string
  summary: string
  content: string
  estimatedMinutes: number
  keyIdeas: string[]
}
type Category = { id: string; label: string }
type Progress_ = {
  itemId: string
  status: string
  progress: number
  notes?: string | null
  highlights?: string | null
  quotes?: string | null
}

const CAT_META: Record<string, { color: string; icon: any }> = {
  philosophy: { color: "text-violet-500", icon: Lightbulb },
  psychology: { color: "text-rose-500", icon: Lightbulb },
  strategy: { color: "text-amber-500", icon: Lightbulb },
  leadership: { color: "text-emerald-500", icon: Lightbulb },
  history: { color: "text-sky-500", icon: Lightbulb },
  development: { color: "text-teal-500", icon: Lightbulb },
}

export function KnowledgeLibrary() {
  const [items, setItems] = useState<Item[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [active, setActive] = useState<Item | null>(null)
  const [progress, setProgress] = useState<Record<string, Progress_>>({})
  const [filter, setFilter] = useState<string>("all")

  const load = useCallback(async () => {
    const r = await fetch("/api/knowledge")
    const d = await r.json()
    setItems(d.items || [])
    setCategories(d.categories || [])
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = filter === "all" ? items : items.filter((i) => i.category === filter)

  if (active) {
    return (
      <ItemReader
        item={active}
        progress={progress[active.id]}
        onBack={() => setActive(null)}
        onProgress={async (patch) => {
          const r = await fetch("/api/knowledge", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemId: active.id, ...patch }),
          })
          if (r.ok) {
            const j = await r.json()
            setProgress((p) => ({ ...p, [active.id]: j.progress }))
          }
        }}
      />
    )
  }

  const totalDone = Object.values(progress).filter((p) => p.status === "read").length
  const totalPct = items.length ? Math.round((totalDone / items.length) * 100) : 0

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Knowledge Library</h2>
        <p className="text-sm text-muted-foreground">Curated reading across philosophy, psychology, strategy, leadership, history, and personal development.</p>
      </div>

      <Card>
        <CardContent className="p-4 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <BookOpen className="h-6 w-6 text-primary" />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm font-medium">Library progress</span>
              <span className="text-xs text-muted-foreground">{totalDone}/{items.length} items read</span>
            </div>
            <Progress value={totalPct} className="h-2" />
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button variant={filter === "all" ? "default" : "outline"} size="sm" onClick={() => setFilter("all")}>All</Button>
        {categories.map((c) => {
          const Icon = CAT_META[c.id]?.icon || BookOpen
          return (
            <Button key={c.id} variant={filter === c.id ? "default" : "outline"} size="sm" onClick={() => setFilter(c.id)} className="gap-1.5">
              <Icon className={`h-3.5 w-3.5 ${filter === c.id ? "" : CAT_META[c.id]?.color}`} />
              {c.label}
            </Button>
          )
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item) => {
          const p = progress[item.id]
          const done = p?.status === "read"
          const Icon = CAT_META[item.category]?.icon || BookOpen
          return (
            <Card key={item.id} className="hover:border-primary/40 transition-colors flex flex-col">
              <CardHeader>
                <div className="flex items-center gap-2 mb-1">
                  <Icon className={`h-4 w-4 ${CAT_META[item.category]?.color}`} />
                  <Badge variant="outline" className="text-[10px] uppercase">{item.category}</Badge>
                  <span className="text-xs text-muted-foreground ml-auto">{item.estimatedMinutes} min</span>
                </div>
                <CardTitle className="text-base leading-tight">{item.title}</CardTitle>
                <CardDescription>by {item.author}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                <p className="text-sm text-muted-foreground line-clamp-3">{item.summary}</p>
                {p && p.progress > 0 && (
                  <div className="mt-3">
                    <Progress value={p.progress} className="h-1" />
                    <span className="text-xs text-muted-foreground">{p.progress}% · {p.status}</span>
                  </div>
                )}
              </CardContent>
              <CardFooter className="border-t pt-3">
                <Button variant="ghost" size="sm" className="w-full" onClick={() => setActive(item)}>
                  {done ? "Review" : p?.status === "reading" ? "Continue reading" : "Start reading"}
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </CardFooter>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

function ItemReader({
  item, progress, onBack, onProgress,
}: {
  item: Item
  progress?: Progress_
  onBack: () => void
  onProgress: (patch: Partial<Progress_>) => void
}) {
  const [notes, setNotes] = useState(progress?.notes || "")
  const [highlights, setHighlights] = useState(progress?.highlights || "")
  const [quotes, setQuotes] = useState(progress?.quotes || "")
  const [saveTimer, setSaveTimer] = useState<any>(null)

  function scheduleSave(field: "notes" | "highlights" | "quotes", value: string) {
    if (saveTimer) clearTimeout(saveTimer)
    const t = setTimeout(() => {
      onProgress({ [field]: value } as any)
      toast.success("Saved")
    }, 800)
    setSaveTimer(t)
  }

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ChevronLeft className="h-4 w-4 mr-1" />
        Back to library
      </Button>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <Badge variant="outline" className="text-[10px] uppercase">{item.category}</Badge>
            <Badge variant="outline" className="text-[10px]">{item.estimatedMinutes} min read</Badge>
          </div>
          <CardTitle className="text-2xl">{item.title}</CardTitle>
          <CardDescription>by {item.author}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap text-foreground/90 leading-relaxed">
            {item.content}
          </div>

          <div className="mt-6 rounded-lg border bg-amber-500/5 p-4">
            <h4 className="text-sm font-medium mb-2 flex items-center gap-1.5">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              Key Ideas
            </h4>
            <ul className="space-y-1 text-sm">
              {item.keyIdeas.map((k, i) => <li key={i} className="flex items-start gap-2"><span className="text-amber-500">•</span><span>{k}</span></li>)}
            </ul>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => onProgress({ status: "reading", progress: 50 })}>
              Mark as reading
            </Button>
            <Button size="sm" onClick={() => onProgress({ status: "read", progress: 100 })}>
              <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
              Mark as read
            </Button>
            {progress?.status && (
              <Badge variant="secondary" className="ml-auto capitalize">{progress.status} · {progress.progress}%</Badge>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-1.5"><Notebook className="h-4 w-4" /> Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Your thoughts…"
              value={notes}
              onChange={(e) => { setNotes(e.target.value); scheduleSave("notes", e.target.value) }}
              className="h-32 text-sm resize-none"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-1.5"><Highlighter className="h-4 w-4" /> Highlights</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Highlighted passages…"
              value={highlights}
              onChange={(e) => { setHighlights(e.target.value); scheduleSave("highlights", e.target.value) }}
              className="h-32 text-sm resize-none"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-1.5"><Quote className="h-4 w-4" /> Quotes</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Memorable quotes…"
              value={quotes}
              onChange={(e) => { setQuotes(e.target.value); scheduleSave("quotes", e.target.value) }}
              className="h-32 text-sm resize-none"
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

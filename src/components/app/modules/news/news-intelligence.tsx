"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Search, Bookmark, BookmarkCheck, Newspaper, ExternalLink, Globe, Settings2 } from "lucide-react"
import { useAuth } from "../../use-auth"
import { toast } from "sonner"

type Article = {
  id: string
  category: string
  title: string
  description: string
  url: string
  source: string
  publishedAt: string
}
type Saved = {
  id: string
  articleId: string
  title: string
  description: string | null
  url: string
  source: string
  category: string
  publishedAt: string | null
}

export function NewsIntelligence() {
  const { settings, updateSettings } = useAuth()
  const [articles, setArticles] = useState<Article[]>([])
  const [saved, setSaved] = useState<Saved[]>([])
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set())
  const [q, setQ] = useState("")
  const [category, setCategory] = useState("all")
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (category !== "all") params.set("category", category)
      if (q) params.set("q", q)
      const [a, s] = await Promise.all([
        fetch(`/api/news?${params}`).then((r) => r.json()),
        fetch("/api/news/saved").then((r) => r.json()),
      ])
      setArticles(a.articles || [])
      setSaved(s.saved || [])
      setSavedIds(new Set((s.saved || []).map((x: Saved) => x.articleId)))
    } finally {
      setLoading(false)
    }
  }, [category, q])

  useEffect(() => { load() }, [load])

  async function toggleSave(a: Article) {
    if (savedIds.has(a.id)) {
      await fetch(`/api/news/save?articleId=${a.id}`, { method: "DELETE" })
      setSavedIds((s) => { const n = new Set(s); n.delete(a.id); return n })
      toast.success("Removed from saved")
    } else {
      await fetch("/api/news/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          articleId: a.id, title: a.title, description: a.description,
          url: a.url, source: a.source, category: a.category, publishedAt: a.publishedAt,
        }),
      })
      setSavedIds((s) => new Set(s).add(a.id))
      toast.success("Saved")
    }
    load()
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">News Intelligence Feed</h2>
        <p className="text-sm text-muted-foreground">Crypto, market, and local news — curated and searchable.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search articles…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            <SelectItem value="crypto">Crypto</SelectItem>
            <SelectItem value="market">Market</SelectItem>
            <SelectItem value="local">Local</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={settings?.newsLocation || "us"}
          onValueChange={async (v) => { await updateSettings({ newsLocation: v }); toast.success("Location updated") }}
        >
          <SelectTrigger className="w-36"><Globe className="h-4 w-4 mr-2" /><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="us">United States</SelectItem>
            <SelectItem value="uk">United Kingdom</SelectItem>
            <SelectItem value="eu">Europe</SelectItem>
            <SelectItem value="asia">Asia</SelectItem>
            <SelectItem value="global">Global</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="feed">
        <TabsList>
          <TabsTrigger value="feed"><Newspaper className="h-3.5 w-3.5 mr-1.5" /> Feed ({articles.length})</TabsTrigger>
          <TabsTrigger value="saved"><BookmarkCheck className="h-3.5 w-3.5 mr-1.5" /> Saved ({saved.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="feed" className="space-y-3">
          {loading ? (
            <p className="text-sm text-muted-foreground text-center py-12">Loading articles…</p>
          ) : articles.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-12">No articles match your filters</p>
          ) : (
            articles.map((a) => (
              <Card key={a.id} className="hover:border-primary/40 transition-colors">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-[10px] uppercase">{a.category}</Badge>
                        <span className="text-xs text-muted-foreground">{a.source}</span>
                        <span className="text-xs text-muted-foreground">·</span>
                        <span className="text-xs text-muted-foreground">{new Date(a.publishedAt).toLocaleDateString()}</span>
                      </div>
                      <a href={a.url} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline inline-flex items-center gap-1">
                        {a.title}
                        <ExternalLink className="h-3 w-3 text-muted-foreground" />
                      </a>
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{a.description}</p>
                    </div>
                    <Button variant="ghost" size="icon" className="shrink-0" onClick={() => toggleSave(a)}>
                      {savedIds.has(a.id) ? (
                        <BookmarkCheck className="h-4 w-4 text-primary" />
                      ) : (
                        <Bookmark className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="saved" className="space-y-3">
          {saved.length === 0 ? (
            <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No saved articles yet</CardContent></Card>
          ) : (
            saved.map((s) => (
              <Card key={s.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-[10px] uppercase">{s.category}</Badge>
                        <span className="text-xs text-muted-foreground">{s.source}</span>
                      </div>
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline inline-flex items-center gap-1">
                        {s.title}
                        <ExternalLink className="h-3 w-3 text-muted-foreground" />
                      </a>
                      {s.description && <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{s.description}</p>}
                    </div>
                    <Button variant="ghost" size="icon" onClick={async () => {
                      await fetch(`/api/news/save?articleId=${s.articleId}`, { method: "DELETE" })
                      load()
                    }}>
                      <BookmarkCheck className="h-4 w-4 text-primary" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

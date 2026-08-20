"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Progress } from "@/components/ui/progress"
import { Crown, Target, BookOpen, Flag, History, CheckCircle2, Circle, ChevronLeft, ChevronRight } from "lucide-react"
import { toast } from "sonner"

type Lesson = {
  id: string
  type: "opening" | "tactic" | "strategy" | "endgame" | "history"
  title: string
  difficulty: string
  fen?: string
  description: string
  moves?: string[]
  concept: string
  source?: string
}

const PIECES: Record<string, string> = {
  K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙",
  k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟",
}

// Convert FEN to an 8x8 board of pieces (or empty 8x8 if no FEN).
function fenToBoard(fen?: string): (string | null)[][] {
  const board: (string | null)[][] = []
  for (let r = 0; r < 8; r++) {
    const row: (string | null)[] = []
    for (let c = 0; c < 8; c++) row.push(null)
    board.push(row)
  }
  if (!fen) return board
  const placement = fen.split(" ")[0]
  const rows = placement.split("/")
  for (let r = 0; r < 8 && r < rows.length; r++) {
    let c = 0
    for (const ch of rows[r]) {
      if (/\d/.test(ch)) c += parseInt(ch, 10)
      else if (c < 8) { board[r][c] = ch; c++ }
    }
  }
  return board
}

export function ChessAcademy() {
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [active, setActive] = useState<Lesson | null>(null)
  const [moveIdx, setMoveIdx] = useState(0)
  const [progress, setProgress] = useState<Record<string, { completed: boolean; score?: number }>>({})
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const r = await fetch("/api/chess")
    const d = await r.json()
    setLessons(d.lessons || [])
  }, [])

  useEffect(() => { load() }, [load])

  function openLesson(l: Lesson) {
    setActive(l)
    setMoveIdx(0)
  }

  async function markComplete(l: Lesson) {
    setBusy(true)
    try {
      const r = await fetch("/api/chess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId: l.id, completed: true, score: 100 }),
      })
      if (r.ok) {
        setProgress((p) => ({ ...p, [l.id]: { completed: true, score: 100 } }))
        toast.success(`"${l.title}" marked complete`)
      }
    } finally {
      setBusy(false)
    }
  }

  if (active) {
    return <LessonDetail lesson={active} moveIdx={moveIdx} setMoveIdx={setMoveIdx} onBack={() => setActive(null)} onComplete={markComplete} busy={busy} />
  }

  const types = [
    { key: "opening", label: "Openings", icon: BookOpen },
    { key: "tactic", label: "Tactics", icon: Target },
    { key: "strategy", label: "Strategy", icon: Crown },
    { key: "endgame", label: "Endgames", icon: Flag },
    { key: "history", label: "Historical Games", icon: History },
  ] as const

  const totalDone = Object.values(progress).filter((p) => p.completed).length
  const totalPct = lessons.length ? Math.round((totalDone / lessons.length) * 100) : 0

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Chess Academy</h2>
        <p className="text-sm text-muted-foreground">Openings, tactics, strategy, endgames, and famous games.</p>
      </div>

      <Card>
        <CardContent className="p-4 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15">
            <Crown className="h-6 w-6 text-amber-500" />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm font-medium">Overall progress</span>
              <span className="text-xs text-muted-foreground">{totalDone}/{lessons.length} lessons</span>
            </div>
            <Progress value={totalPct} className="h-2" />
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="opening">
        <TabsList className="flex-wrap h-auto">
          {types.map((t) => (
            <TabsTrigger key={t.key} value={t.key} className="gap-1.5">
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {types.map((t) => {
          const items = lessons.filter((l) => l.type === t.key)
          return (
            <TabsContent key={t.key} value={t.key} className="space-y-3">
              {items.map((l) => {
                const done = progress[l.id]?.completed
                return (
                  <Card key={l.id} className="hover:border-amber-500/40 transition-colors">
                    <CardContent className="p-4 flex items-start gap-3">
                      <button
                        className="flex h-12 w-12 items-center justify-center rounded-lg border bg-amber-500/10 shrink-0"
                        onClick={() => openLesson(l)}
                        title="Open lesson"
                      >
                        {done ? <CheckCircle2 className="h-5 w-5 text-emerald-500" /> : <Circle className="h-5 w-5 text-muted-foreground" />}
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <Badge variant="outline" className="text-[10px] uppercase">{l.difficulty}</Badge>
                          {done && <Badge variant="secondary" className="text-[10px] text-emerald-600">Completed</Badge>}
                        </div>
                        <button onClick={() => openLesson(l)} className="font-medium hover:underline text-left">{l.title}</button>
                        <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{l.description}</p>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => openLesson(l)}>
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </CardContent>
                  </Card>
                )
              })}
            </TabsContent>
          )
        })}
      </Tabs>
    </div>
  )
}

function LessonDetail({
  lesson, moveIdx, setMoveIdx, onBack, onComplete, busy,
}: {
  lesson: Lesson
  moveIdx: number
  setMoveIdx: (n: number) => void
  onBack: () => void
  onComplete: (l: Lesson) => void
  busy: boolean
}) {
  const board = fenToBoard(lesson.fen)
  const movesPlayed = lesson.moves?.slice(0, moveIdx) || []

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ChevronLeft className="h-4 w-4 mr-1" />
        Back to lessons
      </Button>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="text-[10px] uppercase">{lesson.type}</Badge>
              <Badge variant="outline" className="text-[10px] uppercase">{lesson.difficulty}</Badge>
            </div>
            <CardTitle className="text-xl">{lesson.title}</CardTitle>
            {lesson.source && <CardDescription>{lesson.source}</CardDescription>}
          </CardHeader>
          <CardContent>
            {/* Chess board */}
            <div className="aspect-square w-full max-w-md mx-auto rounded-lg overflow-hidden border">
              {board.map((row, r) => (
                <div key={r} className="flex" style={{ flex: 1 }}>
                  {row.map((piece, c) => {
                    const dark = (r + c) % 2 === 1
                    return (
                      <div
                        key={c}
                        className={`flex items-center justify-center ${dark ? "bg-amber-800" : "bg-amber-100"}`}
                        style={{ flex: 1, fontSize: "2rem", lineHeight: 1 }}
                      >
                        {piece && <span className={piece === piece.toUpperCase() ? "text-white drop-shadow" : "text-zinc-900"}>{PIECES[piece]}</span>}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>

            {lesson.moves && (
              <div className="mt-4 space-y-2">
                <div className="text-xs text-muted-foreground">
                  Move {moveIdx} / {lesson.moves.length}
                </div>
                <div className="flex flex-wrap gap-1">
                  {lesson.moves.map((m, i) => (
                    <button
                      key={i}
                      onClick={() => setMoveIdx(i + 1)}
                      className={`px-2 py-1 rounded text-xs font-mono ${i < moveIdx ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-accent"}`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setMoveIdx(Math.max(0, moveIdx - 1))} disabled={moveIdx === 0}>
                    <ChevronLeft className="h-3 w-3 mr-1" /> Prev
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setMoveIdx(Math.min(lesson.moves!.length, moveIdx + 1))} disabled={moveIdx >= lesson.moves!.length}>
                    Next <ChevronRight className="h-3 w-3 ml-1" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setMoveIdx(0)}>Reset</Button>
                </div>
                {movesPlayed.length > 0 && (
                  <div className="text-xs text-muted-foreground">Last move: <span className="font-mono font-medium text-foreground">{movesPlayed[movesPlayed.length - 1]}</span></div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Lesson Notes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h4 className="text-sm font-medium mb-1">Description</h4>
              <p className="text-sm text-muted-foreground">{lesson.description}</p>
            </div>
            <div className="rounded-lg border bg-amber-500/5 p-3">
              <h4 className="text-sm font-medium mb-1">Key concept</h4>
              <p className="text-sm">{lesson.concept}</p>
            </div>
            {lesson.fen && (
              <div>
                <h4 className="text-sm font-medium mb-1">Position (FEN)</h4>
                <code className="text-xs font-mono bg-muted p-2 rounded block overflow-x-auto">{lesson.fen}</code>
              </div>
            )}
          </CardContent>
          <CardFooter className="border-t pt-3">
            <Button onClick={() => onComplete(lesson)} disabled={busy} className="w-full">
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Mark as complete
            </Button>
          </CardFooter>
        </Card>
      </div>

      <Card className="border-dashed bg-muted/30">
        <CardContent className="p-4 flex items-center gap-3 text-sm">
          <Crown className="h-5 w-5 text-amber-500 shrink-0" />
          <span className="text-muted-foreground">
            <strong className="text-foreground">AI Chess Tutor:</strong> Coming Soon. The architecture is prepared for pluggable AI engines (local Stockfish WASM or external API) without changes to the data shape.
          </span>
        </CardContent>
      </Card>
    </div>
  )
}

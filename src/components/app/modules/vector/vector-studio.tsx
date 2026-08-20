"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Loader2, Upload, Copy, Download, Image as ImageIcon, FileImage, FileText, History, Trash2, Sparkles } from "lucide-react"
import { toast } from "sonner"

type Job = {
  id: string; fileName: string; sourceFormat: string; width: number; height: number;
  preset: string; quality: string; optimized: boolean; fileSize: number; createdAt: string;
}

const ACCEPTED = ".png,.jpg,.jpeg,.webp,.bmp,.gif"
const PRESETS = [
  { value: "default", label: "Default (balanced)" },
  { value: "photo", label: "Photo (high color detail)" },
  { value: "logo", label: "Logo (flat colors)" },
  { value: "icon", label: "Icon (compact)" },
  { value: "sketch", label: "Sketch (line art)" },
]
const QUALITIES = [
  { value: "low", label: "Low (4 colors)" },
  { value: "medium", label: "Medium (8 colors)" },
  { value: "high", label: "High (16 colors)" },
]

export function VectorStudio() {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const [fileName, setFileName] = useState("")
  const [svg, setSvg] = useState<string | null>(null)
  const [meta, setMeta] = useState<{ width: number; height: number; fileSize: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [preset, setPreset] = useState("default")
  const [quality, setQuality] = useState("high")
  const [optimize, setOptimize] = useState(true)
  const [jobs, setJobs] = useState<Job[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)

  const loadJobs = useCallback(async () => {
    try {
      const r = await fetch("/api/vector/jobs")
      if (r.ok) {
        const d = await r.json()
        setJobs(d.jobs || [])
      }
    } catch {}
  }, [])

  useEffect(() => { loadJobs() }, [loadJobs])

  function handleFile(file: File) {
    if (file.size > 8 * 1024 * 1024) {
      toast.error("File too large (max 8 MB)")
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setDataUrl(reader.result as string)
      setFileName(file.name)
      setSvg(null)
      setMeta(null)
    }
    reader.readAsDataURL(file)
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (f) handleFile(f)
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    const f = e.dataTransfer.files?.[0]
    if (f) handleFile(f)
  }

  async function convert() {
    if (!dataUrl) return
    setBusy(true)
    try {
      const r = await fetch("/api/vector", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl, fileName, preset, quality, optimize }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || "Conversion failed")
      setSvg(j.svg)
      setMeta({ width: j.width, height: j.height, fileSize: j.fileSize })
      toast.success("Converted to SVG")
      loadJobs()
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  function copySvg() {
    if (!svg) return
    navigator.clipboard.writeText(svg)
    toast.success("SVG copied to clipboard")
  }

  function downloadSvg() {
    if (!svg) return
    const blob = new Blob([svg], { type: "image/svg+xml" })
    triggerDownload(blob, `${fileName.replace(/\.[^.]+$/, "") || "vector"}.svg`)
  }

  function downloadPng() {
    if (!svg) return
    // Render SVG to canvas and export PNG
    const img = new Image()
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }))
    img.onload = () => {
      const canvas = document.createElement("canvas")
      const scale = 2
      canvas.width = (meta?.width || 256) * scale
      canvas.height = (meta?.height || 256) * scale
      const ctx = canvas.getContext("2d")
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        canvas.toBlob((blob) => {
          if (blob) triggerDownload(blob, `${fileName.replace(/\.[^.]+$/, "") || "vector"}.png`)
        }, "image/png")
      }
      URL.revokeObjectURL(url)
    }
    img.src = url
  }

  function downloadPdf() {
    if (!svg) return
    // Minimal PDF wrapper around the SVG rasterized via canvas — produces a 1-page PDF.
    const img = new Image()
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }))
    img.onload = () => {
      const canvas = document.createElement("canvas")
      canvas.width = (meta?.width || 256) * 2
      canvas.height = (meta?.height || 256) * 2
      const ctx = canvas.getContext("2d")
      if (ctx) {
        ctx.fillStyle = "#ffffff"
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        const dataUrl = canvas.toDataURL("image/jpeg", 0.92)
        const pdf = buildSimplePdf(dataUrl, canvas.width, canvas.height)
        const blob = new Blob([pdf], { type: "application/pdf" })
        triggerDownload(blob, `${fileName.replace(/\.[^.]+$/, "") || "vector"}.pdf`)
      }
      URL.revokeObjectURL(url)
    }
    img.src = url
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Core Vector Studio</h2>
          <p className="text-sm text-muted-foreground">Convert raster images into scalable SVG vectors. 100% local — no API keys.</p>
        </div>
        <Badge variant="outline" className="text-emerald-600 border-emerald-500/40">
          <Sparkles className="h-3 w-3 mr-1" /> Local engine
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upload + Settings */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">1. Upload &amp; Configure</CardTitle>
            <CardDescription>PNG, JPG, WEBP, BMP, GIF — up to 8 MB</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              className={`cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-colors ${dragOver ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
            >
              <input ref={fileInputRef} type="file" accept={ACCEPTED} onChange={onInputChange} className="hidden" />
              {dataUrl ? (
                <div className="space-y-2">
                  <img src={dataUrl} alt="preview" className="max-h-32 mx-auto rounded" />
                  <p className="text-xs text-muted-foreground truncate">{fileName}</p>
                </div>
              ) : (
                <>
                  <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm font-medium">Click to upload or drag &amp; drop</p>
                  <p className="text-xs text-muted-foreground mt-1">PNG · JPG · WEBP · BMP · GIF</p>
                </>
              )}
            </div>

            <div className="space-y-2">
              <Label>Preset</Label>
              <Select value={preset} onValueChange={setPreset}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRESETS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Quality / Color levels</Label>
              <Select value={quality} onValueChange={setQuality}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {QUALITIES.map((q) => <SelectItem key={q.value} value={q.value}>{q.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label htmlFor="opt">Optimize output</Label>
                <p className="text-xs text-muted-foreground">Strip whitespace, group colors</p>
              </div>
              <Switch id="opt" checked={optimize} onCheckedChange={setOptimize} />
            </div>

            <Button onClick={convert} disabled={!dataUrl || busy} className="w-full">
              {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ImageIcon className="h-4 w-4 mr-2" />}
              Convert to SVG
            </Button>
          </CardContent>
        </Card>

        {/* Preview + Output */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">2. Preview &amp; Export</CardTitle>
            <CardDescription>View, copy, and download your vector</CardDescription>
          </CardHeader>
          <CardContent>
            {!svg ? (
              <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
                <FileImage className="h-12 w-12 mb-3 opacity-40" />
                <p className="text-sm">Upload an image and click Convert</p>
              </div>
            ) : (
              <Tabs defaultValue="preview">
                <TabsList className="grid grid-cols-2 mb-3">
                  <TabsTrigger value="preview">Preview</TabsTrigger>
                  <TabsTrigger value="code">SVG Code</TabsTrigger>
                </TabsList>
                <TabsContent value="preview" className="space-y-3">
                  <div className="rounded-lg border bg-[conic-gradient(at_top_left,#8882_0deg,#8882_90deg,#0000_90deg,#0000_180deg,#8882_180deg,#8882_270deg,#0000_270deg)] bg-[length:16px_16px] p-4 flex items-center justify-center min-h-64">
                    <div
                      className="max-w-full max-h-96"
                      style={{ background: "white", padding: 8, borderRadius: 6 }}
                      dangerouslySetInnerHTML={{ __html: svg }}
                    />
                  </div>

                  {meta && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <Info label="Width" value={`${meta.width}px`} />
                      <Info label="Height" value={`${meta.height}px`} />
                      <Info label="SVG size" value={`${(meta.fileSize / 1024).toFixed(1)} KB`} />
                      <Info label="Optimized" value={optimize ? "Yes" : "No"} />
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Button onClick={copySvg} variant="secondary" size="sm"><Copy className="h-3.5 w-3.5 mr-1.5" /> Copy SVG</Button>
                    <Button onClick={downloadSvg} size="sm"><Download className="h-3.5 w-3.5 mr-1.5" /> SVG</Button>
                    <Button onClick={downloadPng} size="sm"><FileImage className="h-3.5 w-3.5 mr-1.5" /> PNG</Button>
                    <Button onClick={downloadPdf} size="sm"><FileText className="h-3.5 w-3.5 mr-1.5" /> PDF</Button>
                  </div>
                </TabsContent>
                <TabsContent value="code">
                  <Textarea readOnly value={svg} className="font-mono text-xs h-72 resize-none" />
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      </div>

      {/* History */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <History className="h-4 w-4" />
              Conversion History
            </CardTitle>
            <CardDescription>Your recent vector jobs</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={loadJobs}>Refresh</Button>
        </CardHeader>
        <CardContent>
          {jobs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No conversions yet</p>
          ) : (
            <ScrollArea className="max-h-72">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground border-b">
                  <tr>
                    <th className="text-left py-2 font-medium">File</th>
                    <th className="text-left py-2 font-medium">Format</th>
                    <th className="text-right py-2 font-medium">Size</th>
                    <th className="text-left py-2 font-medium pl-3">Preset</th>
                    <th className="text-left py-2 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((j) => (
                    <tr key={j.id} className="border-b last:border-0 hover:bg-accent/30">
                      <td className="py-2 truncate max-w-40">{j.fileName}</td>
                      <td className="py-2"><Badge variant="outline" className="text-[10px]">{j.sourceFormat.replace("image/", "").toUpperCase()}</Badge></td>
                      <td className="py-2 text-right text-xs">{j.width}×{j.height}</td>
                      <td className="py-2 pl-3 text-xs">{j.preset}</td>
                      <td className="py-2 text-xs text-muted-foreground">{new Date(j.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border bg-card/50 p-2">
      <div className="text-muted-foreground text-[10px] uppercase tracking-wide">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  )
}

function triggerDownload(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Build a minimal valid single-page PDF embedding a JPEG image (DCTDecode).
function buildSimplePdf(jpegDataUrl: string, w: number, h: number): ArrayBuffer {
  // Strip "data:image/jpeg;base64,"
  const base64 = jpegDataUrl.split(",")[1]
  const imgBytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))

  const enc = new TextEncoder()
  const objects: Uint8Array[] = []
  let xrefOffsets: number[] = []
  let pos = 0

  function push(data: Uint8Array | string) {
    const bytes = typeof data === "string" ? enc.encode(data) : data
    objects.push(bytes)
    pos += bytes.length
  }

  push("%PDF-1.4\n")
  // 1: Catalog
  xrefOffsets[1] = pos
  push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n")
  // 2: Pages
  xrefOffsets[2] = pos
  push(`2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n`)
  // 3: Page
  xrefOffsets[3] = pos
  push(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`)
  // 4: Image XObject (JPEG via DCTDecode)
  xrefOffsets[4] = pos
  push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`)
  push(imgBytes)
  push("\nendstream\nendobj\n")
  // 5: Contents (draw image)
  const content = `q\n${w} 0 0 ${h} 0 0 cm\n/Im1 Do\nQ\n`
  xrefOffsets[5] = pos
  push(`5 0 obj\n<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`)

  const xrefStart = pos
  push(`xref\n0 ${objects.length + 1}\n`)
  push("0000000000 65535 f \n")
  for (let i = 1; i <= objects.length; i++) {
    push(String(xrefOffsets[i]).padStart(10, "0") + " 00000 n \n")
  }
  push(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`)

  // Concatenate
  const total = objects.reduce((a, b) => a + b.length, 0)
  const out = new Uint8Array(total)
  let off = 0
  for (const o of objects) {
    out.set(o, off)
    off += o.length
  }
  return out.buffer
}

import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

// Convert an uploaded image (base64) into a pixel-traced SVG.
// This is a fully local, no-API raster-to-vector converter.

type RGB = [number, number, number]

function decodeDataUrl(dataUrl: string): { mime: string; buffer: Buffer } {
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/)
  if (!m) throw new Error("Invalid data URL")
  return { mime: m[1], buffer: Buffer.from(m[2], "base64") }
}

// Convert PNG/JPG/etc buffer into RGBA pixel array using sharp.
async function decodeImage(buf: Buffer): Promise<{ width: number; height: number; rgba: Buffer }> {
  const sharp = (await import("sharp")).default
  const meta = await sharp(buf).metadata()
  const raw = await sharp(buf)
    .removeAlpha()
    .raw()
    .toBuffer()
  return { width: meta.width || 1, height: meta.height || 1, rgba: raw }
}

// Downscale to max dimension to keep SVG size manageable.
const MAX_DIM = 256
async function preprocess(buf: Buffer): Promise<Buffer> {
  const sharp = (await import("sharp")).default
  return await sharp(buf)
    .resize({ width: MAX_DIM, height: MAX_DIM, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .png()
    .toBuffer()
}

function quantizeColor(r: number, g: number, b: number, levels = 4): RGB {
  const q = (v: number) => Math.min(255, Math.round((v / 255) * (levels - 1)) * Math.floor(255 / (levels - 1)))
  return [q(r), q(g), q(b)]
}

function rgbToHex([r, g, b]: RGB): string {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")
}

// Build SVG using colored <rect> elements grouped by color (smaller output).
function pixelsToGroupedSvg(rgba: Buffer, width: number, height: number): string {
  const colorBuckets = new Map<string, Array<[number, number]>>()
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3
      const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2]
      const qc = quantizeColor(r, g, b)
      const hex = rgbToHex(qc)
      if (!colorBuckets.has(hex)) colorBuckets.set(hex, [])
      colorBuckets.get(hex)!.push([x, y])
    }
  }
  let rects = ""
  for (const [hex, pixels] of colorBuckets) {
    rects += `  <g fill="${hex}">\n`
    for (const [x, y] of pixels) {
      rects += `    <rect x="${x}" y="${y}" width="1" height="1"/>\n`
    }
    rects += `  </g>\n`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">\n${rects}</svg>`
}

function optimizeSvg(svg: string): string {
  return svg
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><")
    .replace(/\s+\/>/g, "/>")
    .trim()
}

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const body = await req.json()
    const { dataUrl, fileName, preset, quality, optimize } = body
    if (!dataUrl) return NextResponse.json({ error: "Missing image data" }, { status: 400 })

    const { mime, buffer } = decodeDataUrl(dataUrl)
    const allowedMimes = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/bmp", "image/gif"]
    if (!allowedMimes.includes(mime)) {
      return NextResponse.json({ error: "Unsupported format" }, { status: 400 })
    }

    const pre = await preprocess(buffer)
    const { width, height, rgba } = await decodeImage(pre)
    let svg = pixelsToGroupedSvg(rgba, width, height)
    if (optimize !== false) svg = optimizeSvg(svg)

    const job = await db.vectorJob.create({
      data: {
        userId: u.id,
        fileName: fileName || "untitled",
        sourceFormat: mime,
        width,
        height,
        svgContent: svg,
        preset: preset || "default",
        quality: quality || "high",
        optimized: optimize !== false,
        fileSize: Buffer.byteLength(svg),
      },
    })

    await db.activityLog.create({ data: { userId: u.id, action: "vector_convert", metadata: fileName } })

    return NextResponse.json({
      jobId: job.id,
      svg,
      width,
      height,
      fileSize: job.fileSize,
    })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 })
  }
}

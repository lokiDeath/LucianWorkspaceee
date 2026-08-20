import { NextResponse } from "next/server"

// GitHub repository import proxy.
// The browser can't download repo ZIPs directly (CORS), so this route
// fetches the codeload archive server-side and streams it back.
//
// Accepts: { url: "https://github.com/user/repo[/tree/branch[/subdir]]", token? }
// Returns: the repo ZIP (application/zip) with X-Repo-Name / X-Repo-Branch headers.

interface ParsedRepo {
  owner: string
  repo: string
  branch: string | null
  subdir: string | null
}

function parseGitHubUrl(input: string): ParsedRepo | null {
  try {
    const url = new URL(input.trim())
    if (!/(^|\.)github\.com$/.test(url.hostname)) return null
    const parts = url.pathname.split("/").filter(Boolean)
    if (parts.length < 2) return null
    const owner = parts[0]
    const repo = parts[1].replace(/\.git$/, "")
    let branch: string | null = null
    let subdir: string | null = null
    // /owner/repo/tree/<branch>[/subdir...]
    if (parts[2] === "tree" && parts[3]) {
      branch = parts[3]
      if (parts.length > 4) subdir = parts.slice(4).join("/")
    }
    return { owner, repo, branch, subdir }
  } catch {
    return null
  }
}

export async function POST(req: Request) {
  try {
    const { url, token } = await req.json()
    if (!url || typeof url !== "string") {
      return NextResponse.json({ error: "Missing GitHub URL" }, { status: 400 })
    }
    const parsed = parseGitHubUrl(url)
    if (!parsed) {
      return NextResponse.json(
        { error: "Not a valid GitHub repository URL. Expected https://github.com/owner/repo" },
        { status: 400 },
      )
    }

    const headers: Record<string, string> = {
      "User-Agent": "LUCIAN-WORKSPACE",
      Accept: "application/vnd.github+json",
    }
    if (token && typeof token === "string" && token.trim()) {
      headers.Authorization = `Bearer ${token.trim()}`
    }

    // Resolve the default branch when none specified.
    let branch = parsed.branch
    if (!branch) {
      const metaRes = await fetch(
        `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`,
        { headers },
      )
      if (metaRes.status === 404) {
        return NextResponse.json(
          { error: "Repository not found (private repos need a token)" },
          { status: 404 },
        )
      }
      if (!metaRes.ok) {
        return NextResponse.json(
          { error: `GitHub API error: ${metaRes.status}` },
          { status: 502 },
        )
      }
      const meta = await metaRes.json()
      branch = meta.default_branch || "main"
    }

    // Download the ZIP archive via the API (works for private repos w/ token).
    const zipRes = await fetch(
      `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/zipball/${branch}`,
      { headers, redirect: "follow" },
    )
    if (!zipRes.ok) {
      return NextResponse.json(
        { error: `Failed to download archive: ${zipRes.status}` },
        { status: 502 },
      )
    }
    const buffer = await zipRes.arrayBuffer()

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "X-Repo-Name": `${parsed.repo}`,
        "X-Repo-Branch": `${branch}`,
        "X-Repo-Subdir": parsed.subdir ?? "",
      },
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Import failed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

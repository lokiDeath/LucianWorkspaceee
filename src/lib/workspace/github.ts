"use client";

// Client helper for GitHub repo import. Calls the /api/github-import proxy,
// receives the repo ZIP, and runs it through the smart ZIP importer
// (which already skips node_modules, .git, etc.).
//
// GitHub archives wrap everything in a top-level "owner-repo-sha/" folder;
// we strip that prefix (and an optional subdir filter) before importing.

import JSZip from "jszip";
import { importZipToFiles, type ImportResult } from "./project";

export interface GitHubImportResult extends ImportResult {
  repoName: string;
  branch: string;
}

export async function importFromGitHub(
  url: string,
  token?: string,
): Promise<GitHubImportResult> {
  const res = await fetch("/api/github-import", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, token: token || undefined }),
  });

  if (!res.ok) {
    let message = `GitHub import failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // non-JSON error body
    }
    throw new Error(message);
  }

  const repoName = res.headers.get("X-Repo-Name") || "github-project";
  const branch = res.headers.get("X-Repo-Branch") || "main";
  const subdir = res.headers.get("X-Repo-Subdir") || "";
  const buffer = await res.arrayBuffer();

  // Re-pack the archive without the wrapper folder so paths are clean.
  const zip = await JSZip.loadAsync(buffer);
  const repacked = new JSZip();
  const names = Object.keys(zip.files);
  // Find the wrapper prefix (first path segment shared by all entries).
  const wrapper = names.length > 0 ? names[0].split("/")[0] + "/" : "";
  const wantedPrefix = subdir ? wrapper + subdir.replace(/\/+$/, "") + "/" : wrapper;

  let copied = 0;
  for (const name of names) {
    const entry = zip.files[name];
    if (entry.dir) continue;
    if (!name.startsWith(wantedPrefix)) continue;
    const cleanPath = name.slice(wantedPrefix.length);
    if (!cleanPath) continue;
    const content = await entry.async("uint8array");
    repacked.file(cleanPath, content);
    copied++;
  }
  if (copied === 0) {
    throw new Error(
      subdir
        ? `No files found under subdirectory "${subdir}" in the repository.`
        : "Repository archive was empty.",
    );
  }

  const repackedBuffer = await repacked.generateAsync({ type: "arraybuffer" });
  const result = await importZipToFiles(repackedBuffer);
  return { ...result, repoName, branch };
}

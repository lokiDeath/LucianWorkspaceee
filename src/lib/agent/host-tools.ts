"use client";

// Economic Agent — HOST tools (desktop only).
//
// These tools bridge the agent to the owner's real computer through the
// Electron IPC layer (window.lucianDesktop.host). They are what enable the
// SELF-UPDATE capability: the agent reads/edits LUCIAN's own source code,
// runs real commands (tsc, builds), and asks for an app restart to apply.
//
// Honesty rules (§104): on the web version these tools report clearly that
// they are desktop-only. Permission gating: every call requires the
// "Modify LUCIAN itself" (allowSelfUpdate) switch. Hard safety rails
// (path confinement to the source root, blocked destructive commands,
// timeouts) live in electron/main.js and cannot be bypassed from here.

import type { ToolCall, ToolResult } from "./workspace-tools";

interface HostApi {
  info: () => Promise<{ available: boolean; sourceRoot: string | null; platform: string; isDev: boolean }>;
  setSourceRoot: (dir: string) => Promise<{ ok: boolean; error?: string }>;
  readFile: (relPath: string) => Promise<{ ok: boolean; content?: string; error?: string }>;
  writeFile: (relPath: string, content: string) => Promise<{ ok: boolean; bytes?: number; error?: string }>;
  listDir: (relPath: string) => Promise<{ ok: boolean; entries?: string[]; error?: string }>;
  runCommand: (command: string, cwd?: string) => Promise<{ ok: boolean; exitCode?: number | null; output?: string; error?: string }>;
  restartApp: () => Promise<void>;
}

function getHost(): HostApi | null {
  if (typeof window === "undefined") return null;
  const desktop = (window as unknown as { lucianDesktop?: { host?: HostApi } }).lucianDesktop;
  return desktop?.host ?? null;
}

/** True when running inside the Electron desktop app with host tools. */
export function isHostAvailable(): boolean {
  return getHost() !== null;
}

async function logAudit(action: string, metadata: string) {
  await fetch("/api/agent/audit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, category: "host", metadata: metadata.slice(0, 500) }),
  }).catch(() => undefined);
}

const NOT_DESKTOP: ToolResult = {
  ok: false,
  output:
    "Host tools are only available in the LUCIAN desktop app. You are on the web version — host commands, host file access, and self-update are honestly unavailable here.",
};

export const HOST_TOOL_NAMES = [
  "host_run_command",
  "host_read_file",
  "host_write_file",
  "host_list_dir",
] as const;

export async function executeHostTool(
  call: ToolCall,
  permissions: { allowSelfUpdate: boolean },
): Promise<ToolResult> {
  const host = getHost();
  if (!host) return NOT_DESKTOP;
  if (!permissions.allowSelfUpdate) {
    return {
      ok: false,
      output:
        'Host access is disabled. The owner must enable the "Modify LUCIAN itself" permission in Agent Settings before you can touch the host machine or LUCIAN\'s source code.',
    };
  }
  try {
    switch (call.name) {
      case "host_run_command": {
        const command = String(call.args.command ?? call.args.value ?? "").trim();
        if (!command) return { ok: false, output: "host_run_command needs a command." };
        const cwd = call.args.cwd ? String(call.args.cwd) : undefined;
        await logAudit("agent_host_command", command);
        const res = await host.runCommand(command, cwd);
        if (res.error) return { ok: false, output: `Command refused: ${res.error}` };
        return {
          ok: res.ok,
          output: `Exit code ${res.exitCode ?? "?"}.\nOutput:\n${(res.output ?? "").slice(-10000) || "(no output)"}`,
        };
      }
      case "host_read_file": {
        const relPath = String(call.args.path ?? call.args.value ?? "").trim();
        if (!relPath) return { ok: false, output: "host_read_file needs a path (relative to LUCIAN source root)." };
        const res = await host.readFile(relPath);
        if (!res.ok) return { ok: false, output: res.error ?? "Read failed." };
        return { ok: true, output: `Content of ${relPath}:\n\`\`\`\n${(res.content ?? "").slice(0, 16000)}\n\`\`\`` };
      }
      case "host_write_file": {
        const relPath = String(call.args.path ?? "").trim();
        const content = String(call.args.content ?? "");
        if (!relPath) return { ok: false, output: "host_write_file needs path and content." };
        await logAudit("agent_host_write", relPath);
        const res = await host.writeFile(relPath, content);
        if (!res.ok) return { ok: false, output: res.error ?? "Write failed." };
        return {
          ok: true,
          output: `Wrote ${res.bytes ?? content.length} bytes to ${relPath} in LUCIAN's source. Remember: verify with "npx tsc --noEmit" and tell the owner a rebuild+restart is needed to apply.`,
        };
      }
      case "host_list_dir": {
        const relPath = String(call.args.path ?? call.args.value ?? ".").trim() || ".";
        const res = await host.listDir(relPath);
        if (!res.ok) return { ok: false, output: res.error ?? "List failed." };
        return { ok: true, output: `Entries in ${relPath}:\n${(res.entries ?? []).join("\n") || "(empty)"}` };
      }
      default:
        return { ok: false, output: `Unknown host tool "${call.name}".` };
    }
  } catch (err) {
    return { ok: false, output: `Host tool ${call.name} failed: ${err instanceof Error ? err.message : String(err)}` };
  }
}

/** Info for UI display (source root path, availability). */
export async function hostInfo(): Promise<{ available: boolean; sourceRoot: string | null } | null> {
  const host = getHost();
  if (!host) return null;
  try {
    const info = await host.info();
    return { available: info.available, sourceRoot: info.sourceRoot };
  } catch {
    return null;
  }
}

/** Restart the desktop app (applies self-updates after rebuild). */
export async function restartDesktopApp(): Promise<boolean> {
  const host = getHost();
  if (!host) return false;
  await host.restartApp();
  return true;
}

"use client";

// Economic Agent — Workspace tools (blueprint sections 20, 27, 30).
//
// Projects live in IndexedDB (browser), so these tools execute CLIENT-SIDE.
// The model requests a tool with a [TOOL|name|{json args}] tag in its reply;
// the client executes it here (permission-checked), then sends the result
// back as a TOOL message so the model can continue.
//
// Every tool validates the Workspace permission before running, and every
// execution is logged to the audit trail via /api/agent/audit.

export interface ToolResult {
  ok: boolean;
  output: string;
}

export interface ToolCall {
  name: string;
  args: Record<string, unknown>;
}

/** Parse [TOOL|name|{...json...}] tags out of a model reply. */
export function extractToolCalls(text: string): { cleaned: string; calls: ToolCall[] } {
  const calls: ToolCall[] = [];
  const cleaned = text.replace(
    /\[TOOL\|([a-z_]+)\|((?:\{[\s\S]*?\})|(?:[^\]]*))\]/g,
    (_all, name: string, rawArgs: string) => {
      let args: Record<string, unknown> = {};
      try {
        args = rawArgs.trim().startsWith("{") ? JSON.parse(rawArgs) : { value: rawArgs.trim() };
      } catch {
        args = { value: rawArgs.trim() };
      }
      calls.push({ name: name.trim(), args });
      return "";
    },
  ).trimEnd();
  return { cleaned, calls };
}

async function logAudit(action: string, metadata: string) {
  await fetch("/api/agent/audit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, category: "workspace", metadata: metadata.slice(0, 500) }),
  }).catch(() => undefined);
}

// ---- Tool implementations ---------------------------------------------------

async function listProjectsTool(): Promise<ToolResult> {
  const { listProjects } = await import("@/lib/workspace/db");
  const projects = await listProjects();
  if (projects.length === 0) return { ok: true, output: "The project library is empty." };
  const lines = projects.map(
    (p) => `- id=${p.id} name="${p.name}" framework=${p.framework} files=${p.fileCount}`,
  );
  return { ok: true, output: `Projects in the library:\n${lines.join("\n")}` };
}

async function readProjectTool(args: Record<string, unknown>): Promise<ToolResult> {
  const { getProject } = await import("@/lib/workspace/db");
  const id = String(args.projectId ?? args.value ?? "");
  const project = await getProject(id);
  if (!project) return { ok: false, output: `Project ${id} not found.` };
  const tree = project.files.map((f) => f.path).sort().join("\n");
  return {
    ok: true,
    output: `Project "${project.name}" (${project.framework}, ${project.fileCount} files):\n${tree.slice(0, 8000)}`,
  };
}

async function readFileTool(args: Record<string, unknown>): Promise<ToolResult> {
  const { getFileContent } = await import("@/lib/workspace/db");
  const projectId = String(args.projectId ?? "");
  const path = String(args.path ?? "");
  if (!projectId || !path) return { ok: false, output: "read_file needs projectId and path." };
  const content = await getFileContent(projectId, path);
  if (content === undefined) return { ok: false, output: `File ${path} not found in project.` };
  return { ok: true, output: `Content of ${path}:\n\`\`\`\n${content.slice(0, 16000)}\n\`\`\`` };
}

async function readTerminalTool(): Promise<ToolResult> {
  const { getRuntimeState, getTerminalBuffer } = await import("@/lib/workspace/webcontainer");
  const state = getRuntimeState();
  const buffer = getTerminalBuffer();
  return {
    ok: true,
    output:
      `Live runtime status: ${state.status}${state.serverUrl ? ` — serving at ${state.serverUrl}` : ""}${state.error ? ` — error: ${state.error}` : ""}${state.strategy ? ` — strategy: ${state.strategy}` : ""}` +
      (buffer ? `\n\nRecent terminal output:\n${buffer.slice(-6000)}` : "\n\n(no terminal output yet)"),
  };
}

async function runCommandTool(args: Record<string, unknown>): Promise<ToolResult> {
  const { runCommand } = await import("@/lib/workspace/webcontainer");
  const command = String(args.command ?? args.value ?? "").trim();
  if (!command) return { ok: false, output: "run_command needs a command string." };
  await logAudit("agent_run_command", command);
  const res = await runCommand(command);
  return {
    ok: res.ok,
    output: `Exit code ${res.exitCode ?? "?"}.\nOutput:\n${res.output.slice(-8000) || "(no output)"}`,
  };
}

async function runProjectTool(args: Record<string, unknown>): Promise<ToolResult> {
  const { getProject, getFileContent } = await import("@/lib/workspace/db");
  const { startRuntime, isRuntimeSupported } = await import("@/lib/workspace/webcontainer");
  if (!isRuntimeSupported()) {
    return { ok: false, output: "Live Runtime is not supported in this browser (needs Chromium + cross-origin isolation)." };
  }
  const projectId = String(args.projectId ?? args.value ?? "");
  const project = await getProject(projectId);
  if (!project) return { ok: false, output: `Project ${projectId} not found.` };
  // Load all file contents (metadata + content are stored separately).
  const files: import("@/types/workspace").ProjectFile[] = [];
  for (const f of project.files) {
    const content = await getFileContent(projectId, f.path);
    files.push({ ...f, content: content ?? "" });
  }
  await logAudit("agent_run_project", project.name);
  void startRuntime({ projectId, files, envVars: project.envVars ?? [] });
  return {
    ok: true,
    output: `Booting "${project.name}" in the Live Runtime (npm install + dev server). This takes a while on first run — use read_terminal to check progress and the server URL.`,
  };
}

async function deleteFileTool(args: Record<string, unknown>): Promise<ToolResult> {
  const { getProject, saveProject, deleteFileContent } = await import("@/lib/workspace/db");
  const projectId = String(args.projectId ?? "");
  const path = String(args.path ?? "").replace(/^\/+/, "");
  if (!projectId || !path) return { ok: false, output: "delete_file needs projectId and path." };
  const project = await getProject(projectId);
  if (!project) return { ok: false, output: `Project ${projectId} not found.` };
  const idx = project.files.findIndex((f) => f.path === path);
  if (idx < 0) return { ok: false, output: `File ${path} not found in project.` };
  project.files.splice(idx, 1);
  project.fileCount = project.files.length;
  await deleteFileContent(projectId, path);
  await saveProject(project);
  const { removeFile, runtimeProjectId } = await import("@/lib/workspace/webcontainer");
  if (runtimeProjectId() === projectId) void removeFile(path);
  await logAudit("agent_delete_file", `${project.name}:${path}`);
  return { ok: true, output: `Deleted ${path} from "${project.name}".` };
}

async function writeFileTool(args: Record<string, unknown>): Promise<ToolResult> {
  const { getProject, saveProject, setFileContent } = await import("@/lib/workspace/db");
  const projectId = String(args.projectId ?? "");
  const path = String(args.path ?? "").replace(/^\/+/, "");
  const content = String(args.content ?? "");
  if (!projectId || !path) return { ok: false, output: "write_file needs projectId, path, content." };
  const project = await getProject(projectId);
  if (!project) return { ok: false, output: `Project ${projectId} not found.` };

  const size = new TextEncoder().encode(content).length;
  const idx = project.files.findIndex((f) => f.path === path);
  const entry = { path, binary: false, size, updatedAt: Date.now(), loaded: true };
  if (idx >= 0) project.files[idx] = entry;
  else project.files.push(entry);
  project.fileCount = project.files.length;
  await setFileContent(projectId, path, content);
  await saveProject(project);
  // Hot-reload into the running container if this project is live.
  const { syncFile, runtimeProjectId } = await import("@/lib/workspace/webcontainer");
  if (runtimeProjectId() === projectId) void syncFile(path, content);
  await logAudit("agent_write_file", `${project.name}:${path}`);
  return { ok: true, output: `Wrote ${size} bytes to ${path} in "${project.name}".` };
}

async function createProjectTool(args: Record<string, unknown>): Promise<ToolResult> {
  const { createEmptyProject } = await import("@/lib/workspace/project");
  const { saveProject } = await import("@/lib/workspace/db");
  const name = String(args.name ?? args.value ?? "agent-project");
  const description = String(args.description ?? "Created by the Economic Agent");
  const project = createEmptyProject(name, description);
  await saveProject(project);
  await logAudit("agent_create_project", name);
  return { ok: true, output: `Created project "${name}" with id=${project.id}. Use write_file to add files.` };
}

// ---- Dispatcher ---------------------------------------------------------------

export const WORKSPACE_TOOL_NAMES = [
  "list_projects", "read_project", "read_file", "write_file",
  "create_project", "read_terminal", "delete_file", "run_command", "run_project",
] as const;

export async function executeWorkspaceTool(
  call: ToolCall,
  permissions: { allowWorkspace: boolean },
): Promise<ToolResult> {
  if (!permissions.allowWorkspace) {
    return {
      ok: false,
      output: "Workspace access is disabled in Agent Settings. The owner must enable the Workspace capability first.",
    };
  }
  try {
    switch (call.name) {
      case "list_projects": return await listProjectsTool();
      case "read_project": return await readProjectTool(call.args);
      case "read_file": return await readFileTool(call.args);
      case "write_file": return await writeFileTool(call.args);
      case "create_project": return await createProjectTool(call.args);
      case "read_terminal": return await readTerminalTool();
      case "delete_file": return await deleteFileTool(call.args);
      case "run_command": return await runCommandTool(call.args);
      case "run_project": return await runProjectTool(call.args);
      default:
        return { ok: false, output: `Unknown tool "${call.name}". Available: ${WORKSPACE_TOOL_NAMES.join(", ")}.` };
    }
  } catch (err) {
    return { ok: false, output: `Tool ${call.name} failed: ${err instanceof Error ? err.message : String(err)}` };
  }
}

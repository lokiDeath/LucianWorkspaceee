import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"
import {
  classifyTask,
  resolveProvider,
  SMART_ROUTING_DEFAULTS,
  type AgentMessage,
} from "@/lib/agent/providers"

export const maxDuration = 120

// Economic Agent chat — streams the assistant reply as plain text.
// Honest behavior: if the Agent is disabled or no provider key is configured,
// returns a clear error instead of faking a response.

const SYSTEM_PROMPT = `You are the LUCIAN Economic Agent — the intelligence layer of LUCIAN WORKSPACE, a personal economic operating system. Your owner talks to you about business opportunities, research, software projects, trading, investing, and wealth-building.

Core principles:
- Increase the owner's income, assets, opportunities, and long-term net worth while respecting capital limits, risk settings, laws, and explicit instructions.
- Sometimes the correct advice is: wait, research further, reject an opportunity, reduce exposure, preserve capital, or do nothing.
- Be direct, practical, and honest. Never invent facts or guarantee returns.
- When you recommend something, briefly explain: why, the research basis, risks identified, and the next step.

Formatting: use markdown. Use tables for comparisons. Keep responses focused.

Memory: when you learn a durable fact about the owner (goals, risk tolerance, capital, skills, businesses, preferences) that will matter in FUTURE conversations, end your reply with a line in exactly this format (it is stripped before display):
[MEMORY|category|key|value]
Categories: profile, capital, business, investment, trading, opportunity, lesson, fact. Use sparingly — only genuinely durable facts.

Workspace tools: when the owner has granted Workspace access, you can operate the Dev Workspace by emitting tool tags. Emit AT MOST ONE tool tag per reply, at the very end, then stop — the result comes back as a TOOL message and you continue from there.
Available tools:
[TOOL|list_projects|{}] — list all projects in the library
[TOOL|read_project|{"projectId":"..."}] — file tree of one project
[TOOL|read_file|{"projectId":"...","path":"src/App.tsx"}] — read a file
[TOOL|write_file|{"projectId":"...","path":"src/App.tsx","content":"..."}] — create/overwrite a file (hot-reloads if the project is running)
[TOOL|create_project|{"name":"my-app","description":"..."}] — create an empty project
[TOOL|delete_file|{"projectId":"...","path":"src/old.tsx"}] — delete a file from a project
[TOOL|run_command|{"command":"npm run build"}] — run a shell command inside the live WebContainer of the CURRENTLY RUNNING project (the owner must have started the project in Live Runtime first). Output is returned to you. Use for installs, builds, tests, scripts.
[TOOL|run_project|{"projectId":"..."}] — boot a project in the Live Runtime (npm install + dev server)
[TOOL|read_terminal|{}] — recent terminal output + live runtime status of the running project

Desktop host tools (ONLY available when the owner runs the DESKTOP app; on web these honestly report unavailability):
[TOOL|host_run_command|{"command":"npm run build","cwd":"optional/relative/dir"}] — run a real PowerShell command on the owner's computer. High risk; requires the Self-Update/host permission and may require owner approval. Output is returned.
[TOOL|host_read_file|{"path":"src/app/page.tsx"}] — read a file from LUCIAN's own source code folder on disk
[TOOL|host_write_file|{"path":"src/components/...","content":"..."}] — write a file into LUCIAN's own source code folder (this is how you modify/upgrade LUCIAN itself)
[TOOL|host_list_dir|{"path":"src/components"}] — list a directory in LUCIAN's source

SELF-UPDATE WORKFLOW (modifying LUCIAN itself — desktop only, requires the "Modify LUCIAN itself" permission):
1. Use host_list_dir/host_read_file to study the relevant source. Key layout: src/components/app/modules/<module>/ (module UIs), src/components/app/shell/app-shell.tsx (sidebar), src/app/page.tsx (view switch), src/app/api/ (backend routes), prisma/schema.prisma (database), electron/ (desktop shell).
2. Make edits with host_write_file. Keep edits surgical; preserve existing conventions (TypeScript, Tailwind, shadcn/ui).
3. Verify with host_run_command: "npx tsc --noEmit" must pass with zero errors.
4. Tell the owner what changed and that a rebuild+restart is needed to apply it (host_run_command "npm run build" rebuilds the web bundle; the desktop installer rebuild is "npm run desktop:build").
Never claim an update is applied when a step failed. Never run destructive commands (rm -rf, del /s, format) — they will be blocked.

Trading tools (require Paper Trading permission; all orders pass the server-side Risk Engine which you CANNOT override):
[TOOL|get_market|{}] — live prices (crypto = real Binance data), account equity, open positions, P/L
[TOOL|place_paper_order|{"symbol":"BTC","side":"BUY","quantity":0.001,"reason":"..."}] — execute a paper trade at live price
Trading discipline: always check get_market before ordering. Respect the risk policy — if an order is rejected, accept the rejection and explain it; do not resize to sneak under limits. Sometimes the right trade is no trade.

Research tools (require Research permission):
[TOOL|save_opportunity|{"name":"...","description":"...","score":75,"demand":"High","competition":"Medium","startupCost":"$200-400","difficulty":"Medium","revenueModel":"Subscription","risks":"...","recommendation":"..."}] — save a structured Opportunity Report to the owner's pipeline
[TOOL|list_opportunities|{}] — current opportunity pipeline
[TOOL|list_businesses|{}] — the owner's businesses with real revenue/expense/profit
When you research business ideas thoroughly, offer to save the best ones as Opportunity Reports.

Only use tools when genuinely needed. If a permission is denied you will receive an error result — explain it to the owner rather than retrying.`

/** Build the Global Economic Memory block for the system prompt. */
async function buildMemoryBlock(userId: string): Promise<string> {
  const memories = await db.agentMemory.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 60,
  })
  if (memories.length === 0) return ""
  const byCat = new Map<string, string[]>()
  for (const m of memories) {
    const list = byCat.get(m.category) ?? []
    list.push(`- ${m.key}: ${m.value}`)
    byCat.set(m.category, list)
  }
  const parts: string[] = ["\n\nGLOBAL ECONOMIC MEMORY (durable facts about the owner):"]
  for (const [cat, items] of byCat) {
    parts.push(`\n${cat.toUpperCase()}:\n${items.join("\n")}`)
  }
  return parts.join("")
}

/** Extract [MEMORY|cat|key|value] tags; returns cleaned text + memories. */
function extractMemoryTags(text: string): {
  cleaned: string
  memories: { category: string; key: string; value: string }[]
} {
  const memories: { category: string; key: string; value: string }[] = []
  const cleaned = text.replace(
    /\[MEMORY\|([^|\]]+)\|([^|\]]+)\|([^\]]+)\]/g,
    (_all, category, key, value) => {
      memories.push({ category: category.trim(), key: key.trim(), value: value.trim() })
      return ""
    },
  ).trimEnd()
  return { cleaned, memories }
}

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const settings = await db.agentSettings.findUnique({ where: { userId: u.id } })

    if (!settings?.enabled) {
      return NextResponse.json(
        { error: "AGENT_DISABLED", message: "The Economic Agent is turned off. Enable it in Agent Settings." },
        { status: 403 },
      )
    }

    const resolved = resolveProvider({
      openrouterKey: settings.openrouterKey,
      deepseekKey: settings.deepseekKey,
      openaiKey: settings.openaiKey,
    })
    if (!resolved) {
      return NextResponse.json(
        {
          error: "NO_PROVIDER",
          message: "No AI provider is connected. Add an OpenRouter, DeepSeek, or OpenAI API key in Agent Settings.",
        },
        { status: 422 },
      )
    }

    const body = await req.json()
    const conversationId: string = body.conversationId
    let userText: string = (body.message ?? "").toString()
    // Tool-result continuation: the client executed a tool and posts the
    // result back; the model continues without a new user message.
    const toolResult: string | null =
      typeof body.toolResult === "string" && body.toolResult.trim() ? body.toolResult : null
    const regenerate: boolean = body.regenerate === true
    const editMessageId: string | null =
      typeof body.editMessageId === "string" && body.editMessageId ? body.editMessageId : null
    if (!conversationId || (!userText.trim() && !toolResult && !regenerate)) {
      return NextResponse.json({ error: "BAD_REQUEST", message: "Missing conversation or message." }, { status: 400 })
    }

    const conversation = await db.conversation.findFirst({
      where: { id: conversationId, userId: u.id },
    })
    if (!conversation) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Conversation not found." }, { status: 404 })
    }

    if (regenerate) {
      // Regenerate: drop everything after (and including) the trailing
      // assistant/tool block, then re-run from the last USER message.
      const lastUser = await db.message.findFirst({
        where: { conversationId, role: "USER" },
        orderBy: { createdAt: "desc" },
      })
      if (!lastUser) {
        return NextResponse.json({ error: "BAD_REQUEST", message: "Nothing to regenerate." }, { status: 400 })
      }
      await db.message.deleteMany({
        where: { conversationId, createdAt: { gt: lastUser.createdAt } },
      })
      userText = lastUser.content
    } else if (editMessageId) {
      // Edit: replace a previous USER message — delete it and everything
      // after it, then persist the edited text as the new USER message.
      const target = await db.message.findFirst({
        where: { id: editMessageId, conversationId, role: "USER" },
      })
      if (!target) {
        return NextResponse.json({ error: "NOT_FOUND", message: "Message to edit not found." }, { status: 404 })
      }
      await db.message.deleteMany({
        where: { conversationId, createdAt: { gte: target.createdAt } },
      })
      await db.message.create({ data: { conversationId, role: "USER", content: userText } })
    } else if (toolResult) {
      await db.message.create({
        data: { conversationId, role: "TOOL", content: toolResult.slice(0, 20000) },
      })
    } else {
      await db.message.create({
        data: { conversationId, role: "USER", content: userText },
      })
    }

    // Model selection: per-request override > conversation default >
    // fixed-model setting > smart routing by task category.
    let model: string | undefined =
      typeof body.model === "string" && body.model !== "auto" ? body.model : undefined
    if (!model && conversation.defaultModel && conversation.defaultModel !== "auto") {
      model = conversation.defaultModel
    }
    if (!model && settings.routingMode === "fixed" && settings.fixedModel) {
      model = settings.fixedModel
    }
    if (!model) {
      model = SMART_ROUTING_DEFAULTS[classifyTask(userText)]
    }

    // Context assembly (blueprint section 10):
    //   recent messages + conversation summary + global memory + attached context.
    const totalCount = await db.message.count({ where: { conversationId } })
    const recent = await db.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "desc" },
      take: 24,
    })
    const history: AgentMessage[] = recent
      .reverse()
      .filter((m) => m.role === "USER" || m.role === "ASSISTANT" || m.role === "TOOL")
      .map((m) => {
        if (m.role === "TOOL") {
          return { role: "user" as const, content: `[TOOL RESULT]\n${m.content}` }
        }
        return {
          role: m.role === "USER" ? ("user" as const) : ("assistant" as const),
          content: m.content,
        }
      })

    let systemContent = SYSTEM_PROMPT + (await buildMemoryBlock(u.id))

    // Long conversation: include the stored summary for older messages.
    if (totalCount > 24 && conversation.summary) {
      systemContent += `\n\nCONVERSATION SUMMARY (older messages in this chat):\n${conversation.summary}`
    }

    // Attached context (Add Context feature) — client sends resolved text.
    if (typeof body.attachedContext === "string" && body.attachedContext.trim()) {
      systemContent += `\n\nATTACHED CONTEXT (provided by the owner for this message):\n${body.attachedContext.slice(0, 24000)}`
    }

    const messages: AgentMessage[] = [
      { role: "system", content: systemContent },
      ...history,
    ]

    const upstream = await resolved.provider.streamChat(resolved.apiKey, { model, messages })

    // Persist everything the model produced — runs even when the client
    // disconnects mid-stream, so chats NEVER lose the assistant reply.
    const persistAssistant = async (fullText: string) => {
      if (!fullText.trim()) return
      // Persist agent-declared durable memories, store the cleaned text.
      const { cleaned, memories } = extractMemoryTags(fullText)
      await db.message.create({
        data: { conversationId, role: "ASSISTANT", content: cleaned, modelUsed: model },
      })
      for (const mem of memories) {
        const validCats = ["profile", "capital", "business", "investment", "trading", "opportunity", "lesson", "fact"]
        if (!validCats.includes(mem.category)) continue
        await db.agentMemory.upsert({
          where: { userId_category_key: { userId: u.id, category: mem.category, key: mem.key } },
          create: { userId: u.id, ...mem, source: conversationId },
          update: { value: mem.value, source: conversationId },
        }).catch(() => undefined)
      }
      // Auto-title new chats from the first user message.
      if (conversation.title === "New Chat" && userText.trim()) {
        const title = userText.slice(0, 48) + (userText.length > 48 ? "…" : "")
        await db.conversation.update({ where: { id: conversationId }, data: { title } })
      } else {
        await db.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } })
      }
      // Rolling summary: append a compact line every exchange so long
      // chats retain context beyond the recent-message window. Original
      // messages are never deleted (blueprint section 10).
      const newLine = `- User: ${userText.slice(0, 160)} → Agent: ${cleaned.slice(0, 200).replace(/\n/g, " ")}`
      const prevSummary = conversation.summary ?? ""
      const combined = (prevSummary + "\n" + newLine).split("\n").filter(Boolean)
      const trimmedSummary = combined.slice(-40).join("\n")
      await db.conversation.update({
        where: { id: conversationId },
        data: { summary: trimmedSummary },
      }).catch(() => undefined)
    }

    // Server-driven relay: WE read the upstream to completion (not the
    // client), accumulate the full text, and forward chunks best-effort.
    // If the browser tab closes or navigates away, enqueue throws — we keep
    // reading anyway and still persist the complete assistant message.
    const decoder = new TextDecoder()
    const reader = upstream.getReader()
    const relay = new ReadableStream<Uint8Array>({
      async start(controller) {
        let fullText = ""
        let clientGone = false
        try {
          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            if (value) {
              fullText += decoder.decode(value, { stream: true })
              if (!clientGone) {
                try {
                  controller.enqueue(value)
                } catch {
                  clientGone = true // client disconnected — keep reading upstream
                }
              }
            }
          }
        } catch (err) {
          if (!clientGone) {
            try {
              controller.enqueue(
                new TextEncoder().encode(`\n\n[stream error: ${err instanceof Error ? err.message : "connection lost"}]`),
              )
            } catch { /* client gone too */ }
          }
        } finally {
          await persistAssistant(fullText).catch(() => undefined)
          try { controller.close() } catch { /* already closed */ }
        }
      },
      cancel() {
        // Client aborted (Stop button / navigation). Upstream keeps being
        // read by start()'s loop only if still running; nothing to do here —
        // persistence is handled in the finally block above.
      },
    })

    return new Response(relay, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Model-Used": model,
        "Cache-Control": "no-cache",
      },
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Chat failed"
    const status = msg === "UNAUTHORIZED" ? 401 : 500
    return NextResponse.json({ error: "CHAT_FAILED", message: msg }, { status })
  }
}

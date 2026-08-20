"use client"

// Economic Agent settings — master switch, operating mode, model routing,
// provider API keys (write-only), and per-capability permissions.

import { useCallback, useEffect, useState } from "react"
import { Bot, KeyRound, Shield, Loader2 } from "lucide-react"
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { AVAILABLE_MODELS } from "@/lib/agent/providers"

interface KeyState { configured: boolean; hint: string | null }

interface SettingsState {
  enabled: boolean
  operatingMode: string
  routingMode: string
  fixedModel: string | null
  keys: Record<string, KeyState>
  permissions: Record<string, boolean>
}

const PERMISSION_LABELS: Record<string, { label: string; note?: string }> = {
  allowResearch: { label: "Research" },
  allowWorkspace: { label: "Workspace (read/edit projects)" },
  allowPaperTrading: { label: "Paper Trading" },
  allowRealTrading: { label: "Real Trading", note: "requires broker connection (later phase)" },
  allowInvesting: { label: "Investing", note: "later phase" },
  allowTreasuryRead: { label: "Treasury Read", note: "later phase" },
  allowTreasurySpend: { label: "Treasury Spending", note: "later phase" },
  allowSelfUpdate: { label: "Modify LUCIAN itself", note: "self-update (later phase)" },
}

const KEY_FIELDS = [
  { field: "openrouterKey", id: "openrouter", label: "OpenRouter API Key", hint: "Recommended — one key, all models (openrouter.ai/keys)" },
  { field: "deepseekKey", id: "deepseek", label: "DeepSeek API Key", hint: "Direct DeepSeek access (platform.deepseek.com)" },
  { field: "openaiKey", id: "openai", label: "OpenAI API Key", hint: "Direct OpenAI access" },
] as const

export function AgentSettingsDialog({
  open, onOpenChange,
}: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [state, setState] = useState<SettingsState | null>(null)
  const [keyInputs, setKeyInputs] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch("/api/agent/settings")
    if (!res.ok) return
    const data = await res.json()
    setState(data.settings)
  }, [])

  useEffect(() => { if (open) load() }, [open, load])

  const patch = async (body: Record<string, unknown>) => {
    setSaving(true)
    try {
      const res = await fetch("/api/agent/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) { toast.error("Failed to save"); return }
      await load()
    } finally {
      setSaving(false)
    }
  }

  const saveKey = async (field: string) => {
    const value = keyInputs[field]
    if (value === undefined) return
    await patch({ [field]: value })
    setKeyInputs((k) => ({ ...k, [field]: "" }))
    toast.success(value.trim() ? "API key saved" : "API key removed")
  }

  if (!state) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Agent Settings</DialogTitle></DialogHeader>
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin" /></div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Bot className="h-5 w-5" /> Economic Agent Settings</DialogTitle>
          <DialogDescription>
            The agent only acts within the permissions you grant. Turning it off
            never affects the rest of LUCIAN.
          </DialogDescription>
        </DialogHeader>
        <SettingsBody
          state={state}
          keyInputs={keyInputs}
          setKeyInputs={setKeyInputs}
          saving={saving}
          patch={patch}
          saveKey={saveKey}
        />
      </DialogContent>
    </Dialog>
  )
}

function SettingsBody({
  state, keyInputs, setKeyInputs, saving, patch, saveKey,
}: {
  state: SettingsState
  keyInputs: Record<string, string>
  setKeyInputs: React.Dispatch<React.SetStateAction<Record<string, string>>>
  saving: boolean
  patch: (body: Record<string, unknown>) => Promise<void>
  saveKey: (field: string) => Promise<void>
}) {
  return (
    <div className="space-y-5">
      {/* Master switch */}
      <div className="flex items-center justify-between rounded-lg border p-3">
        <div>
          <p className="text-sm font-medium">Economic Agent</p>
          <p className="text-xs text-muted-foreground">Master switch — stops all agent activity when off</p>
        </div>
        <Switch checked={state.enabled} onCheckedChange={(v) => patch({ enabled: v })} disabled={saving} />
      </div>

      {/* Operating mode */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold uppercase tracking-wide">Operating Mode</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {["ADVISOR", "OPERATOR", "AUTONOMOUS"].map((mode) => (
            <button
              key={mode}
              onClick={() => patch({ operatingMode: mode })}
              className={`rounded-md border px-2 py-2 text-xs font-medium transition-colors ${
                state.operatingMode === mode ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent"
              }`}
            >
              {mode.charAt(0) + mode.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground">
          Advisor: recommends only. Operator: executes low-risk approved actions.
          Autonomous: acts within strict budgets and policies (later phases).
        </p>
      </div>

      <Separator />

      {/* Model routing */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold uppercase tracking-wide">Model Routing</Label>
        <div className="flex gap-1.5">
          <button
            onClick={() => patch({ routingMode: "smart" })}
            className={`flex-1 rounded-md border px-2 py-1.5 text-xs font-medium ${state.routingMode === "smart" ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent"}`}
          >
            Smart Routing
          </button>
          <button
            onClick={() => patch({ routingMode: "fixed" })}
            className={`flex-1 rounded-md border px-2 py-1.5 text-xs font-medium ${state.routingMode === "fixed" ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent"}`}
          >
            Fixed Model
          </button>
        </div>
        {state.routingMode === "fixed" && (
          <select
            value={state.fixedModel ?? ""}
            onChange={(e) => patch({ fixedModel: e.target.value || null })}
            className="w-full rounded-md border bg-background px-2 py-1.5 text-xs"
          >
            <option value="">— Select model —</option>
            {AVAILABLE_MODELS.filter((m) => m.id !== "auto").map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        )}
      </div>

      <Separator />
      <KeysSection state={state} keyInputs={keyInputs} setKeyInputs={setKeyInputs} saving={saving} saveKey={saveKey} />
      <Separator />
      <PermissionsSection state={state} saving={saving} patch={patch} />
    </div>
  )
}

function KeysSection({
  state, keyInputs, setKeyInputs, saving, saveKey,
}: {
  state: SettingsState
  keyInputs: Record<string, string>
  setKeyInputs: React.Dispatch<React.SetStateAction<Record<string, string>>>
  saving: boolean
  saveKey: (field: string) => Promise<void>
}) {
  return (
    <div className="space-y-3">
      <Label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide">
        <KeyRound className="h-3.5 w-3.5" /> Provider Connections
      </Label>
      {KEY_FIELDS.map(({ field, id, label, hint }) => (
        <div key={field} className="space-y-1">
          <div className="flex items-center justify-between">
            <Label className="text-xs">{label}</Label>
            {state.keys[id]?.configured ? (
              <Badge variant="outline" className="border-emerald-500/40 text-[10px] text-emerald-600">
                Connected {state.keys[id].hint}
              </Badge>
            ) : (
              <Badge variant="outline" className="text-[10px] text-muted-foreground">Not connected</Badge>
            )}
          </div>
          <div className="flex gap-1.5">
            <Input
              type="password"
              placeholder={state.keys[id]?.configured ? "New key to replace (empty to remove)" : "sk-..."}
              className="h-8 text-xs"
              value={keyInputs[field] ?? ""}
              onChange={(e) => setKeyInputs((k) => ({ ...k, [field]: e.target.value }))}
            />
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => saveKey(field)} disabled={saving || keyInputs[field] === undefined}>
              Save
            </Button>
          </div>
          <p className="text-[10px] text-muted-foreground">{hint}</p>
        </div>
      ))}
    </div>
  )
}

function PermissionsSection({
  state, saving, patch,
}: {
  state: SettingsState
  saving: boolean
  patch: (body: Record<string, unknown>) => Promise<void>
}) {
  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide">
        <Shield className="h-3.5 w-3.5" /> Capabilities
      </Label>
      {Object.entries(PERMISSION_LABELS).map(([key, { label, note }]) => (
        <div key={key} className="flex items-center justify-between py-0.5">
          <div>
            <span className="text-xs">{label}</span>
            {note && <span className="ml-1.5 text-[10px] text-muted-foreground">({note})</span>}
          </div>
          <Switch
            checked={state.permissions[key] ?? false}
            onCheckedChange={(v) => patch({ [key]: v })}
            disabled={saving}
            className="scale-75"
          />
        </div>
      ))}
      <p className="text-[10px] text-muted-foreground">
        Capabilities marked &quot;later phase&quot; are honest placeholders — the switch
        exists now so policy is in place before the tools arrive.
      </p>
    </div>
  )
}

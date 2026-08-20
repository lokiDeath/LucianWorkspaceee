"use client"

import { useEffect, useState, useCallback } from "react"
import { signIn as naSignIn, signOut as naSignOut } from "next-auth/react"

export type CurrentUser = {
  id: string
  email: string
  username: string
  name: string | null
  role: "USER" | "ADMIN"
  status: string
  image: string | null
  lastLoginAt: string | null
  createdAt: string
}

export type UserSettings = {
  theme: string
  language: string
  sidebarCollapsed: boolean
  notifications: boolean
  emailAlerts: boolean
  vectorQuality: string
  vectorExportFmt: string
  vectorOptimize: boolean
  tradingBalance: number
  tradingRiskWarn: boolean
  tradingAutoReset: boolean
  newsLocation: string
  newsCategories: string
  translatorSrcLang: string
  translatorTgtLang: string
  featureVector: boolean
  featureTrading: boolean
  featureNews: boolean
  featureTranslator: boolean
  featureChess: boolean
  featureKnowledge: boolean
  featureWorkspace: boolean
}

type AuthState = {
  user: CurrentUser | null
  settings: UserSettings | null
  loading: boolean
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({ user: null, settings: null, loading: true })

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/me", { cache: "no-store" })
      if (!r.ok) {
        setState({ user: null, settings: null, loading: false })
        return
      }
      const data = await r.json()
      setState({ user: data.user || null, settings: data.settings || null, loading: false })
    } catch {
      setState({ user: null, settings: null, loading: false })
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const signIn = useCallback(async (identifier: string, password: string) => {
    const res = await naSignIn("credentials", {
      identifier,
      password,
      redirect: false,
    })
    if (res?.error) throw new Error("Invalid credentials")
    // Refresh our local state, then force a clean re-mount to guarantee
    // the SessionProvider and any cached /api/me responses sync up.
    await refresh()
    if (typeof window !== "undefined") {
      window.location.assign("/")
    }
    return true
  }, [refresh])

  const signOut = useCallback(async () => {
    await naSignOut({ redirect: false })
    setState({ user: null, settings: null, loading: false })
  }, [])

  const updateSettings = useCallback(async (patch: Partial<UserSettings>) => {
    const r = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    })
    if (!r.ok) throw new Error("Failed to update settings")
    const data = await r.json()
    setState((s) => ({ ...s, settings: data.settings }))
    return data.settings as UserSettings
  }, [])

  return { ...state, refresh, signIn, signOut, updateSettings }
}

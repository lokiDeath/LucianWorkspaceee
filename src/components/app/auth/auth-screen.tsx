"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, Shield, Mail, Lock, User, Eye, EyeOff } from "lucide-react"
import { useAuth } from "../use-auth"
import { toast } from "sonner"

export function AuthScreen() {
  const { signIn, refresh } = useAuth()
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showPw, setShowPw] = useState(false)
  const [resetToken, setResetToken] = useState<string | null>(null)

  // login
  const [liId, setLiId] = useState("")
  const [liPw, setLiPw] = useState("")
  // register
  const [rEmail, setREmail] = useState("")
  const [rUser, setRUser] = useState("")
  const [rPw, setRPw] = useState("")
  const [rName, setRName] = useState("")
  // forgot
  const [fEmail, setFEmail] = useState("")
  const [fToken, setFToken] = useState("")
  const [fNewPw, setFNewPw] = useState("")

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await signIn(liId, liPw)
      // Page reloads on successful sign-in (in useAuth), so toast not needed here.
    } catch (err: any) {
      setError(err.message || "Login failed")
      setLoading(false)
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const r = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: rEmail, username: rUser, password: rPw, name: rName }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || "Registration failed")
      toast.success("Account created — signing in…")
      await signIn(rUser, rPw)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleRequestReset(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const r = await fetch("/api/auth/reset-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: fEmail }),
      })
      const j = await r.json()
      if (j.dev && j.token) {
        setResetToken(j.token)
        toast.info("Dev mode: reset token generated below")
      } else {
        toast.success("If the email exists, a reset link has been sent")
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleConfirmReset(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const r = await fetch("/api/auth/reset-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: fToken || resetToken, password: fNewPw }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || "Reset failed")
      toast.success("Password reset — log in with your new password")
      setMode("login")
      setResetToken(null)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-br from-background via-background to-muted/30">
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute top-1/4 left-1/4 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl" />
      </div>

      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
          <Shield className="h-7 w-7" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">LUCIAN CORE</h1>
          <p className="text-sm text-muted-foreground mt-1">Premium intelligence &amp; productivity platform</p>
        </div>
      </div>

      <Card className="w-full max-w-md shadow-xl border-border/60 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>{mode === "login" ? "Sign in" : mode === "register" ? "Create account" : "Reset password"}</CardTitle>
          <CardDescription>
            {mode === "login"
              ? "Use your email or username and password."
              : mode === "register"
              ? "Join LUCIAN CORE — it takes 10 seconds."
              : "We'll send a reset link to your email."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="li-id">Email or Username</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="li-id"
                    placeholder="you@example.com or username"
                    value={liId}
                    onChange={(e) => setLiId(e.target.value)}
                    className="pl-9"
                    required
                    autoFocus
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="li-pw">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="li-pw"
                    type={showPw ? "text" : "password"}
                    placeholder="••••••••"
                    value={liPw}
                    onChange={(e) => setLiPw(e.target.value)}
                    className="pl-9 pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={showPw ? "Hide password" : "Show password"}
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Sign in
              </Button>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <button type="button" onClick={() => setMode("register")} className="hover:text-foreground">
                  No account? Register
                </button>
                <button type="button" onClick={() => setMode("forgot")} className="hover:text-foreground">
                  Forgot password?
                </button>
              </div>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="r-name">Display name</Label>
                <Input id="r-name" placeholder="Optional" value={rName} onChange={(e) => setRName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="r-user">Username</Label>
                <Input id="r-user" placeholder="lowercase, no spaces" value={rUser} onChange={(e) => setRUser(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="r-email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input id="r-email" type="email" placeholder="you@example.com" value={rEmail} onChange={(e) => setREmail(e.target.value)} className="pl-9" required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="r-pw">Password</Label>
                <Input id="r-pw" type="password" placeholder="Min 8 chars, upper/lower/number" value={rPw} onChange={(e) => setRPw(e.target.value)} required />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Create account
              </Button>
              <button type="button" onClick={() => setMode("login")} className="w-full text-xs text-muted-foreground hover:text-foreground">
                Already have an account? Sign in
              </button>
            </form>
          )}

          {mode === "forgot" && (
            <div className="space-y-4">
              <form onSubmit={handleRequestReset} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="f-email">Email</Label>
                  <Input id="f-email" type="email" placeholder="you@example.com" value={fEmail} onChange={(e) => setFEmail(e.target.value)} required />
                </div>
                <Button type="submit" variant="secondary" className="w-full" disabled={loading}>
                  {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Send reset link
                </Button>
              </form>
              {resetToken && (
                <form onSubmit={handleConfirmReset} className="space-y-4 border-t pt-4">
                  <div className="space-y-2">
                    <Label htmlFor="f-token">Reset token</Label>
                    <Input id="f-token" placeholder="Token from email" value={fToken || resetToken || ""} onChange={(e) => setFToken(e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="f-newpw">New password</Label>
                    <Input id="f-newpw" type="password" placeholder="Min 8 chars" value={fNewPw} onChange={(e) => setFNewPw(e.target.value)} required />
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Reset password
                  </Button>
                </form>
              )}
              <button type="button" onClick={() => setMode("login")} className="w-full text-xs text-muted-foreground hover:text-foreground">
                Back to sign in
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="mt-6 text-xs text-muted-foreground/70 text-center max-w-md">
        By continuing you agree to use LUCIAN CORE responsibly. Admin credentials are configured server-side and never exposed to the frontend.
      </p>
    </div>
  )
}

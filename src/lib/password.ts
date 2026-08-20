import bcrypt from "bcryptjs"

const SALT_ROUNDS = 12

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS)
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(plain, hash)
  } catch {
    return false
  }
}

export function isPasswordStrong(plain: string): { ok: boolean; reason?: string } {
  if (plain.length < 8) return { ok: false, reason: "Password must be at least 8 characters" }
  if (!/[A-Z]/.test(plain)) return { ok: false, reason: "Must contain an uppercase letter" }
  if (!/[a-z]/.test(plain)) return { ok: false, reason: "Must contain a lowercase letter" }
  if (!/[0-9]/.test(plain)) return { ok: false, reason: "Must contain a number" }
  return { ok: true }
}

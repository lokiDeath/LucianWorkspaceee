import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

export async function getCurrentUser() {
  const session = await getServerSession(authOptions)
  if (!session?.user) return null
  const user = session.user as any
  return user
}

export async function requireUser() {
  const user = await getCurrentUser()
  if (!user) throw new Error("UNAUTHORIZED")
  return user
}

export async function requireAdmin() {
  const user = await requireUser()
  if (user.role !== "ADMIN") throw new Error("FORBIDDEN")
  return user
}

export async function getUserSettings(userId: string) {
  let s = await db.userSettings.findUnique({ where: { userId } })
  if (!s) {
    s = await db.userSettings.create({ data: { userId } })
  }
  return s
}

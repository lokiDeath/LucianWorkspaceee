import NextAuth, { type NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { db } from "@/lib/db"

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  },
  pages: {
    signIn: "/", // we render the auth screen on the root route
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        identifier: { label: "Email or Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.identifier || !credentials?.password) return null
        const id = credentials.identifier.trim().toLowerCase()
        const user = await db.user.findFirst({
          where: {
            OR: [{ email: id }, { username: credentials.identifier.trim() }],
          },
        })
        if (!user) return null
        if (user.status !== "ACTIVE") return null
        const ok = await bcrypt.compare(credentials.password, user.passwordHash)
        if (!ok) return null
        await db.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        })
        await db.activityLog.create({
          data: {
            userId: user.id,
            action: "login",
          },
        })
        return {
          id: user.id,
          email: user.email,
          name: user.name || user.username,
          role: user.role,
          username: user.username,
        } as any
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = (user as any).id
        token.role = (user as any).role
        token.username = (user as any).username
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        ;(session.user as any).id = token.id
        ;(session.user as any).role = token.role
        ;(session.user as any).username = token.username
      }
      return session
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
}

export const handler = NextAuth(authOptions)

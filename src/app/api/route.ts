import { NextResponse } from "next/server";

// Health check endpoint — useful for uptime monitors and Vercel readiness probes.
export async function GET() {
  return NextResponse.json({
    name: "LUCIAN CORE",
    status: "ok",
    version: "1.0.0",
    time: new Date().toISOString(),
  });
}

import { NextResponse } from "next/server";
import { isAgentboxdConfigured } from "@/lib/agentboxd/client";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "stageleft",
    agentboxdConfigured: isAgentboxdConfigured(),
    timestamp: new Date().toISOString(),
  });
}

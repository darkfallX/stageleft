import { NextRequest, NextResponse } from "next/server";
import {
  createOrGetInbox,
  isAgentboxdConfigured,
} from "@/lib/agentboxd/client";
import { saveInboxSession } from "@/lib/agentboxd/store";

export async function POST(request: NextRequest) {
  if (!isAgentboxdConfigured()) {
    return NextResponse.json(
      {
        error:
          "AGENTBOXD_API_KEY is not set on this server. Use Local Replay mode or add your key in Deployxa env vars.",
        agentboxdConfigured: false,
      },
      { status: 503 },
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      clientId?: string;
    };
    const safeClientId = (body.clientId || "stageleft-genhacks-demo")
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 48);

    const inbox = await createOrGetInbox(safeClientId, "StageLeft Organizer");
    saveInboxSession(inbox.id, inbox.address);

    return NextResponse.json({
      inboxId: inbox.id,
      address: inbox.address,
      agentboxdConfigured: true,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to provision Agentboxd inbox.",
      },
      { status: 502 },
    );
  }
}

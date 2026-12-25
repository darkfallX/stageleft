import { NextRequest, NextResponse } from "next/server";
import {
  isAgentboxdConfigured,
  listInboxMessages,
} from "@/lib/agentboxd/client";
import { parsePresenterReply } from "@/lib/agentboxd/parser";
import { getInboxSession } from "@/lib/agentboxd/store";

export async function POST(request: NextRequest) {
  if (!isAgentboxdConfigured()) {
    return NextResponse.json(
      { error: "AGENTBOXD_API_KEY is not configured.", updates: [] },
      { status: 503 },
    );
  }

  try {
    const body = (await request.json()) as {
      inboxId: string;
      inboxAddress?: string;
      activeOffers: Array<{
        offerId: string;
        presenterId: string;
        presenterName: string;
        recipientEmail: string;
        proposedSlotIndex: number;
      }>;
    };

    if (!body.inboxId) {
      return NextResponse.json(
        { error: "inboxId is required." },
        { status: 400 },
      );
    }

    const session = getInboxSession(body.inboxId);
    const ownAddress = (
      body.inboxAddress ||
      session?.inboxAddress ||
      ""
    ).toLowerCase();

    const messages = await listInboxMessages(body.inboxId);
    const updates: Array<{
      offerId: string;
      presenterId: string;
      proposedSlotIndex: number;
      decision: "confirmed" | "declined" | "needs_review";
      replyPreview: string;
      repliedAtIso: string;
      messageId: string;
      senderEmail: string;
    }> = [];

    for (const msg of messages) {
      // Skip our own outbound messages
      const senderLower = msg.from.toLowerCase();
      if (msg.direction === "outbound" || (ownAddress && senderLower.includes(ownAddress))) {
        continue;
      }

      const parsed = parsePresenterReply(msg.subject, msg.text);

      // Match by explicit offerId AND expected sender email (if single active offer per email, allow sender match)
      const matchedOffer = body.activeOffers.find((offer) => {
        const expectedEmail = offer.recipientEmail.trim().toLowerCase();
        const senderMatches = !expectedEmail || senderLower.includes(expectedEmail);
        if (!senderMatches) return false;
        if (parsed.offerId) {
          return offer.offerId.toUpperCase() === parsed.offerId.toUpperCase();
        }
        // Fallback only when exactly one pending offer matches that expected sender
        const offersForSender = body.activeOffers.filter(
          (o) => o.recipientEmail.trim().toLowerCase() === expectedEmail,
        );
        return offersForSender.length === 1;
      });

      if (!matchedOffer) continue;

      updates.push({
        offerId: matchedOffer.offerId,
        presenterId: matchedOffer.presenterId,
        proposedSlotIndex: matchedOffer.proposedSlotIndex,
        decision: parsed.decision,
        replyPreview: parsed.cleanedText.slice(0, 140),
        repliedAtIso: msg.receivedAt,
        messageId: msg.id,
        senderEmail: msg.from,
      });
    }

    return NextResponse.json({
      checkedCount: messages.length,
      updates,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to poll Agentboxd inbox.",
        updates: [],
      },
      { status: 502 },
    );
  }
}

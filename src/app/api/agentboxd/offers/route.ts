import { NextRequest, NextResponse } from "next/server";
import {
  isAgentboxdConfigured,
  sendOfferEmail,
} from "@/lib/agentboxd/client";
import { getInboxSession, registerOffer, saveInboxSession } from "@/lib/agentboxd/store";
import { OfferRecord, formatTime12 } from "@/lib/solver/types";

interface SendOfferInput {
  offerId: string;
  presenterId: string;
  presenterName: string;
  recipientEmail: string;
  fromSlotIndex: number;
  proposedSlotIndex: number;
  fromStartMin: number;
  fromEndMin: number;
  proposedStartMin: number;
  proposedEndMin: number;
}

export async function POST(request: NextRequest) {
  if (!isAgentboxdConfigured()) {
    return NextResponse.json(
      {
        error: "AGENTBOXD_API_KEY is not configured.",
        agentboxdConfigured: false,
      },
      { status: 503 },
    );
  }

  try {
    const body = (await request.json()) as {
      inboxId: string;
      inboxAddress?: string;
      offers: SendOfferInput[];
    };

    if (!body.inboxId || !Array.isArray(body.offers) || body.offers.length === 0) {
      return NextResponse.json(
        { error: "inboxId and at least one offer are required." },
        { status: 400 },
      );
    }

    if (!getInboxSession(body.inboxId) && body.inboxAddress) {
      saveInboxSession(body.inboxId, body.inboxAddress);
    }

    const sentOffers: OfferRecord[] = [];

    for (const item of body.offers) {
      if (!item.recipientEmail || !item.recipientEmail.includes("@")) {
        return NextResponse.json(
          { error: `Valid test email required for ${item.presenterName}.` },
          { status: 400 },
        );
      }

      const proposedWindow = `${formatTime12(item.proposedStartMin)} to ${formatTime12(item.proposedEndMin)}`;
      const previousWindow = `${formatTime12(item.fromStartMin)} to ${formatTime12(item.fromEndMin)}`;

      // Privacy-preserving email: shares ONLY this presenter's proposed slot.
      // Never exposes anyone else's availability window or reason.
      const subject = `[StageLeft #${item.offerId}] Proposed slot: ${proposedWindow} (Reply YES or NO)`;
      const text = [
        `Hi ${item.presenterName},`,
        "",
        `To keep every finalist on stage on time, StageLeft proposes moving your presentation:`,
        `  Current slot:  ${previousWindow}`,
        `  Proposed slot: ${proposedWindow}`,
        "",
        `Reply YES to confirm this slot, or reply NO to decline ${formatTime12(item.proposedStartMin)} only.`,
        `You do not need to share a reason. No final lineup is published until moved presenters confirm.`,
        "",
        `Offer reference: [StageLeft #${item.offerId}]`,
      ].join("\n");

      const result = await sendOfferEmail({
        inboxId: body.inboxId,
        to: item.recipientEmail.trim(),
        subject,
        text,
      });

      const record: OfferRecord = {
        offerId: item.offerId.toUpperCase(),
        presenterId: item.presenterId,
        presenterName: item.presenterName,
        recipientEmail: item.recipientEmail.trim(),
        fromSlotIndex: item.fromSlotIndex,
        proposedSlotIndex: item.proposedSlotIndex,
        status: "sent",
        mode: "live_agentboxd",
        sentAtIso: new Date().toISOString(),
        messageId: result.messageId,
      };
      registerOffer(body.inboxId, record);
      sentOffers.push(record);
    }

    return NextResponse.json({ sentOffers });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to send offers.",
      },
      { status: 502 },
    );
  }
}

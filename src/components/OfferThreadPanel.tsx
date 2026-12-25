"use client";

import { useState } from "react";
import {
  Check,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  OfferRecord,
  SlotExclusion,
  TimeSlot,
  formatTime12,
  formatTimeShort,
} from "@/lib/solver/types";

interface OfferThreadPanelProps {
  stagePhase: "original" | "proposed" | "broken" | "confirmed";
  slots: TimeSlot[];
  offers: OfferRecord[];
  exclusions: SlotExclusion[];
  agentboxdConfigured: boolean;
  useLiveInbox: boolean;
  onToggleLiveInbox: (next: boolean) => void;
  liveInboxAddress: string | null;
  liveInboxBusy: boolean;
  liveStatusMessage: string | null;
  recipientEmails: Record<string, string>;
  onChangeRecipientEmail: (presenterId: string, email: string) => void;
  onProvisionInbox: () => void;
  onSendLiveOffers: () => void;
  onPollLiveReplies: () => void;
  onSimulateReply: (offerId: string, decision: "confirmed" | "declined") => void;
  onConfirmAllLocal: () => void;
  onRecalculateBroken: () => void;
}

export function OfferThreadPanel({
  stagePhase,
  slots,
  offers,
  exclusions,
  agentboxdConfigured,
  useLiveInbox,
  onToggleLiveInbox,
  liveInboxAddress,
  liveInboxBusy,
  liveStatusMessage,
  recipientEmails,
  onChangeRecipientEmail,
  onProvisionInbox,
  onSendLiveOffers,
  onPollLiveReplies,
  onSimulateReply,
  onConfirmAllLocal,
  onRecalculateBroken,
}: OfferThreadPanelProps) {
  const [showEmailPreviewId, setShowEmailPreviewId] = useState<string | null>(
    null,
  );

  if (stagePhase === "original") {
    return (
      <div className="space-y-3 p-4">
        <div className="rounded border border-[#E2DDD2] bg-[#FAF8F4] p-3 text-[13px] text-[#47443D]">
          <p className="font-medium text-[#161614]">No offers sent yet</p>
          <p className="mt-1 leading-relaxed text-[#5F5B52]">
            Click <strong>Find a swap</strong> to compute the minimum rotation.
            Only moved presenters receive a private YES/NO slot offer.
          </p>
        </div>

        <div className="space-y-1.5 text-[12px] text-[#5F5B52]">
          <p className="font-medium text-[#161614]">Privacy boundary</p>
          <ul className="space-y-1">
            <li>Unchanged presenters receive zero emails.</li>
            <li>Personal cutoffs and reasons are never included.</li>
            <li>A NO reply excludes only that proposed slot.</li>
          </ul>
        </div>
      </div>
    );
  }

  const pendingOffers = offers.filter(
    (o) => o.status === "pending" || o.status === "sent",
  );
  const allConfirmed =
    offers.length > 0 && offers.every((o) => o.status === "confirmed");

  return (
    <div className="space-y-4 p-4">
      {/* Mode strip: Honest Live Agentboxd vs Local Replay toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#E2DDD2] bg-[#FAF8F4] px-3 py-2">
        <div className="flex items-center gap-2 text-[12px]">
          <Mail className="h-3.5 w-3.5 text-[#1D4ED8]" />
          <span className="font-medium text-[#161614]">
            {useLiveInbox && agentboxdConfigured
              ? "Live Agentboxd inbox"
              : "Simulated reply · local mode"}
          </span>
        </div>

        {agentboxdConfigured ? (
          <button
            type="button"
            onClick={() => onToggleLiveInbox(!useLiveInbox)}
            className="text-[12px] font-medium text-[#1D4ED8] underline underline-offset-2"
          >
            {useLiveInbox ? "Switch to local replay" : "Use live Agentboxd"}
          </button>
        ) : (
          <span className="font-mono-tabular text-[11px] text-[#6B665C]">
            Set AGENTBOXD_API_KEY to send live
          </span>
        )}
      </div>

      {/* Live Agentboxd Controls */}
      {useLiveInbox && agentboxdConfigured && (
        <div className="space-y-2.5 rounded border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3 text-[12px]">
          {!liveInboxAddress ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#1E3A8A]">
                Provision one organizer inbox for this event.
              </span>
              <button
                type="button"
                disabled={liveInboxBusy}
                onClick={onProvisionInbox}
                className="min-h-[36px] rounded bg-[#1D4ED8] px-3 py-1.5 text-[12px] font-medium text-[#FFFFFF] hover:bg-[#1E40AF] disabled:opacity-50"
              >
                {liveInboxBusy ? "Creating..." : "Create inbox"}
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[#47443D]">Organizer address: </span>
                  <code className="font-mono-tabular font-semibold text-[#161614]">
                    {liveInboxAddress}
                  </code>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={liveInboxBusy}
                    onClick={onSendLiveOffers}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded bg-[#1D4ED8] px-2.5 py-1 text-[12px] font-medium text-[#FFFFFF] hover:bg-[#1E40AF] disabled:opacity-50"
                  >
                    <Send className="h-3 w-3" />
                    <span>Send offers</span>
                  </button>
                  <button
                    type="button"
                    disabled={liveInboxBusy}
                    onClick={onPollLiveReplies}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded border border-[#CFC8B8] bg-[#FFFFFF] px-2.5 py-1 text-[12px] font-medium text-[#161614] hover:bg-[#F7F5F0] disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${liveInboxBusy ? "animate-spin" : ""}`}
                    />
                    <span>Check replies</span>
                  </button>
                </div>
              </div>
              {liveStatusMessage && (
                <p className="text-[12px] text-[#1E3A8A]">{liveStatusMessage}</p>
              )}
            </>
          )}
        </div>
      )}

      {/* Affected presenter offer cards */}
      <div className="divide-y divide-[#E2DDD2] rounded border border-[#E2DDD2] bg-[#FFFFFF]">
        {offers.map((offer) => {
          const fromSlot = slots[offer.fromSlotIndex];
          const toSlot = slots[offer.proposedSlotIndex];
          const isPreviewOpen = showEmailPreviewId === offer.offerId;

          return (
            <div key={offer.offerId} className="space-y-2 p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-[15px] font-semibold text-[#161614]">
                      {offer.presenterName}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#6B665C]">
                      #{offer.offerId}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono-tabular text-[12px] text-[#47443D]">
                    {formatTime12(fromSlot.startMin)} to{" "}
                    <strong className="font-semibold text-[#161614]">
                      {formatTime12(toSlot.startMin)}
                    </strong>
                  </p>
                </div>

                <OfferStatusPill status={offer.status} />
              </div>

              {useLiveInbox && agentboxdConfigured && (
                <input
                  type="email"
                  value={recipientEmails[offer.presenterId] ?? ""}
                  onChange={(e) =>
                    onChangeRecipientEmail(offer.presenterId, e.target.value)
                  }
                  placeholder={`Test email for ${offer.presenterName}`}
                  className="w-full rounded border border-[#CFC8B8] bg-[#FAF8F4] px-2.5 py-1.5 text-[12px] text-[#161614] placeholder:text-[#6B665C] focus:border-[#1D4ED8] focus:bg-[#FFFFFF] focus:outline-none"
                />
              )}

              {offer.replyPreview && (
                <div
                  className={`rounded border px-2.5 py-1.5 text-[12px] ${
                    offer.status === "declined"
                      ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
                      : "border-[#BBF7D0] bg-[#ECFDF5] text-[#166534]"
                  }`}
                >
                  <span className="font-semibold">
                    {offer.presenterName} replied:{" "}
                  </span>
                  <span className="font-mono-tabular">&ldquo;{offer.replyPreview}&rdquo;</span>
                </div>
              )}

              {/* Actions row */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setShowEmailPreviewId(isPreviewOpen ? null : offer.offerId)
                  }
                  className="inline-flex min-h-[36px] items-center text-[12px] font-medium text-[#5F5B52] underline decoration-[#CFC8B8] underline-offset-2 hover:text-[#161614]"
                >
                  {isPreviewOpen ? "Hide message" : "View email copy"}
                </button>

                {(offer.status === "pending" || offer.status === "sent") &&
                  stagePhase !== "broken" && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSimulateReply(offer.offerId, "confirmed")}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded border border-[#BBF7D0] bg-[#ECFDF5] px-3 py-1.5 text-[12px] font-medium text-[#15803D] hover:bg-[#DCFCE7] sm:min-h-[36px]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Reply YES</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSimulateReply(offer.offerId, "declined")}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-[12px] font-medium text-[#B91C1C] hover:bg-[#FEE2E2] sm:min-h-[36px]"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Reply NO</span>
                      </button>
                    </div>
                  )}
              </div>

              {isPreviewOpen && (
                <pre className="whitespace-pre-wrap rounded border border-[#E2DDD2] bg-[#FAF8F4] p-2.5 font-mono-tabular text-[11px] leading-relaxed text-[#47443D]">
{`Subject: [StageLeft #${offer.offerId}] Proposed slot: ${formatTime12(toSlot.startMin)} to ${formatTime12(toSlot.endMin)} (Reply YES or NO)

Hi ${offer.presenterName},
StageLeft proposes moving your slot from ${formatTimeShort(fromSlot.startMin)} to ${formatTime12(toSlot.startMin)}.
Reply YES to confirm or NO to exclude ${formatTimeShort(toSlot.startMin)} only.
No explanation needed.`}
                </pre>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom quick-complete / broken-recovery CTA */}
      {stagePhase === "broken" ? (
        <button
          type="button"
          onClick={onRecalculateBroken}
          className="min-h-[44px] w-full rounded bg-[#1D4ED8] px-4 py-2 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#1E40AF]"
        >
          Recalculate around declined slot
        </button>
      ) : allConfirmed ? (
        <div className="flex items-center gap-2 rounded border border-[#BBF7D0] bg-[#ECFDF5] p-3 text-[13px] font-medium text-[#15803D]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>All moved presenters confirmed. Ready to publish clean lineup.</span>
        </div>
      ) : (
        pendingOffers.length > 0 && (
          <button
            type="button"
            onClick={onConfirmAllLocal}
            className="min-h-[44px] w-full rounded border border-[#CFC8B8] bg-[#FFFFFF] px-3 py-2 text-[13px] font-medium text-[#161614] hover:bg-[#F7F5F0]"
          >
            Confirm remaining {pendingOffers.length} (local replay)
          </button>
        )
      )}

      {exclusions.length > 0 && (
        <div className="text-[12px] text-[#5F5B52]">
          <span className="font-medium text-[#161614]">Active slot exclusions: </span>
          <span>
            {exclusions
              .map(
                (ex) =>
                  `${ex.presenterId[0].toUpperCase()}${ex.presenterId.slice(1)} (${formatTimeShort(slots[ex.slotIndex].startMin)})`,
              )
              .join(", ")}
          </span>
        </div>
      )}
    </div>
  );
}

function OfferStatusPill({ status }: { status: OfferRecord["status"] }) {
  if (status === "confirmed") {
    return (
      <span className="rounded border border-[#BBF7D0] bg-[#ECFDF5] px-2 py-0.5 font-mono-tabular text-[11px] font-medium text-[#15803D]">
        Confirmed
      </span>
    );
  }
  if (status === "declined") {
    return (
      <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 font-mono-tabular text-[11px] font-medium text-[#B91C1C]">
        Replied NO
      </span>
    );
  }
  if (status === "sent") {
    return (
      <span className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 font-mono-tabular text-[11px] font-medium text-[#1D4ED8]">
        Email sent
      </span>
    );
  }
  return (
    <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 font-mono-tabular text-[11px] font-medium text-[#B45309]">
      Awaiting reply
    </span>
  );
}

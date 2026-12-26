"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, ArrowUpDown, RotateCcw } from "lucide-react";
import { ConflictRescuePanel } from "@/components/ConflictRescuePanel";
import { CueSheet } from "@/components/CueSheet";
import { HeaderBar } from "@/components/HeaderBar";
import { ImportLineupModal } from "@/components/ImportLineupModal";
import { MathProofPanel } from "@/components/MathProofPanel";
import { OfferThreadPanel } from "@/components/OfferThreadPanel";
import { PublicLineupModal } from "@/components/PublicLineupModal";
import { PRESET_SCENARIOS } from "@/lib/presets";
import {
  DirectSwapResult,
  OfferRecord,
  Presenter,
  RescueOption,
  SlotExclusion,
  TimeSlot,
  evaluateDirectSwap,
  formatTime12,
  solveSchedule,
} from "@/lib/solver";

type InspectorTab = "offers" | "proof" | "rescue";
type MobilePane = "cue" | "inspector";

function buildOffersFromSolution(
  presenters: Presenter[],
  presenterToSlotIndex: number[],
  roundNumber: number,
  recipientEmails: Record<string, string>,
  previousConfirmed: Map<string, OfferRecord>,
  liveMode: boolean,
): OfferRecord[] {
  const offers: OfferRecord[] = [];
  for (let i = 0; i < presenters.length; i++) {
    const p = presenters[i];
    const proposedSlot = presenterToSlotIndex[i];
    if (proposedSlot === p.originalSlotIndex) continue;

    // Preserve already-confirmed presenters if their proposed slot stayed identical
    const prev = previousConfirmed.get(p.id);
    if (prev && prev.proposedSlotIndex === proposedSlot) {
      offers.push(prev);
      continue;
    }

    offers.push({
      offerId: `SL-${p.id.slice(0, 4).toUpperCase()}-R${roundNumber}`,
      presenterId: p.id,
      presenterName: p.name,
      recipientEmail: recipientEmails[p.id] ?? "",
      fromSlotIndex: p.originalSlotIndex,
      proposedSlotIndex: proposedSlot,
      status: "pending",
      mode: liveMode ? "live_agentboxd" : "local_replay",
    });
  }
  offers.sort((a, b) => a.proposedSlotIndex - b.proposedSlotIndex);
  return offers;
}

export default function StageLeftPage() {
  const initialPreset = PRESET_SCENARIOS[0];

  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [slots, setSlots] = useState<TimeSlot[]>(initialPreset.slots);
  const [presenters, setPresenters] = useState<Presenter[]>(
    initialPreset.presenters,
  );
  const [exclusions, setExclusions] = useState<SlotExclusion[]>([]);
  const [stagePhase, setStagePhase] = useState<
    "original" | "proposed" | "broken" | "confirmed"
  >("original");
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [displayedSlotToPresenter, setDisplayedSlotToPresenter] = useState<
    number[]
  >(initialPreset.presenters.map((_, i) => i));
  const [offers, setOffers] = useState<OfferRecord[]>([]);

  const [publicView, setPublicView] = useState<boolean>(false);
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);
  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);
  const [customMeta, setCustomMeta] = useState<{
    name: string;
    conflictPresenterId?: string;
  } | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("offers");
  const [mobilePane, setMobilePane] = useState<MobilePane>("cue");
  const [editingPresenterId, setEditingPresenterId] = useState<string | null>(
    null,
  );

  const [directSwapState, setDirectSwapState] = useState<{
    active: boolean;
    presenterAId: string;
    presenterBId: string;
    result: DirectSwapResult | null;
  } | null>(null);

  // Agentboxd live state
  const [agentboxdConfigured, setAgentboxdConfigured] = useState<boolean>(false);
  const [useLiveInbox, setUseLiveInbox] = useState<boolean>(false);
  const [liveInboxId, setLiveInboxId] = useState<string | null>(null);
  const [liveInboxAddress, setLiveInboxAddress] = useState<string | null>(null);
  const [liveInboxBusy, setLiveInboxBusy] = useState<boolean>(false);
  const [liveStatusMessage, setLiveStatusMessage] = useState<string | null>(
    null,
  );
  const [recipientEmails, setRecipientEmails] = useState<Record<string, string>>(
    {},
  );

  const activePreset =
    PRESET_SCENARIOS.find((p) => p.id === activePresetId) ?? initialPreset;

  // Check server health / Agentboxd availability once on mount
  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setAgentboxdConfigured(Boolean(data.agentboxdConfigured));
      })
      .catch(() => {
        // Offline / static mode stays clean
      });
    return () => {
      active = false;
    };
  }, []);

  // Solve live whenever constraints or exclusions change
  const solveResult = useMemo(
    () => solveSchedule(presenters, slots, exclusions),
    [presenters, slots, exclusions],
  );

  const handleSelectPreset = (presetId: string) => {
    const preset = PRESET_SCENARIOS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setSlots(preset.slots.map((s) => ({ ...s })));
    setPresenters(preset.presenters.map((p) => ({ ...p })));
    setExclusions([]);
    setStagePhase("original");
    setRoundNumber(1);
    setDisplayedSlotToPresenter(preset.presenters.map((_, i) => i));
    setOffers([]);
    setDirectSwapState(null);
    setEditingPresenterId(null);
    setPublicView(false);
    setCustomMeta(null);
    setInspectorTab(preset.id === "impossible-8" ? "rescue" : "offers");
  };

  const handleApplyCustomSchedule = (payload: {
    name: string;
    slots: TimeSlot[];
    presenters: Presenter[];
    conflictPresenterId?: string;
  }) => {
    setCustomMeta({
      name: payload.name,
      conflictPresenterId: payload.conflictPresenterId,
    });
    setSlots(payload.slots);
    setPresenters(payload.presenters);
    setExclusions([]);
    setStagePhase("original");
    setRoundNumber(1);
    setDisplayedSlotToPresenter(payload.presenters.map((_, i) => i));
    setOffers([]);
    setDirectSwapState(null);
    setEditingPresenterId(null);
    setPublicView(false);
    setInspectorTab("offers");
  };

  const handleReset = () => {
    handleSelectPreset(activePresetId);
  };

  const handleTryDirectSwap = (targetPresenterId?: string) => {
    const conflictId =
      customMeta?.conflictPresenterId ??
      activePreset.initialConflictPresenterId ??
      presenters[0]?.id;
    const swapWithId =
      targetPresenterId ??
      activePreset.suggestedTrySwapWithId ??
      presenters.find((p) => p.id !== conflictId)?.id;
    if (!conflictId || !swapWithId) return;

    const result = evaluateDirectSwap(
      presenters,
      slots,
      displayedSlotToPresenter,
      conflictId,
      swapWithId,
      exclusions,
    );

    setDirectSwapState({
      active: true,
      presenterAId: conflictId,
      presenterBId: swapWithId,
      result,
    });
  };

  const handleFindSwap = () => {
    setDirectSwapState(null);
    setEditingPresenterId(null);

    if (!solveResult.feasible) {
      setInspectorTab("rescue");
      setMobilePane("inspector");
      return;
    }

    const nextOffers = buildOffersFromSolution(
      presenters,
      solveResult.presenterToSlotIndex,
      1,
      recipientEmails,
      new Map(),
      useLiveInbox && agentboxdConfigured,
    );

    setDisplayedSlotToPresenter(solveResult.slotToPresenterIndex);
    setOffers(nextOffers);
    setRoundNumber(1);
    setStagePhase(nextOffers.length === 0 ? "confirmed" : "proposed");
    setInspectorTab("offers");
  };

  const handleAdjustCutoff = (presenterId: string, deltaMin: number) => {
    setDirectSwapState(null);
    const updatedPresenters = presenters.map((p) => {
      if (p.id !== presenterId) return p;
      const nextFinish = Math.max(
        p.availableFromMin + 5,
        Math.min(23 * 60 + 55, p.mustFinishByMin + deltaMin),
      );
      return { ...p, mustFinishByMin: nextFinish };
    });
    setPresenters(updatedPresenters);

    const previewSolve = solveSchedule(updatedPresenters, slots, exclusions);
    if (!previewSolve.feasible) {
      setDisplayedSlotToPresenter(updatedPresenters.map((_, i) => i));
      setStagePhase("original");
      setOffers([]);
      setInspectorTab("rescue");
    } else if (stagePhase === "proposed" || stagePhase === "confirmed") {
      setDisplayedSlotToPresenter(previewSolve.slotToPresenterIndex);
      setOffers(
        buildOffersFromSolution(
          updatedPresenters,
          previewSolve.presenterToSlotIndex,
          roundNumber,
          recipientEmails,
          new Map(),
          useLiveInbox && agentboxdConfigured,
        ),
      );
      setStagePhase("proposed");
    }
  };

  const handleSimulateReply = (
    offerId: string,
    decision: "confirmed" | "declined",
  ) => {
    const target = offers.find((o) => o.offerId === offerId);
    if (!target) return;

    if (decision === "confirmed") {
      const updated = offers.map((o) =>
        o.offerId === offerId
          ? {
              ...o,
              status: "confirmed" as const,
              repliedAtIso: new Date().toISOString(),
              replyPreview: "YES",
            }
          : o,
      );
      setOffers(updated);
      if (updated.every((o) => o.status === "confirmed")) {
        setStagePhase("confirmed");
      }
      return;
    }

    // Declined -> visibly break the proposal & hold for recalculation!
    const updatedOffers = offers.map((o) =>
      o.offerId === offerId
        ? {
            ...o,
            status: "declined" as const,
            repliedAtIso: new Date().toISOString(),
            replyPreview: "NO",
          }
        : o,
    );
    setOffers(updatedOffers);
    setStagePhase("broken");
  };

  const handleRecalculateBroken = () => {
    const declinedOffers = offers.filter((o) => o.status === "declined");
    if (declinedOffers.length === 0) return;

    const newExclusions: SlotExclusion[] = [
      ...exclusions,
      ...declinedOffers.map((o) => ({
        presenterId: o.presenterId,
        slotIndex: o.proposedSlotIndex,
        source:
          o.mode === "live_agentboxd"
            ? ("email_reply" as const)
            : ("local_decline" as const),
        timestampIso: new Date().toISOString(),
        rawMessagePreview: o.replyPreview ?? "NO",
      })),
    ];

    const confirmedMap = new Map<string, OfferRecord>();
    for (const o of offers) {
      if (o.status === "confirmed") confirmedMap.set(o.presenterId, o);
    }

    const nextSolve = solveSchedule(presenters, slots, newExclusions);
    setExclusions(newExclusions);

    if (!nextSolve.feasible) {
      setDisplayedSlotToPresenter(presenters.map((_, i) => i));
      setStagePhase("original");
      setOffers([]);
      setInspectorTab("rescue");
      return;
    }

    const nextRound = roundNumber + 1;
    setRoundNumber(nextRound);
    setDisplayedSlotToPresenter(nextSolve.slotToPresenterIndex);
    setOffers(
      buildOffersFromSolution(
        presenters,
        nextSolve.presenterToSlotIndex,
        nextRound,
        recipientEmails,
        confirmedMap,
        useLiveInbox && agentboxdConfigured,
      ),
    );
    setStagePhase("proposed");
  };

  const handleConfirmAllLocal = () => {
    setOffers((prev) =>
      prev.map((o) =>
        o.status === "pending" || o.status === "sent"
          ? {
              ...o,
              status: "confirmed",
              repliedAtIso: new Date().toISOString(),
              replyPreview: "YES",
            }
          : o,
      ),
    );
    setStagePhase("confirmed");
  };

  const handleApplyRescue = (rescue: RescueOption) => {
    let nextSlots = slots.map((s) => ({ ...s }));
    let nextPresenters = presenters.map((p) => ({ ...p }));

    if (rescue.kind === "shift_start") {
      const baseStart = slots[0].startMin;
      nextSlots = slots.map((s) => ({
        ...s,
        startMin: s.startMin - rescue.deltaMinutes,
        endMin: s.endMin - rescue.deltaMinutes,
      }));
      nextPresenters = presenters.map((p) =>
        p.availableFromMin <= baseStart
          ? { ...p, availableFromMin: p.availableFromMin - rescue.deltaMinutes }
          : p,
      );
    } else if (rescue.kind === "shorten_slots" && rescue.newSlotDurationMin) {
      const baseStart = slots[0].startMin;
      const dur = rescue.newSlotDurationMin;
      if (rescue.id.startsWith("shorten-opening-")) {
        const k = solveResult.witness?.blockedPresenterIds.length ?? 2;
        nextSlots = slots.map((s, idx) =>
          idx < k
            ? {
                ...s,
                startMin: baseStart + idx * dur,
                endMin: baseStart + (idx + 1) * dur,
              }
            : { ...s },
        );
      } else {
        nextSlots = slots.map((s, idx) => ({
          ...s,
          startMin: baseStart + idx * dur,
          endMin: baseStart + (idx + 1) * dur,
        }));
      }
    } else if (rescue.kind === "relax_cutoff" && rescue.targetPresenterId) {
      nextPresenters = presenters.map((p) =>
        p.id === rescue.targetPresenterId
          ? { ...p, mustFinishByMin: p.mustFinishByMin + rescue.deltaMinutes }
          : p,
      );
    }

    const rescued = solveSchedule(nextPresenters, nextSlots, exclusions);
    setSlots(nextSlots);
    setPresenters(nextPresenters);
    if (rescued.feasible) {
      setDisplayedSlotToPresenter(rescued.slotToPresenterIndex);
      setOffers(
        buildOffersFromSolution(
          nextPresenters,
          rescued.presenterToSlotIndex,
          roundNumber + 1,
          recipientEmails,
          new Map(),
          useLiveInbox && agentboxdConfigured,
        ),
      );
      setRoundNumber((r) => r + 1);
      setStagePhase("proposed");
      setInspectorTab("proof");
    }
  };

  // Live Agentboxd handlers
  const handleProvisionInbox = async () => {
    setLiveInboxBusy(true);
    setLiveStatusMessage(null);
    try {
      const res = await fetch("/api/agentboxd/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: `stageleft-${activePresetId}` }),
      });
      const data = (await res.json()) as {
        inboxId?: string;
        address?: string;
        error?: string;
      };
      if (!res.ok || !data.inboxId || !data.address) {
        setLiveStatusMessage(data.error ?? "Could not create inbox.");
      } else {
        setLiveInboxId(data.inboxId);
        setLiveInboxAddress(data.address);
        setLiveStatusMessage("Inbox active. Enter test emails and send offers.");
      }
    } catch {
      setLiveStatusMessage("Network error provisioning Agentboxd inbox.");
    } finally {
      setLiveInboxBusy(false);
    }
  };

  const handleSendLiveOffers = async () => {
    if (!liveInboxId) return;
    setLiveInboxBusy(true);
    setLiveStatusMessage(null);
    try {
      const payloadOffers = offers
        .filter((o) => o.status === "pending")
        .map((o) => ({
          offerId: o.offerId,
          presenterId: o.presenterId,
          presenterName: o.presenterName,
          recipientEmail: recipientEmails[o.presenterId] ?? "",
          fromSlotIndex: o.fromSlotIndex,
          proposedSlotIndex: o.proposedSlotIndex,
          fromStartMin: slots[o.fromSlotIndex].startMin,
          fromEndMin: slots[o.fromSlotIndex].endMin,
          proposedStartMin: slots[o.proposedSlotIndex].startMin,
          proposedEndMin: slots[o.proposedSlotIndex].endMin,
        }));

      const res = await fetch("/api/agentboxd/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inboxId: liveInboxId,
          inboxAddress: liveInboxAddress,
          offers: payloadOffers,
        }),
      });
      const data = (await res.json()) as {
        sentOffers?: OfferRecord[];
        error?: string;
      };
      if (!res.ok || !data.sentOffers) {
        setLiveStatusMessage(data.error ?? "Failed to send offers.");
      } else {
        const sentById = new Map(data.sentOffers.map((o) => [o.offerId, o]));
        setOffers((prev) => prev.map((o) => sentById.get(o.offerId) ?? o));
        setLiveStatusMessage(
          `Sent ${data.sentOffers.length} email offers. Reply YES or NO, then check replies.`,
        );
      }
    } catch {
      setLiveStatusMessage("Network error sending offers.");
    } finally {
      setLiveInboxBusy(false);
    }
  };

  const handlePollLiveReplies = async () => {
    if (!liveInboxId) return;
    setLiveInboxBusy(true);
    try {
      const res = await fetch("/api/agentboxd/poll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inboxId: liveInboxId,
          inboxAddress: liveInboxAddress,
          activeOffers: offers
            .filter((o) => o.status === "sent")
            .map((o) => ({
              offerId: o.offerId,
              presenterId: o.presenterId,
              presenterName: o.presenterName,
              recipientEmail: o.recipientEmail,
              proposedSlotIndex: o.proposedSlotIndex,
            })),
        }),
      });
      const data = (await res.json()) as {
        updates?: Array<{
          offerId: string;
          decision: "confirmed" | "declined" | "needs_review";
          replyPreview: string;
          repliedAtIso: string;
        }>;
        error?: string;
      };
      if (!res.ok) {
        setLiveStatusMessage(data.error ?? "Polling failed.");
        return;
      }
      const updates = data.updates ?? [];
      if (updates.length === 0) {
        setLiveStatusMessage("No new matching replies yet.");
        return;
      }
      const updateMap = new Map(updates.map((u) => [u.offerId, u]));
      let anyDeclined = false;
      const nextOffers = offers.map((o) => {
        const u = updateMap.get(o.offerId);
        if (!u) return o;
        if (u.decision === "declined") anyDeclined = true;
        return {
          ...o,
          status: u.decision,
          replyPreview: u.replyPreview,
          repliedAtIso: u.repliedAtIso,
        };
      });
      setOffers(nextOffers);
      if (anyDeclined) {
        setStagePhase("broken");
        setLiveStatusMessage("Received NO reply. Ready to recalculate.");
      } else if (nextOffers.every((o) => o.status === "confirmed")) {
        setStagePhase("confirmed");
        setLiveStatusMessage("All moved presenters confirmed via email.");
      } else {
        setLiveStatusMessage(`Processed ${updates.length} email reply.`);
      }
    } catch {
      setLiveStatusMessage("Network error polling Agentboxd.");
    } finally {
      setLiveInboxBusy(false);
    }
  };

  const currentConflictCount = useMemo(() => {
    let count = 0;
    for (let sIdx = 0; sIdx < slots.length; sIdx++) {
      const pIdx = displayedSlotToPresenter[sIdx];
      const p = presenters[pIdx];
      const s = slots[sIdx];
      if (!p || !s) continue;
      if (s.startMin < p.availableFromMin || s.endMin > p.mustFinishByMin) {
        count += 1;
      }
    }
    return count;
  }, [slots, presenters, displayedSlotToPresenter]);

  const primaryActionLabel = !solveResult.feasible
    ? "Inspect conflict"
    : stagePhase === "broken"
      ? "Recalculate lineup"
      : stagePhase === "original"
        ? "Find a swap"
        : stagePhase === "confirmed"
          ? "Publish lineup"
          : "Confirm all";

  const showQuickSwap =
    stagePhase === "original" &&
    activePresetId === "toronto-8" &&
    !publicView;

  return (
    <div className="min-h-screen bg-[#F7F5F0]">
      <HeaderBar
        presets={PRESET_SCENARIOS}
        activePresetId={activePresetId}
        onSelectPreset={handleSelectPreset}
        publicView={publicView}
        onTogglePublicView={() => setPublicView((v) => !v)}
        agentboxdLive={useLiveInbox && agentboxdConfigured}
        liveInboxAddress={liveInboxAddress}
      />

      <main className="mx-auto max-w-[1200px] px-4 py-6 md:px-6">
        {/* Crisp single-strip control header — keeps hero Cue Sheet immediately above fold */}
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="font-display text-[24px] font-semibold tracking-tight text-[#161614]">
              Fix a lineup without asking why.
            </h1>
            <p className="mt-1 text-[14px] text-[#5F5B52]">
              {customMeta
                ? `${customMeta.name} · Paste any CSV or adjust cutoffs to test minimum rotations live.`
                : activePreset.description}
            </p>
          </div>

          {/* Primary + secondary action strip (max 1 solid + 1 hairline button) */}
          <div className="flex flex-wrap items-center gap-2">
            {showQuickSwap && (
              <button
                type="button"
                onClick={() => handleTryDirectSwap("eli")}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded border border-[#CFC8B8] bg-[#FFFFFF] px-3.5 py-2 text-[14px] font-medium text-[#161614] hover:border-[#161614] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <ArrowLeftRight className="h-4 w-4 text-[#5F5B52]" />
                <span>Try Maya + Eli</span>
              </button>
            )}

            {stagePhase !== "original" && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded border border-[#CFC8B8] bg-[#FFFFFF] px-3.5 py-2 text-[14px] font-medium text-[#161614] hover:border-[#161614] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <RotateCcw className="h-4 w-4 text-[#5F5B52]" />
                <span>Restore original</span>
              </button>
            )}

            <button
              type="button"
              onClick={
                stagePhase === "broken"
                  ? handleRecalculateBroken
                  : stagePhase === "original" || !solveResult.feasible
                    ? handleFindSwap
                    : stagePhase === "confirmed"
                      ? () => setExportModalOpen(true)
                      : handleConfirmAllLocal
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded bg-[#1D4ED8] px-4 py-2 text-[14px] font-medium text-[#FFFFFF] hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <ArrowUpDown className="h-4 w-4" />
              <span>{primaryActionLabel}</span>
            </button>
          </div>
        </div>

        {/* Mobile pane switcher (390px ergonomic tabs, >= 44px tap targets) */}
        <div className="mb-4 grid grid-cols-2 rounded border border-[#E2DDD2] bg-[#FFFFFF] p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane("cue")}
            className={`min-h-[44px] rounded text-[14px] font-medium ${
              mobilePane === "cue"
                ? "bg-[#161614] text-[#FFFFFF]"
                : "text-[#5F5B52]"
            }`}
          >
            Cue sheet ({presenters.length})
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("inspector")}
            className={`min-h-[44px] rounded text-[14px] font-medium ${
              mobilePane === "inspector"
                ? "bg-[#161614] text-[#FFFFFF]"
                : "text-[#5F5B52]"
            }`}
          >
            Replies &amp; proof
            {offers.length > 0 ? ` (${offers.length})` : ""}
          </button>
        </div>

        {/* Main 2-column workstation (60% Cue Sheet / 40% Inspector Rail) */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div
            className={`lg:col-span-7 ${
              mobilePane === "inspector" ? "hidden lg:block" : "block"
            }`}
          >
            <CueSheet
              slots={slots}
              presenters={presenters}
              displayedSlotToPresenter={displayedSlotToPresenter}
              stagePhase={stagePhase}
              solveResult={solveResult}
              exclusions={exclusions}
              offers={offers}
              publicView={publicView}
              directSwapState={directSwapState}
              editingPresenterId={editingPresenterId}
              onToggleEditPresenter={setEditingPresenterId}
              onAdjustCutoff={handleAdjustCutoff}
              onTrySwapWith={handleTryDirectSwap}
              onRecalculateBroken={handleRecalculateBroken}
              onOpenPublicExport={() => setExportModalOpen(true)}
              onOpenImportModal={() => setImportModalOpen(true)}
              isCustomSchedule={Boolean(customMeta)}
              conflictPresenterId={
                customMeta
                  ? customMeta.conflictPresenterId
                  : activePreset.initialConflictPresenterId
              }
            />
          </div>

          <aside
            aria-label="Negotiation and proof rail"
            className={`overflow-hidden rounded border border-[#E2DDD2] bg-[#FFFFFF] lg:col-span-5 ${
              mobilePane === "cue" ? "hidden lg:block" : "block"
            }`}
          >
            {/* Inspector tabs */}
            <div
              role="tablist"
              aria-label="Inspector sections"
              className="grid grid-cols-3 border-b border-[#E2DDD2] bg-[#FAF8F4]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={inspectorTab === "offers"}
                onClick={() => setInspectorTab("offers")}
                className={`min-h-[44px] border-b-2 px-2 text-[13px] font-medium transition-colors ${
                  inspectorTab === "offers"
                    ? "border-[#1D4ED8] bg-[#FFFFFF] text-[#161614]"
                    : "border-transparent text-[#5F5B52] hover:text-[#161614]"
                }`}
              >
                Offer replies{offers.length > 0 ? ` (${offers.length})` : ""}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={inspectorTab === "proof"}
                onClick={() => setInspectorTab("proof")}
                className={`min-h-[44px] border-b-2 px-2 text-[13px] font-medium transition-colors ${
                  inspectorTab === "proof"
                    ? "border-[#1D4ED8] bg-[#FFFFFF] text-[#161614]"
                    : "border-transparent text-[#5F5B52] hover:text-[#161614]"
                }`}
              >
                Why these?
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={inspectorTab === "rescue"}
                onClick={() => setInspectorTab("rescue")}
                className={`min-h-[44px] border-b-2 px-2 text-[13px] font-medium transition-colors ${
                  inspectorTab === "rescue"
                    ? "border-[#1D4ED8] bg-[#FFFFFF] text-[#161614]"
                    : "border-transparent text-[#5F5B52] hover:text-[#161614]"
                }`}
              >
                {solveResult.feasible ? "Rescue" : "Conflict!"}
              </button>
            </div>

            {inspectorTab === "offers" && (
              <OfferThreadPanel
                stagePhase={stagePhase}
                slots={slots}
                offers={offers}
                exclusions={exclusions}
                agentboxdConfigured={agentboxdConfigured}
                useLiveInbox={useLiveInbox}
                onToggleLiveInbox={setUseLiveInbox}
                liveInboxAddress={liveInboxAddress}
                liveInboxBusy={liveInboxBusy}
                liveStatusMessage={liveStatusMessage}
                recipientEmails={recipientEmails}
                onChangeRecipientEmail={(pId, email) =>
                  setRecipientEmails((prev) => ({ ...prev, [pId]: email }))
                }
                onProvisionInbox={handleProvisionInbox}
                onSendLiveOffers={handleSendLiveOffers}
                onPollLiveReplies={handlePollLiveReplies}
                onSimulateReply={handleSimulateReply}
                onConfirmAllLocal={handleConfirmAllLocal}
                onRecalculateBroken={handleRecalculateBroken}
              />
            )}

            {inspectorTab === "proof" && (
              <MathProofPanel
                solveResult={solveResult}
                slots={slots}
                presenterCount={presenters.length}
              />
            )}

            {inspectorTab === "rescue" && (
              <ConflictRescuePanel
                solveResult={solveResult}
                onApplyRescue={handleApplyRescue}
              />
            )}

            {/* Quick footer summary inside inspector */}
            <div className="flex items-center justify-between border-t border-[#E2DDD2] bg-[#FAF8F4] px-4 py-2.5 text-[12px] text-[#5F5B52]">
              <span>
                {!solveResult.feasible
                  ? "0 valid lineups found"
                  : stagePhase === "original" && currentConflictCount > 0
                    ? `${presenters.length - currentConflictCount}/${presenters.length} fit · ${currentConflictCount} conflict`
                    : `${presenters.length}/${presenters.length} scheduled · ${solveResult.unchangedCount} untouched`}
              </span>
              <button
                type="button"
                onClick={() => setExportModalOpen(true)}
                className="inline-flex min-h-[36px] items-center font-medium text-[#1D4ED8] hover:underline"
              >
                Clean export ({formatTime12(slots[0].startMin)})
              </button>
            </div>
          </aside>
        </div>
      </main>

      <PublicLineupModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        slots={slots}
        presenters={presenters}
        slotToPresenter={displayedSlotToPresenter}
        scenarioName={customMeta?.name ?? activePreset.name}
      />

      <ImportLineupModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        slots={slots}
        presenters={presenters}
        onApplyCustomSchedule={handleApplyCustomSchedule}
      />
    </div>
  );
}

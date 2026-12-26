"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Clock,
  FileSpreadsheet,
  Lock,
  Minus,
  Plus,
  X,
} from "lucide-react";
import {
  DirectSwapResult,
  OfferRecord,
  Presenter,
  SlotExclusion,
  SolveResult,
  TimeSlot,
  formatTime12,
  formatTimeShort,
} from "@/lib/solver/types";

interface CueSheetProps {
  slots: TimeSlot[];
  presenters: Presenter[];
  displayedSlotToPresenter: number[];
  stagePhase: "original" | "proposed" | "broken" | "confirmed";
  solveResult: SolveResult;
  exclusions: SlotExclusion[];
  offers: OfferRecord[];
  publicView: boolean;
  directSwapState: {
    active: boolean;
    presenterAId: string;
    presenterBId: string;
    result: DirectSwapResult | null;
  } | null;
  editingPresenterId: string | null;
  onToggleEditPresenter: (presenterId: string | null) => void;
  onAdjustCutoff: (presenterId: string, deltaMin: number) => void;
  onTrySwapWith: (targetPresenterId: string) => void;
  onRecalculateBroken: () => void;
  onOpenPublicExport: () => void;
  onOpenImportModal: () => void;
  isCustomSchedule: boolean;
  conflictPresenterId?: string;
}

const ROW_HEIGHT_PX = 64;
const EASE_STAGE: [number, number, number, number] = [0.25, 1, 0.5, 1];

export function CueSheet({
  slots,
  presenters,
  displayedSlotToPresenter,
  stagePhase,
  solveResult,
  exclusions,
  offers,
  publicView,
  directSwapState,
  editingPresenterId,
  onToggleEditPresenter,
  onAdjustCutoff,
  onTrySwapWith,
  onRecalculateBroken,
  onOpenPublicExport,
  onOpenImportModal,
  isCustomSchedule,
  conflictPresenterId,
}: CueSheetProps) {
  const prefersReducedMotion = useReducedMotion();
  const isCompactScale = slots.length > 10;

  const offerByPresenterId = new Map<string, OfferRecord>();
  for (const offer of offers) {
    offerByPresenterId.set(offer.presenterId, offer);
  }

  const hallBlockedSet = new Set(
    !solveResult.feasible && solveResult.witness
      ? solveResult.witness.blockedPresenterIds
      : [],
  );

  // Build SVG arc paths for the 8-row showcase when proposed or confirmed
  const showArcGutter =
    !publicView &&
    !isCompactScale &&
    (stagePhase === "proposed" || stagePhase === "confirmed") &&
    solveResult.feasible &&
    solveResult.moves.length > 0;

  const brokenDecline =
    stagePhase === "broken"
      ? offers.find((o) => o.status === "declined")
      : undefined;

  return (
    <section
      aria-label="Presentation cue sheet"
      className="overflow-hidden rounded border border-[#E2DDD2] bg-[#FFFFFF]"
    >
      {/* Top hairline status bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DDD2] bg-[#FAF8F4] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-tabular text-[12px] font-medium uppercase tracking-wider text-[#5F5B52]">
            {publicView ? "Public running order" : "Stage cue sheet"}
          </span>
          <span className="text-[#CFC8B8]">·</span>
          <span className="font-mono-tabular text-[12px] text-[#47443D]">
            {slots.length} slots · {slots[0] ? slots[0].endMin - slots[0].startMin : 10} min each
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!publicView && (
            <button
              type="button"
              onClick={onOpenImportModal}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded border border-[#CFC8B8] bg-[#FFFFFF] px-2.5 py-1 text-[12px] font-medium text-[#161614] hover:border-[#161614] hover:bg-[#F7F5F0]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span>Import CSV</span>
            </button>
          )}
          {publicView ? (
            <button
              type="button"
              onClick={onOpenPublicExport}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded border border-[#CFC8B8] bg-[#FFFFFF] px-2.5 py-1 text-[12px] font-medium text-[#161614] hover:bg-[#F7F5F0]"
            >
              <Lock className="h-3.5 w-3.5 text-[#15803D]" />
              <span>Export clean sheet</span>
            </button>
          ) : (
            <StatusBadge
              stagePhase={stagePhase}
              solveResult={solveResult}
              presentersCount={presenters.length}
            />
          )}
        </div>
      </div>

      {/* Direct-swap fail feedback banner */}
      {directSwapState?.active && directSwapState.result && !directSwapState.result.valid && (
        <div
          role="status"
          className="flex items-start gap-2.5 border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-[13px] text-[#991B1B]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
          <div className="flex-1">
            <span className="font-semibold">Direct swap blocked. </span>
            <span>{directSwapState.result.violations[0]?.reason}</span>
          </div>
        </div>
      )}

      {/* Broken proposal banner (holds on Jo's NO reply before recalculation) */}
      {stagePhase === "broken" && brokenDecline && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#991B1B]"
        >
          <div className="flex items-start gap-2.5">
            <X className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
            <div>
              <p className="font-semibold text-[#7F1D1D]">
                Proposal broken: {brokenDecline.presenterName} declined{" "}
                {formatTime12(slots[brokenDecline.proposedSlotIndex].startMin)}
              </p>
              <p className="text-[#991B1B]">
                Excluding only {brokenDecline.presenterName}&apos;s{" "}
                {formatTimeShort(slots[brokenDecline.proposedSlotIndex].startMin)}{" "}
                slot keeps their other windows open.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRecalculateBroken}
            className="min-h-[40px] shrink-0 rounded bg-[#1D4ED8] px-3.5 py-2 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            Recalculate lineup
          </button>
        </div>
      )}

      {/* Column headers (aligned to Cue Sheet width excluding SVG arc gutter) */}
      <div className="flex border-b border-[#E2DDD2] bg-[#FFFFFF]">
        <div className="grid flex-1 grid-cols-[96px_1fr] px-4 py-2 text-[12px] font-medium text-[#6B665C] sm:grid-cols-[112px_1fr]">
          <span>Time slot</span>
          <div className="flex items-center justify-between">
            <span>{publicView ? "Presenter" : "Presenter & private window"}</span>
            {!publicView && <span className="hidden sm:inline">Status</span>}
          </div>
        </div>
        {showArcGutter && (
          <div className="hidden w-[56px] shrink-0 border-l border-[#E2DDD2] bg-[#FAF8F4] px-1 py-2 text-center font-mono-tabular text-[11px] text-[#6B665C] sm:block">
            Cycle
          </div>
        )}
      </div>

      {/* Cue Sheet Rows + optional SVG rotation arc gutter */}
      <div
        className={`relative flex ${isCompactScale ? "max-h-[540px] overflow-y-auto" : ""}`}
      >
        <div className="flex-1 divide-y divide-[#E2DDD2]">
          {slots.map((slot, slotIdx) => {
            const pIdx = displayedSlotToPresenter[slotIdx];
            const presenter = presenters[pIdx];
            if (!presenter) return null;

            const exceedsCutoff = slot.endMin > presenter.mustFinishByMin;
            const beforeAvailable = slot.startMin < presenter.availableFromMin;
            const slotExcluded = exclusions.some(
              (ex) =>
                ex.presenterId === presenter.id && ex.slotIndex === slot.index,
            );
            const hasConflict = exceedsCutoff || beforeAvailable || slotExcluded;
            const isMoved = presenter.originalSlotIndex !== slotIdx;
            const offer = offerByPresenterId.get(presenter.id);
            const isDeclinedRow =
              stagePhase === "broken" && offer?.status === "declined";
            const isHallBlocked = hallBlockedSet.has(presenter.id);

            const isDirectSwapTarget =
              directSwapState?.active &&
              (directSwapState.presenterAId === presenter.id ||
                directSwapState.presenterBId === presenter.id);

            const isDirectSwapViolator =
              directSwapState?.active &&
              directSwapState.result?.violations.some(
                (v) => v.presenterId === presenter.id,
              );

            const isEditing = editingPresenterId === presenter.id && !publicView;
            const deltaMin =
              slot.startMin - slots[presenter.originalSlotIndex].startMin;
            const spareMin = presenter.mustFinishByMin - slot.endMin;

            let leftStripe = "bg-transparent";
            let rowBg = "bg-[#FFFFFF]";
            if (!publicView) {
              if (hasConflict || isDeclinedRow || isDirectSwapViolator || isHallBlocked) {
                leftStripe = "bg-[#B91C1C]";
                rowBg = "bg-[#FEF2F2]/70";
              } else if (isMoved && stagePhase === "confirmed") {
                leftStripe = "bg-[#15803D]";
                rowBg = "bg-[#ECFDF5]/60";
              } else if (isMoved && (stagePhase === "proposed" || stagePhase === "broken")) {
                leftStripe = "bg-[#1D4ED8]";
                rowBg = "bg-[#EFF6FF]/45";
              }
            }

            const rowHeightClass = isCompactScale
              ? "min-h-[48px]"
              : isEditing
                ? "min-h-[88px]"
                : "min-h-[64px] sm:h-[64px]";

            return (
              <div
                key={slot.id}
                className={`relative grid grid-cols-[96px_1fr] items-center px-4 transition-colors duration-200 sm:grid-cols-[112px_1fr] ${rowHeightClass} ${rowBg}`}
              >
                {/* Left semantic rail stripe */}
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 w-[3px] transition-colors duration-200 ${leftStripe}`}
                />

                {/* FROZEN TIME RAIL — never moves */}
                <div className="pr-3">
                  <div className="font-mono-tabular text-[13px] font-semibold text-[#161614]">
                    {formatTime12(slot.startMin)}
                  </div>
                  {!isCompactScale && (
                    <div className="font-mono-tabular text-[11px] text-[#6B665C]">
                      ends {formatTimeShort(slot.endMin)}
                    </div>
                  )}
                </div>

                {/* ANIMATED PRESENTER CUE CARD (glides smoothly via FLIP layoutId) */}
                <motion.div
                  layout={prefersReducedMotion ? false : "position"}
                  layoutId={
                    prefersReducedMotion || isCompactScale
                      ? undefined
                      : `presenter-${presenter.id}`
                  }
                  animate={
                    !prefersReducedMotion && isDirectSwapTarget
                      ? { x: [0, isDirectSwapViolator ? -8 : 8, 0] }
                      : { x: 0 }
                  }
                  transition={{
                    layout: { duration: 0.65, ease: EASE_STAGE },
                    x: { duration: 0.28, ease: EASE_STAGE },
                  }}
                  className="flex flex-col gap-1.5 py-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-display font-semibold text-[#161614] ${
                          isCompactScale ? "text-[14px]" : "text-[15px]"
                        }`}
                      >
                        {presenter.name}
                      </span>

                      {!publicView && presenter.noteTag && (
                        <span className="rounded border border-[#E2DDD2] bg-[#FAF8F4] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[#47443D]">
                          {presenter.noteTag}
                        </span>
                      )}

                      {!publicView && isMoved && (
                        <span className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-0.5 font-mono-tabular text-[11px] font-medium text-[#1D4ED8]">
                          was {formatTimeShort(slots[presenter.originalSlotIndex].startMin)}{" "}
                          ({deltaMin < 0 ? `−${Math.abs(deltaMin)}m` : `+${deltaMin}m`})
                        </span>
                      )}

                      {!publicView &&
                        exclusions
                          .filter((ex) => ex.presenterId === presenter.id)
                          .map((ex) => (
                            <span
                              key={`${ex.presenterId}-${ex.slotIndex}`}
                              className="rounded border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 font-mono-tabular text-[11px] font-medium text-[#B91C1C] line-through"
                            >
                              {formatTimeShort(slots[ex.slotIndex].startMin)} declined
                            </span>
                          ))}
                    </div>

                    {/* Private availability window line (hidden in Public View) */}
                    {!publicView && (
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-[#5F5B52]">
                        <span className="font-mono-tabular">
                          Window {formatTimeShort(presenter.availableFromMin)} to{" "}
                          <strong
                            className={
                              exceedsCutoff || isHallBlocked
                                ? "font-semibold text-[#B91C1C]"
                                : "font-medium text-[#161614]"
                            }
                          >
                            {formatTimeShort(presenter.mustFinishByMin)}
                          </strong>
                        </span>

                        {!isCompactScale && (
                          <button
                            type="button"
                            onClick={() =>
                              onToggleEditPresenter(isEditing ? null : presenter.id)
                            }
                            className="inline-flex min-h-[28px] items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#47443D] underline decoration-[#CFC8B8] underline-offset-2 hover:text-[#1D4ED8]"
                          >
                            <Clock className="h-3 w-3" />
                            <span>{isEditing ? "Done" : "Edit cutoff"}</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Inline cutoff stepper */}
                    {isEditing && (
                      <div className="mt-2 inline-flex items-center gap-1.5 rounded border border-[#CFC8B8] bg-[#FFFFFF] px-2 py-1">
                        <span className="text-[11px] font-medium text-[#5F5B52]">
                          Must finish by
                        </span>
                        <button
                          type="button"
                          onClick={() => onAdjustCutoff(presenter.id, -5)}
                          aria-label={`Move ${presenter.name} cutoff 5 minutes earlier`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E2DDD2] text-[#161614] hover:bg-[#F7F5F0]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[66px] text-center font-mono-tabular text-[12px] font-semibold text-[#161614]">
                          {formatTime12(presenter.mustFinishByMin)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onAdjustCutoff(presenter.id, 5)}
                          aria-label={`Move ${presenter.name} cutoff 5 minutes later`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E2DDD2] text-[#161614] hover:bg-[#F7F5F0]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Right status / quick direct-swap test button */}
                  {!publicView && (
                    <div className="flex shrink-0 items-center gap-2">
                      {stagePhase === "original" &&
                        !isCompactScale &&
                        conflictPresenterId &&
                        presenter.id !== conflictPresenterId && (
                          <button
                            type="button"
                            onClick={() => onTrySwapWith(presenter.id)}
                            className={`inline-flex min-h-[32px] items-center gap-1 rounded border px-2 py-1 text-[12px] font-medium transition-colors ${
                              presenter.id === "eli"
                                ? "border-[#CFC8B8] bg-[#FFFFFF] text-[#161614] hover:border-[#161614]"
                                : "border-transparent bg-transparent text-[#6B665C] hover:border-[#E2DDD2] hover:bg-[#FFFFFF] hover:text-[#161614]"
                            }`}
                          >
                            <ArrowLeftRight className="h-3 w-3" />
                            <span>Try swap</span>
                          </button>
                        )}

                      {hasConflict ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 font-mono-tabular text-[12px] font-medium text-[#B91C1C]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>
                            {exceedsCutoff
                              ? `Late by ${slot.endMin - presenter.mustFinishByMin}m`
                              : beforeAvailable
                                ? "Too early"
                                : "Declined"}
                          </span>
                        </span>
                      ) : isDeclinedRow ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 font-mono-tabular text-[12px] font-medium text-[#B91C1C]">
                          <X className="h-3.5 w-3.5" />
                          <span>Replied NO</span>
                        </span>
                      ) : isMoved ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono-tabular text-[12px] font-medium ${
                            offer?.status === "confirmed" || stagePhase === "confirmed"
                              ? "border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]"
                              : "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                          }`}
                        >
                          {offer?.status === "confirmed" || stagePhase === "confirmed" ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Confirmed</span>
                            </>
                          ) : (
                            <span>
                              {presenter.id === "maya"
                                ? `Proposed · ${spareMin}m spare`
                                : "Awaiting reply"}
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="font-mono-tabular text-[12px] text-[#6B665C]">
                          {stagePhase === "original" ? "Fits" : "Unchanged"}
                        </span>
                      )}
                    </div>
                  )}
                </motion.div>
              </div>
            );
          })}
        </div>

        {/* SVG Rotation Arc Gutter (Desktop, 8-row showcase) */}
        {showArcGutter && (
          <div
            aria-hidden="true"
            className="hidden w-[56px] shrink-0 border-l border-[#E2DDD2] bg-[#FAF8F4] sm:block"
          >
            <svg
              width="56"
              height={slots.length * ROW_HEIGHT_PX}
              viewBox={`0 0 56 ${slots.length * ROW_HEIGHT_PX}`}
              className="block h-full w-full"
            >
              <defs>
                <marker
                  id="stage-arrow"
                  markerWidth="6"
                  markerHeight="6"
                  refX="5"
                  refY="3"
                  orient="auto"
                >
                  <path d="M0,0 L6,3 L0,6 Z" fill="#1D4ED8" />
                </marker>
              </defs>
              {solveResult.moves.map((move, idx) => {
                const y1 = move.fromSlot * ROW_HEIGHT_PX + ROW_HEIGHT_PX / 2;
                const y2 = move.toSlot * ROW_HEIGHT_PX + ROW_HEIGHT_PX / 2;
                const curveX = 14 + (idx % 3) * 14;
                const d = `M 6 ${y1} C ${curveX + 18} ${y1}, ${curveX + 18} ${y2}, 10 ${y2}`;
                return (
                  <motion.path
                    key={`${move.presenterId}-${move.fromSlot}-${move.toSlot}`}
                    d={d}
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    markerEnd="url(#stage-arrow)"
                    initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0, opacity: 0.4 }}
                    animate={{ pathLength: 1, opacity: 0.9 }}
                    transition={{
                      duration: 0.45,
                      delay: prefersReducedMotion ? 0 : idx * 0.08,
                      ease: EASE_STAGE,
                    }}
                  />
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {/* Footer note: transparent dataset disclosure */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2DDD2] bg-[#FAF8F4] px-4 py-2 text-[12px] text-[#5F5B52]">
        <span>
          {publicView
            ? "Privacy shield active: zero personal windows or reasons included."
            : isCustomSchedule
              ? "Custom imported schedule · Solved locally in your browser."
              : "Illustrative student showcase · Toronto weekday · GO Transit Route 61 (6:45 PM Union)."}
        </span>
        <span className="font-mono-tabular text-[#6B665C]">
          Ends {slots[slots.length - 1] ? formatTime12(slots[slots.length - 1].endMin) : ""}
        </span>
      </div>
    </section>
  );
}

function StatusBadge({
  stagePhase,
  solveResult,
  presentersCount,
}: {
  stagePhase: "original" | "proposed" | "broken" | "confirmed";
  solveResult: SolveResult;
  presentersCount: number;
}) {
  if (!solveResult.feasible) {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 font-mono-tabular text-[12px] font-medium text-[#B91C1C]">
        0 valid lineups
      </span>
    );
  }
  if (stagePhase === "original") {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 font-mono-tabular text-[12px] font-medium text-[#B91C1C]">
        Conflict detected
      </span>
    );
  }
  if (stagePhase === "broken") {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 font-mono-tabular text-[12px] font-medium text-[#B91C1C]">
        Declined · Recalculate
      </span>
    );
  }
  if (stagePhase === "confirmed") {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-[#BBF7D0] bg-[#ECFDF5] px-2 py-0.5 font-mono-tabular text-[12px] font-medium text-[#15803D]">
        {presentersCount}/{presentersCount} confirmed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 font-mono-tabular text-[12px] font-medium text-[#B45309]">
      Proposed · {solveResult.movedCount} moved
    </span>
  );
}

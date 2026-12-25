import {
  DirectSwapResult,
  DirectSwapViolation,
  Presenter,
  SlotExclusion,
  TimeSlot,
  formatTime12,
} from "./types";

/**
 * Evaluates a naive direct 2-person swap between presenter A and presenter B
 * in the current lineup, reporting exact human-readable cutoff violations.
 */
export function evaluateDirectSwap(
  presenters: Presenter[],
  slots: TimeSlot[],
  currentSlotToPresenterIndex: number[],
  presenterAId: string,
  presenterBId: string,
  exclusions: SlotExclusion[],
): DirectSwapResult {
  const idxA = presenters.findIndex((p) => p.id === presenterAId);
  const idxB = presenters.findIndex((p) => p.id === presenterBId);
  if (idxA === -1 || idxB === -1 || idxA === idxB) {
    return {
      valid: false,
      violations: [],
      summary: "Select two distinct presenters to test a direct swap.",
    };
  }

  const slotA = currentSlotToPresenterIndex.indexOf(idxA);
  const slotB = currentSlotToPresenterIndex.indexOf(idxB);
  const pA = presenters[idxA];
  const pB = presenters[idxB];
  const targetForA = slots[slotB];
  const targetForB = slots[slotA];

  const violations: DirectSwapViolation[] = [];

  const checkOne = (p: Presenter, s: TimeSlot) => {
    if (s.startMin < p.availableFromMin) {
      const earlyBy = p.availableFromMin - s.startMin;
      violations.push({
        presenterId: p.id,
        presenterName: p.name,
        slotIndex: s.index,
        reason: `${p.name} starts at ${formatTime12(s.startMin)}, ${earlyBy} min before their ${formatTime12(p.availableFromMin)} availability.`,
      });
    }
    if (s.endMin > p.mustFinishByMin) {
      const lateBy = s.endMin - p.mustFinishByMin;
      violations.push({
        presenterId: p.id,
        presenterName: p.name,
        slotIndex: s.index,
        reason: `${p.name} would finish at ${formatTime12(s.endMin)}, ${lateBy} min past their ${formatTime12(p.mustFinishByMin)} cutoff.`,
      });
    }
    const excluded = exclusions.some(
      (ex) => ex.presenterId === p.id && ex.slotIndex === s.index,
    );
    if (excluded) {
      violations.push({
        presenterId: p.id,
        presenterName: p.name,
        slotIndex: s.index,
        reason: `${p.name} already declined the ${formatTime12(s.startMin)} slot.`,
      });
    }
  };

  checkOne(pA, targetForA);
  checkOne(pB, targetForB);

  if (violations.length === 0) {
    return {
      valid: true,
      violations: [],
      summary: `Direct swap between ${pA.name} and ${pB.name} satisfies both windows.`,
    };
  }

  return {
    valid: false,
    violations,
    summary: `Direct swap fails: ${violations[0].reason}`,
  };
}

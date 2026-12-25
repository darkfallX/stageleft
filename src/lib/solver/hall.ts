import { solveHungarian } from "./hungarian";
import {
  HallConflictWitness,
  Presenter,
  RescueOption,
  SlotExclusion,
  TimeSlot,
  formatTime12,
  isSlotFeasible,
} from "./types";

/**
 * Finds a mathematically exact Hall's Marriage Theorem witness (minimal subset S
 * of presenters where |S| > |N(S)|) whenever no complete matching exists.
 */
export function findHallWitness(
  presenters: Presenter[],
  slots: TimeSlot[],
  exclusions: SlotExclusion[],
): HallConflictWitness {
  const n = presenters.length;
  const adj: number[][] = presenters.map((p) =>
    slots.filter((s) => isSlotFeasible(p, s, exclusions)).map((s) => s.index),
  );

  // Direct zero-slot presenter check first (cleanest witness: |S|=1, |N(S)|=0)
  const zeroIdx = adj.findIndex((list) => list.length === 0);
  if (zeroIdx !== -1) {
    const p = presenters[zeroIdx];
    return {
      blockedPresenterIds: [p.id],
      blockedPresenterNames: [p.name],
      competingSlotIndices: [],
      explanation: `${p.name} has zero available slots within their window (${formatTime12(p.availableFromMin)} to ${formatTime12(p.mustFinishByMin)}) and declined exclusions.`,
    };
  }

  // Maximum cardinality bipartite matching (Kuhn's algorithm)
  const matchR = new Array<number>(n).fill(-1); // slotIdx -> presenterIdx
  const matchL = new Array<number>(n).fill(-1); // presenterIdx -> slotIdx

  function augment(u: number, seen: boolean[]): boolean {
    for (const v of adj[u]) {
      if (seen[v]) continue;
      seen[v] = true;
      if (matchR[v] === -1 || augment(matchR[v], seen)) {
        matchR[v] = u;
        matchL[u] = v;
        return true;
      }
    }
    return false;
  }

  for (let u = 0; u < n; u++) {
    const seen = new Array<boolean>(n).fill(false);
    augment(u, seen);
  }

  // Alternating BFS from an unmatched left presenter extracts exact Hall violator S
  const startUnmatched = matchL.findIndex((m) => m === -1);
  if (startUnmatched === -1) {
    return {
      blockedPresenterIds: [],
      blockedPresenterNames: [],
      competingSlotIndices: [],
      explanation: "Schedule is feasible.",
    };
  }

  const visitedL = new Set<number>([startUnmatched]);
  const visitedR = new Set<number>();
  const queue: number[] = [startUnmatched];

  while (queue.length > 0) {
    const u = queue.shift()!;
    for (const v of adj[u]) {
      if (!visitedR.has(v)) {
        visitedR.add(v);
        const matchedU = matchR[v];
        if (matchedU !== -1 && !visitedL.has(matchedU)) {
          visitedL.add(matchedU);
          queue.push(matchedU);
        }
      }
    }
  }

  const blockedIdx = Array.from(visitedL).sort((a, b) => a - b);
  const slotIdx = Array.from(visitedR).sort((a, b) => a - b);
  const names = blockedIdx.map((i) => presenters[i].name);
  const slotLabels = slotIdx.map(
    (s) => `${formatTime12(slots[s].startMin)} to ${formatTime12(slots[s].endMin)}`,
  );

  const slotWord = slotIdx.length === 1 ? "slot" : "slots";
  const nameList =
    names.length <= 2
      ? names.join(" and ")
      : `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;

  return {
    blockedPresenterIds: blockedIdx.map((i) => presenters[i].id),
    blockedPresenterNames: names,
    competingSlotIndices: slotIdx,
    explanation: `${names.length} presenters (${nameList}) compete for only ${slotIdx.length} feasible ${slotWord} (${slotLabels.join(", ")}).`,
  };
}

/**
 * Evaluates minimal organizer-side rescue interventions when a schedule has
 * 0 valid arrangements, returning up to 3 actionable 1-click fixes.
 */
export function computeRescues(
  presenters: Presenter[],
  slots: TimeSlot[],
  exclusions: SlotExclusion[],
  witness: HallConflictWitness,
): RescueOption[] {
  const rescues: RescueOption[] = [];
  if (slots.length === 0) return rescues;

  const baseDuration = slots[0].endMin - slots[0].startMin;
  const baseStart = slots[0].startMin;

  // 1. Shift event start earlier in 5-minute steps (keeping slot length fixed)
  for (const shiftMin of [5, 10, 15, 20, 30]) {
    const shiftedSlots: TimeSlot[] = slots.map((s) => ({
      ...s,
      startMin: s.startMin - shiftMin,
      endMin: s.endMin - shiftMin,
    }));
    // Also permit presenters originally available at baseStart to start at the shifted opening
    const shiftedPresenters: Presenter[] = presenters.map((p) =>
      p.availableFromMin <= baseStart
        ? { ...p, availableFromMin: p.availableFromMin - shiftMin }
        : p,
    );
    const res = solveHungarian(shiftedPresenters, shiftedSlots, exclusions);
    if (res.feasible) {
      rescues.push({
        id: `shift-start-${shiftMin}`,
        label: `Start ${shiftMin} min earlier (${formatTime12(baseStart - shiftMin)})`,
        detail: `Restores all ${presenters.length}/${presenters.length} presenters with ${res.movedCount} moved.`,
        kind: "shift_start",
        deltaMinutes: shiftMin,
        movedCount: res.movedCount,
        totalShiftMinutes: res.totalShiftMinutes,
      });
      break;
    }
  }

  // 2. Shorten talk slots: try uniform shortening first, then targeted bottleneck compression
  let foundShorten = false;
  for (let dur = baseDuration - 1; dur >= Math.max(5, baseDuration - 5); dur--) {
    const shortSlots: TimeSlot[] = slots.map((s, idx) => ({
      ...s,
      startMin: baseStart + idx * dur,
      endMin: baseStart + (idx + 1) * dur,
    }));
    const res = solveHungarian(presenters, shortSlots, exclusions);
    if (res.feasible) {
      rescues.push({
        id: `shorten-slots-${dur}`,
        label: `Shorten slots to ${dur} min`,
        detail: `Fits all ${presenters.length}/${presenters.length} presenters without starting earlier.`,
        kind: "shorten_slots",
        deltaMinutes: baseDuration - dur,
        newSlotDurationMin: dur,
        movedCount: res.movedCount,
        totalShiftMinutes: res.totalShiftMinutes,
      });
      foundShorten = true;
      break;
    }
  }

  // Targeted opening-block compression (preserves later arrivals like Kai at 19:00)
  if (!foundShorten && witness.blockedPresenterIds.length >= 2) {
    const k = witness.blockedPresenterIds.length;
    for (let dur = baseDuration - 1; dur >= Math.max(5, baseDuration - 5); dur--) {
      const compressedSlots: TimeSlot[] = slots.map((s, idx) =>
        idx < k
          ? {
              ...s,
              startMin: baseStart + idx * dur,
              endMin: baseStart + (idx + 1) * dur,
            }
          : { ...s },
      );
      const res = solveHungarian(presenters, compressedSlots, exclusions);
      if (res.feasible) {
        rescues.push({
          id: `shorten-opening-${dur}`,
          label: `Trim first ${k} slots to ${dur} min`,
          detail: `Fits ${witness.blockedPresenterNames.join(" and ")} early while preserving later arrivals.`,
          kind: "shorten_slots",
          deltaMinutes: baseDuration - dur,
          newSlotDurationMin: dur,
          movedCount: res.movedCount,
          totalShiftMinutes: res.totalShiftMinutes,
        });
        break;
      }
    }
  }

  // 3. Smallest single-presenter cutoff relaxation among Hall witness members
  let bestRelax: RescueOption | null = null;
  for (const delta of [5, 10, 15, 20]) {
    for (const pId of witness.blockedPresenterIds) {
      const target = presenters.find((p) => p.id === pId);
      if (!target) continue;
      const relaxed = presenters.map((p) =>
        p.id === pId ? { ...p, mustFinishByMin: p.mustFinishByMin + delta } : p,
      );
      const res = solveHungarian(relaxed, slots, exclusions);
      if (res.feasible) {
        const candidate: RescueOption = {
          id: `relax-${pId}-${delta}`,
          label: `Ask ${target.name} for +${delta} min (${formatTime12(target.mustFinishByMin + delta)})`,
          detail: `Single cutoff adjustment restores ${presenters.length}/${presenters.length} with ${res.movedCount} moved.`,
          kind: "relax_cutoff",
          deltaMinutes: delta,
          targetPresenterId: pId,
          movedCount: res.movedCount,
          totalShiftMinutes: res.totalShiftMinutes,
        };
        if (
          !bestRelax ||
          candidate.movedCount < bestRelax.movedCount ||
          (candidate.movedCount === bestRelax.movedCount &&
            candidate.totalShiftMinutes < bestRelax.totalShiftMinutes)
        ) {
          bestRelax = candidate;
        }
      }
    }
    if (bestRelax) {
      rescues.push(bestRelax);
      break;
    }
  }

  return rescues;
}

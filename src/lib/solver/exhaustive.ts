import {
  ExhaustiveAudit,
  Presenter,
  SlotExclusion,
  TieBreakCandidate,
  TimeSlot,
  isSlotFeasible,
} from "./types";

function factorial(n: number): number {
  let result = 1;
  for (let i = 2; i <= n; i++) result *= i;
  return result;
}

/**
 * Exact exhaustive enumeration for n <= 9 so small showcase datasets compute
 * live, verifiable permutation counts (e.g. 40,320 total / 54 valid / 1 min-move)
 * directly inside the app rather than displaying static strings.
 */
export function runExhaustiveAudit(
  presenters: Presenter[],
  slots: TimeSlot[],
  exclusions: SlotExclusion[],
): ExhaustiveAudit {
  const n = presenters.length;
  const t0 = performance.now();

  if (n > 9) {
    return {
      computed: false,
      totalArrangements: null,
      totalArrangementsLabel: `${n}! (polynomial solver used)`,
      validArrangements: null,
      minMovedCount: null,
      countAtMinMoved: null,
      tieBreakCandidates: [],
      auditMs: Number((performance.now() - t0).toFixed(2)),
    };
  }

  const totalArrangements = factorial(n);
  const allowedByPresenter: number[][] = presenters.map((p) =>
    slots.filter((s) => isSlotFeasible(p, s, exclusions)).map((s) => s.index),
  );

  // Quick zero check if any presenter has zero feasible slots
  if (allowedByPresenter.some((list) => list.length === 0)) {
    return {
      computed: true,
      totalArrangements,
      totalArrangementsLabel: totalArrangements.toLocaleString("en-US"),
      validArrangements: 0,
      minMovedCount: null,
      countAtMinMoved: 0,
      tieBreakCandidates: [],
      auditMs: Number((performance.now() - t0).toFixed(2)),
    };
  }

  // Order presenters by smallest feasible domain first for ultra-fast pruning
  const order = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => allowedByPresenter[a].length - allowedByPresenter[b].length,
  );

  const usedSlot = new Array<boolean>(n).fill(false);
  const currentAssign = new Array<number>(n).fill(-1); // presenterIdx -> slotIdx

  let validArrangements = 0;
  let minMovedCount = Number.POSITIVE_INFINITY;
  let countAtMinMoved = 0;
  let minMovedSnapshots: Array<{
    slotOrder: number[];
    movedCount: number;
    totalShiftMinutes: number;
  }> = [];

  function dfs(depth: number, movedSoFar: number, shiftSoFar: number) {
    if (depth === n) {
      validArrangements += 1;
      if (movedSoFar < minMovedCount) {
        minMovedCount = movedSoFar;
        countAtMinMoved = 1;
        const slotOrder = new Array<number>(n);
        for (let pIdx = 0; pIdx < n; pIdx++) {
          slotOrder[currentAssign[pIdx]] = pIdx;
        }
        minMovedSnapshots = [
          { slotOrder, movedCount: movedSoFar, totalShiftMinutes: shiftSoFar },
        ];
      } else if (movedSoFar === minMovedCount) {
        countAtMinMoved += 1;
        if (minMovedSnapshots.length < 6) {
          const slotOrder = new Array<number>(n);
          for (let pIdx = 0; pIdx < n; pIdx++) {
            slotOrder[currentAssign[pIdx]] = pIdx;
          }
          minMovedSnapshots.push({
            slotOrder,
            movedCount: movedSoFar,
            totalShiftMinutes: shiftSoFar,
          });
        }
      }
      return;
    }

    const pIdx = order[depth];
    const p = presenters[pIdx];
    const origStart = slots[p.originalSlotIndex].startMin;

    for (const sIdx of allowedByPresenter[pIdx]) {
      if (usedSlot[sIdx]) continue;
      usedSlot[sIdx] = true;
      currentAssign[pIdx] = sIdx;
      const moved = sIdx === p.originalSlotIndex ? 0 : 1;
      const shift = moved ? Math.abs(slots[sIdx].startMin - origStart) : 0;
      dfs(depth + 1, movedSoFar + moved, shiftSoFar + shift);
      usedSlot[sIdx] = false;
    }
  }

  dfs(0, 0, 0);

  minMovedSnapshots.sort((a, b) => a.totalShiftMinutes - b.totalShiftMinutes);

  const tieBreakCandidates: TieBreakCandidate[] = minMovedSnapshots
    .slice(0, 3)
    .map((snap) => {
      const orderNames = snap.slotOrder.map((pIdx) => presenters[pIdx].name);
      const movedNames = snap.slotOrder
        .map((pIdx, sIdx) => ({ p: presenters[pIdx], sIdx }))
        .filter(({ p, sIdx }) => p.originalSlotIndex !== sIdx)
        .map(({ p }) => p.name);
      return {
        orderNames,
        movedCount: snap.movedCount,
        totalShiftMinutes: snap.totalShiftMinutes,
        summary:
          movedNames.length === 0
            ? "No changes needed"
            : `Moves ${movedNames.join(", ")} (${snap.totalShiftMinutes} min total shift)`,
      };
    });

  return {
    computed: true,
    totalArrangements,
    totalArrangementsLabel: totalArrangements.toLocaleString("en-US"),
    validArrangements,
    minMovedCount: validArrangements > 0 ? minMovedCount : null,
    countAtMinMoved,
    tieBreakCandidates,
    auditMs: Number((performance.now() - t0).toFixed(2)),
  };
}

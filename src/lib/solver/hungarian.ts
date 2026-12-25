import { Presenter, SlotExclusion, TimeSlot, isSlotFeasible } from "./types";

const MOVE_PENALTY = 1_000_000;
const INFEASIBLE_COST = 1_000_000_000_000; // 1e12, safe below Number.MAX_SAFE_INTEGER

export interface HungarianOutput {
  feasible: boolean;
  presenterToSlotIndex: number[];
  slotToPresenterIndex: number[];
  movedCount: number;
  totalShiftMinutes: number;
}

/**
 * Exact O(n^3) Hungarian algorithm (Kuhn-Munkres potentials) solving
 * lexicographic minimum-displacement bipartite matching:
 *   1. Minimize number of presenters moved from originalSlotIndex
 *   2. Break ties by minimizing sum of |newStart - originalStart| in minutes
 */
export function solveHungarian(
  presenters: Presenter[],
  slots: TimeSlot[],
  exclusions: SlotExclusion[],
): HungarianOutput {
  const n = presenters.length;
  if (n === 0 || slots.length !== n) {
    return {
      feasible: false,
      presenterToSlotIndex: [],
      slotToPresenterIndex: [],
      movedCount: 0,
      totalShiftMinutes: 0,
    };
  }

  // Build cost matrix cost[presenterIdx][slotIdx]
  const cost: number[][] = Array.from({ length: n }, (_, i) => {
    const presenter = presenters[i];
    const origStart = slots[presenter.originalSlotIndex]?.startMin ?? 0;
    return Array.from({ length: n }, (__, j) => {
      const slot = slots[j];
      if (!isSlotFeasible(presenter, slot, exclusions)) {
        return INFEASIBLE_COST;
      }
      if (j === presenter.originalSlotIndex) {
        return 0;
      }
      const deltaMin = Math.abs(slot.startMin - origStart);
      return MOVE_PENALTY + deltaMin;
    });
  });

  // 1-indexed potentials
  const u = new Array<number>(n + 1).fill(0);
  const v = new Array<number>(n + 1).fill(0);
  const p = new Array<number>(n + 1).fill(0);
  const way = new Array<number>(n + 1).fill(0);

  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array<number>(n + 1).fill(Number.POSITIVE_INFINITY);
    const used = new Array<boolean>(n + 1).fill(false);

    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Number.POSITIVE_INFINITY;
      let j1 = 0;

      for (let j = 1; j <= n; j++) {
        if (!used[j]) {
          const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) {
            minv[j] = cur;
            way[j] = j0;
          }
          if (minv[j] < delta) {
            delta = minv[j];
            j1 = j;
          }
        }
      }

      for (let j = 0; j <= n; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }
      j0 = j1;
    } while (p[j0] !== 0);

    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0 !== 0);
  }

  const presenterToSlotIndex = new Array<number>(n).fill(-1);
  const slotToPresenterIndex = new Array<number>(n).fill(-1);

  for (let j = 1; j <= n; j++) {
    const presenterIdx = p[j] - 1;
    const slotIdx = j - 1;
    if (presenterIdx < 0 || presenterIdx >= n) {
      return {
        feasible: false,
        presenterToSlotIndex: [],
        slotToPresenterIndex: [],
        movedCount: 0,
        totalShiftMinutes: 0,
      };
    }
    if (!isSlotFeasible(presenters[presenterIdx], slots[slotIdx], exclusions)) {
      return {
        feasible: false,
        presenterToSlotIndex: [],
        slotToPresenterIndex: [],
        movedCount: 0,
        totalShiftMinutes: 0,
      };
    }
    presenterToSlotIndex[presenterIdx] = slotIdx;
    slotToPresenterIndex[slotIdx] = presenterIdx;
  }

  let movedCount = 0;
  let totalShiftMinutes = 0;
  for (let i = 0; i < n; i++) {
    const assignedSlot = presenterToSlotIndex[i];
    if (assignedSlot !== presenters[i].originalSlotIndex) {
      movedCount += 1;
      totalShiftMinutes += Math.abs(
        slots[assignedSlot].startMin -
          slots[presenters[i].originalSlotIndex].startMin,
      );
    }
  }

  return {
    feasible: true,
    presenterToSlotIndex,
    slotToPresenterIndex,
    movedCount,
    totalShiftMinutes,
  };
}

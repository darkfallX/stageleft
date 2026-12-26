import { extractMovesAndCycles } from "./cycles";
import { runExhaustiveAudit } from "./exhaustive";
import { computeRescues, findHallWitness } from "./hall";
import { solveHungarian } from "./hungarian";
import { Presenter, SlotExclusion, SolveResult, TimeSlot } from "./types";

export * from "./types";
export { evaluateDirectSwap } from "./directSwap";
export { solveHungarian } from "./hungarian";
export { runExhaustiveAudit } from "./exhaustive";
export { findHallWitness, computeRescues } from "./hall";
export {
  parseScheduleCsv,
  exportScheduleCsv,
  UNSEEN_CAMPUS_CSV,
} from "./csv";

export function solveSchedule(
  presenters: Presenter[],
  slots: TimeSlot[],
  exclusions: SlotExclusion[],
): SolveResult {
  const t0 = performance.now();
  const hungarian = solveHungarian(presenters, slots, exclusions);
  const computeMs = Number((performance.now() - t0).toFixed(2));
  const audit = runExhaustiveAudit(presenters, slots, exclusions);

  if (hungarian.feasible) {
    const { moves, cycles } = extractMovesAndCycles(
      presenters,
      slots,
      hungarian.presenterToSlotIndex,
    );
    return {
      feasible: true,
      slotToPresenterIndex: hungarian.slotToPresenterIndex,
      presenterToSlotIndex: hungarian.presenterToSlotIndex,
      movedCount: hungarian.movedCount,
      unchangedCount: presenters.length - hungarian.movedCount,
      totalShiftMinutes: hungarian.totalShiftMinutes,
      moves,
      cycles,
      computeMs,
      audit,
    };
  }

  const witness = findHallWitness(presenters, slots, exclusions);
  const rescues = computeRescues(presenters, slots, exclusions, witness);
  const identity = presenters.map((_, i) => i);

  return {
    feasible: false,
    slotToPresenterIndex: identity,
    presenterToSlotIndex: identity,
    movedCount: 0,
    unchangedCount: presenters.length,
    totalShiftMinutes: 0,
    moves: [],
    cycles: [],
    computeMs,
    audit,
    witness,
    rescues,
  };
}

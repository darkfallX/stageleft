import { MoveRecord, Presenter, RotationCycle, TimeSlot } from "./types";

export function extractMovesAndCycles(
  presenters: Presenter[],
  slots: TimeSlot[],
  presenterToSlotIndex: number[],
): { moves: MoveRecord[]; cycles: RotationCycle[] } {
  const moveByOriginSlot = new Map<number, MoveRecord>();
  const moves: MoveRecord[] = [];

  for (let i = 0; i < presenters.length; i++) {
    const p = presenters[i];
    const toSlot = presenterToSlotIndex[i];
    if (toSlot !== p.originalSlotIndex) {
      const fromStartMin = slots[p.originalSlotIndex].startMin;
      const toStartMin = slots[toSlot].startMin;
      const record: MoveRecord = {
        presenterId: p.id,
        name: p.name,
        fromSlot: p.originalSlotIndex,
        toSlot,
        fromStartMin,
        toStartMin,
        deltaMinutes: Math.abs(toStartMin - fromStartMin),
      };
      moves.push(record);
      moveByOriginSlot.set(p.originalSlotIndex, record);
    }
  }

  // Sort moves in ascending target-slot order for crisp display
  moves.sort((a, b) => a.toSlot - b.toSlot);

  // Decompose permutation into disjoint rotation cycles
  const visitedOrigin = new Set<number>();
  const cycles: RotationCycle[] = [];

  // Start cycles from lowest destination slot (so Maya's 6:10 arrival leads)
  for (const move of moves) {
    if (visitedOrigin.has(move.fromSlot)) continue;

    const steps: MoveRecord[] = [];
    let current: MoveRecord | undefined = move;
    while (current && !visitedOrigin.has(current.fromSlot)) {
      visitedOrigin.add(current.fromSlot);
      steps.push(current);
      // Who originally owned the slot `current` moved into?
      current = moveByOriginSlot.get(current.toSlot);
    }
    if (steps.length > 0) {
      cycles.push({ steps });
    }
  }

  return { moves, cycles };
}

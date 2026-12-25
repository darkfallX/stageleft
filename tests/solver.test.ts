import { describe, expect, it } from "vitest";
import { PRESET_SCENARIOS } from "@/lib/presets";
import {
  evaluateDirectSwap,
  parseTime24,
  solveSchedule,
} from "@/lib/solver";

describe("StageLeft deterministic solver proof suite", () => {
  const toronto = PRESET_SCENARIOS.find((p) => p.id === "toronto-8")!;
  const impossible = PRESET_SCENARIOS.find((p) => p.id === "impossible-8")!;
  const scale32 = PRESET_SCENARIOS.find((p) => p.id === "scale-32")!;

  it("rejects the naive direct swap between Maya and Eli with exact cutoff reason", () => {
    const identity = toronto.presenters.map((_, i) => i);
    const swap = evaluateDirectSwap(
      toronto.presenters,
      toronto.slots,
      identity,
      "maya",
      "eli",
      [],
    );
    expect(swap.valid).toBe(false);
    expect(swap.violations.length).toBe(1);
    expect(swap.violations[0].presenterId).toBe("eli");
    expect(swap.violations[0].reason).toContain("6:50 PM");
    expect(swap.violations[0].reason).toContain("6:30 PM");
  });

  it("Case 1 (before reply): 40,320 total, 54 valid, 1 unique optimal moving 3 presenters (60 min total shift)", () => {
    const res = solveSchedule(toronto.presenters, toronto.slots, []);
    expect(res.feasible).toBe(true);
    expect(res.movedCount).toBe(3);
    expect(res.unchangedCount).toBe(5);
    expect(res.totalShiftMinutes).toBe(60);

    const orderNames = res.slotToPresenterIndex.map(
      (pIdx) => toronto.presenters[pIdx].name,
    );
    expect(orderNames).toEqual([
      "Maya",
      "Eli",
      "Noor",
      "Jo",
      "Alex",
      "Sam",
      "Lin",
      "Kai",
    ]);

    expect(res.audit.computed).toBe(true);
    expect(res.audit.totalArrangements).toBe(40320);
    expect(res.audit.validArrangements).toBe(54);
    expect(res.audit.minMovedCount).toBe(3);
    expect(res.audit.countAtMinMoved).toBe(1);
    expect(res.cycles.length).toBe(1);
    expect(res.cycles[0].steps.length).toBe(3);
  });

  it("Case 2 (after Jo replies NO to 18:40): 36 valid, 2 move 4 people, lexicographic tie-break picks Alex (80 min) over Sam (100 min)", () => {
    const exclusions = [
      {
        presenterId: "jo",
        slotIndex: 3, // 18:40
        source: "email_reply" as const,
        timestampIso: "2026-12-26T00:00:00.000Z",
        rawMessagePreview: "NO",
      },
    ];
    const res = solveSchedule(toronto.presenters, toronto.slots, exclusions);
    expect(res.feasible).toBe(true);
    expect(res.movedCount).toBe(4);
    expect(res.unchangedCount).toBe(4);
    expect(res.totalShiftMinutes).toBe(80);

    const orderNames = res.slotToPresenterIndex.map(
      (pIdx) => toronto.presenters[pIdx].name,
    );
    expect(orderNames).toEqual([
      "Maya",
      "Eli",
      "Noor",
      "Alex",
      "Jo",
      "Sam",
      "Lin",
      "Kai",
    ]);

    expect(res.audit.totalArrangements).toBe(40320);
    expect(res.audit.validArrangements).toBe(36);
    expect(res.audit.minMovedCount).toBe(4);
    expect(res.audit.countAtMinMoved).toBe(2);
    expect(res.audit.tieBreakCandidates.map((c) => c.totalShiftMinutes)).toEqual([
      80, 100,
    ]);
  });

  it("Case 3 (Maya relaxed to 18:30): 108 valid, 1 unique optimal moving 2 presenters", () => {
    const relaxed = toronto.presenters.map((p) =>
      p.id === "maya" ? { ...p, mustFinishByMin: parseTime24("18:30") } : p,
    );
    const res = solveSchedule(relaxed, toronto.slots, []);
    expect(res.feasible).toBe(true);
    expect(res.movedCount).toBe(2);
    const orderNames = res.slotToPresenterIndex.map((pIdx) => relaxed[pIdx].name);
    expect(orderNames).toEqual([
      "Eli",
      "Maya",
      "Noor",
      "Jo",
      "Alex",
      "Sam",
      "Lin",
      "Kai",
    ]);
    expect(res.audit.validArrangements).toBe(108);
    expect(res.audit.minMovedCount).toBe(2);
    expect(res.audit.countAtMinMoved).toBe(1);
  });

  it("Case 4 (Eli tightened to 18:25): 0 valid, exact Hall witness {Eli, Maya} -> {18:10}, and working rescues", () => {
    const res = solveSchedule(impossible.presenters, impossible.slots, []);
    expect(res.feasible).toBe(false);
    expect(res.audit.validArrangements).toBe(0);
    expect(res.witness).toBeDefined();
    expect(res.witness!.blockedPresenterIds.sort()).toEqual(["eli", "maya"]);
    expect(res.witness!.competingSlotIndices).toEqual([0]);
    expect(res.rescues && res.rescues.length).toBeGreaterThanOrEqual(2);
    expect(res.rescues!.some((r) => r.kind === "shift_start")).toBe(true);
    expect(res.rescues!.some((r) => r.kind === "shorten_slots")).toBe(true);
  });

  it("Case 5 (32-team Demo Day scale proof): solves provably feasible optimal matching in polynomial time (< 25ms)", () => {
    const res = solveSchedule(scale32.presenters, scale32.slots, []);
    expect(res.feasible).toBe(true);
    expect(res.movedCount).toBeGreaterThan(0);
    expect(res.computeMs).toBeLessThan(25);
    expect(res.audit.computed).toBe(false);
    // Every single presenter assigned to a unique feasible slot
    const seen = new Set(res.presenterToSlotIndex);
    expect(seen.size).toBe(32);
  });
});

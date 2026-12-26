import { describe, expect, it } from "vitest";
import {
  UNSEEN_CAMPUS_CSV,
  exportScheduleCsv,
  parseScheduleCsv,
} from "@/lib/solver/csv";
import { solveSchedule } from "@/lib/solver";

describe("StageLeft CSV import/export and unseen lineup solver", () => {
  it("parses and solves the unseen 6-presenter campus pitch CSV cleanly", () => {
    const parsed = parseScheduleCsv(UNSEEN_CAMPUS_CSV);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.presenters.length).toBe(6);
    expect(parsed.conflictPresenterId).toContain("priya");

    const solved = solveSchedule(parsed.presenters, parsed.slots, []);
    expect(solved.feasible).toBe(true);
    expect(solved.movedCount).toBe(3); // Priya -> 17:00, Tariq -> 17:15, Hana -> 17:45
    const order = solved.slotToPresenterIndex.map(
      (idx) => parsed.presenters[idx].name,
    );
    expect(order).toEqual(["Priya", "Tariq", "Devon", "Hana", "Mateo", "Zoe"]);
  });

  it("rejects malformed times and duplicate presenter names with clear messages", () => {
    const badTime = parseScheduleCsv(
      "presenter,original_start,original_end,available_from,must_finish_by\nA,25:00,18:10,18:00,19:00\nB,18:10,18:20,18:00,19:00",
    );
    expect(badTime.ok).toBe(false);
    if (!badTime.ok) expect(badTime.error).toContain("Line 2");

    const dupName = parseScheduleCsv(
      "presenter,original_start,original_end,available_from,must_finish_by\nMaya,18:00,18:10,18:00,19:00\nMaya,18:10,18:20,18:00,19:00",
    );
    expect(dupName.ok).toBe(false);
    if (!dupName.ok) expect(dupName.error).toContain("duplicate");
  });

  it("round-trips exported CSV back through parseScheduleCsv losslessly", () => {
    const parsed = parseScheduleCsv(UNSEEN_CAMPUS_CSV);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const csv = exportScheduleCsv(
      parsed.slots,
      parsed.presenters,
      parsed.presenters.map((_, i) => i),
    );
    const reparsed = parseScheduleCsv(csv);
    expect(reparsed.ok).toBe(true);
    if (!reparsed.ok) return;
    expect(reparsed.presenters.map((p) => p.name)).toEqual(
      parsed.presenters.map((p) => p.name),
    );
  });
});

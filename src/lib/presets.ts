import { PresetScenario, Presenter, TimeSlot, parseTime24 } from "./solver/types";

function makeSlots(startHHMM: string, count: number, durationMin: number): TimeSlot[] {
  const start = parseTime24(startHHMM);
  return Array.from({ length: count }, (_, idx) => ({
    id: `slot-${idx}`,
    index: idx,
    startMin: start + idx * durationMin,
    endMin: start + (idx + 1) * durationMin,
  }));
}

/**
 * Exact 8-finalist verified dataset from StageLeft-example.csv
 * Real GO Transit Route 61 weekday departure: 18:45 from Union Station (Toronto).
 */
const TORONTO_SLOTS = makeSlots("18:10", 8, 10);

const TORONTO_PRESENTERS: Presenter[] = [
  {
    id: "eli",
    name: "Eli",
    originalSlotIndex: 0,
    availableFromMin: parseTime24("18:10"),
    mustFinishByMin: parseTime24("18:30"),
  },
  {
    id: "jo",
    name: "Jo",
    originalSlotIndex: 1,
    availableFromMin: parseTime24("18:20"),
    mustFinishByMin: parseTime24("19:30"),
  },
  {
    id: "noor",
    name: "Noor",
    originalSlotIndex: 2,
    availableFromMin: parseTime24("18:20"),
    mustFinishByMin: parseTime24("18:40"),
  },
  {
    id: "maya",
    name: "Maya",
    originalSlotIndex: 3,
    availableFromMin: parseTime24("18:10"),
    mustFinishByMin: parseTime24("18:25"),
    noteTag: "6:45 train",
  },
  {
    id: "alex",
    name: "Alex",
    originalSlotIndex: 4,
    availableFromMin: parseTime24("18:30"),
    mustFinishByMin: parseTime24("19:30"),
  },
  {
    id: "sam",
    name: "Sam",
    originalSlotIndex: 5,
    availableFromMin: parseTime24("18:30"),
    mustFinishByMin: parseTime24("19:30"),
  },
  {
    id: "lin",
    name: "Lin",
    originalSlotIndex: 6,
    availableFromMin: parseTime24("18:50"),
    mustFinishByMin: parseTime24("19:30"),
  },
  {
    id: "kai",
    name: "Kai",
    originalSlotIndex: 7,
    availableFromMin: parseTime24("19:00"),
    mustFinishByMin: parseTime24("19:30"),
  },
];

const IMPOSSIBLE_PRESENTERS: Presenter[] = TORONTO_PRESENTERS.map((p) =>
  p.id === "eli" ? { ...p, mustFinishByMin: parseTime24("18:25") } : { ...p },
);

function build32TeamShowcase(): PresetScenario {
  const slots = makeSlots("14:00", 32, 8);
  const firstNames = [
    "Amina", "Ben", "Chloe", "Devon", "Elena", "Farid", "Grace", "Hana",
    "Ibrahim", "Jules", "Kofi", "Lina", "Mateo", "Nadia", "Omar", "Priya",
    "Quinn", "Rohan", "Sora", "Tessa", "Umar", "Vera", "Will", "Xinyi",
    "Yusuf", "Zara", "Arjun", "Bea", "Caleb", "Dina", "Ewan", "Faye",
  ];
  const eventStart = slots[0].startMin;
  const eventEnd = slots[slots.length - 1].endMin;

  const presenters: Presenter[] = firstNames.map((name, i) => {
    const ownStart = slots[i].startMin;
    const ownEnd = slots[i].endMin;
    let availableFromMin = Math.max(eventStart, ownStart - 40);
    let mustFinishByMin = Math.min(eventEnd, ownEnd + 64);

    // Create 4 realistic hard commuter/shift/exam conflicts requiring multi-cycle rotations
    if (i === 0) {
      availableFromMin = eventStart;
      mustFinishByMin = slots[1].endMin;
    } else if (i === 1) {
      availableFromMin = slots[1].startMin;
      mustFinishByMin = slots[6].endMin;
    } else if (i === 5) {
      // Needs slot 0 urgently (forces 3-cycle with 0 & 1)
      availableFromMin = eventStart;
      mustFinishByMin = slots[0].endMin + 4;
    } else if (i === 14) {
      // Needs an early-mid slot (forces second cycle around slot 8..14)
      availableFromMin = slots[8].startMin;
      mustFinishByMin = slots[9].endMin;
    } else if (i === 8) {
      availableFromMin = slots[8].startMin;
      mustFinishByMin = slots[11].endMin;
    } else if (i === 27) {
      // Needs to finish before 17:12 (slot 23 or earlier)
      availableFromMin = slots[19].startMin;
      mustFinishByMin = slots[21].endMin;
    } else if (i === 20) {
      availableFromMin = slots[18].startMin;
      mustFinishByMin = slots[24].endMin;
    }

    return {
      id: `team-${i + 1}`,
      name: `${name} (${String(i + 1).padStart(2, "0")})`,
      originalSlotIndex: i,
      availableFromMin,
      mustFinishByMin,
    };
  });

  return {
    id: "scale-32",
    name: "32-team demo day",
    badge: "32! scale proof",
    description:
      "Polynomial Hungarian matching across 32 teams with overlapping cutoffs solved in milliseconds.",
    slots,
    presenters,
    initialConflictPresenterId: "team-6",
  };
}

export const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: "toronto-8",
    name: "Toronto finals (8)",
    badge: "Illustrative · GO Route 61",
    description:
      "Eight finalists, ten-minute slots. Maya's 6:40 PM slot collides with the 6:45 PM Union train.",
    slots: TORONTO_SLOTS,
    presenters: TORONTO_PRESENTERS,
    initialConflictPresenterId: "maya",
    suggestedTrySwapWithId: "eli",
  },
  {
    id: "impossible-8",
    name: "Impossible cutoff (Eli 6:25)",
    badge: "Hall conflict witness",
    description:
      "Both Maya and Eli need to finish by 6:25 PM, leaving two presenters competing for one opening slot.",
    slots: TORONTO_SLOTS,
    presenters: IMPOSSIBLE_PRESENTERS,
    initialConflictPresenterId: "maya",
    suggestedTrySwapWithId: "eli",
  },
  build32TeamShowcase(),
];

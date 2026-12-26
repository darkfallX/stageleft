import { Presenter, TimeSlot, parseTime24 } from "./types";

export interface CsvImportResult {
  ok: true;
  slots: TimeSlot[];
  presenters: Presenter[];
  conflictPresenterId?: string;
}

export interface CsvImportError {
  ok: false;
  error: string;
}

export const UNSEEN_CAMPUS_CSV = `presenter,original_start,original_end,available_from,must_finish_by
Tariq,17:00,17:15,17:00,17:30
Hana,17:15,17:30,17:15,18:30
Devon,17:30,17:45,17:15,18:00
Priya,17:45,18:00,17:00,17:20
Mateo,18:00,18:15,17:30,18:30
Zoe,18:15,18:30,17:45,18:30`;

function parseStrictHHMM(value: string, label: string, lineNum: number): number {
  const trimmed = value.trim();
  const match = trimmed.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (!match) {
    throw new Error(
      `Line ${lineNum}: invalid ${label} "${trimmed}". Expected 24-hour HH:MM (for example 18:25).`,
    );
  }
  return parseTime24(trimmed);
}

/**
 * Parses a StageLeft CSV schedule (`presenter,original_start,original_end,available_from,must_finish_by`).
 * Header row is optional if row 1 starts with a presenter name and valid HH:MM times.
 */
export function parseScheduleCsv(
  rawCsv: string,
): CsvImportResult | CsvImportError {
  const rawLines = rawCsv
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (rawLines.length < 2) {
    return {
      ok: false,
      error: "Provide at least 2 presenters so StageLeft can evaluate swaps.",
    };
  }

  // Detect header row cleanly
  const firstCols = rawLines[0].split(",").map((c) => c.trim().toLowerCase());
  const hasHeader =
    firstCols.length >= 5 &&
    (firstCols[0].includes("presenter") ||
      firstCols[0].includes("name") ||
      firstCols[1].includes("start"));

  const dataLines = hasHeader ? rawLines.slice(1) : rawLines;
  const startLineNum = hasHeader ? 2 : 1;

  if (dataLines.length < 2) {
    return {
      ok: false,
      error: "Provide at least 2 data rows beneath the CSV header.",
    };
  }
  if (dataLines.length > 50) {
    return {
      ok: false,
      error: "Keep imports at or below 50 presenters for clean browser rendering.",
    };
  }

  const slots: TimeSlot[] = [];
  const presenters: Presenter[] = [];
  const seenNames = new Set<string>();

  try {
    dataLines.forEach((line, idx) => {
      const lineNum = startLineNum + idx;
      const cols = line.split(",").map((c) => c.trim());
      if (cols.length < 5) {
        throw new Error(
          `Line ${lineNum}: expected 5 comma-separated columns (presenter,original_start,original_end,available_from,must_finish_by).`,
        );
      }

      const [name, origStartStr, origEndStr, availFromStr, finishByStr] = cols;
      if (!name) {
        throw new Error(`Line ${lineNum}: presenter name cannot be empty.`);
      }
      const lower = name.toLowerCase();
      if (seenNames.has(lower)) {
        throw new Error(`Line ${lineNum}: duplicate presenter name "${name}".`);
      }
      seenNames.add(lower);

      const startMin = parseStrictHHMM(origStartStr, "original_start", lineNum);
      const endMin = parseStrictHHMM(origEndStr, "original_end", lineNum);
      const availableFromMin = parseStrictHHMM(
        availFromStr,
        "available_from",
        lineNum,
      );
      const mustFinishByMin = parseStrictHHMM(
        finishByStr,
        "must_finish_by",
        lineNum,
      );

      if (endMin <= startMin) {
        throw new Error(
          `Line ${lineNum} (${name}): original_end must be after original_start.`,
        );
      }
      if (mustFinishByMin <= availableFromMin) {
        throw new Error(
          `Line ${lineNum} (${name}): must_finish_by must be after available_from.`,
        );
      }

      const slug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || `presenter-${idx + 1}`;

      slots.push({
        id: `custom-slot-${idx}`,
        index: idx,
        startMin,
        endMin,
      });

      presenters.push({
        id: `${slug}-${idx}`,
        name,
        originalSlotIndex: idx,
        availableFromMin,
        mustFinishByMin,
      });
    });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not parse CSV.",
    };
  }

  // Identify the first presenter currently violating their own slot
  const conflictPresenter = presenters.find((p, idx) => {
    const s = slots[idx];
    return s.startMin < p.availableFromMin || s.endMin > p.mustFinishByMin;
  });

  return {
    ok: true,
    slots,
    presenters,
    conflictPresenterId: conflictPresenter?.id,
  };
}

export function exportScheduleCsv(
  slots: TimeSlot[],
  presenters: Presenter[],
  slotToPresenterIndex: number[],
): string {
  const fmt = (min: number) => {
    const clamped = ((min % 1440) + 1440) % 1440;
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };

  const rows = [
    "presenter,original_start,original_end,available_from,must_finish_by",
    ...slots.map((s, idx) => {
      const p = presenters[slotToPresenterIndex[idx]];
      return `${p.name},${fmt(s.startMin)},${fmt(s.endMin)},${fmt(p.availableFromMin)},${fmt(p.mustFinishByMin)}`;
    }),
  ];
  return rows.join("\n");
}

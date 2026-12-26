"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, FileSpreadsheet, Plus, Upload, X } from "lucide-react";
import { UNSEEN_CAMPUS_CSV, parseScheduleCsv } from "@/lib/solver/csv";
import {
  Presenter,
  TimeSlot,
  formatTime12,
  formatTime24,
  parseTime24,
} from "@/lib/solver/types";

interface ImportLineupModalProps {
  open: boolean;
  onClose: () => void;
  slots: TimeSlot[];
  presenters: Presenter[];
  onApplyCustomSchedule: (payload: {
    name: string;
    slots: TimeSlot[];
    presenters: Presenter[];
    conflictPresenterId?: string;
  }) => void;
}

export function ImportLineupModal({
  open,
  onClose,
  slots,
  presenters,
  onApplyCustomSchedule,
}: ImportLineupModalProps) {
  const [mode, setMode] = useState<"csv" | "add">("csv");
  const [csvText, setCsvText] = useState<string>(UNSEEN_CAMPUS_CSV);
  const [eventLabel, setEventLabel] = useState<string>("Campus pitch finals (6)");
  const [error, setError] = useState<string | null>(null);

  // Quick Add Presenter state (appends next contiguous slot cleanly)
  const lastSlot = slots[slots.length - 1];
  const slotDur = slots[0] ? slots[0].endMin - slots[0].startMin : 10;
  const nextStart = lastSlot ? lastSlot.endMin : parseTime24("18:10");
  const nextEnd = nextStart + slotDur;

  const [newName, setNewName] = useState<string>("");
  const [newAvailFrom, setNewAvailFrom] = useState<string>(
    formatTime24(slots[0]?.startMin ?? parseTime24("18:10")),
  );
  const [newMustFinish, setNewMustFinish] = useState<string>(
    formatTime24(nextEnd),
  );

  // Keep time defaults synchronized when switching presets or loading a custom CSV
  useEffect(() => {
    if (!open) return;
    setNewAvailFrom(formatTime24(slots[0]?.startMin ?? parseTime24("18:10")));
    setNewMustFinish(formatTime24(nextEnd));
  }, [open, slots, nextEnd]);

  if (!open) return null;

  const handleLoadCsv = () => {
    setError(null);
    const parsed = parseScheduleCsv(csvText);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    onApplyCustomSchedule({
      name: eventLabel.trim() || `Custom lineup (${parsed.presenters.length})`,
      slots: parsed.slots,
      presenters: parsed.presenters,
      conflictPresenterId: parsed.conflictPresenterId,
    });
    onClose();
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      setCsvText(content);
      setEventLabel(file.name.replace(/\.csv$/i, ""));
      setError(null);
    };
    reader.readAsText(file);
  };

  const handleAddPresenter = () => {
    setError(null);
    const trimmedName = newName.trim();
    if (!trimmedName) {
      setError("Enter a presenter name.");
      return;
    }
    if (
      presenters.some(
        (p) => p.name.toLowerCase() === trimmedName.toLowerCase(),
      )
    ) {
      setError(`"${trimmedName}" is already in this lineup.`);
      return;
    }

    let availMin: number;
    let finishMin: number;
    try {
      availMin = parseTime24(newAvailFrom);
      finishMin = parseTime24(newMustFinish);
    } catch {
      setError("Enter valid HH:MM times for availability.");
      return;
    }
    if (finishMin <= availMin) {
      setError("Must finish by must be later than available from.");
      return;
    }

    const newIndex = slots.length;
    const addedSlot: TimeSlot = {
      id: `slot-${newIndex}`,
      index: newIndex,
      startMin: nextStart,
      endMin: nextEnd,
    };
    const addedPresenter: Presenter = {
      id: `${trimmedName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${newIndex}`,
      name: trimmedName,
      originalSlotIndex: newIndex,
      availableFromMin: availMin,
      mustFinishByMin: finishMin,
    };

    const nextSlots = [...slots.map((s) => ({ ...s })), addedSlot];
    const nextPresenters = [
      ...presenters.map((p) => ({ ...p })),
      addedPresenter,
    ];
    const conflict = nextPresenters.find((p, idx) => {
      const s = nextSlots[idx];
      return s.startMin < p.availableFromMin || s.endMin > p.mustFinishByMin;
    });

    onApplyCustomSchedule({
      name: `Custom lineup (${nextPresenters.length})`,
      slots: nextSlots,
      presenters: nextPresenters,
      conflictPresenterId: conflict?.id,
    });
    setNewName("");
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Import CSV or add presenter"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161614]/40 p-4"
    >
      <div className="w-full max-w-[580px] overflow-hidden rounded border border-[#E2DDD2] bg-[#FFFFFF] shadow-[0_12px_32px_rgba(22,22,20,0.14)]">
        <div className="flex items-center justify-between border-b border-[#E2DDD2] bg-[#FAF8F4] px-4 py-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-[#1D4ED8]" />
            <h2 className="font-display text-[16px] font-semibold text-[#161614]">
              Use your own lineup
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded text-[#5F5B52] hover:bg-[#F0ECE3] hover:text-[#161614]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="grid grid-cols-2 border-b border-[#E2DDD2] bg-[#FAF8F4]">
          <button
            type="button"
            onClick={() => {
              setMode("csv");
              setError(null);
            }}
            className={`min-h-[44px] border-b-2 text-[13px] font-medium ${
              mode === "csv"
                ? "border-[#1D4ED8] bg-[#FFFFFF] text-[#161614]"
                : "border-transparent text-[#5F5B52]"
            }`}
          >
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("add");
              setError(null);
            }}
            className={`min-h-[44px] border-b-2 text-[13px] font-medium ${
              mode === "add"
                ? "border-[#1D4ED8] bg-[#FFFFFF] text-[#161614]"
                : "border-transparent text-[#5F5B52]"
            }`}
          >
            Add presenter to current
          </button>
        </div>

        <div className="space-y-4 p-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#991B1B]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
              <span>{error}</span>
            </div>
          )}

          {mode === "csv" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[12px] font-medium text-[#47443D]">
                  Event label
                  <input
                    type="text"
                    value={eventLabel}
                    onChange={(e) => setEventLabel(e.target.value)}
                    className="mt-1 block w-64 rounded border border-[#CFC8B8] bg-[#FAF8F4] px-2.5 py-1.5 text-[13px] text-[#161614] focus:border-[#1D4ED8] focus:bg-[#FFFFFF] focus:outline-none"
                  />
                </label>

                <div className="flex items-center gap-2 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setCsvText(UNSEEN_CAMPUS_CSV);
                      setEventLabel("Campus pitch finals (6)");
                      setError(null);
                    }}
                    className="min-h-[36px] rounded border border-[#CFC8B8] bg-[#FFFFFF] px-2.5 py-1 text-[12px] font-medium text-[#161614] hover:bg-[#F7F5F0]"
                  >
                    Load unseen sample
                  </button>
                  <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded border border-[#CFC8B8] bg-[#FFFFFF] px-2.5 py-1 text-[12px] font-medium text-[#161614] hover:bg-[#F7F5F0]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload .csv</span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="sr-only"
                      onChange={(e) => handleFileUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label
                  htmlFor="csv-schedule-input"
                  className="block text-[12px] font-medium text-[#47443D]"
                >
                  Columns: presenter, original_start, original_end, available_from, must_finish_by
                </label>
                <textarea
                  id="csv-schedule-input"
                  rows={8}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  spellCheck={false}
                  className="mt-1.5 w-full rounded border border-[#CFC8B8] bg-[#FAF8F4] p-3 font-mono-tabular text-[12px] leading-relaxed text-[#161614] focus:border-[#1D4ED8] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded border border-[#CFC8B8] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-medium text-[#161614] hover:bg-[#F7F5F0]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleLoadCsv}
                  className="min-h-[44px] rounded bg-[#1D4ED8] px-4 py-2 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#1E40AF]"
                >
                  Load lineup
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-[13px] text-[#5F5B52]">
                Appends one presenter in the next slot (
                <span className="font-mono-tabular font-medium text-[#161614]">
                  {formatTime12(nextStart)} to {formatTime12(nextEnd)}
                </span>
                ) with their private availability window. No personal reason
                field is collected.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="text-[12px] font-medium text-[#47443D]">
                  Presenter name
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Jordan"
                    className="mt-1 block w-full rounded border border-[#CFC8B8] bg-[#FAF8F4] px-2.5 py-2 text-[13px] text-[#161614] focus:border-[#1D4ED8] focus:bg-[#FFFFFF] focus:outline-none"
                  />
                </label>

                <label className="text-[12px] font-medium text-[#47443D]">
                  Available from
                  <input
                    type="time"
                    value={newAvailFrom}
                    onChange={(e) => setNewAvailFrom(e.target.value)}
                    className="mt-1 block w-full rounded border border-[#CFC8B8] bg-[#FAF8F4] px-2.5 py-2 font-mono-tabular text-[13px] text-[#161614] focus:border-[#1D4ED8] focus:bg-[#FFFFFF] focus:outline-none"
                  />
                </label>

                <label className="text-[12px] font-medium text-[#47443D]">
                  Must finish by
                  <input
                    type="time"
                    value={newMustFinish}
                    onChange={(e) => setNewMustFinish(e.target.value)}
                    className="mt-1 block w-full rounded border border-[#CFC8B8] bg-[#FAF8F4] px-2.5 py-2 font-mono-tabular text-[13px] text-[#161614] focus:border-[#1D4ED8] focus:bg-[#FFFFFF] focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded border border-[#CFC8B8] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-medium text-[#161614] hover:bg-[#F7F5F0]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddPresenter}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded bg-[#1D4ED8] px-4 py-2 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#1E40AF]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add presenter</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

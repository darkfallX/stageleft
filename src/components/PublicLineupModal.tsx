"use client";

import { useState } from "react";
import { Check, Copy, Printer, ShieldCheck, X } from "lucide-react";
import { Presenter, TimeSlot, formatTime12 } from "@/lib/solver/types";

interface PublicLineupModalProps {
  open: boolean;
  onClose: () => void;
  slots: TimeSlot[];
  presenters: Presenter[];
  slotToPresenter: number[];
  scenarioName: string;
}

export function PublicLineupModal({
  open,
  onClose,
  slots,
  presenters,
  slotToPresenter,
  scenarioName,
}: PublicLineupModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const markdown = [
    `# Running order (${scenarioName})`,
    "",
    "| Slot | Presenter |",
    "|---|---|",
    ...slots.map((slot, idx) => {
      const p = presenters[slotToPresenter[idx]];
      return `| ${formatTime12(slot.startMin)} to ${formatTime12(slot.endMin)} | ${p?.name ?? ""} |`;
    }),
  ].join("\n");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Clean public lineup export"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161614]/40 p-4"
    >
      <div className="w-full max-w-[520px] overflow-hidden rounded border border-[#E2DDD2] bg-[#FFFFFF] shadow-[0_12px_32px_rgba(22,22,20,0.14)]">
        <div className="flex items-center justify-between border-b border-[#E2DDD2] bg-[#FAF8F4] px-4 py-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#15803D]" />
            <h2 className="font-display text-[16px] font-semibold text-[#161614]">
              Public running order
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-[#5F5B52] hover:bg-[#F0ECE3] hover:text-[#161614]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <p className="text-[13px] text-[#5F5B52]">
            All private availability windows, declined slots, and transit notes
            are stripped from this export.
          </p>

          <div className="max-h-[300px] divide-y divide-[#E2DDD2] overflow-y-auto rounded border border-[#E2DDD2]">
            {slots.map((slot, idx) => {
              const p = presenters[slotToPresenter[idx]];
              return (
                <div
                  key={slot.id}
                  className="flex items-center justify-between px-3 py-2 text-[13px]"
                >
                  <span className="font-mono-tabular text-[#5F5B52]">
                    {formatTime12(slot.startMin)} to {formatTime12(slot.endMin)}
                  </span>
                  <span className="font-display font-semibold text-[#161614]">
                    {p?.name}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded border border-[#CFC8B8] bg-[#FFFFFF] px-3 py-2 text-[13px] font-medium text-[#161614] hover:bg-[#F7F5F0]"
            >
              <Printer className="h-4 w-4" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded bg-[#1D4ED8] px-3.5 py-2 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#1E40AF]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Copied markdown</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Copy markdown</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

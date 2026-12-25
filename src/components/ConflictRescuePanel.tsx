"use client";

import { AlertTriangle, Wrench } from "lucide-react";
import { RescueOption, SolveResult } from "@/lib/solver/types";

interface ConflictRescuePanelProps {
  solveResult: SolveResult;
  onApplyRescue: (rescue: RescueOption) => void;
}

export function ConflictRescuePanel({
  solveResult,
  onApplyRescue,
}: ConflictRescuePanelProps) {
  if (solveResult.feasible || !solveResult.witness) {
    return (
      <div className="p-4 text-[13px] text-[#5F5B52]">
        No unsolvable bottleneck exists. Tighten Eli&apos;s cutoff to 6:25 PM to
        trigger an exact Hall&apos;s Marriage Theorem conflict certificate and
        minimum rescue options.
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4">
      <div
        role="alert"
        className="space-y-1.5 rounded border border-[#FECACA] bg-[#FEF2F2] p-3"
      >
        <div className="flex items-center gap-2 text-[13px] font-semibold text-[#991B1B]">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#B91C1C]" />
          <span>Impossible schedule (Hall conflict witness)</span>
        </div>
        <p className="text-[13px] leading-relaxed text-[#7F1D1D]">
          {solveResult.witness.explanation}
        </p>
      </div>

      {solveResult.rescues && solveResult.rescues.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#161614]">
            <Wrench className="h-3.5 w-3.5 text-[#1D4ED8]" />
            <span>Smallest organizer rescues</span>
          </div>

          <div className="divide-y divide-[#E2DDD2] rounded border border-[#E2DDD2] bg-[#FFFFFF]">
            {solveResult.rescues.map((rescue) => (
              <div
                key={rescue.id}
                className="flex items-center justify-between gap-3 p-3"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[#161614]">
                    {rescue.label}
                  </div>
                  <div className="mt-0.5 text-[12px] text-[#5F5B52]">
                    {rescue.detail}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onApplyRescue(rescue)}
                  className="min-h-[36px] shrink-0 rounded border border-[#1D4ED8] bg-[#EFF6FF] px-3 py-1.5 text-[12px] font-medium text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-[#FFFFFF]"
                >
                  Apply rescue
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

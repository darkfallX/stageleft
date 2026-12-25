"use client";

import { SolveResult, TimeSlot, formatTime12 } from "@/lib/solver/types";

interface MathProofPanelProps {
  solveResult: SolveResult;
  slots: TimeSlot[];
  presenterCount: number;
}

export function MathProofPanel({
  solveResult,
  slots,
  presenterCount,
}: MathProofPanelProps) {
  const { audit } = solveResult;

  return (
    <div className="space-y-4 p-4">
      {/* Live-verified metric strip */}
      <div className="grid grid-cols-3 divide-x divide-[#E2DDD2] rounded border border-[#E2DDD2] bg-[#FAF8F4]">
        <div className="p-3">
          <div className="text-[11px] font-medium text-[#6B665C]">Arrangements</div>
          <div className="mt-1 font-mono-tabular text-[15px] font-semibold text-[#161614]">
            {audit.computed ? audit.totalArrangementsLabel : `${presenterCount}!`}
          </div>
        </div>
        <div className="p-3">
          <div className="text-[11px] font-medium text-[#6B665C]">Valid</div>
          <div className="mt-1 font-mono-tabular text-[15px] font-semibold text-[#161614]">
            {audit.computed
              ? audit.validArrangements?.toLocaleString("en-US")
              : solveResult.feasible
                ? "Feasible"
                : "0"}
          </div>
        </div>
        <div className="p-3">
          <div className="text-[11px] font-medium text-[#6B665C]">Optimal</div>
          <div className="mt-1 font-mono-tabular text-[15px] font-semibold text-[#1D4ED8]">
            {solveResult.feasible
              ? `${solveResult.movedCount} moved`
              : "Impossible"}
          </div>
        </div>
      </div>

      {/* Rotation cycle explanation */}
      {solveResult.feasible && solveResult.moves.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-[12px]">
            <span className="font-medium text-[#161614]">
              Minimum rotation ({solveResult.totalShiftMinutes} min shift)
            </span>
            <span className="shrink-0 whitespace-nowrap font-mono-tabular text-[#6B665C]">
              Hungarian {solveResult.computeMs} ms
            </span>
          </div>

          <div className="divide-y divide-[#E2DDD2] rounded border border-[#E2DDD2] bg-[#FFFFFF]">
            {solveResult.moves.map((move) => (
              <div
                key={move.presenterId}
                className="flex items-center justify-between gap-2 px-3 py-2 text-[13px]"
              >
                <span className="font-medium text-[#161614]">{move.name}</span>
                <span className="font-mono-tabular text-[12px] text-[#47443D]">
                  {formatTime12(slots[move.fromSlot].startMin)} to{" "}
                  <strong className="font-semibold text-[#1D4ED8]">
                    {formatTime12(slots[move.toSlot].startMin)}
                  </strong>{" "}
                  ({move.deltaMinutes}m)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lexicographic tie-break proof (lights up dramatically after Jo replies NO!) */}
      {audit.computed && audit.tieBreakCandidates.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-[12px]">
            <span className="font-medium text-[#161614]">
              {audit.countAtMinMoved === 1
                ? `Unique optimum (${audit.minMovedCount} moved)`
                : `${audit.countAtMinMoved} tied at ${audit.minMovedCount} moved`}
            </span>
            <span className="shrink-0 whitespace-nowrap font-mono-tabular text-[#6B665C]">
              verified in {audit.auditMs} ms
            </span>
          </div>

          <div className="divide-y divide-[#E2DDD2] rounded border border-[#E2DDD2] bg-[#FAF8F4]">
            {audit.tieBreakCandidates.map((cand, idx) => (
              <div
                key={`${cand.orderNames.join("-")}-${idx}`}
                className="flex items-center justify-between gap-2 px-3 py-2 text-[12px]"
              >
                <span className="text-[#47443D]">{cand.summary}</span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono-tabular text-[11px] font-medium ${
                    idx === 0
                      ? "bg-[#EFF6FF] text-[#1D4ED8]"
                      : "bg-[#FFFFFF] text-[#6B665C]"
                  }`}
                >
                  {idx === 0 ? "Chosen" : `+${cand.totalShiftMinutes - audit.tieBreakCandidates[0].totalShiftMinutes}m`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {!audit.computed && (
        <div className="rounded border border-[#E2DDD2] bg-[#FAF8F4] p-3 text-[12px] leading-relaxed text-[#47443D]">
          Brute-force enumeration over {presenterCount}! orders is intractable.
          StageLeft solved the exact lexicographic minimum-cost matching in{" "}
          <strong className="font-mono-tabular text-[#161614]">
            {solveResult.computeMs} ms
          </strong>{" "}
          using polynomial-time Hungarian potentials.
        </div>
      )}

      <p className="text-[12px] leading-relaxed text-[#6B665C]">
        Objective: first minimize presenters moved from the original lineup, then
        break ties by minimizing total minutes shifted.
      </p>
    </div>
  );
}

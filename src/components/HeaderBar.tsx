"use client";

import { Eye, EyeOff, Mail, ShieldCheck } from "lucide-react";
import { PresetScenario } from "@/lib/solver/types";

interface HeaderBarProps {
  presets: PresetScenario[];
  activePresetId: string;
  onSelectPreset: (presetId: string) => void;
  publicView: boolean;
  onTogglePublicView: () => void;
  agentboxdLive: boolean;
  liveInboxAddress: string | null;
}

export function HeaderBar({
  presets,
  activePresetId,
  onSelectPreset,
  publicView,
  onTogglePublicView,
  agentboxdLive,
  liveInboxAddress,
}: HeaderBarProps) {
  return (
    <header className="border-b border-[#E2DDD2] bg-[#FFFFFF]">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span
              className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#161614] bg-[#161614] font-mono-tabular text-[12px] font-semibold tracking-tight text-[#F7F5F0]"
              aria-hidden="true"
            >
              SL
            </span>
            <span className="font-display text-[18px] font-semibold tracking-tight text-[#161614]">
              StageLeft
            </span>
          </div>

          <span className="hidden h-4 w-px bg-[#E2DDD2] md:inline-block" />

          <span className="inline-flex items-center gap-1.5 rounded border border-[#E2DDD2] bg-[#F7F5F0] px-2 py-1 font-mono-tabular text-[12px] text-[#47443D]">
            {agentboxdLive ? (
              <>
                <Mail className="h-3.5 w-3.5 text-[#15803D]" />
                <span>{liveInboxAddress ? "Live inbox active" : "Agentboxd ready"}</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <span>Offline solver · Local replay</span>
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <nav
            aria-label="Showcase presets"
            className="inline-flex rounded border border-[#E2DDD2] bg-[#F7F5F0] p-0.5"
          >
            {presets.map((preset) => {
              const active = preset.id === activePresetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`min-h-[36px] rounded px-2.5 py-1 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                    active
                      ? "bg-[#FFFFFF] text-[#161614] shadow-[0_1px_2px_rgba(22,22,20,0.06)]"
                      : "text-[#5F5B52] hover:text-[#161614]"
                  }`}
                >
                  {preset.name}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onTogglePublicView}
            aria-pressed={publicView}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded border px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] sm:min-h-[40px] ${
              publicView
                ? "border-[#161614] bg-[#161614] text-[#FFFFFF]"
                : "border-[#CFC8B8] bg-[#FFFFFF] text-[#161614] hover:bg-[#F7F5F0]"
            }`}
          >
            {publicView ? (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                <span>Public lineup</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                <span>Organizer view</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

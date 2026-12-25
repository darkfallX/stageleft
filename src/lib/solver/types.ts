export interface TimeSlot {
  id: string;
  index: number;
  startMin: number; // minutes since 00:00, e.g. 1090 = 18:10
  endMin: number; // minutes since 00:00, e.g. 1100 = 18:20
}

export interface Presenter {
  id: string;
  name: string;
  originalSlotIndex: number;
  availableFromMin: number; // inclusive
  mustFinishByMin: number; // inclusive
  noteTag?: string; // strictly illustrative label (e.g. "6:45 PM GO train") - never collected on live check-in
  email?: string; // optional test address for Live Agentboxd mode
}

export interface SlotExclusion {
  presenterId: string;
  slotIndex: number;
  source: "email_reply" | "local_decline" | "manual";
  timestampIso: string;
  rawMessagePreview?: string;
}

export interface MoveRecord {
  presenterId: string;
  name: string;
  fromSlot: number;
  toSlot: number;
  fromStartMin: number;
  toStartMin: number;
  deltaMinutes: number;
}

export interface RotationCycle {
  steps: MoveRecord[];
}

export interface HallConflictWitness {
  blockedPresenterIds: string[];
  blockedPresenterNames: string[];
  competingSlotIndices: number[];
  explanation: string;
}

export interface RescueOption {
  id: string;
  label: string;
  detail: string;
  kind: "shift_start" | "shorten_slots" | "relax_cutoff";
  deltaMinutes: number;
  targetPresenterId?: string;
  newSlotDurationMin?: number;
  movedCount: number;
  totalShiftMinutes: number;
}

export interface TieBreakCandidate {
  orderNames: string[];
  movedCount: number;
  totalShiftMinutes: number;
  summary: string;
}

export interface ExhaustiveAudit {
  computed: boolean;
  totalArrangements: number | null;
  totalArrangementsLabel: string;
  validArrangements: number | null;
  minMovedCount: number | null;
  countAtMinMoved: number | null;
  tieBreakCandidates: TieBreakCandidate[];
  auditMs: number;
}

export interface SolveResult {
  feasible: boolean;
  slotToPresenterIndex: number[]; // length n; slotToPresenterIndex[slotIdx] = presenterIdx
  presenterToSlotIndex: number[]; // length n; presenterToSlotIndex[presenterIdx] = slotIdx
  movedCount: number;
  unchangedCount: number;
  totalShiftMinutes: number;
  moves: MoveRecord[];
  cycles: RotationCycle[];
  computeMs: number;
  audit: ExhaustiveAudit;
  witness?: HallConflictWitness;
  rescues?: RescueOption[];
}

export interface DirectSwapViolation {
  presenterId: string;
  presenterName: string;
  slotIndex: number;
  reason: string;
}

export interface DirectSwapResult {
  valid: boolean;
  violations: DirectSwapViolation[];
  summary: string;
}

export type OfferStatus =
  | "pending"
  | "sent"
  | "confirmed"
  | "declined"
  | "needs_review";

export interface OfferRecord {
  offerId: string;
  presenterId: string;
  presenterName: string;
  recipientEmail: string;
  fromSlotIndex: number;
  proposedSlotIndex: number;
  status: OfferStatus;
  mode: "live_agentboxd" | "local_replay";
  sentAtIso?: string;
  repliedAtIso?: string;
  replyPreview?: string;
  messageId?: string;
}

export interface PresetScenario {
  id: string;
  name: string;
  badge: string;
  description: string;
  slots: TimeSlot[];
  presenters: Presenter[];
  initialConflictPresenterId?: string;
  suggestedTrySwapWithId?: string;
}

export function parseTime24(hhmm: string): number {
  const [hStr, mStr] = hhmm.trim().split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) {
    throw new Error(`Invalid time string: ${hhmm}`);
  }
  return h * 60 + m;
}

export function formatTime24(minutes: number): string {
  const clamped = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatTime12(minutes: number): string {
  const clamped = ((minutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function formatTimeShort(minutes: number): string {
  const clamped = ((minutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")}`;
}

export function isSlotFeasible(
  presenter: Presenter,
  slot: TimeSlot,
  exclusions: SlotExclusion[],
): boolean {
  if (slot.startMin < presenter.availableFromMin) return false;
  if (slot.endMin > presenter.mustFinishByMin) return false;
  for (const ex of exclusions) {
    if (ex.presenterId === presenter.id && ex.slotIndex === slot.index) {
      return false;
    }
  }
  return true;
}

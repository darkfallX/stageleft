import { OfferRecord } from "@/lib/solver/types";

interface SessionState {
  inboxId: string;
  inboxAddress: string;
  offers: Map<string, OfferRecord>;
  processedMessageIds: Set<string>;
}

const globalForStore = globalThis as unknown as {
  __stageleftSessions?: Map<string, SessionState>;
};

const sessions =
  globalForStore.__stageleftSessions ?? new Map<string, SessionState>();
globalForStore.__stageleftSessions = sessions;

export function saveInboxSession(inboxId: string, inboxAddress: string): SessionState {
  const existing = sessions.get(inboxId);
  if (existing) {
    existing.inboxAddress = inboxAddress;
    return existing;
  }
  const created: SessionState = {
    inboxId,
    inboxAddress,
    offers: new Map(),
    processedMessageIds: new Set(),
  };
  sessions.set(inboxId, created);
  return created;
}

export function getInboxSession(inboxId: string): SessionState | undefined {
  return sessions.get(inboxId);
}

export function registerOffer(inboxId: string, offer: OfferRecord): void {
  const session = sessions.get(inboxId);
  if (!session) return;
  session.offers.set(offer.offerId.toUpperCase(), offer);
}

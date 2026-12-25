export type ParsedReplyDecision = "confirmed" | "declined" | "needs_review";

export interface ParsedEmailReply {
  decision: ParsedReplyDecision;
  cleanedText: string;
  offerId: string | null;
  reason: string;
}

const OFFER_TAG_REGEX = /\[StageLeft\s+#([A-Za-z0-9_-]+)\]/i;

/**
 * Strips quoted history lines (`>`, "On ... wrote:", "-----Original Message-----")
 * so only the presenter's fresh reply text is evaluated.
 */
export function stripQuotedReply(rawText: string): string {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  const kept: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^>/.test(trimmed)) break;
    if (/^on\s.+wrote:$/i.test(trimmed)) break;
    if (/^-{2,}\s*original message\s*-{2,}$/i.test(trimmed)) break;
    if (/^from:\s/i.test(trimmed) && kept.length > 0) break;
    kept.push(line);
  }

  return kept.join(" ").replace(/\s+/g, " ").trim();
}

export function extractOfferId(subject: string, body: string): string | null {
  const subjectMatch = subject.match(OFFER_TAG_REGEX);
  if (subjectMatch) return subjectMatch[1].toUpperCase();
  const bodyMatch = body.match(OFFER_TAG_REGEX);
  if (bodyMatch) return bodyMatch[1].toUpperCase();
  return null;
}

/**
 * Strictly deterministic structured reply parser (zero LLM dependency).
 * Treats NO as rejection of the proposed slot only; routes ambiguous phrasing
 * to human organizer review instead of guessing.
 */
export function parsePresenterReply(
  subject: string,
  rawBody: string,
): ParsedEmailReply {
  const offerId = extractOfferId(subject, rawBody);
  const cleanedText = stripQuotedReply(rawBody);
  const normalized = cleanedText
    .toLowerCase()
    .replace(/^[^a-z0-9]+|[^a-z0-9!?.,'\s-]+$/g, "")
    .trim();

  if (!normalized) {
    return {
      decision: "needs_review",
      cleanedText,
      offerId,
      reason: "Empty reply text; organizer confirmation required.",
    };
  }

  // Reject mixed/contradictory messages explicitly
  const hasYesLead = /^(yes|y|confirm|confirmed|accept|accepted|works|ok|okay|sounds good|all good)\b/i.test(
    normalized,
  );
  const hasNoLead = /^(no|n|nope|decline|declined|pass|can't|cannot|cant|unavailable|doesn't work|does not work|won't work)\b/i.test(
    normalized,
  );
  const hasNegativeCue = /\b(no|not available|can't|cannot|cant|decline|won't work|doesn't work|unable)\b/i.test(
    normalized,
  );
  const hasPositiveCue = /\b(yes|confirm|confirmed|works for me|accept|i can make)\b/i.test(
    normalized,
  );

  if (hasYesLead && !hasNegativeCue) {
    return {
      decision: "confirmed",
      cleanedText,
      offerId,
      reason: "Matched explicit affirmative confirmation.",
    };
  }

  if (hasNoLead && !hasPositiveCue) {
    return {
      decision: "declined",
      cleanedText,
      offerId,
      reason: "Matched explicit slot decline; excludes only the proposed slot.",
    };
  }

  if (hasNegativeCue && !hasPositiveCue && normalized.length <= 120) {
    return {
      decision: "declined",
      cleanedText,
      offerId,
      reason: "Detected short negative reply; excludes only the proposed slot.",
    };
  }

  return {
    decision: "needs_review",
    cleanedText,
    offerId,
    reason: "Reply contains custom phrasing or ambiguity; routed to organizer review.",
  };
}

import { describe, expect, it } from "vitest";
import { parsePresenterReply } from "@/lib/agentboxd/parser";

describe("StageLeft deterministic email reply parser", () => {
  it("parses plain NO reply and extracts offer ID from subject", () => {
    const res = parsePresenterReply(
      "Re: [StageLeft #SL-JO-01] Proposed slot: 6:40 PM to 6:50 PM (Reply YES or NO)",
      "NO\n\nOn Fri, Dec 25, 2026 at 6:00 PM StageLeft Organizer wrote:\n> Reply YES to confirm",
    );
    expect(res.offerId).toBe("SL-JO-01");
    expect(res.decision).toBe("declined");
    expect(res.cleanedText).toBe("NO");
  });

  it("parses affirmative YES reply cleanly", () => {
    const res = parsePresenterReply(
      "Re: [StageLeft #SL-ELI-01] Proposed slot: 6:20 PM to 6:30 PM",
      "YES, works for me!\n> quoted line",
    );
    expect(res.offerId).toBe("SL-ELI-01");
    expect(res.decision).toBe("confirmed");
  });

  it("routes ambiguous replies to human organizer review without guessing", () => {
    const res = parsePresenterReply(
      "Re: [StageLeft #SL-JO-01] Proposed slot: 6:40 PM to 6:50 PM",
      "Maybe, let me check with my teammate and get back in 10 minutes",
    );
    expect(res.decision).toBe("needs_review");
  });
});

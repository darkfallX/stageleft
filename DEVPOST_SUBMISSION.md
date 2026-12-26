# GenHacks Open 2026 — Devpost Submission Packet

Use this file directly when filling out your submission at `https://genhacks-open.devpost.com/` before **Sat Dec 26, 2026 @ 10:00 PM WAT (4:00 PM EST)**.

---

## Project Title
**StageLeft**

## Tagline (<= 100 chars)
Privacy-first presentation scheduler that finds minimum rotations and negotiates changes over email.

---

## Track & Sponsor / Special Prize Opt-Ins
Under **Additional Info -> Sponsor / Special Prizes**:
- [x] **Open** (Main track — zero LLMs in runtime code; deterministic scheduling & structured email negotiation)
- [x] **Best Use of Deployxa** *(check once deployed live on Deployxa)*
- [ ] **Best Use of Agentboxd** *(check ONLY after verifying a live `AGENTBOXD_API_KEY` email round-trip and showing it in your video!)*
- [ ] **Best Use of OpenDesign** *(leave unchecked unless you produce/polish the demo with OpenMotion)*

---

## Devpost Story Copy (Copy-Paste Ready)

### Inspiration
Maya spent 36 hours building her hackathon project and made finals. Her pitch starts at **6:40 PM**, her last weekday train leaves Union Station at **6:45 PM** (Metrolinx GO Transit Route 61, Trip 5329), and the walk plus boarding buffer means she must finish by **6:25 PM**.

Only the **6:10 PM** slot fits, but Eli holds **6:10 PM** and has a **6:30 PM** cutoff. Swapping them hands Eli her problem. In real student events, organizers either scramble in group chats or force students to explain personal constraints—commuter trains, shift work, caregiving duties, or religious observances—just to keep their place on stage.

We built **StageLeft** so an organizer can fix a running order with the smallest possible disruption—and let presenters say **NO** to a proposed time without ever explaining why.

### What it does
1. **Interactive Direct-Swap Proof:** Lets organizers test a naive 2-person swap (`Maya` and `Eli`) and immediately see the exact cutoff violation (`6:50 PM` finish, 20 minutes past Eli's `6:30 PM` boundary).
2. **Minimum-Displacement Rotations:** Computes the provably optimal multi-person rotation using polynomial-time **Hungarian minimum-cost bipartite matching** ($O(n^3)$)—first minimizing the number of people moved from the original order, then breaking ties by minimizing total minutes shifted.
   - On the 8-finalist showcase (`40,320` arrangements), StageLeft finds the unique **3-person rotation** (`Maya -> 6:10`, `Eli -> 6:20`, `Jo -> 6:40`; 5 presenters untouched, `60 min` shift).
3. **Private Slot Negotiation via Agentboxd (with Offline Local Replay):** Sends structured `YES` / `NO` confirmation offers **only to the moved presenters** from an event-scoped Agentboxd inbox—never emailing untouched presenters and never sharing anyone else's deadline.
   - If **Jo replies `NO`** to `6:40 PM`, StageLeft excludes **only** Jo's `6:40 PM` slot, holds visibly on the broken proposal, and recalculates the next-best **4-person optimal rotation** (`36` valid schedules; chooses `Alex -> 6:40` at `80 min` shift over `Sam -> 6:40` at `100 min`, keeping Maya and Eli pinned at `6:10` and `6:20`).
4. **Impossible-Schedule Certificate & 1-Click Rescues:** Tightening Eli to `6:25 PM` leaves `0` valid schedules. StageLeft runs **Hall's Marriage Theorem** over the bipartite residual graph to prove *why* (`Eli` and `Maya` compete for the sole `6:10 PM` slot) and generates 1-click organizer rescues (start 5–10 min earlier, compress the opening 2 slots to 7 min without breaking Kai's 7:00 PM arrival, or relax one cutoff by 5 min).
5. **Custom CSV Import & 32-Team Scale:** Organizers can paste or upload any custom CSV (`presenter,original_start,original_end,available_from,must_finish_by`), add presenters inline, or test a **32-team Demo Day** preset (`32!` orders solved optimally in `<5 ms`).
6. **Privacy Shield Export:** One click toggles between Organizer View and a clean **Public Running Order** (copyable Markdown + printable sheet) that strips every private window and decline tag.

### How we built it
- **Pure Client-Side Solver (`src/lib/solver/`):** TypeScript implementation of $O(n^3)$ Kuhn-Munkres potentials (`hungarian.ts`), live pruned exhaustive auditor for $n \le 9$ (`exhaustive.ts`), Kuhn augmenting-path matching + Hall alternating-tree witness & rescue solver (`hall.ts`), cycle decomposition (`cycles.ts`), CSV parser (`csv.ts`), and automated Vitest proof suite (`12/12` passing assertions).
- **Server-Side Agentboxd Bridge (`src/app/api/agentboxd/`):** Next.js App Router API routes keeping `AGENTBOXD_API_KEY` strictly server-side, correlating replies by `[StageLeft #<offerId>]` and expected sender email, and parsing `YES` / `NO` / ambiguous messages deterministically without an LLM.
- **Backstage Cue Sheet UI:** Next.js, React, Tailwind CSS, and `motion` FLIP layout transitions (`cubic-bezier(0.25, 1, 0.5, 1)`) keeping the left monospace time rail locked while only moved presenter cards glide across slots beside an SVG rotation cycle diagram. Hosted on **Deployxa** with `GET /api/health`.

### Challenges we ran into
- **Targeted rescue math:** Uniformly shortening all 8 slots to 7 minutes solved Maya and Eli's `6:25 PM` bottleneck—but shifted the final slot to `6:59 PM`, breaking Kai's `7:00 PM` arrival by 1 minute. Our Vitest suite caught this immediately, leading to opening-block compression (`Trim first 2 slots to 7 min`) that rescues the bottleneck while preserving later arrivals.
- **Offline resilience vs. live email:** To guarantee judges can test every step signed out with zero API keys while still supporting real email negotiation on Deployxa, we engineered identical parser/solver execution across both `Live Agentboxd` mode and explicitly labeled `Simulated reply · local mode`.

### Accomplishments we're proud of
- Live in-browser verification of every math claim (`40,320 -> 54 -> 1` before reply; `36 -> 2` with `80 min vs 100 min` tie-break after Jo declines; `32-team` polynomial matching in `<5 ms`).
- Zero personal-reason inputs anywhere in the product—students set availability windows and can decline a slot with a single `NO`.

### What's next
- Multi-room parallel tracks (stage A + stage B assignment) and optional calendar/GTFS transit-cutoff lookup.
- *(Fill in real micro-study result if tested today!)* **Optional Micro-Study Log (`n = 3` students):**
  - Student 1: Tried manual swap? `[Y/N]` · Manual time: `[__ min]` · StageLeft time: `[__ sec]`
  - Student 2: Tried manual swap? `[Y/N]` · Manual time: `[__ min]` · StageLeft time: `[__ sec]`
  - Student 3: Tried manual swap? `[Y/N]` · Manual time: `[__ min]` · StageLeft time: `[__ sec]`

### Honest Disclosures & Credits
- **Illustrative Scenarios:** The 8-finalist showcase (`Eli`, `Jo`, `Noor`, `Maya`, `Alex`, `Sam`, `Lin`, `Kai`), unseen 6-presenter campus CSV, and 32-team demo day are fictional datasets built to prove solver correctness. The `6:45 PM` weekday departure cites Metrolinx GO Transit Route 61 (Trip 5329); walk/boarding buffers are illustrative assumptions.
- **Live vs. Simulated Email:** Local replay buttons are explicitly badged `Simulated reply · local mode` in the interface. Live email uses Agentboxd when `AGENTBOXD_API_KEY` is configured on Deployxa.
- **Libraries & Assistance:** Next.js, React, TypeScript, Tailwind CSS, Motion, Lucide Icons, Vitest, Agentboxd API, Deployxa. Built from scratch during the GenHacks window with AI coding assistance (Antigravity / Gemini and Codex).

---

## Pre-Judging Discord & Sponsor Outreach Snippets (§6.5)

### GenHacks Discord (`#progress` / `#showcase`)
> Just deployed **StageLeft** on Deployxa for the Open track! Built a backstage cue-sheet solver for student demo days: when a finalist's 6:40 PM pitch clashes with her 6:45 PM GO train and a direct swap breaks Eli's cutoff, StageLeft finds the minimal 3-person rotation—and if Jo replies `NO` to 6:40 over email, it recalculates the next-best 4-person lineup while keeping Maya & Eli pinned. Live link: `<DEPLOYXA_URL>` (works 100% offline/signed-out too + CSV import!).

### Deployxa / Agentboxd Sponsor Channel Check-In
> Hey team! Deploying **StageLeft** (Next.js App Router + `/api/health` + server-side Agentboxd inbox negotiation for student demo-day rotations) for GenHacks Open. Quick question: `<ask one real setup question if you hit anything on Deployxa/Agentboxd, or share your live URL once up!>`

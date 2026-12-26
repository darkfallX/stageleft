# StageLeft

**Fix a presentation lineup without asking why.**

StageLeft resolves last-minute presentation timing conflicts with minimum-displacement schedule rotations, negotiates slot offers privately over email via **Agentboxd**, and recalculates automatically when a presenter replies **NO** — all without requiring any student to disclose personal reasons (commuter trains, shift work, caregiving, or religious observances).

![StageLeft desktop cue sheet after Jo declines 6:40 PM and the solver recalculates the 4-person optimal rotation](./docs/screenshots/desktop-recovery.png)

## The Problem

A finalist's pitch starts at **6:40 PM**, her last weekday train leaves Union Station at **6:45 PM** (GO Transit Route 61, Trip 5329), and she needs to finish by **6:25 PM**. Only the **6:10 PM** slot works, but Eli holds **6:10 PM** and has a **6:30 PM** cutoff. A direct swap fails.

StageLeft computes the provably smallest rotation (`Maya -> 6:10`, `Eli -> 6:20`, `Jo -> 6:40`; 5 presenters untouched), sends private `YES`/`NO` offers only to the 3 moved presenters, and if Jo replies **NO** to `6:40 PM`, excludes only Jo's `6:40 PM` slot and finds the next-best 4-person rotation (`Alex -> 6:40`, `Jo -> 6:50`; Maya and Eli remain pinned).

## Architecture

- **Pure Deterministic Solver (`src/lib/solver/`):** Runs 100% client-side with zero network dependency.
  - `hungarian.ts`: $O(n^3)$ Kuhn-Munkres potentials optimizing lexicographically: (1) minimum presenters moved from original lineup, (2) minimum total absolute minutes shifted.
  - `exhaustive.ts`: Live exact permutation verifier for $n \le 9$ computing `40,320` arrangements, valid counts, and tie-break alternatives directly in the browser.
  - `hall.ts`: Maximum bipartite matching + alternating-tree **Hall's Marriage Theorem** conflict witness when 0 valid schedules exist, paired with 1-click minimum-relaxation organizer rescues (`shift start`, `shorten slots`, `relax cutoff`).
  - `directSwap.ts`: Deterministic 2-person swap validator powering the interactive direct-swap challenge.
  - `csv.ts`: Strict CSV parser/exporter (`presenter,original_start,original_end,available_from,must_finish_by`) plus inline presenter addition so organizers can load any unseen event live.
- **Agentboxd Email Negotiation (`src/app/api/agentboxd/` + `src/lib/agentboxd/`):**
  - Server-only `AGENTBOXD_API_KEY` boundary (`POST /v1/inboxes`, `POST /v1/inboxes/{id}/messages/send`, inbound polling).
  - Strict `[StageLeft #<offerId>]` + sender correlation and deterministic `YES` / `NO` / `needs_review` parser (no LLM guessing).
  - Transparent dual mode: **Live Agentboxd** when `AGENTBOXD_API_KEY` is configured, and clearly badged **Simulated reply · local mode** for signed-out offline evaluation.
- **Privacy Shield:** Collects availability windows only (never reasons), omits other presenters' deadlines from offers, and exports a clean deadline-free public running order.

## Verified Mathematical Benchmarks (`npm test`)

| Scenario (Illustrative 8-Finalist Showcase) | Arrangements | Valid | Optimal Solution |
|---|---:|---:|---|
| Original conflict (Maya cutoff 18:25) | 40,320 | 54 | **1 unique** · 3 moved · 60 min shift (`Maya, Eli, Noor, Jo, Alex, Sam, Lin, Kai`) |
| After Jo declines 18:40 (`NO` reply) | 40,320 | 36 | **2 tied at 4 moved** · chosen `Alex -> 18:40` (80 min) over `Sam -> 18:40` (100 min) |
| Maya relaxed to 18:30 | 40,320 | 108 | **1 unique** · 2 moved (`Eli, Maya, Noor, Jo, Alex, Sam, Lin, Kai`) |
| Eli tightened to 18:25 | 40,320 | 0 | **Hall witness:** `{Eli, Maya}` competing for `{18:10–18:20}` + 1-click rescues |
| 32-Team Demo Day stress test | $32!$ | Feasible | Solved provably optimally in `< 5 ms` via polynomial Hungarian potentials |

## Quick Start

```bash
npm install
npm test        # runs Vitest mathematical & reply-parser proof suite
npm run dev     # http://localhost:3000
```

### Production Build & Deployxa Deployment

```bash
npm run build
npm start       # binds 0.0.0.0:${PORT:-3000} and serves GET /api/health
```

Set `AGENTBOXD_API_KEY` in Deployxa environment variables to activate **Live Agentboxd** mode (leave unset to run in 100% offline **Local Replay** mode).

## Honest Disclosures & Credits

- **Illustrative Data:** The 8-finalist showcase (`Eli`, `Jo`, `Noor`, `Maya`, `Alex`, `Sam`, `Lin`, `Kai`) and 32-team stress test are fictional datasets created to verify solver optimality. The `18:45` Union Station weekday departure references Metrolinx GO Transit Route 61 (Trip 5329); walk and boarding buffers are scenario assumptions.
- **Simulated vs. Live Email:** In the UI, local replay replies are explicitly labeled `Simulated reply · local mode`. Live outbound/inbound email runs through Agentboxd only when `AGENTBOXD_API_KEY` is configured on the server.
- **Libraries & Tools:** Built with Next.js, React, TypeScript, Tailwind CSS, Motion, Lucide Icons, Vitest, Agentboxd API, and Deployxa hosting. Developed with AI coding assistance (Antigravity / Gemini and Codex) during the GenHacks Open 2026 window.

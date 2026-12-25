# StageLeft Design Contract — Backstage Cue Sheet

## Product Promise
A backstage stage-manager's cue sheet where fixed time rails hold steady while only the minimum presenters glide into safe slots and confirm privately.

## Locked Visual Tokens

### Palette (Zero Brand / Semantic Collision)
- Canvas: `#F7F5F0` (warm archival paper)
- Surface: `#FFFFFF` (crisp cue sheet card)
- Surface Muted: `#F0ECE3` (recessed controls / rail fill)
- Hairline Border: `#E2DDD2`
- Hairline Strong: `#CFC8B8`
- Primary Ink: `#161614`
- Secondary Ink: `#47443D`
- Muted Ink: `#6B665C`
- Brand Accent (Stage Tape Cobalt): `#1D4ED8` (hover `#1E40AF`, tint `#EFF6FF`, border `#BFDBFE`)
- Semantic Safe / Confirmed: `#15803D` (tint `#ECFDF5`, border `#BBF7D0`)
- Semantic Conflict / Declined: `#B91C1C` (tint `#FEF2F2`, border `#FECACA`)
- Semantic Proposed / Pending: `#B45309` (tint `#FFFBEB`, border `#FDE68A`)

### Typography (5-Size Scale, <= 3 Sizes per Area)
- Display / Headings & Presenter Names: `Instrument Sans`, sans-serif
- UI Controls & Labels: `Inter`, sans-serif
- Timecodes, Shift Deltas, Proof Counts: `JetBrains Mono`, monospace (`font-variant-numeric: tabular-nums`)
- Scale: `24px` title, `17px` presenter/section label, `14px` body/controls, `13px` secondary metadata, `12px` mono timecodes & proof numbers.

### Spacing, Grid & Copy Discipline
- Strict 4px spacing scale: `4, 8, 12, 16, 24, 32, 48px`.
- Desktop max-width `1200px`, 2-column workstation split (`60%` Cue Sheet / `40%` Inspector Rail) above the `1440×900` fold.
- Phone (`390×844`): segmented switcher (`Cue sheet` / `Replies & proof`), `>= 44px` tap targets, zero horizontal overflow.
- Shared hairline borders instead of floating card soup.
- Sentence case everywhere. Zero arrow characters (`→`, `↔`, `⇒`) and zero em dashes (`—`) in user-facing UI copy.

## Signature Motion Storyboard
- Easing curve everywhere: `cubic-bezier(0.25, 1, 0.5, 1)`.
- Hover / micro feedback: `160ms`; toggles/tabs: `260ms`; card rotations: `650ms`.
- **Direct-swap fail:** Trying Maya with Eli surfaces Eli's `18:50` finish past his `18:30` cutoff with a crisp `260ms` red boundary highlight and snap-back.
- **Find a swap:** Fixed left time rail stays locked at `0px` shift; ONLY the 3 moved presenter cards glide smoothly via FLIP `layoutId` while an SVG cycle arc traces the rotation (`450ms`).
- **Jo replies NO:** `6:40` pulses conflict-red (`220ms`), locks a `6:40 declined` chip, Maya and Eli remain visibly pinned, and Alex + Jo glide into `18:40` and `18:50` (`650ms`).
- **Reduced motion:** Instant state settlement with static SVG cycle arrows and clear `From / To` chips.

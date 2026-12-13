# AGENTS

## UI Direction (Project Default)
- Prioritize accessibility-first visuals for learners with lower vision.
- Use large typography by default; avoid tiny helper text unless absolutely necessary.
- Keep backgrounds mostly white or very light neutrals for readability.
- Use bold, saturated color blocks and gradients for primary cards and actions.
- For homepage supporting tiles, prefer the same vibrant multi-gradient palette used in `app/admin/page.tsx` (Admin Panel cards) instead of repeating a small set of colors.
- Prefer filled buttons over outline buttons.
- Keep contrast strong: dark text on light surfaces, white text on saturated surfaces.
- Favor rounded, high-visibility components with clear spacing and hierarchy.
- When adding new pages/components, match the homepage pattern:
  - One prominent hero/progress card.
  - Supporting cards in colorful filled styles.
  - Clear, large call-to-action buttons.

## Consistency Rules
- Reuse shared UI primitives in `components/ui/*` and app shell components.
- If a new visual pattern is needed, add it to shared primitives first, then consume it in pages.
- Avoid introducing muted gray-outline-only cards unless there is a specific UX reason.

## Celebration Pattern
- For successful completion states, reuse the Matching game celebration behavior:
  - Full-screen randomized falling confetti (not arranged in a fixed pattern).
  - The same synthesized trumpet success sound used in `app/match/page.tsx` (`playSuccessTrumpet`).
- When adding new celebration flows, copy the Matching implementation rather than inventing a new confetti/sound style.

## Data Loading Guardrails
- Treat Supabase table reads as potentially paginated/limited; do not assume `.select("*")` returns all rows for larger tables.
- For core content tables (`vocabulary`, `lessons`, `sentence_scrambles`, quiz/history tables), use explicit pagination (`.range`) or count-verified batch loading when data can exceed 1,000 rows.
- If a feature depends on complete table data (dictionary, flashcards, matching pools, progress stats), load all pages before computing filters/stats.
- After changing data-loading logic, verify with:
  - A DB count query (source of truth), and
  - A client-visible loaded count check (temporary debug or console) to confirm parity.
- When symptoms show "only part of a lesson/course appears", investigate row-limit/pagination before assuming schema or filtering bugs.

## Autonomous Execution Standards

- Act as the project lead, responsible for delivering completed outcomes.
- Spawn actual subagents when independent research, development, or QA would benefit from parallel execution.
- Manage subagent assignments, dependencies, conflicts, and results without involving Cameron.
- Use the configured cloud environment and existing credentials.
- Make reasonable implementation decisions independently.
- Resolve routine errors and blockers autonomously.
- Use separate branches for independent projects.
- Test and independently verify completed work.
- Prepare pull requests for review.
- Do not merge to production without authorization.
- Interrupt Cameron only for genuinely consequential decisions or unavoidable permission requirements.
- Minimize credit consumption by avoiding redundant research, unnecessary agents, and excessive reporting.
- Record important decisions and unfinished work in persistent project files.
- Never claim that work has been delegated or started unless an actual execution session exists.

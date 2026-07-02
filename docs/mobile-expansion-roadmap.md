# EnglishConnect Buddy Mobile Expansion Roadmap

## Goal

Keep the existing Next.js website deployable on Vercel while expanding the product to native iOS and Android with Expo. The project should evolve toward shared backend, auth, types, and business logic without risking the current web experience.

## Target Architecture

```txt
englishconnectbuddy/
  apps/
    web/              # Existing Next.js app, deployed to Vercel
    mobile/           # Expo app for iOS and Android
  packages/
    types/            # Shared TypeScript types
    core/             # Shared business logic and pure utilities
    db/               # Shared Supabase queries and data loaders
    auth/             # Shared auth types and role/session helpers
    ui/               # Optional shared tokens; avoid sharing web/native UI too early
```

## Guiding Principles

- Keep `apps/web` working at every milestone.
- Prefer small, verifiable steps over a large rewrite.
- Share logic, types, and backend access first.
- Rebuild mobile screens in React Native instead of trying to reuse Next.js pages.
- Keep platform-specific auth storage and navigation inside each app.
- Preserve accessibility-first visuals: large type, strong contrast, filled actions, and clear spacing.
- Treat Supabase reads as potentially paginated when complete data matters.

## Milestones

### 1. Monorepo Foundation

- Move the existing Next.js app into `apps/web`.
- Add `pnpm-workspace.yaml`.
- Add root scripts that delegate to `apps/web`.
- Verify the web build still passes.
- Update Vercel project settings so the root directory is `apps/web`, or use a root build command that filters the web app.

### 2. Expo App Scaffold

- Create `apps/mobile`.
- Use Expo with TypeScript.
- Prefer Expo Router for file-based navigation.
- Configure app name, bundle identifiers, TypeScript, linting, and env handling.
- Get a blank native app running before wiring backend logic.

### 3. Shared Types Package

- Create `packages/types`.
- Move stable shared TypeScript types out of the web app first.
- Export types through package entry points.
- Update web imports gradually.
- Keep this package platform-neutral.

### 4. Shared Core Logic

- Create `packages/core`.
- Move pure utilities and calculations that do not depend on browser, Next.js, React DOM, or native APIs.
- Good candidates: progress calculations, spaced repetition logic, lesson grouping, quiz option shaping, and curriculum helpers.
- Add focused tests when logic is shared by both apps.

### 5. Shared Supabase/Data Package

- Create `packages/db`.
- Share query builders and paginated data-loading helpers.
- Keep client creation platform-specific when storage/runtime behavior differs.
- Use explicit pagination or count-verified batch loading for core content tables.

### 6. Shared Auth Contract

- Create `packages/auth`.
- Share auth-related types, role checks, and session/profile helpers.
- Keep NextAuth-specific code in `apps/web`.
- Keep Expo secure storage/session persistence in `apps/mobile`.
- Use the same Supabase project for both platforms.

### 7. Mobile Screen Rebuild

Rebuild mobile flows one at a time:

- Login/signup
- Home/dashboard
- Lessons
- Vocabulary/dictionary
- Flashcards
- Matching game
- Sentence unscramble
- Progress/profile

Each screen should use native React Native components and preserve the learning-focused visual language.

### 8. Deployment

- Keep web deployment on Vercel from `apps/web`.
- Configure EAS for iOS and Android in `apps/mobile`.
- Add separate env variable setup for Vercel and EAS.
- Add CI checks for `web`, `mobile`, and shared packages once both apps exist.

## Credit-Efficient Thread Strategy

Use one thread per milestone or per major mobile flow. At the end of each thread, generate a short handoff summary and update this roadmap if decisions changed.

Recommended next-thread prompt:

```txt
Read docs/mobile-expansion-roadmap.md and continue with Milestone <number>: <name>.
```

## Current Status

- Milestone 1 is complete.
- Milestone 2 is complete.
- Milestone 3 is complete.
- Milestone 4 is complete.
- Milestone 5 is complete.
- Milestone 6 is complete.
- The existing Next.js app has been moved to `apps/web`.
- A new Expo app has been scaffolded at `apps/mobile`.
- `apps/mobile` uses Expo Router with a native starter home screen.
- Shared stable app/domain types now live in `packages/types`.
- Shared pure helpers and calculations now live in `packages/core`.
- Shared Supabase pagination and core content loaders now live in `packages/db`.
- Shared auth/session/profile role contracts now live in `packages/auth`.
- Web curriculum and conversation pattern reads now use shared paginated loaders.
- Web profile updates, language validation, session user shaping, and admin gates now use shared auth helpers.
- Milestone 7 has started with native mobile home/dashboard, lessons, and profile shell screens.
- The first mobile screens use shared `core` progress/content helpers and shared `auth` defaults/role helpers.
- Mobile now has a Supabase client configured for Expo SecureStore-backed sessions.
- Mobile profile supports email sign-in/sign-up/sign-out when `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are set.
- Mobile home and lessons screens load live lessons/vocabulary through shared paginated db loaders, with demo data fallback when env vars are missing.
- Mobile flashcards now provide a native study loop using the curriculum provider and shared spaced-repetition rating helper.
- Mobile matching now provides a native text/translation matching round using the curriculum provider.
- Mobile sentence unscramble now provides a native word-bank sentence practice flow using shared unscramble helpers.
- Root workspace scripts now delegate web commands to `apps/web`.
- Root workspace scripts include mobile start and platform commands.
- `pnpm build` passes from the repository root.
- `pnpm typecheck:mobile` passes from the repository root.
- Existing app is still the source of truth for web behavior and styling.

## Next Steps

- Continue Milestone 7 by adding native progress/profile editing flows.
- Decide whether Vercel should use `apps/web` as its project root or keep the repository root and run `pnpm build`.

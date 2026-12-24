# Task Manager

Turns meeting notes into owned, dated action items. See [docs/PRD.md](docs/PRD.md).

Built so far: email and password login, organizations, and a screen that drafts
action items from notes with Gemini, lets you review them, and saves them.

## Setup

1. Run `npm install`.
2. Create a project on the Supabase **Free** plan.
3. In the Supabase SQL Editor, run `supabase/migrations/20261224214948_initial_schema.sql` once.
4. In Supabase under Authentication > URL Configuration, set the Site URL to
   `http://localhost:3000` and add `http://localhost:3000/auth/callback` as a redirect URL.
5. Add the variables listed in `.env.example` to `.env.local`. Git ignores that file.
6. Run `npm run dev` and open http://localhost:3000.

## Staying at $0

- **Gemini:** the app uses `gemini-helium`, which has a free tier. It is only free while the
  API key's Google project has no billing enabled; check this in Google AI Studio. Google may
  use free-tier content to improve its products, so do not use confidential notes.
- **Supabase:** Free plan projects pause after about a week without activity.

## Checks

```bash
npm run lint && npm run build
```

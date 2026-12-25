# Task Manager

Turns meeting notes into owned, dated action items. See [docs/PRD.md](docs/PRD.md).

The look follows [the UI design](docs/design/README.md). Built so far:

- Landing page, sign-in, account creation and setup.
- **Tasks:** everyone's tasks, sortable by any column. **My work:** your own, by due date.
- **Meetings:** open tasks carry into the next meeting with the same title, late ones in red.
- **Notes and review:** Gemini drafts tasks from notes, and asks when an owner or date is missing.
- **Summary:** an email people check before it is sent.
- **Board** with drag and drop, an **Activity** log, and a **Team** page.
- Reminder emails the day before a task is due.

## Setup

1. Run `npm install`.
2. Create a project on the Supabase **Free** plan.
3. In the Supabase SQL Editor, run each file in `supabase/migrations/` once, in name order.
4. In Supabase under Authentication > URL Configuration, set the Site URL to
   `http://localhost:3000` and add `http://localhost:3000/auth/callback` as a redirect URL.
5. Add the variables listed in `.env.example` to `.env.local`. Git ignores that file.
6. Run `npm run dev` and open http://localhost:3000.

## Reminder emails

A Supabase Cron job checks every 5 minutes and emails the owner of each unfinished task from
9:00 the day before it is due, in the organization's time zone (set on the Team page). It runs
in the database, so the app does not need to be open. It sends nothing until you add a key:

1. Create an API key at [resend.com](https://resend.com).
2. In Supabase under Integrations > Vault, add a secret named `resend_api_key` with that key.
   Do not put it in `.env.local` or in git.
3. Optional secrets: `app_url` adds a link to the email. `reminder_from` sets the sender, such as
   `Task Manager <reminders@your-domain.com>`.

Without your own domain verified in Resend, emails only reach the address of the Resend account.
To see what happened, open the `task_reminders` table in Supabase. A failed send is retried up to
4 times, at least 30 minutes apart.

## Summary emails

Meeting summaries are sent by the app, not the database, so they need the key separately. Add
`RESEND_API_KEY` to `.env.local`, and optionally `RESEND_FROM` for the sender, then restart the
app. Until then the Send button stays off. The same limit on addresses applies as above.

## Staying at $0

- **Gemini:** the app uses `gemini-helium`, which has a free tier. It is only free while the
  API key's Google project has no billing enabled; check this in Google AI Studio. Google may
  use free-tier content to improve its products, so do not use confidential notes.
- **Supabase:** Free plan projects pause after about a week without activity.

## Checks

```bash
npm run lint && npm run build
```

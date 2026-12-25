# Task Manager PRD and MVP

As of 2026-12-24 · Owner: Bhushan

A web app that turns meeting notes into owned, dated action items and carries unfinished items into the next meeting.

## Summary

Task Manager turns meeting notes into action items with a named owner and a due date. Unfinished items carry into the next meeting, highlighted in red when overdue.

- **Problem:** Notes are written once and never revisited, so owners and deadlines get lost.
- **Promise:** No action item falls through between meetings.
- **Audience:** Investors and potential customers across organizations.
- **Cost to build and run for the demo:** $0, using free tiers.

## Users and roles

- **Meeting organizer:** Creates meetings, adds notes, reviews extracted items.
- **Task owner:** Has an email address, sees every task in the organization, updates status, and gets a reminder before a task is due.
- **Team lead:** Sees the board across meetings and all overdue items.
- **Organization owner:** Adds people to the organization by email and removes them.

## Demo MVP scope

**In scope**

- Create a meeting with title, date, and attendees.
- Paste notes or upload a .txt, .docx, or transcript file (Zoom or Teams export).
- AI extracts action items with owner, due date, and priority. A missing owner or date becomes a question; a missing priority starts at medium.
- Review screen to edit, add, or delete items before saving.
- Task board with To Do, In Progress, and Done columns.
- Carry-over: unfinished items from earlier meetings appear on the next meeting, overdue ones in red.
- Email summary to the organizer and attendees, with a confirm-before-send step.
- Organizations with multiple users: the organization owner adds people by email, and they join when they sign in with that address.
- Task list shown after sign-in: every task in the organization, sortable by status, priority, due date, owner, meeting, or title.
- An email address for every task owner, required before a task can be saved.
- Reminder email to the task owner about 24 hours before the due date.
- Logo number 6, the meeting tick, on the sign-in page, app header, and browser tab.

**Out of scope for the demo**

- Live Zoom or Teams bot that joins a meeting (roadmap, shown as a mockup).

## Functional requirements

1. Users can create meetings with a date and attendee list.
2. Users can add notes as text or file upload.
3. The system drafts action items with owner, due date, and priority.
4. Items with no clear owner or date ask for it, and saving waits for the answer.
5. Users can edit, reassign, reschedule, or delete items before saving.
6. The board supports drag-and-drop status changes.
7. Unfinished items carry to the next meeting with the same title and are highlighted when overdue.
8. Every saved task has a due date.
9. Summary emails go out only after the user confirms. Reminder emails are automatic.
10. An activity log records who changed what and when.
11. An organization can have multiple users. Each user sees only their own organization's data.
12. After signing in, every user sees all tasks in their organization.
13. Users can sort tasks by status, priority, due date, owner, meeting, or title.
14. Every task owner has an email address. A task cannot be saved without one.
15. The task owner gets one reminder email per task about 24 hours before the due date, unless the task is done. Due dates have no time of day, so the reminder goes out from 9:00 the day before, in the organization's time zone. A new due date or a new owner gets a new reminder.
16. The app uses logo number 6, the meeting tick.

## Free stack and costs

| Layer | Tool | Free limit that matters for the demo |
| --- | --- | --- |
| Frontend and backend | Next.js on Vercel Hobby | Free; non-commercial use only, so plan for the paid tier before charging customers |
| Database, login, storage | Supabase free tier | Projects pause after about a week of inactivity; open the dashboard before the demo |
| AI extraction | Google Gemini API (your key) | Free tier, usage limits shown in AI Studio |
| Email | Resend test sender | Sends only to the account owner's email, which is bhushanwalde@gmail.com. Reminders to other task owners need a verified domain |
| Code | GitHub private repo | Free |
| Reminder schedule | Supabase Cron | Included; checks for due reminders every 5 minutes |

**Total cash cost for the demo: $0.** A domain for emailing other task owners would be extra.

## Build plan (24 hours)

| Hours | Work | Done when |
| --- | --- | --- |
| 0–3 | Repo, login, database schema, sample data | Login works; tables exist |
| 3–8 | Meeting form, notes input, AI extraction, review screen | Notes turn into a reviewed list |
| 8–13 | Task board with drag-and-drop | Status changes save |
| 13–17 | Carry-over with overdue highlighting; email summary with confirm step | Next meeting shows open items; test email arrives |
| 17–21 | Polish UI, seed the demo meeting history | Demo flow runs end to end |
| 21–24 | Test the flow twice; record a backup video | Backup video saved |
| Added 24 Dec | Organization members, sortable task list, task owner emails, 24-hour reminders, logo | Two users see the same sorted list; a test reminder arrives |

## Demo script (about 3 minutes)

1. Paste a sample meeting transcript.
2. Show extracted action items, including one marked "needs input".
3. Edit that item and set a due date.
4. Move tasks across the board.
5. Open the next meeting and show the overdue carry-over in red.
6. Send the summary email and show the confirmation step.
7. Close on the roadmap: the live Zoom and Teams bot, shown as a labeled mockup.

## Risks and mitigations

- **AI extraction misses owners or dates.** Mitigation: the review step and "needs input" flags.
- **Free-tier limits or Supabase pausing during the demo.** Mitigation: open the dashboard the day before; keep a backup video.
- **Email does not arrive.** Mitigation: send to bhushanwalde@gmail.com only, and test the day before.
- **Reminders do not reach other task owners.** Mitigation: verify a sending domain in Resend before inviting the team.
- **Scope creep toward the live bot.** Mitigation: keep it as a roadmap mockup.
- **Meeting content privacy.** Mitigation: state a data policy before any real customer uses the app.

## Roadmap after the demo

- **Phase 2:** Calendar import, recurring meetings, and Zoom or Teams transcript import.
- **Phase 3:** Live meeting bot for Zoom and Teams, with voice-to-text.
- **Phase 4:** Multi-organization SaaS, billing, SSO, analytics, and integrations with Jira and ServiceNow.

## Open questions

- [x] Which logo should the app use? Decided 2026-12-24: number 6, the meeting tick.
- [ ] Which organization's name should appear on the demo?
- [ ] Which AI model do you want for extraction: Gemini Flash (free tier) or a paid model for higher accuracy?
- [ ] Should the demo use a sample transcript or real notes from your IT operations meetings?
- [ ] Which domain should reminder emails come from? The Resend test sender reaches only the account owner.

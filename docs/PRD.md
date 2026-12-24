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
- **Task owner:** Sees assigned tasks, updates status.
- **Team lead:** Sees the board across meetings and all overdue items.
- **Admin (after demo):** Manages members and integrations.

## Demo MVP scope

**In scope**

- Create a meeting with title, date, and attendees.
- Paste notes or upload a .txt, .docx, or transcript file (Zoom or Teams export).
- AI extracts action items with owner, due date, and priority. Missing fields are marked "needs input".
- Review screen to edit, add, or delete items before saving.
- Task board with To Do, In Progress, and Done columns.
- Carry-over: unfinished items from earlier meetings appear on the next meeting, overdue ones in red.
- Email summary to the organizer and attendees, with a confirm-before-send step.

**Out of scope for the demo**

- Live Zoom or Teams bot that joins a meeting (roadmap, shown as a mockup).

## Functional requirements

1. Users can create meetings with a date and attendee list.
2. Users can add notes as text or file upload.
3. The system drafts action items with owner, due date, and priority.
4. Items with no clear owner or date are flagged "needs input".
5. Users can edit, reassign, reschedule, or delete items before saving.
6. The board supports drag-and-drop status changes.
7. Unfinished items carry to the next meeting and are highlighted when overdue.
8. Every saved task has a due date.
9. Summary emails go out only after the user confirms.
10. An activity log records who changed what and when.

## Free stack and costs

| Layer | Tool | Free limit that matters for the demo |
| --- | --- | --- |
| Frontend and backend | Next.js on Vercel Hobby | Free; non-commercial use only, so plan for the paid tier before charging customers |
| Database, login, storage | Supabase free tier | Projects pause after about a week of inactivity; open the dashboard before the demo |
| AI extraction | Google Gemini API (your key) | Free tier, usage limits shown in AI Studio |
| Email | Resend test sender | Sends only to the account owner's email, which is bhushanwalde@gmail.com |
| Code | GitHub private repo | Free |

**Total cash cost for the demo: $0.**

## Build plan (24 hours)

| Hours | Work | Done when |
| --- | --- | --- |
| 0–3 | Repo, login, database schema, sample data | Login works; tables exist |
| 3–8 | Meeting form, notes input, AI extraction, review screen | Notes turn into a reviewed list |
| 8–13 | Task board with drag-and-drop | Status changes save |
| 13–17 | Carry-over with overdue highlighting; email summary with confirm step | Next meeting shows open items; test email arrives |
| 17–21 | Polish UI, seed the demo meeting history | Demo flow runs end to end |
| 21–24 | Test the flow twice; record a backup video | Backup video saved |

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
- **Scope creep toward the live bot.** Mitigation: keep it as a roadmap mockup.
- **Meeting content privacy.** Mitigation: state a data policy before any real customer uses the app.

## Roadmap after the demo

- **Phase 2:** Calendar import, recurring meetings, reminders, and Zoom or Teams transcript import.
- **Phase 3:** Live meeting bot for Zoom and Teams, with voice-to-text.
- **Phase 4:** Multi-organization SaaS, billing, SSO, analytics, and integrations with Jira and ServiceNow.

## Open questions

- [ ] Which organization's name and logo should appear on the demo?
- [ ] Which AI model do you want for extraction: Gemini Flash (free tier) or a paid model for higher accuracy?
- [ ] Should the demo use a sample transcript or real notes from your IT operations meetings?
- [ ] Is the Resend test sender enough, or do you want a custom domain later?

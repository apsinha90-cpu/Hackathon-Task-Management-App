# Task Manager UI design

Status: built into the app on 2026-12-25. Made 2026-12-24. The app's copy of the styles is in `src/app/styles`.

Open [the landing page](screens/8-landing.html) in a browser and choose Create account to follow the whole path: account, setup, first meeting, review. The font loads from Google Fonts, so the first view needs internet access.

The editable canvas is at https://claude.ai/artifact/PNbXxwt1E6vNA43cKEfT89 (private to its owner). This folder is a copy and does not update when the canvas changes.

## Screens

| Screen | What it is for | Image |
| --- | --- | --- |
| [Meeting thread](screens/1-meeting-thread.html) | Items carried into this meeting, late ones in red | [PNG](images/1-meeting-thread.png) |
| [Review](screens/2-review.html) | Check drafted items against the notes and fill in what is missing | [PNG](images/2-review.png) |
| [Summary email](screens/3-summary-email.html) | Check the email and confirm before it is sent | [PNG](images/3-summary-email.png) |
| [Board](screens/4-board.html) | Every item across meetings: To do, In progress, Done | [PNG](images/4-board.png) |
| [My work](screens/5-my-work.html) | One person's items, and the meeting each comes up in next | [PNG](images/5-my-work.png) |
| [States](screens/6-states.html) | Loading, empty and error | [PNG](images/6-states.png) |
| [Phone](screens/7-phone.html) | The meeting thread at 390px (narrow the window to see it) | [PNG](images/7-phone.png) |

### Landing, sign-in and setup

| Screen | What it is for | Image |
| --- | --- | --- |
| [Landing page](screens/8-landing.html) | Explains the product to a first-time visitor | [PNG](images/8-landing.png), [phone](images/8-landing-phone.png) |
| [Sign in](screens/9-sign-in.html) | Returning users | [PNG](images/9-sign-in.png), [phone](images/9-sign-in-phone.png) |
| [Create account](screens/10-create-account.html) | New users | [PNG](images/10-create-account.png) |
| [Check your email](screens/11-check-email.html) | New accounts must be confirmed by email | [PNG](images/11-check-email.png) |
| [Sign-in messages](screens/12-sign-in-messages.html) | Wrong password, invalid fields, unconfirmed email, broken link | [PNG](images/12-sign-in-messages.png) |
| [Setup: organization](screens/13-setup-organization.html) | Step 1 after the first sign-in | [PNG](images/13-setup-organization.png) |
| [Setup: first meeting](screens/14-setup-meeting.html) | Step 2: title, date, people and notes | [PNG](images/14-setup-meeting.png) |

## Logo

Chosen 2026-12-24: [number 6, the meeting tick](logo/6-meeting.svg). The other ideas are kept for reference.

## Rules

- **Always show where you are.** The menu, the location trail and the meeting name stay on every step of a meeting.
- **Red means late.** Highlights use ink instead. The exceptions are form errors and the keyboard focus ring. On the dark sign-in panel, late is a lighter coral so it stays readable.
- **Late is never shown by colour alone.** It also has a thicker line and words such as "14 days late".
- **One filled button at most on a screen.** Everything else is outlined.
- **Ask, don't guess.** A missing owner or date becomes a question, and saving waits for the answer.
- **One typeface:** Schibsted Grotesk at 400, 500 and 600. Labels use sentence case.

## Main colours

| Use | Token | Value |
| --- | --- | --- |
| Page | `--color-paper` | `oklch(97% 0.006 55)` |
| Raised surface | `--color-cotton` | `oklch(98.8% 0.0045 80)` |
| Text and lines | `--color-ink` | `oklch(21% 0.012 38)` |
| Quiet text | `--color-muted` | `oklch(47% 0.013 45)` |
| Top bar, main button | `--color-board` | `oklch(22% 0.011 40)` |
| Late | `--color-error` | `oklch(52% 0.19 27)` |

All values are in [tokens.css](screens/tokens.css); the components are in [app.css](screens/app.css), [entry.css](screens/entry.css) (sign-in and setup) and [landing.css](screens/landing.css).

## Where the app differs

- People and tasks in these files are made up, and their buttons are drawn only.
- **Added to the menu:** Tasks, the sortable list everyone sees after signing in. Team and settings is in the account menu.
- **Search** finds tasks by title, owner or meeting. It does not jump to other pages.
- **Repeat meetings** are linked by having the same title.
- **Emails are required for task owners**, for reminders. The drawn setup screen calls them optional.
- **The landing page** says reminders are automatic, and explains where notes go instead of linking to a data policy, which does not exist yet.
- Activity and Team were not drawn. They use the same styles. There is no password reset yet.

`canvas/` holds the source of each canvas artboard, for restoring or editing the canvas. The look is based on the Coral theme from [Hallmark](https://github.com/Nutlope/hallmark) (MIT).

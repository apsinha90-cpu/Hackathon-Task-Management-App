import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { stopsFor, Track, TrackKey } from "@/components/track";
import { Who } from "@/components/ui";
import { lateText, relativeDay, shortDate } from "@/lib/dates";

export const metadata: Metadata = { title: { absolute: "Task Manager: no action item falls through" } };

// The sample uses fixed dates, so the story reads the same on any day.
const TODAY = "2026-12-24";
const SERIES = ["2026-12-03", "2026-12-10", "2026-12-17", TODAY, "2026-12-31"].map((date) => ({
  id: date,
  meeting_date: date,
}));
const STOPS = stopsFor(SERIES, 3);
const SAMPLE = [
  { title: "Confirm launch date with legal", owner: "Elena Novak", raised: "2026-12-03", due: "2026-12-10", carried: 3 },
  { title: "Fix checkout error on mobile", owner: "Marcus Lee", raised: "2026-12-10", due: "2026-12-18", carried: 2 },
  { title: "Send press list to the agency", owner: "Priya Rao", raised: "2026-12-17", due: "2026-12-28", carried: 1 },
];

export default function LandingPage() {
  return (
    <div className="site" id="top">
      <header className="container mast">
        <Link className="brand" href="/"><Logo /> Task Manager</Link>
        <Link className="text" href="/login">Sign in</Link>
      </header>
      <main>
        <section className="container hero">
          <div className="say">
            <h1>No action item falls through between meetings</h1>
            <div>
              <p className="lead">Paste your notes. Every task gets an owner and a date.</p>
              <div className="go">
                <Link className="btn" href="/signup">Create account</Link>
                <a className="text" href="#life">Follow one task</a>
              </div>
            </div>
          </div>
          <figure className="sheet" style={{ margin: 0 }}
            aria-label="A sample meeting: open tasks drawn from the meeting that raised them to today">
            <TrackKey stops={STOPS} now={TODAY} today={TODAY} label="Task and owner" links={false} />
            {SAMPLE.map((task) => {
              const late = lateText(task.due, TODAY);
              return (
                <div className="row" key={task.title}>
                  <div className="name"><strong>{task.title}</strong><Who name={task.owner} /></div>
                  <Track stops={STOPS} raisedId={task.raised} raisedDate={task.raised} due={task.due}
                    asOf={TODAY} carried={task.carried} />
                  <div className="due">
                    {late ? <span className="late">{late}</span> : <span>Due {shortDate(task.due)}</span>}
                    <span className="muted">
                      {late ? `Due ${shortDate(task.due)}` : relativeDay(task.due, TODAY)}
                    </span>
                  </div>
                </div>
              );
            })}
          </figure>
        </section>

        <section className="from">
          <div className="container">
            <h2>It reads the notes you already take</h2>
            <div className="swap">
              <blockquote className="said">
                <p><b>Marcus:</b> <mark>I’ll book the demo room by Wednesday.</mark></p>
                <p><b>Sam:</b> <mark>We still need a rollback plan before launch.</mark></p>
                <p><b>Priya:</b> <mark>I’ll send the launch email round on Monday.</mark></p>
              </blockquote>
              <ul className="made">
                <li><h3>Book the demo room</h3><span>Marcus Lee</span><span>Wed 30 Dec</span></li>
                <li>
                  <h3>Draft a rollback plan</h3>
                  <span className="hole">Who owns it?</span><span className="hole">By when?</span>
                </li>
                <li><h3>Send the launch email</h3><span>Priya Rao</span><span>Mon 28 Dec</span></li>
              </ul>
            </div>
          </div>
        </section>

        <section className="container life" id="life">
          <h2>One late task, followed across four meetings</h2>
          <ol className="run">
            <li><time dateTime="2026-12-03">3 December</time><p>Elena will confirm the launch date by the 10th.</p></li>
            <li><time dateTime="2026-12-10">10 December</time><p>It isn’t done, so the line turns red.</p></li>
            <li><time dateTime="2026-12-17">17 December</time><p>It opens the next meeting by itself.</p></li>
            <li>
              <time dateTime="2026-12-24">24 December</time>
              <p><span className="late">14 days late.</span> It stays until someone closes it.</p>
            </li>
          </ol>
        </section>

        <section className="container who3">
          <h2>What each person sees</h2>
          <dl className="roles">
            <div><dt>You run the meeting</dt><dd>What’s still open, then today’s notes.</dd></div>
            <div><dt>The task is yours</dt><dd>Your list, and when each task comes up next.</dd></div>
            <div><dt>You lead the team</dt><dd>One board, with late work in red.</dd></div>
          </dl>
        </section>

        <section className="ask">
          <div className="container">
            <h2>Before you paste your notes</h2>
            <div className="qa">
              <div>
                <h3>What can I add?</h3>
                <p>
                  Pasted text, or a .txt, .docx, .vtt or .srt file, including transcripts exported
                  from Zoom or Teams.
                </p>
              </div>
              <div><h3>Does it join my calls?</h3><p>Not yet. A Zoom and Teams bot is planned.</p></div>
              <div>
                <h3>Does it email people by itself?</h3>
                <p>
                  Only one reminder, to a task’s owner, the day before it’s due. Meeting summaries
                  wait until you press send.
                </p>
              </div>
              <div>
                <h3>Where do my notes go?</h3>
                <p>
                  To your organization’s private space, and to Google’s Gemini AI, which finds the
                  tasks. On Gemini’s free tier Google may use them to improve its products, so leave
                  out anything confidential.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
      <footer className="end">
        <div className="container">
          <div className="last">
            <h2>Start with last week’s notes</h2>
            <Link className="btn" href="/signup">Create account</Link>
          </div>
          <p className="mark" aria-hidden="true">Task Manager</p>
          <nav className="foot" aria-label="Footer">
            <a className="text" href="#life">Follow one task</a>
            <Link className="text" href="/login">Sign in</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

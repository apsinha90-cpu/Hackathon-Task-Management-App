"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { draftActionItems, saveMeeting } from "@/app/(app)/meetings/actions";
import { MAX_NOTES_LENGTH } from "@/lib/action-items";
import { NOTES_FILE_TYPES, readNotesFile } from "@/lib/read-notes-file";
import { problemWith, ReviewItems, type ReviewItem } from "./review-items";
import { Bones, Icon } from "./ui";

/** New people have an id that starts with "new-"; saved ones have their database id. */
export type Attendee = { id: string; name: string; email: string };
const isNew = (attendee: Attendee) => attendee.id.startsWith("new-");

type Props = {
  members: { name: string; email: string }[];
  initial: { title: string; date: string; attendees: Attendee[] };
  /** Set when adding notes to a meeting that already exists. */
  meetingId?: string;
  nextMeeting?: string;
  /** The organization's first meeting. */
  first?: boolean;
};

/** Matches a name from the notes to one attendee: full name first, then a unique first name. */
function findAttendee(attendees: Attendee[], name: string | null) {
  const wanted = name?.trim().toLowerCase();
  if (!wanted) return undefined;
  const exact = attendees.find((a) => a.name.trim().toLowerCase() === wanted);
  if (exact) return exact;
  const byFirstName = attendees.filter((a) => a.name.trim().toLowerCase().split(/\s+/)[0] === wanted);
  return byFirstName.length === 1 ? byFirstName[0] : undefined;
}

export function MeetingForm({ members, initial, meetingId, nextMeeting, first }: Props) {
  const nextId = useRef(1);
  const newId = () => `new-${nextId.current++}`;

  const [title, setTitle] = useState(initial.title);
  const [meetingDate, setMeetingDate] = useState(initial.date);
  const [attendees, setAttendees] = useState<Attendee[]>(
    initial.attendees.length ? initial.attendees : [{ id: "new-first", name: "", email: "" }],
  );
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The AI could not read the notes; the user can retry or go on by hand. */
  const [failure, setFailure] = useState<string | null>(null);
  const [extracting, startExtract] = useTransition();
  const [saving, startSave] = useTransition();

  const named = attendees.filter((a) => a.name.trim());
  const otherMembers = members.filter(
    (m) => !attendees.some((a) => a.email.trim().toLowerCase() === m.email.toLowerCase()),
  );
  const filled = (list: Attendee[]) => list.filter((a) => a.name.trim() || a.email.trim());

  function updateAttendee(id: string, change: Partial<Attendee>) {
    setAttendees((list) => list.map((a) => (a.id === id ? { ...a, ...change } : a)));
  }

  /** Adds someone the notes mention and gives them every item that named them. */
  function addMentionedOwner(name: string) {
    const member = members.find((m) => m.name.toLowerCase() === name.toLowerCase());
    const attendee = { id: newId(), name, email: member?.email ?? "" };
    setAttendees((list) => [...filled(list), attendee]);
    setItems(
      (list) =>
        list?.map((i) =>
          !i.ownerId && i.mentionedOwner === name ? { ...i, ownerId: attendee.id } : i,
        ) ?? null,
    );
  }

  async function loadFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await readNotesFile(file);
      if (!text) setError("No text was found in that file.");
      else if (text.length > MAX_NOTES_LENGTH) {
        setError("That file has more than 100,000 characters of text. Shorten it and try again.");
      } else setNotes(text);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That file could not be read.");
    } finally {
      input.value = ""; // Lets the same file be chosen again.
    }
  }

  /** The first thing missing from the meeting itself, if any. */
  function missing() {
    if (!title.trim()) return "Give the meeting a title.";
    if (!meetingDate) return "Set the meeting date, so due dates can be worked out.";
    if (!named.length) return "Add at least one person who was there.";
    return null;
  }

  function extract() {
    const problem = missing() ?? (notes.trim() ? null : "Add the notes first.");
    setFailure(null);
    setError(problem);
    if (problem) return;
    if (items?.length && !window.confirm("Replace the current items with a new draft?")) return;
    startExtract(async () => {
      try {
        const result = await draftActionItems({
          meetingDate,
          attendees: named.map((a) => a.name.trim()),
          notes,
        });
        if ("error" in result) return setFailure(result.error);
        setItems(
          result.items.map((item) => {
            const ownerId = findAttendee(named, item.owner)?.id ?? "";
            return {
              id: newId(),
              title: item.title,
              ownerId,
              mentionedOwner: item.owner,
              dueDate: item.dueDate ?? "",
              priority: item.priority ?? "medium",
              quote: item.quote,
              ask: { owner: !ownerId, due: !item.dueDate },
            };
          }),
        );
        setReviewing(true);
      } catch {
        setFailure("The server can’t be reached.");
      }
    });
  }

  function addByHand() {
    const problem = missing();
    setError(problem);
    if (problem) return;
    setFailure(null);
    setItems((list) => list ?? []);
    setReviewing(true);
  }

  function save(list: ReviewItem[]) {
    const problem = missing();
    setError(problem);
    if (problem) return;
    startSave(async () => {
      try {
        const result = await saveMeeting({
          meetingId,
          title,
          meetingDate,
          notes: notes.trim(),
          attendees: named.map((a) => ({
            id: isNew(a) ? undefined : a.id,
            name: a.name,
            email: a.email.trim(),
          })),
          items: list.map((item) => ({
            title: item.title,
            ownerIndex: named.findIndex((a) => a.id === item.ownerId),
            dueDate: item.dueDate,
            priority: item.priority,
            quote: item.quote,
          })),
        });
        // A successful save redirects, so there is only a result on failure.
        if (result?.error) setError(result.error);
      } catch (cause) {
        unstable_rethrow(cause); // Lets the redirect after a successful save through.
        setError("The server can’t be reached. Your work is still here, so try again.");
      }
    });
  }

  if (extracting) {
    return (
      <div className="setup tight">
        <section className="state" aria-busy="true">
          <h2 role="status">Reading your notes</h2>
          <p>This can take up to a minute. Keep this page open.</p>
          <Bones />
        </section>
      </div>
    );
  }

  if (reviewing && items) {
    const waiting = items.filter((i) => problemWith(i, named)).length;
    const lead =
      items.length === 0 ? "No items yet. Add one, or save the notes without any."
      : waiting === 0 ? `${items.length === 1 ? "1 item is" : `${items.length} items are`} ready to save.`
      : `${items.length === 1 ? "1 item" : `${items.length} items`} found. ${waiting === 1 ? "One needs" : `${waiting} need`} an answer before you can save.`;
    return (
      <>
        {meetingId ? <p className="visually-hidden" role="status">{lead}</p> : (
          <header className="head"><div><h1>{title}</h1><p role="status">{lead}</p></div></header>
        )}
        <ReviewItems items={items} attendees={named} notes={notes} meetingDate={meetingDate}
          nextMeeting={nextMeeting} saving={saving} error={error} newId={newId} onChange={setItems}
          onAddOwner={addMentionedOwner} onSave={() => save(items)}
          onOwnerEmail={(id, email) => updateAttendee(id, { email })}
          onEditNotes={() => { setError(null); setReviewing(false); }} />
      </>
    );
  }

  return (
    <div className={`setup ${meetingId ? "tight" : ""}`}>
      <div className="form">
        {!meetingId && (
          <>
            <h1>{first ? "Add your first meeting" : "New meeting"}</h1>
            <p>
              {first ? "Pick one that already happened, so you can use its notes."
                : "Use the same title as last time to carry its open tasks in."}
            </p>
          </>
        )}
        <form aria-label="Meeting details" noValidate onSubmit={(e) => { e.preventDefault(); extract(); }}>
          {!meetingId && (
            <div className="two">
              <label className="field"><span>Meeting title</span>
                <input className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <label className="field"><span>Date</span>
                <input className="input" type="date" value={meetingDate} onChange={(e) => setMeetingDate(e.target.value)} />
              </label>
            </div>
          )}
          <fieldset>
            <legend>Who was there?</legend>
            <div className="people">
              {attendees.map((a, i) => (
                <div className="person" key={a.id}>
                  <input className="input" aria-label={`Name of person ${i + 1}`} placeholder="Name"
                    value={a.name} maxLength={120} onChange={(e) => updateAttendee(a.id, { name: e.target.value })} />
                  <input className="input" type="email" aria-label={`Email of person ${i + 1}`}
                    placeholder="name@example.com" value={a.email} maxLength={254}
                    onChange={(e) => updateAttendee(a.id, { email: e.target.value })} />
                  {isNew(a) && (
                    <button type="button" className="iconbtn" aria-label={`Remove ${a.name || `person ${i + 1}`}`}
                      onClick={() => setAttendees((list) => list.filter((x) => x.id !== a.id))}>
                      <Icon name="close" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <p className="help">Anyone who owns a task needs an email address, for its reminder.</p>
            <div className="acts">
              <button type="button" className="btn quiet"
                onClick={() => setAttendees((list) => [...list, { id: newId(), name: "", email: "" }])}>
                <Icon name="plus" />Add a person
              </button>
              {otherMembers.map((m) => (
                <button type="button" className="chip" key={m.email} title={m.email}
                  onClick={() => setAttendees((list) => [...filled(list), { id: newId(), ...m }])}>
                  <Icon name="plus" />{m.name}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="field"><span>Notes or transcript</span>
            <textarea className="input" rows={8} value={notes} maxLength={MAX_NOTES_LENGTH}
              onChange={(e) => setNotes(e.target.value)} />
          </label>
          {error && <p role="alert" className="note">{error}</p>}
          {failure && (
            <div role="alert" className="note stack">
              <h2>The notes couldn’t be read</h2>
              <p>{failure} Your notes are still here, so try again or add the items yourself.</p>
              <div className="acts">
                <button className="btn">Try again</button>
                <button type="button" className="btn" onClick={addByHand}>Add items by hand</button>
              </div>
            </div>
          )}
          <div className="acts">
            <button className="btn primary" disabled={saving}>Find the tasks</button>
            <span className="btn upload">Upload a file
              <input type="file" accept={NOTES_FILE_TYPES} aria-label="Upload a file with notes"
                onChange={(e) => loadFile(e.target)} />
            </span>
            {items && (
              <button type="button" className="btn quiet" onClick={() => setReviewing(true)}>Back to review</button>
            )}
          </div>
        </form>
        {!meetingId && !notes.trim() && (
          <p className="other">
            No notes yet?{" "}
            <button type="button" className="link" disabled={saving} onClick={() => save([])}>
              Save the meeting without them
            </button>
            {first && <> or <Link href="/tasks">do this later</Link></>}
          </p>
        )}
      </div>
      <aside>
        <ul className="facts3">
          <li>Next, you check every task before it’s saved.</li>
          <li>
            Notes go to Google’s Gemini AI to find the tasks. On its free tier Google may use them to
            improve its products, so leave out anything confidential.
          </li>
          <li>Files can be .txt, .docx, .vtt or .srt.</li>
        </ul>
      </aside>
    </div>
  );
}

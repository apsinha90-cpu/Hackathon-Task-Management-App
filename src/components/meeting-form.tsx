"use client";

import { unstable_rethrow } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { draftActionItems, saveMeeting } from "@/app/(app)/meetings/actions";
import { MAX_NOTES_LENGTH, type Priority } from "@/lib/action-items";
import { NOTES_FILE_TYPES, readNotesFile } from "@/lib/read-notes-file";
import { ReviewItems, type ReviewItem } from "./review-items";

export type Attendee = { id: string; name: string; email: string };

/** Matches a name from the notes to one attendee: full name first, then a unique first name. */
function findAttendee(attendees: Attendee[], name: string | null) {
  const wanted = name?.trim().toLowerCase();
  if (!wanted) return undefined;
  const exact = attendees.find((a) => a.name.trim().toLowerCase() === wanted);
  if (exact) return exact;
  const byFirstName = attendees.filter((a) => a.name.trim().toLowerCase().split(/\s+/)[0] === wanted);
  return byFirstName.length === 1 ? byFirstName[0] : undefined;
}

export function MeetingForm() {
  const nextId = useRef(1);
  const newId = () => `new-${nextId.current++}`;

  const [title, setTitle] = useState("");
  const [meetingDate, setMeetingDate] = useState("");
  const [attendees, setAttendees] = useState<Attendee[]>([{ id: "first", name: "", email: "" }]);
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [extracting, startExtract] = useTransition();
  const [saving, startSave] = useTransition();
  const busy = extracting || saving;

  const namedAttendees = attendees.filter((a) => a.name.trim());

  function updateAttendee(id: string, change: Partial<Attendee>) {
    setAttendees((list) => list.map((a) => (a.id === id ? { ...a, ...change } : a)));
  }

  function removeAttendee(id: string) {
    setAttendees((list) => list.filter((a) => a.id !== id));
    setItems((list) => list?.map((i) => (i.ownerId === id ? { ...i, ownerId: "" } : i)) ?? null);
  }

  /** Adds someone the notes mention and gives them every item that named them. */
  function addMentionedOwner(name: string) {
    const attendee = { id: newId(), name, email: "" };
    setAttendees((list) => [...list.filter((a) => a.name.trim() || a.email.trim()), attendee]);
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

  function extract() {
    if (!meetingDate) return setError("Set the meeting date first, so due dates can be worked out.");
    if (!notes.trim()) return setError("Add some meeting notes first.");
    if (items?.length && !window.confirm("Replace the current action items with a new draft?")) return;
    setError(null);
    startExtract(async () => {
      try {
        const result = await draftActionItems({
          meetingDate,
          attendees: namedAttendees.map((a) => a.name.trim()),
          notes,
        });
        if ("error" in result) return setError(result.error);
        setItems(
          result.items.map((item) => ({
            id: newId(),
            title: item.title,
            ownerId: findAttendee(namedAttendees, item.owner)?.id ?? "",
            mentionedOwner: item.owner,
            dueDate: item.dueDate ?? "",
            priority: item.priority ?? "",
          })),
        );
      } catch {
        setError("Could not reach the server. Your notes are still here, so try again.");
      }
    });
  }

  function save() {
    if (!items) return;
    setError(null);
    startSave(async () => {
      try {
        const result = await saveMeeting({
          title,
          meetingDate,
          notes,
          attendees: namedAttendees.map(({ name, email }) => ({ name, email: email.trim() })),
          items: items.map((item) => ({
            title: item.title,
            ownerIndex: namedAttendees.findIndex((a) => a.id === item.ownerId),
            dueDate: item.dueDate,
            priority: item.priority as Priority, // Checked again on the server.
          })),
        });
        // A successful save redirects, so there is only a result on failure.
        if (result?.error) setError(result.error);
      } catch (cause) {
        unstable_rethrow(cause); // Lets the redirect after a successful save through.
        setError("Could not reach the server. Your work is still here, so try again.");
      }
    });
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">New meeting</h1>

      <fieldset disabled={busy} className="space-y-6">
        <section className="card space-y-5">
          <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
            <div>
              <label className="label" htmlFor="title">Title</label>
              <input id="title" className="field" value={title} maxLength={200}
                onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="meeting-date">Date</label>
              <input id="meeting-date" type="date" className="field" value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)} />
            </div>
          </div>

          <div>
            <h2 className="label">Attendees</h2>
            <ul className="space-y-2">
              {attendees.map((attendee) => (
                <li key={attendee.id} className="flex gap-2">
                  <input aria-label="Attendee name" placeholder="Name" className="field"
                    value={attendee.name} maxLength={120}
                    onChange={(e) => updateAttendee(attendee.id, { name: e.target.value })} />
                  <input aria-label="Attendee email" placeholder="Email (optional)" type="email"
                    className="field" value={attendee.email} maxLength={254}
                    onChange={(e) => updateAttendee(attendee.id, { email: e.target.value })} />
                  <button type="button" className="btn-link px-2"
                    aria-label={`Remove ${attendee.name || "attendee"}`}
                    onClick={() => removeAttendee(attendee.id)}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="btn-link mt-2"
              onClick={() => setAttendees((list) => [...list, { id: newId(), name: "", email: "" }])}>
              Add attendee
            </button>
          </div>

          <div>
            <label className="label" htmlFor="notes">Notes or transcript</label>
            <textarea id="notes" rows={12} className="field" value={notes}
              maxLength={MAX_NOTES_LENGTH} onChange={(e) => setNotes(e.target.value)} />
            <label className="mt-2 block text-sm text-slate-600">
              Or load a file (.txt, .docx, or a Zoom or Teams .vtt or .srt transcript):{" "}
              <input type="file" accept={NOTES_FILE_TYPES} className="mt-1 block text-sm"
                onChange={(e) => loadFile(e.target)} />
            </label>
          </div>

          <div>
            <button type="button" className="btn btn-primary" onClick={extract}>
              {extracting ? "Extracting…" : "Extract action items"}
            </button>
            <p className="mt-2 text-xs text-slate-600">
              Sends the date, attendee names and notes to Google Gemini. On the free tier, Google may
              use this content to improve its products, so avoid confidential notes.
            </p>
          </div>
        </section>

        {items && (
          <ReviewItems items={items} attendees={namedAttendees} onChange={setItems}
            onAddOwner={addMentionedOwner} newId={newId} />
        )}
      </fieldset>

      {error && <p role="alert" className="error">{error}</p>}

      {items && (
        <button type="button" className="btn btn-primary" onClick={save}
          disabled={busy || items.some((i) => !i.title.trim() || !i.ownerId || !i.dueDate || !i.priority)}>
          {saving ? "Saving…" : "Save meeting and action items"}
        </button>
      )}
    </div>
  );
}

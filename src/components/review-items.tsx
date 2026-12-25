"use client";

import { useState } from "react";
import { PRIORITIES, type Priority } from "@/lib/action-items";
import { addDays, dayDate, plural } from "@/lib/dates";
import type { Attendee } from "./meeting-form";
import { NotesView } from "./notes-view";
import { Icon } from "./ui";

/** Empty strings mark fields that still need an answer. */
export type ReviewItem = {
  id: string;
  title: string;
  ownerId: string;
  mentionedOwner: string | null;
  dueDate: string;
  priority: Priority;
  quote: string | null;
  /** What the notes left out. These stay questions after they are answered. */
  ask: { owner: boolean; due: boolean };
};

const LABELS: Record<Priority, string> = { high: "High", medium: "Medium", low: "Low" };
const HIGH_FIRST = [...PRIORITIES].reverse();

/** What still stops an item from being saved, or null. */
export function problemWith(item: ReviewItem, attendees: Attendee[]) {
  const owner = attendees.find((a) => a.id === item.ownerId);
  if (!item.title.trim()) return "needs a title";
  if (!owner) return "needs an owner";
  if (!owner.email.trim()) return "needs its owner’s email";
  if (!item.dueDate) return "needs a due date";
  return null;
}

const gaps = ({ owner, due }: ReviewItem["ask"]) =>
  [owner && "an owner", due && "a date"].filter(Boolean).join(" or ");

type Props = {
  items: ReviewItem[];
  attendees: Attendee[];
  notes: string;
  meetingDate: string;
  nextMeeting?: string;
  saving: boolean;
  error: string | null;
  newId: () => string;
  onChange: (items: ReviewItem[]) => void;
  onAddOwner: (name: string) => void;
  onOwnerEmail: (attendeeId: string, email: string) => void;
  onEditNotes: () => void;
  onSave: () => void;
};

export function ReviewItems(props: Props) {
  const { items, attendees, notes, saving, error, newId, onChange, onEditNotes, onSave } = props;
  const blocked = items.findIndex((i) => problemWith(i, attendees));
  const why = blocked >= 0 ? `Item ${blocked + 1} ${problemWith(items[blocked], attendees)}` : "";

  return (
    <div className="split review">
      <section className="notes" aria-label="Your notes">
        <div className="bar">
          <h2>Your notes</h2>
          <button type="button" className="btn" onClick={onEditNotes} disabled={saving}>Edit notes</button>
        </div>
        <NotesView notes={notes} quotes={items.map((i) => i.quote)} />
      </section>
      <form aria-label="Items to save" onSubmit={(e) => { e.preventDefault(); if (!why) onSave(); }}>
        <fieldset disabled={saving}>
          {items.map((item, index) => (
            <Draft key={item.id} item={item} number={index + 1} {...props}
              update={(change) => onChange(items.map((i) => (i.id === item.id ? { ...i, ...change } : i)))}
              remove={() => onChange(items.filter((i) => i.id !== item.id))} />
          ))}
          {error && <p role="alert" className="note">{error}</p>}
          <div className="bar foot">
            <button type="button" className="btn quiet"
              onClick={() => onChange([...items, {
                id: newId(), title: "", ownerId: "", mentionedOwner: null, dueDate: "", priority: "medium",
                quote: null, ask: { owner: true, due: true },
              }])}>
              <Icon name="plus" />Add an item
            </button>
            <span className="bar">
              <span id="why" className="muted">{why}</span>
              <button className="btn primary" disabled={!!why || saving} aria-describedby="why">
                {saving ? "Saving…" : items.length ? `Save ${plural(items.length, "item")}` : "Save the notes"}
              </button>
            </span>
          </div>
        </fieldset>
      </form>
    </div>
  );
}

function Draft({ item, number, attendees, meetingDate, nextMeeting, onAddOwner, onOwnerEmail, update, remove }: Props & {
  item: ReviewItem;
  number: number;
  update: (change: Partial<ReviewItem>) => void;
  remove: () => void;
}) {
  const [picking, setPicking] = useState(false);
  // Stays open once shown, so the box does not vanish while someone types in it.
  const [emailFor, setEmailFor] = useState<string | null>(null);
  const { ask } = item;
  const asking = ask.owner || ask.due;
  const owner = attendees.find((a) => a.id === item.ownerId);
  const needsEmail = owner && (!owner.email.trim() || emailFor === owner.id);

  const monday = addDays(meetingDate, 8 - (new Date(meetingDate).getUTCDay() || 7));
  const dates = [
    { date: monday, label: dayDate(monday) },
    ...(nextMeeting && nextMeeting !== monday
      ? [{ date: nextMeeting, label: `Next meeting, ${dayDate(nextMeeting)}` }] : []),
  ];
  const custom = picking || (!!item.dueDate && !dates.some((d) => d.date === item.dueDate));

  return (
    <section className={`draft ${asking ? "ask" : ""}`} aria-label={`Item ${number}`}>
      <span className="n">{number}</span>
      <div className="body">
        <input className="titlebox" aria-label={`Title of item ${number}`} placeholder="What needs doing?"
          value={item.title} maxLength={500} onChange={(e) => update({ title: e.target.value })} />
        {asking && item.quote !== null && <p>The notes don’t name {gaps(ask)}.</p>}

        {ask.owner && (
          <fieldset>
            <legend>Who owns this?</legend>
            <div className="picks">
              {attendees.map((a) => (
                <button key={a.id} type="button" className="chip" aria-pressed={a.id === item.ownerId}
                  onClick={() => update({ ownerId: a.id })}>{a.name}</button>
              ))}
              {!owner && item.mentionedOwner && (
                <button type="button" className="chip" onClick={() => onAddOwner(item.mentionedOwner!)}>
                  <Icon name="plus" />Add {item.mentionedOwner}
                </button>
              )}
            </div>
          </fieldset>
        )}
        {ask.due && (
          <fieldset>
            <legend>When is it due?</legend>
            <div className="picks">
              {dates.map((d) => (
                <button key={d.date} type="button" className="chip" aria-pressed={!custom && item.dueDate === d.date}
                  onClick={() => { setPicking(false); update({ dueDate: d.date }); }}>{d.label}</button>
              ))}
              {custom ? (
                <input className="input" type="date" aria-label="Due date" value={item.dueDate}
                  onChange={(e) => update({ dueDate: e.target.value })} />
              ) : (
                <button type="button" className="chip" aria-pressed="false" onClick={() => setPicking(true)}>Pick a date</button>
              )}
            </div>
          </fieldset>
        )}

        <div className="fields">
          {!ask.owner && (
            <label className="field">Owner
              <select className="input" value={owner ? item.ownerId : ""} onChange={(e) => update({ ownerId: e.target.value })}>
                {!owner && <option value="">Choose an owner</option>}
                {attendees.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
          )}
          {!ask.due && (
            <label className="field">Due
              <input className="input" type="date" value={item.dueDate} onChange={(e) => update({ dueDate: e.target.value })} />
            </label>
          )}
          <label className="field">Priority
            <select className="input" value={item.priority} onChange={(e) => update({ priority: e.target.value as Priority })}>
              {HIGH_FIRST.map((p) => <option key={p} value={p}>{LABELS[p]}</option>)}
            </select>
          </label>
        </div>
        {needsEmail && (
          <label className="field">{owner.name} needs an email address for the reminder
            <input className="input" type="email" value={owner.email} maxLength={254} placeholder="name@example.com"
              onFocus={() => setEmailFor(owner.id)} onBlur={() => setEmailFor(null)}
              onChange={(e) => onOwnerEmail(owner.id, e.target.value)} />
          </label>
        )}
      </div>
      <button type="button" className="iconbtn" aria-label={`Delete item ${number}`} onClick={remove}>
        <Icon name="close" />
      </button>
    </section>
  );
}

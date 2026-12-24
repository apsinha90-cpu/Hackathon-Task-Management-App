"use client";

import { PRIORITIES, type Priority } from "@/lib/action-items";
import type { Attendee } from "./meeting-form";

/** Empty strings mark fields that still need input. */
export type ReviewItem = {
  id: string;
  title: string;
  ownerId: string;
  mentionedOwner: string | null;
  dueDate: string;
  priority: Priority | "";
};

type Props = {
  items: ReviewItem[];
  attendees: Attendee[];
  onChange: (items: ReviewItem[]) => void;
  onAddOwner: (name: string) => void;
  newId: () => string;
};

export function ReviewItems({ items, attendees, onChange, onAddOwner, newId }: Props) {
  // An owner whose name was cleared no longer appears in the list.
  const owned = (item: ReviewItem) => attendees.some((a) => a.id === item.ownerId);
  const incomplete = items.filter(
    (i) => !i.title.trim() || !owned(i) || !i.dueDate || !i.priority,
  ).length;

  const update = (id: string, change: Partial<ReviewItem>) =>
    onChange(items.map((i) => (i.id === id ? { ...i, ...change } : i)));

  return (
    <section className="card space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Review action items</h2>
        <p role="status" className="text-sm text-slate-600">
          {items.length === 0
            ? "No action items were found. Add one, or save the meeting without any."
            : incomplete > 0
              ? `${incomplete} of ${items.length} need input before you can save.`
              : `${items.length} ready to save.`}
        </p>
      </div>

      <ul className="space-y-4">
        {items.map((item, index) => (
          <li key={item.id} className="rounded-md border border-slate-200 p-3">
            <div className="flex gap-2">
              <input aria-label={`Item ${index + 1} description`} value={item.title} maxLength={500}
                className={`field ${item.title.trim() ? "" : "field-missing"}`}
                onChange={(e) => update(item.id, { title: e.target.value })} />
              <button type="button" className="btn-link px-2" aria-label={`Delete item ${index + 1}`}
                onClick={() => onChange(items.filter((i) => i.id !== item.id))}>
                Delete
              </button>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Field label="Owner" missing={!owned(item)}>
                <select value={owned(item) ? item.ownerId : ""}
                  className={`field ${owned(item) ? "" : "field-missing"}`}
                  onChange={(e) => update(item.id, { ownerId: e.target.value })}>
                  <option value="">Choose an owner</option>
                  {attendees.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Due date" missing={!item.dueDate}>
                <input type="date" value={item.dueDate}
                  className={`field ${item.dueDate ? "" : "field-missing"}`}
                  onChange={(e) => update(item.id, { dueDate: e.target.value })} />
              </Field>
              <Field label="Priority" missing={!item.priority}>
                <select value={item.priority}
                  className={`field ${item.priority ? "" : "field-missing"}`}
                  onChange={(e) => update(item.id, { priority: e.target.value as Priority | "" })}>
                  <option value="">Choose a priority</option>
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>
                  ))}
                </select>
              </Field>
            </div>

            {!owned(item) && item.mentionedOwner && (
              <p className="mt-2 text-sm text-slate-600">
                The notes mention {item.mentionedOwner}, who is not matched to an attendee.{" "}
                <button type="button" className="btn-link"
                  onClick={() => onAddOwner(item.mentionedOwner!)}>
                  Add {item.mentionedOwner} as an attendee
                </button>
              </p>
            )}
          </li>
        ))}
      </ul>

      <button type="button" className="btn"
        onClick={() =>
          onChange([
            ...items,
            { id: newId(), title: "", ownerId: "", mentionedOwner: null, dueDate: "", priority: "" },
          ])
        }>
        Add item
      </button>
    </section>
  );
}

function Field({ label, missing, children }: {
  label: string;
  missing: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="label flex items-center gap-2">
        {label}
        {missing && (
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-900">
            Needs input
          </span>
        )}
      </span>
      {children}
    </label>
  );
}

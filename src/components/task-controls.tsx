"use client";

import { useActionState, useOptimistic, useState, useTransition } from "react";
import { setOwnerEmail, updateDueDate, updateTaskStatus } from "@/app/(app)/tasks/actions";
import { STATUSES, STATUS_LABELS, type Status } from "@/lib/action-items";
import { Icon } from "./ui";

/** Shows a new status at once, then saves it. It falls back if saving fails. */
function useStatus(id: string, status: Status) {
  const [shown, setShown] = useOptimistic(status);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const change = (next: Status) =>
    startTransition(async () => {
      setShown(next);
      try {
        setError((await updateTaskStatus(id, next)).error);
      } catch {
        setError("The server can’t be reached. Try again.");
      }
    });
  return { shown, pending, error, change };
}

const Problem = ({ text }: { text?: string }) =>
  text ? <p role="alert" className="error">{text}</p> : null;

export function StatusSelect({ id, title, status }: { id: string; title: string; status: Status }) {
  const { shown, pending, error, change } = useStatus(id, status);
  return (
    <>
      <select aria-label={`Status of ${title}`} value={shown} disabled={pending} className="input"
        onChange={(e) => change(e.target.value as Status)}>
        {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
      </select>
      <Problem text={error} />
    </>
  );
}

export function DoneCheckbox({ id, title, status }: { id: string; title: string; status: Status }) {
  const { shown, pending, error, change } = useStatus(id, status);
  return (
    <>
      <input type="checkbox" aria-label={`Mark ${title} done`} checked={shown === "done"}
        disabled={pending} title={error}
        onChange={(e) => change(e.target.checked ? "done" : status)} />
    </>
  );
}

/** Mark done and change date, in the panel beside the timeline. */
export function TaskActions({ id, status, due }: { id: string; status: Status; due: string }) {
  const { shown, pending, error, change } = useStatus(id, status);
  const [editing, setEditing] = useState(false);
  const [saved, saveDate, saving] = useActionState(
    async (...args: Parameters<typeof updateDueDate> extends [string, ...infer R] ? R : never) => {
      const result = await updateDueDate(id, ...args);
      if (!result.error) setEditing(false);
      return result;
    },
    {},
  );
  return (
    <>
      <div className="acts">
        {shown === "done" ? (
          <button type="button" className="btn" disabled={pending} onClick={() => change("todo")}>Reopen</button>
        ) : (
          <button type="button" className="btn" disabled={pending} onClick={() => change("done")}>
            <Icon name="check" />Mark done
          </button>
        )}
        {shown === "todo" && (
          <button type="button" className="btn" disabled={pending} onClick={() => change("in_progress")}>
            Start work
          </button>
        )}
        <button type="button" className="btn" aria-expanded={editing} onClick={() => setEditing(!editing)}>
          Change date
        </button>
      </div>
      {editing && (
        <form action={saveDate}>
          <label className="field">New due date
            <input className="input" type="date" name="due" defaultValue={due} required />
          </label>
          <div><button className="btn" disabled={saving}>Save date</button></div>
        </form>
      )}
      <Problem text={error ?? saved.error} />
    </>
  );
}

/** Tasks saved before owners needed an email address can be completed here. */
export function OwnerEmailForm({ attendeeId, name }: { attendeeId: string; name: string }) {
  const [state, action, pending] = useActionState(setOwnerEmail.bind(null, attendeeId), {});
  return (
    <>
      <form action={action} className="mailform">
        <input name="email" type="email" required maxLength={254} placeholder="Add email for reminders"
          aria-label={`Email address for ${name}`} className="input" />
        <button disabled={pending} className="btn">Save</button>
      </form>
      <Problem text={state.error} />
    </>
  );
}

"use client";

import { useActionState } from "react";
import { inviteMember, updateMyName, updateTimezone } from "@/app/(app)/team/actions";
import type { ActionState } from "@/lib/action-state";

function Result({ state }: { state: ActionState }) {
  if (state.error) return <p role="alert" className="error">{state.error}</p>;
  if (state.message) return <p role="status">{state.message}</p>;
  return null;
}

export function InviteForm() {
  const [state, action, pending] = useActionState(inviteMember, {});
  return (
    <div className="stack">
      <p>
        They join by creating an account with this email address. No invitation is emailed, so let
        them know yourself.
      </p>
      <form action={action} className="inline">
        <label className="field">Name
          <input name="name" required maxLength={120} className="input" />
        </label>
        <label className="field">Email
          <input name="email" type="email" required maxLength={254} className="input" />
        </label>
        <button disabled={pending} className="btn primary">Add person</button>
      </form>
      <Result state={state} />
    </div>
  );
}

export function NameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(updateMyName, {});
  return (
    <div className="stack">
      <form action={action} className="inline">
        <label className="field">Shown to your team
          <input name="name" key={name} defaultValue={name} required maxLength={120}
            autoComplete="name" className="input" />
        </label>
        <button disabled={pending} className="btn">Save name</button>
      </form>
      <Result state={state} />
    </div>
  );
}

export function TimezoneForm({ timezone, options }: { timezone: string; options: string[] }) {
  const [state, action, pending] = useActionState(updateTimezone, {});
  return (
    <>
      <form action={action} className="inline">
        <label className="field">Time zone
          <select name="timezone" key={timezone} defaultValue={timezone} className="input">
            {options.map((zone) => <option key={zone}>{zone}</option>)}
          </select>
        </label>
        <button disabled={pending} className="btn">Save time zone</button>
      </form>
      <Result state={state} />
    </>
  );
}

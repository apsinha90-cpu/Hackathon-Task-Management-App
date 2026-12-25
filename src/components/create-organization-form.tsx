"use client";

import { useActionState } from "react";
import { createOrganization } from "@/app/(app)/team/actions";

export function CreateOrganizationForm() {
  const [state, action, pending] = useActionState(createOrganization, {});
  return (
    <form aria-label="Name your organization"
      action={(formData) => {
        // Reminders go out at 9:00 in the organization's time zone.
        formData.set("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
        action(formData);
      }}>
      <label className="field">
        <span>Organization name</span>
        <input className="input" name="name" required maxLength={120} autoComplete="organization" />
        <span className="help">Up to 120 characters</span>
      </label>
      <label className="field">
        <span>Your name</span>
        <input className="input" name="userName" required maxLength={120} autoComplete="name" />
      </label>
      {state.error && <p role="alert" className="note">{state.error}</p>}
      <div className="acts">
        <button disabled={pending} className="btn primary">Create organization</button>
      </div>
    </form>
  );
}

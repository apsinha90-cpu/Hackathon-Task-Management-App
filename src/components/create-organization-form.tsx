"use client";

import { useActionState } from "react";
import { createOrganization } from "@/app/(app)/meetings/actions";

export function CreateOrganizationForm() {
  const [state, action, pending] = useActionState(createOrganization, {});
  return (
    <form action={action} className="card max-w-md space-y-4">
      <div>
        <h1 className="text-lg font-semibold">Create your organization</h1>
        <p className="text-sm text-slate-600">Meetings and action items belong to an organization.</p>
      </div>
      <div>
        <label className="label" htmlFor="name">Organization name</label>
        <input id="name" name="name" required maxLength={120} className="field" />
      </div>
      {state.error && <p role="alert" className="error">{state.error}</p>}
      <button disabled={pending} className="btn btn-primary">Create organization</button>
    </form>
  );
}

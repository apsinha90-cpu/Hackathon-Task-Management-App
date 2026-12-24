"use client";

import { useActionState } from "react";
import { authenticate } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(authenticate, {});
  return (
    <form action={action} className="card space-y-4">
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email"
          defaultValue={state.email} className="field" />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" required minLength={8}
          autoComplete="current-password" className="field" />
      </div>
      {state.error && <p role="alert" className="error">{state.error}</p>}
      {state.message && <p role="status" className="text-sm text-green-800">{state.message}</p>}
      <div className="flex gap-2">
        <button name="intent" value="signin" disabled={pending} className="btn btn-primary flex-1">
          Sign in
        </button>
        <button name="intent" value="signup" disabled={pending} className="btn flex-1">
          Create account
        </button>
      </div>
    </form>
  );
}

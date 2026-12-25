"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "@/app/login/actions";

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, {});
  return (
    <>
      <h1>Sign in</h1>
      {state.confirm && (
        <p className="note" role="alert">
          Your account exists, but the link we sent to <strong>{state.email}</strong> hasn’t been
          opened. Open it, then sign in.
        </p>
      )}
      <Fields state={state} action={action} pending={pending} label="Sign in"
        autoComplete="current-password" />
      <p className="other">New here? <Link href="/signup">Create an account</Link></p>
    </>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, {});
  if (state.confirm) {
    return (
      <>
        <h1>Check your email</h1>
        <p role="status">
          We sent a link to <strong>{state.email}</strong>. Open it in this browser to finish
          creating your account.
        </p>
        <p className="muted">Nothing there after a few minutes? Look in your spam folder.</p>
        <div className="acts">
          <button className="btn" onClick={() => window.location.reload()}>Use a different email</button>
        </div>
        <p className="other">Opened the link already? <Link href="/login">Sign in</Link></p>
      </>
    );
  }
  return (
    <>
      <h1>Create your account</h1>
      <Fields state={state} action={action} pending={pending} label="Create account"
        autoComplete="new-password" help="At least 8 characters" />
      <p className="other">Already have one? <Link href="/login">Sign in</Link></p>
    </>
  );
}

function Fields({ state, action, pending, label, autoComplete, help }: {
  state: AuthState;
  action: (formData: FormData) => void;
  pending: boolean;
  label: string;
  autoComplete: string;
  help?: string;
}) {
  const { email, password } = state.fields ?? {};
  return (
    <form action={action} aria-label={label} noValidate>
      {state.error && <p className="note" role="alert">{state.error}</p>}
      <label className="field">
        <span>Work email</span>
        <input className="input" name="email" type="email" autoComplete="email"
          defaultValue={state.email} aria-invalid={!!email} aria-describedby="email-help" />
        {email && <span className="help bad" id="email-help" role="alert">{email}</span>}
      </label>
      <label className="field">
        <span>Password</span>
        <input className="input" name="password" type="password" autoComplete={autoComplete}
          aria-invalid={!!password} aria-describedby="password-help" />
        {password ? <span className="help bad" id="password-help" role="alert">{password}</span>
          : help && <span className="help" id="password-help">{help}</span>}
      </label>
      <button className="btn primary" disabled={pending}>{label}</button>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import type { ActionState } from "@/lib/action-state";

/** A button that runs a server action and shows its error, if any. */
export function ActionButton({ action, confirm, className, children, ...props }: {
  action: () => Promise<ActionState>;
  confirm?: string;
  className?: string;
  children: React.ReactNode;
  "aria-label"?: string;
}) {
  const [state, run, pending] = useActionState(() => action(), {});
  return (
    <form action={run}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}>
      <button {...props} disabled={pending} className={className}>{children}</button>
      {state.error && <p role="alert" className="error">{state.error}</p>}
    </form>
  );
}

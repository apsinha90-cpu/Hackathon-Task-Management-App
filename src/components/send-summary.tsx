"use client";

import { useState, useTransition } from "react";
import { sendSummary } from "@/app/(app)/meetings/actions";
import { plural } from "@/lib/dates";

type Person = { id: string; name: string; email: string | null };

export function SendSummary({ meetingId, people, ready }: {
  meetingId: string;
  people: Person[];
  /** False until the server has an email key. */
  ready: boolean;
}) {
  const [chosen, setChosen] = useState(() => new Set(people.filter((p) => p.email).map((p) => p.id)));
  const [result, setResult] = useState<{ sent?: number; error?: string }>({});
  const [sending, startSending] = useTransition();

  function toggle(id: string) {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
    setResult({});
  }

  function send() {
    startSending(async () => {
      try {
        setResult(await sendSummary(meetingId, [...chosen]));
      } catch {
        setResult({ error: "The server can’t be reached, so the email may not have gone out." });
      }
    });
  }

  return (
    <form className="send" aria-label="Send the summary" action={send}>
      <h2>Who gets it</h2>
      <div>
        {people.map((p) => (
          <label className="check" key={p.id}>
            <input type="checkbox" checked={chosen.has(p.id)} disabled={!p.email || sending}
              onChange={() => toggle(p.id)} />
            {p.name}{!p.email && <span className="muted">No email address</span>}
          </label>
        ))}
      </div>
      <button className="btn primary" disabled={!ready || sending || !chosen.size || !!result.sent}>
        {sending ? "Sending…" : result.sent ? "Sent" : `Send to ${plural(chosen.size, "person", "people")}`}
      </button>
      {result.error && <p role="alert" className="error">{result.error}</p>}
      {result.sent ? <p role="status">Sent to {plural(result.sent, "person", "people")}.</p>
        : ready ? <p className="muted">An email can’t be unsent.</p>
        : <p className="muted">Sending isn’t set up yet. Add an email key by following “Summary emails” in README.md.</p>}
    </form>
  );
}

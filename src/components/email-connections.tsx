"use client";

import { useActionState, useState, useTransition } from "react";
import {
  disconnectEmailAccount,
  saveEmailConnection,
  sendDailySummaryNow,
  sendWeeklyRecapNow,
} from "@/app/(app)/summary/actions";
import {
  PROVIDER_LABELS,
  RECAP_DAY_LABELS,
  type EmailConnection,
  type EmailProvider,
} from "@/lib/todo";

export function EmailConnectionsPanel({
  userEmail,
  connections,
  canSendResend,
  todoFeaturesReady,
  setupHint,
}: {
  userEmail: string;
  connections: EmailConnection[];
  canSendResend: boolean;
  todoFeaturesReady: boolean;
  setupHint?: string;
}) {
  const [provider, setProvider] = useState<EmailProvider>("outlook");
  const [state, action, pending] = useActionState(saveEmailConnection, {});
  const [notice, setNotice] = useState<string>();
  const [err, setErr] = useState<string>();
  const [sendingDaily, startDaily] = useTransition();
  const [sendingWeekly, startWeekly] = useTransition();

  const existing = connections.find((c) => c.provider === provider);

  return (
    <div className="conn-wrap">
      {setupHint && (
        <div className="banner-note">
          <strong>{setupHint === "outlook" ? "Outlook" : "Gmail"} OAuth keys aren’t set yet.</strong>{" "}
          You can still save your {setupHint === "outlook" ? "Outlook" : "Gmail"} address and
          schedule preferences below. To enable live OAuth, add{" "}
          <code>
            {setupHint === "outlook"
              ? "MICROSOFT_CLIENT_ID & MICROSOFT_CLIENT_SECRET"
              : "GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET"}
          </code>{" "}
          to <code>.env.local</code>.
        </div>
      )}

      {!todoFeaturesReady && (
        <div className="banner-note">
          Run <code>supabase/migrations/20261226000000_todo_features.sql</code> in Supabase to
          persist Outlook/Gmail connections.
        </div>
      )}

      <div className="conn-grid">
        <section className="panel">
          <div>
            <h2>Connected accounts</h2>
            <p className="muted">
              Couple your Outlook or Gmail account for task reminders, the 7:00 AM daily summary,
              and your weekly recap of tasks done &amp; missed.
            </p>
          </div>

          {connections.length === 0 ? (
            <p className="muted">No email account connected yet.</p>
          ) : (
            <ul className="conn-list">
              {connections.map((conn) => (
                <li key={conn.id} className="conn-item">
                  <div>
                    <strong>{PROVIDER_LABELS[conn.provider]}</strong>
                    <div className="muted">{conn.account_email}</div>
                    <div className="conn-tags">
                      <span className="pill">
                        {conn.status === "connected" ? "OAuth connected" : "Preferences saved"}
                      </span>
                      {conn.daily_digest_enabled && (
                        <span className="pill">{conn.daily_digest_time} daily summary</span>
                      )}
                      {conn.weekly_recap_enabled && (
                        <span className="pill">
                          {RECAP_DAY_LABELS[conn.weekly_recap_day]} recap
                        </span>
                      )}
                      {conn.reminders_enabled && <span className="pill">Reminders on</span>}
                    </div>
                  </div>
                  <div className="conn-item-acts">
                    <a
                      href={`/api/integrations/${conn.provider}/connect`}
                      className="btn quiet"
                    >
                      {conn.status === "connected" ? "Reconnect" : "Authorize OAuth"}
                    </a>
                    <DisconnectButton id={conn.id} />
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="conn-send-row">
            <button
              type="button"
              className="btn"
              disabled={sendingDaily || !canSendResend}
              onClick={() =>
                startDaily(async () => {
                  setNotice(undefined);
                  setErr(undefined);
                  const res = await sendDailySummaryNow();
                  if (res.error) setErr(res.error);
                  else setNotice("7 AM daily summary email sent.");
                })
              }
            >
              {sendingDaily ? "Sending…" : "Send 7 AM summary now"}
            </button>
            <button
              type="button"
              className="btn"
              disabled={sendingWeekly || !canSendResend}
              onClick={() =>
                startWeekly(async () => {
                  setNotice(undefined);
                  setErr(undefined);
                  const res = await sendWeeklyRecapNow();
                  if (res.error) setErr(res.error);
                  else setNotice("Weekly recap email sent.");
                })
              }
            >
              {sendingWeekly ? "Sending…" : "Send weekly recap now"}
            </button>
          </div>
          {!canSendResend && (
            <p className="muted">
              To send emails immediately from the app, add <code>RESEND_API_KEY</code> to{" "}
              <code>.env.local</code>.
            </p>
          )}
          {notice && <p className="ok-text">{notice}</p>}
          {err && <p role="alert" className="error">{err}</p>}
        </section>

        <section className="panel">
          <h2>Connect or update Outlook / Gmail</h2>
          <div className="picks" role="tablist" aria-label="Email provider">
            <button
              type="button"
              className="chip"
              aria-pressed={provider === "outlook"}
              onClick={() => setProvider("outlook")}
            >
              Outlook / Microsoft 365
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={provider === "gmail"}
              onClick={() => setProvider("gmail")}
            >
              Gmail / Google
            </button>
          </div>

          <form action={action} className="stack">
            <input type="hidden" name="provider" value={provider} />
            <label className="field">
              {PROVIDER_LABELS[provider]} address
              <input
                type="email"
                name="account_email"
                className="input"
                defaultValue={existing?.account_email ?? userEmail}
                required
                maxLength={254}
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="reminders_enabled"
                defaultChecked={existing?.reminders_enabled ?? true}
              />
              <span>Send task reminders</span>
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="daily_digest_enabled"
                defaultChecked={existing?.daily_digest_enabled ?? true}
              />
              <span>Send daily summary list</span>
            </label>
            <label className="field">
              Daily summary time (24h)
              <input
                type="time"
                name="daily_digest_time"
                className="input"
                defaultValue={existing?.daily_digest_time ?? "07:00"}
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="weekly_recap_enabled"
                defaultChecked={existing?.weekly_recap_enabled ?? true}
              />
              <span>Send weekly recap (tasks done &amp; missed)</span>
            </label>
            <label className="field">
              Weekly recap day
              <select
                name="weekly_recap_day"
                className="input"
                defaultValue={existing?.weekly_recap_day ?? "friday"}
              >
                <option value="friday">Friday</option>
                <option value="sunday">Sunday</option>
                <option value="monday">Monday</option>
              </select>
            </label>
            <div className="acts">
              <button type="submit" className="btn primary" disabled={pending}>
                {pending ? "Saving…" : `Save ${provider === "outlook" ? "Outlook" : "Gmail"} settings`}
              </button>
              <a href={`/api/integrations/${provider}/connect`} className="btn">
                Connect with {provider === "outlook" ? "Microsoft" : "Google"} OAuth
              </a>
            </div>
            {state.error && <p role="alert" className="error">{state.error}</p>}
          </form>
        </section>
      </div>
    </div>
  );
}

function DisconnectButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="btn quiet"
      disabled={pending}
      onClick={() => startTransition(async () => { await disconnectEmailAccount(id); })}
    >
      Disconnect
    </button>
  );
}

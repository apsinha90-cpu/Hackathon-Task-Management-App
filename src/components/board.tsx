"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { updateTaskStatus } from "@/app/(app)/tasks/actions";
import { STATUSES, STATUS_LABELS, type Status } from "@/lib/action-items";
import { plural } from "@/lib/dates";
import { Icon, Who } from "./ui";

type Card = {
  id: string;
  title: string;
  href: string;
  status: Status;
  owner: string | null;
  meeting: string;
  series: string;
  carried: number;
  due: string;
  late: string;
  done: string | null;
};

const DROP_HINT: Record<Status, string> = {
  todo: "Drop to put it back",
  in_progress: "Drop to start work",
  done: "Drop to finish",
};

export function Board({ cards, series }: { cards: Card[]; series: { key: string; title: string }[] }) {
  const [shown, move] = useOptimistic(cards, (list, to: { id: string; status: Status }) =>
    list.map((c) => (c.id === to.id ? { ...c, status: to.status } : c)),
  );
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [only, setOnly] = useState<string | null>(null);
  const [lateOnly, setLateOnly] = useState(false);
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<Status | null>(null);

  const visible = shown.filter(
    (c) => (only === null || c.series === only) && (!lateOnly || (c.late && c.status !== "done")),
  );

  function change(id: string, status: Status) {
    if (shown.find((c) => c.id === id)?.status === status) return;
    startTransition(async () => {
      move({ id, status });
      try {
        setError((await updateTaskStatus(id, status)).error);
      } catch {
        setError("The server can’t be reached, so the card went back. Try again.");
      }
    });
  }

  function stopDragging() {
    setDragged(null);
    setOver(null);
  }

  return (
    <>
      <div className="filters" role="group" aria-label="Filter the board">
        <button type="button" className="chip" aria-pressed={only === null} onClick={() => setOnly(null)}>
          All meetings
        </button>
        {series.map((s) => (
          <button key={s.key} type="button" className="chip" aria-pressed={only === s.key}
            onClick={() => setOnly(s.key)}>
            {s.title}
          </button>
        ))}
        <button type="button" className="chip" aria-pressed={lateOnly} onClick={() => setLateOnly(!lateOnly)}>
          Late only
        </button>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="cols">
        {STATUSES.map((status) => {
          const column = visible.filter((c) => c.status === status);
          const target = over === status && shown.find((c) => c.id === dragged)?.status !== status;
          return (
            <section key={status} className="col" aria-label={STATUS_LABELS[status]}
              onDragOver={(e) => {
                if (!dragged) return;
                e.preventDefault(); // Allows dropping here.
                setOver(status);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragged) change(dragged, status);
                stopDragging();
              }}>
              <header><h2>{STATUS_LABELS[status]}</h2><span className="muted">{column.length}</span></header>
              {target && <div className="gap">{DROP_HINT[status]}</div>}
              {column.map((card) => (
                <article key={card.id} draggable
                  className={`card ${status === "done" ? "fin" : ""} ${dragged === card.id ? "lift" : ""}`}
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", card.title);
                    setDragged(card.id);
                  }}
                  onDragEnd={stopDragging}>
                  <h3><Link href={card.href} draggable={false}>{card.title}</Link></h3>
                  <span className="move">
                    <span className="iconbtn"><Icon name="grip" /></span>
                    <select aria-label={`Move ${card.title}`} value={status}
                      onChange={(e) => change(card.id, e.target.value as Status)}>
                      {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                    </select>
                  </span>
                  <span className="muted">
                    {card.meeting}{card.carried > 0 && `, carried ${plural(card.carried, "time")}`}
                  </span>
                  <div className="line">
                    <Who name={card.owner} />
                    {status === "done" ? <span>{card.done ?? "Done"}</span>
                      : card.late ? <span className="late">{card.late}</span> : <span>{card.due}</span>}
                  </div>
                </article>
              ))}
              {column.length === 0 && !target && <p className="muted">Nothing here.</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}

import { STATUS_LABELS, type Status } from "./action-items";
import { shortDate } from "./dates";

/** One row of the task_events table. */
export type TaskEvent = {
  id: number;
  actor_name: string;
  field: "created" | "status" | "due_date" | "priority" | "title" | "owner";
  old_value: string | null;
  new_value: string | null;
  created_at: string;
};

/** What happened, in words. `task` is "it" in a task's own history, or its title elsewhere. */
export function describeEvent({ actor_name: who, field, new_value: value }: TaskEvent, task: React.ReactNode) {
  switch (field) {
    case "created":
      return <>{who} added {task}</>;
    case "status":
      return value === "done"
        ? <>{who} finished {task}</>
        : <>{who} moved {task} to {STATUS_LABELS[value as Status]}</>;
    case "due_date":
      return <>{who} changed when {task} is due to {shortDate(value!)}</>;
    case "priority":
      return <>{who} made {task} {value} priority</>;
    case "title":
      return <>{who} renamed {task}</>;
    case "owner":
      return <>{who} gave {task} to {value ?? "nobody"}</>;
  }
}

/** The task_history migration has not been run yet, so there is no history to read. */
export const historyMissing = (error: { code: string } | null) =>
  error?.code === "PGRST205" || error?.code === "42P01";

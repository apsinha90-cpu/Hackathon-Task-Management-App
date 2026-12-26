"use client";

import { useActionState, useOptimistic, useState, useTransition } from "react";
import {
  createCategory,
  createQuickTask,
  deleteCategory,
  seedStarterCategories,
  toggleTaskUrgent,
  updateTaskCategory,
} from "@/app/(app)/tasks/actions";
import { CATEGORY_COLORS, groupCategories, type Category } from "@/lib/todo";

export function UrgentToggle({
  id,
  title,
  isUrgent,
}: {
  id: string;
  title: string;
  isUrgent: boolean;
}) {
  const [shown, setShown] = useOptimistic(isUrgent);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  return (
    <button
      type="button"
      className={`urgent-btn${shown ? " is-urgent" : ""}`}
      aria-pressed={shown}
      aria-label={shown ? `Remove urgent flag from ${title}` : `Mark ${title} as urgent`}
      title={error ?? (shown ? "Urgent — click to clear" : "Mark as urgent")}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          setShown(!shown);
          try {
            setError((await toggleTaskUrgent(id, !shown)).error);
          } catch {
            setError("The server can’t be reached. Try again.");
          }
        })
      }
    >
      <span aria-hidden="true">{shown ? "!" : "☆"}</span>
      <span className="urgent-text">{shown ? "Urgent" : "Flag"}</span>
    </button>
  );
}

export function CategorySelect({
  id,
  title,
  categoryId,
  categories,
}: {
  id: string;
  title: string;
  categoryId: string | null;
  categories: Category[];
}) {
  const [shown, setShown] = useOptimistic(categoryId ?? "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const tree = groupCategories(categories);

  if (categories.length === 0) return null;

  return (
    <select
      aria-label={`Category for ${title}`}
      className="input cat-select"
      value={shown}
      disabled={pending}
      title={error}
      onChange={(e) => {
        const next = e.target.value;
        startTransition(async () => {
          setShown(next);
          try {
            setError((await updateTaskCategory(id, next || null)).error);
          } catch {
            setError("The server can’t be reached. Try again.");
          }
        });
      }}
    >
      <option value="">No category</option>
      {tree.map((parent) => (
        <optgroup key={parent.id} label={parent.name}>
          <option value={parent.id}>{parent.name}</option>
          {parent.children.map((sub) => (
            <option key={sub.id} value={sub.id}>
              └ {sub.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

export function QuickAddTaskForm({
  categories,
  defaultDue,
  defaultCategoryId,
}: {
  categories: Category[];
  defaultDue: string;
  defaultCategoryId?: string;
}) {
  const [key, setKey] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [state, action, pending] = useActionState(
    async (...args: Parameters<typeof createQuickTask>) => {
      const result = await createQuickTask(...args);
      if (!result.error) {
        setKey((k) => k + 1);
      }
      return result;
    },
    {},
  );
  const tree = groupCategories(categories);

  return (
    <form key={key} action={action} className="quick-add">
      <div className="quick-add-main">
        <input
          name="title"
          type="text"
          className="input quick-add-input"
          placeholder="Add a task (e.g. Fix kitchen faucet, Call school office…)"
          aria-label="New task title"
          maxLength={500}
          required
          onFocus={() => setExpanded(true)}
        />
        <label className="urgent-check">
          <input type="checkbox" name="is_urgent" />
          <span>Urgent</span>
        </label>
        <button type="submit" className="btn primary" disabled={pending}>
          {pending ? "Adding…" : "Add task"}
        </button>
      </div>
      {expanded && (
        <div className="quick-add-meta">
          <label className="field">
            Due date
            <input type="date" name="due_date" className="input" defaultValue={defaultDue} />
          </label>
          <label className="field">
            Category / sub-category
            <select name="category_id" className="input" defaultValue={defaultCategoryId ?? ""}>
              <option value="">None</option>
              {tree.map((parent) => (
                <optgroup key={parent.id} label={parent.name}>
                  <option value={parent.id}>{parent.name}</option>
                  {parent.children.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      └ {sub.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="field">
            Reminder (optional)
            <input type="datetime-local" name="reminder_at" className="input" />
          </label>
        </div>
      )}
      {state.error && <p role="alert" className="error">{state.error}</p>}
    </form>
  );
}

export function CategoryManager({
  categories,
  todoFeaturesReady,
}: {
  categories: Category[];
  todoFeaturesReady: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [seedError, setSeedError] = useState<string>();
  const [seeding, startSeed] = useTransition();
  const [state, action, pending] = useActionState(
    async (...args: Parameters<typeof createCategory>) => {
      const result = await createCategory(...args);
      if (!result.error) {
        setFormKey((k) => k + 1);
        setOpen(false);
      }
      return result;
    },
    {},
  );
  const roots = categories.filter((c) => !c.parent_id);

  if (!todoFeaturesReady) {
    return (
      <p className="muted sidebar-note">
        Run <code>supabase/migrations/20261226000000_todo_features.sql</code> in Supabase to enable
        custom categories &amp; sub-categories.
      </p>
    );
  }

  return (
    <div className="cat-manager">
      <div className="cat-manager-actions">
        <button type="button" className="btn quiet" onClick={() => setOpen((v) => !v)}>
          {open ? "Close" : "+ New list / category"}
        </button>
        {categories.length === 0 && (
          <button
            type="button"
            className="btn"
            disabled={seeding}
            onClick={() =>
              startSeed(async () => {
                setSeedError((await seedStarterCategories()).error);
              })
            }
          >
            {seeding ? "Adding…" : "Add starter categories"}
          </button>
        )}
      </div>
      {seedError && <p role="alert" className="error">{seedError}</p>}

      {open && (
        <form key={formKey} action={action} className="cat-form">
          <label className="field">
            Name
            <input
              name="name"
              type="text"
              className="input"
              placeholder="e.g. Personal, Home repairs, Kids"
              maxLength={80}
              required
            />
          </label>
          <label className="field">
            Parent category (optional)
            <select name="parent_id" className="input" defaultValue="">
              <option value="">Top-level category</option>
              {roots.map((r) => (
                <option key={r.id} value={r.id}>
                  Sub-category of {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Color
            <select name="color" className="input" defaultValue={CATEGORY_COLORS[0]}>
              <option value="#2563eb">Blue</option>
              <option value="#16a34a">Green</option>
              <option value="#f59e0b">Amber</option>
              <option value="#ec4899">Pink</option>
              <option value="#7c3aed">Purple</option>
              <option value="#0ea5e9">Sky</option>
              <option value="#ef4444">Red</option>
              <option value="#4b5563">Slate</option>
            </select>
          </label>
          <button type="submit" className="btn primary" disabled={pending}>
            Save category
          </button>
          {state.error && <p role="alert" className="error">{state.error}</p>}
        </form>
      )}
    </div>
  );
}

export function DeleteCategoryButton({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="cat-del"
      aria-label={`Delete category ${name}`}
      title={`Delete ${name}`}
      disabled={pending}
      onClick={() => startTransition(async () => { await deleteCategory(id); })}
    >
      ×
    </button>
  );
}

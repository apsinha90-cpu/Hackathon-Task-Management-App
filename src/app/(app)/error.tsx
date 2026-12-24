"use client";

export default function ErrorPage() {
  return (
    <div className="card space-y-3">
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="text-sm text-slate-600">
        The page could not load its data. If this is a new setup, check that the database migration
        has been run in Supabase and that the project is not paused.
      </p>
      <button className="btn" onClick={() => window.location.reload()}>Reload</button>
    </div>
  );
}

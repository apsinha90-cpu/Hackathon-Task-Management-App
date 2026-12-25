"use client";

export default function ErrorPage() {
  return (
    <main>
      <div className="wrap">
        <div className="blank" role="alert">
          <h1>This page couldn’t load</h1>
          <p>
            Your data didn’t arrive. Try again. If this is a new setup, check that the database
            migrations have been run in Supabase and that the project isn’t paused.
          </p>
          <button className="btn" onClick={() => window.location.reload()}>Try again</button>
        </div>
      </div>
    </main>
  );
}

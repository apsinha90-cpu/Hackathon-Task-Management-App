import type { Metadata } from "next";
import { Suspense } from "react";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-2xl font-semibold">Task Manager</h1>
      <p className="mt-1 mb-6 text-sm text-slate-600">
        Turn meeting notes into owned, dated action items.
      </p>
      {!getSupabaseConfig() && (
        <p className="error mb-4">
          Supabase is not configured yet. Add the values listed in .env.example to .env.local, then
          restart the app.
        </p>
      )}
      <Suspense>
        <ConfirmError searchParams={searchParams} />
      </Suspense>
      <LoginForm />
    </main>
  );
}

async function ConfirmError({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  if ((await searchParams).error !== "confirm") return null;
  return (
    <p className="error mb-4">
      That confirmation link did not work. Open it in the browser you signed up with, or try signing
      in.
    </p>
  );
}

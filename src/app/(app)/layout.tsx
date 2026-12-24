import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { signOut } from "@/app/login/actions";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/meetings" className="font-semibold">Task Manager</Link>
          <Link href="/meetings/new" className="btn-link">New meeting</Link>
          <div className="ml-auto flex items-center gap-4 text-sm text-slate-600">
            <Suspense>
              <UserEmail />
            </Suspense>
            <form action={signOut}>
              <button className="btn-link">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </>
  );
}

async function UserEmail() {
  return <span>{(await requireUser()).email}</span>;
}

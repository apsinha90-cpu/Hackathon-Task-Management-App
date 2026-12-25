import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { TopNav } from "@/components/top-nav";
import { getMembers, getOrganization, memberName, requireUser } from "@/lib/auth";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app">
      <div className="top">
        <div className="wrap">
          <Link href="/tasks" className="brand"><Logo /> Task Manager</Link>
          <Suspense><Menu /></Suspense>
        </div>
      </div>
      {children}
    </div>
  );
}

async function Menu() {
  const user = await requireUser();
  const organization = await getOrganization();
  if (!organization) return <span className="end">{user.email}</span>;
  const me = (await getMembers(organization.id)).find((m) => m.user_id === user.id);
  return <TopNav name={me ? memberName(me) : user.email} email={user.email} />;
}

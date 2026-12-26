"use client";

import Form from "next/form";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/login/actions";
import { Icon, initials } from "./ui";

const LINKS = [
  ["/my-work", "My work"],
  ["/summary", "7 AM Summary"],
  ["/tasks", "Tasks"],
  ["/meetings", "Meetings"],
  ["/board", "Board"],
  ["/activity", "Activity"],
] as const;

export function TopNav({ name, email }: { name: string; email: string }) {
  const pathname = usePathname();
  return (
    <>
      <nav className="nav" aria-label="Main">
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href}
            aria-current={pathname === href ? "page" : pathname.startsWith(`${href}/`) ? "true" : undefined}>
            {label}
          </Link>
        ))}
      </nav>
      <Form action="/tasks" className="find" role="search">
        <Icon name="search" />
        <input name="q" type="search" aria-label="Search tasks" placeholder="Search tasks" maxLength={100} />
      </Form>
      {/* A new key closes the menu after moving to another page. */}
      <details className="account" key={pathname}>
        <summary aria-label={`Account menu for ${name}`}>
          <span className="av">{initials(name)}</span>
        </summary>
        <div>
          <strong>{name}</strong>
          <span className="muted">{email}</span>
          <Link href="/team" className="btn">Team and settings</Link>
          <SignOut />
        </div>
      </details>
    </>
  );
}

export function SignOut() {
  return <form action={signOut}><button className="btn quiet">Sign out</button></form>;
}

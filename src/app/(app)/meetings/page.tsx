import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CreateOrganizationForm } from "@/components/create-organization-form";
import type { Priority } from "@/lib/action-items";
import { getOrganization } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Meetings" };

type MeetingRow = {
  id: string;
  title: string;
  meeting_date: string;
  action_items: {
    id: string;
    title: string;
    due_date: string;
    priority: Priority;
    attendees: { name: string } | null;
  }[];
};

export default function MeetingsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">Loading meetings…</p>}>
      <Meetings />
    </Suspense>
  );
}

async function Meetings() {
  const organization = await getOrganization();
  if (!organization) return <CreateOrganizationForm />;

  const supabase = await createClient();
  const { data: meetings, error } = await supabase
    .from("meetings")
    .select("id, title, meeting_date, action_items(id, title, due_date, priority, attendees(name))")
    .eq("organization_id", organization.id)
    .order("meeting_date", { ascending: false })
    .order("due_date", { referencedTable: "action_items" })
    .limit(50)
    .overrideTypes<MeetingRow[], { merge: false }>();
  if (error) throw new Error(`Could not load meetings (${error.code}).`);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Meetings</h1>
          <p className="text-sm text-slate-600">{organization.name}</p>
        </div>
        <Link href="/meetings/new" className="btn btn-primary">New meeting</Link>
      </div>
      {meetings.length === 0 && (
        <p className="card text-sm text-slate-600">
          No meetings yet. Create one to turn its notes into action items.
        </p>
      )}
      {meetings.map((meeting) => (
        <section key={meeting.id} className="card">
          <h2 className="font-semibold">{meeting.title}</h2>
          <p className="text-sm text-slate-600">{meeting.meeting_date}</p>
          {meeting.action_items.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">No action items.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {meeting.action_items.map((item) => (
                <li key={item.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-2">
                  <span>{item.title}</span>
                  <span className="text-slate-600">
                    {item.attendees?.name ?? "No owner"} · due {item.due_date} · {item.priority}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

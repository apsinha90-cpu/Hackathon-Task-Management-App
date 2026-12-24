import type { Metadata } from "next";
import { Suspense } from "react";
import { CreateOrganizationForm } from "@/components/create-organization-form";
import { MeetingForm } from "@/components/meeting-form";
import { getOrganization } from "@/lib/auth";

export const metadata: Metadata = { title: "New meeting" };

// Gemini can take a while on long transcripts.
export const maxDuration = 60;

export default function NewMeetingPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">Loading…</p>}>
      <NewMeeting />
    </Suspense>
  );
}

async function NewMeeting() {
  return (await getOrganization()) ? <MeetingForm /> : <CreateOrganizationForm />;
}

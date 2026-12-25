import type { Metadata } from "next";
import { ActionButton } from "@/components/action-button";
import { JoinOrCreateOrganization } from "@/components/join-or-create-organization";
import { InviteForm, NameForm, TimezoneForm } from "@/components/team-forms";
import { Page, Who, streamed } from "@/components/ui";
import { getMembers, getOrganization, memberName, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { removeMember, withdrawInvitation } from "./actions";

export const metadata: Metadata = { title: "Team" };

export default streamed(async function TeamPage() {
  const user = await requireUser();
  const organization = await getOrganization();
  if (!organization) return <JoinOrCreateOrganization />;

  const supabase = await createClient();
  const [members, { data: invitations, error }] = await Promise.all([
    getMembers(organization.id),
    supabase
      .from("organization_invitations")
      .select("id, name, email")
      .eq("organization_id", organization.id)
      .order("created_at")
      .overrideTypes<{ id: string; name: string; email: string }[], { merge: false }>(),
  ]);
  if (error) throw new Error(`Could not load invitations (${error.code}).`);
  const isOwner = organization.role === "owner";
  const me = members.find((m) => m.user_id === user.id);

  return (
    <Page crumbs={[{ label: organization.name }]}>
      <header className="head">
        <div><h1>{organization.name}</h1><p>Your team and its settings.</p></div>
      </header>
      <div className="agenda">
        <section className="day">
          <div><h2>People</h2></div>
          <div>
            {members.map((member) => (
              <div key={member.user_id} className="member">
                <span className="who">
                  <Who name={memberName(member)} />{member.user_id === user.id && "(you)"}
                </span>
                <span className="muted">{member.email}</span>
                <span>{member.role === "owner" ? "Owner" : "Member"}</span>
                <span>
                  {isOwner && member.user_id !== user.id && (
                    <ActionButton action={removeMember.bind(null, member.user_id)} className="btn"
                      aria-label={`Remove ${memberName(member)}`}
                      confirm={`Remove ${memberName(member)}? They will no longer see this organization’s tasks.`}>
                      Remove
                    </ActionButton>
                  )}
                </span>
              </div>
            ))}
            {invitations.map((invitation) => (
              <div key={invitation.id} className="member">
                <Who name={invitation.name} />
                <span className="muted">{invitation.email}</span>
                <span className="muted">Hasn’t joined yet</span>
                <span>
                  {isOwner && (
                    <ActionButton action={withdrawInvitation.bind(null, invitation.id)} className="btn"
                      aria-label={`Withdraw the invitation for ${invitation.name}`}>
                      Withdraw
                    </ActionButton>
                  )}
                </span>
              </div>
            ))}
          </div>
        </section>

        {isOwner && (
          <section className="day">
            <div><h2>Add a person</h2></div>
            <InviteForm />
          </section>
        )}
        <section className="day">
          <div><h2>Your name</h2></div>
          <NameForm name={me?.name ?? ""} />
        </section>
        <section className="day">
          <div><h2>Reminders</h2></div>
          <div className="stack">
            <p>
              Each owner gets one email from 9:00 the day before a task is due
              {isOwner ? ", in this time zone." : ` (${organization.timezone}).`}
            </p>
            {isOwner && (
              <TimezoneForm timezone={organization.timezone}
                options={[...new Set([organization.timezone, "UTC", ...Intl.supportedValuesOf("timeZone")])]} />
            )}
          </div>
        </section>
      </div>
    </Page>
  );
});

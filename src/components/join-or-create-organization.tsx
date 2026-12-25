import { acceptInvitation } from "@/app/(app)/team/actions";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ActionButton } from "./action-button";
import { CreateOrganizationForm } from "./create-organization-form";
import { SetupSteps } from "./setup-steps";
import { SignOut } from "./top-nav";

/** Shown to signed-in people who are not in an organization yet. */
export async function JoinOrCreateOrganization() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_invitations");
  if (error) throw new Error(`Could not load your invitations (${error.code}).`);
  const invitations = data as { id: string; organization_name: string }[];

  return (
    <>
      <SetupSteps step={1} />
      <main>
        <div className="wrap">
          <div className="setup">
            <div className="form">
              {invitations.map((invitation) => (
                <section key={invitation.id} className="panel">
                  <h2>Join {invitation.organization_name}</h2>
                  <p>You were added to this organization. Joining lets you see all of its tasks.</p>
                  <ActionButton action={acceptInvitation.bind(null, invitation.id)} className="btn">
                    Join {invitation.organization_name}
                  </ActionButton>
                </section>
              ))}
              <h1>{invitations.length ? "Or name your own organization" : "Name your organization"}</h1>
              <p>Your meetings and tasks will live here.</p>
              <CreateOrganizationForm />
              <SignOut />
            </div>
            <aside>
              <ul className="facts3">
                <li>Only people in this organization can see its meetings.</li>
                <li>Next, you add your first meeting and its notes.</li>
                {invitations.length === 0 && (
                  <li>
                    Is your team already here? Ask its owner to add {user.email} on the Team page,
                    then reload this page.
                  </li>
                )}
              </ul>
            </aside>
          </div>
        </div>
      </main>
    </>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth-form";
import { Gate } from "@/components/gate";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Gate>
      <Suspense><ConfirmError searchParams={searchParams} /></Suspense>
      <SignInForm />
    </Gate>
  );
}

async function ConfirmError({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  if ((await searchParams).error !== "confirm") return null;
  return (
    <p className="note" role="alert">
      The confirmation link didn’t work. Open it in the same browser you signed up with. If you
      already confirmed, just sign in.
    </p>
  );
}

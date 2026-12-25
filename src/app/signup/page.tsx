import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth-form";
import { Gate } from "@/components/gate";

export const metadata: Metadata = { title: "Create your account" };

export default function SignUpPage() {
  return <Gate><SignUpForm /></Gate>;
}

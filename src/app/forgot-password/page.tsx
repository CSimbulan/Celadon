import type { Metadata } from "next";
import { AuthCard, AuthLink, AuthLinks } from "@/client/components/AuthCard";
import { ForgotPasswordForm } from "@/client/components/AuthForms";

export const metadata: Metadata = { title: "Reset Password" };

/** Also how someone who signed up with Google adds a password while signed out. */
export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Reset Password"
      subtitle="Enter your email and we'll send a link to reset your password."
    >
      <ForgotPasswordForm />
      <AuthLinks>
        <AuthLink href="/signin">Back to Sign In</AuthLink>
      </AuthLinks>
    </AuthCard>
  );
}

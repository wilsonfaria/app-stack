import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Entrar" };

export default function SignInPage() {
  // useSearchParams() in the form needs a Suspense boundary with Cache Components.
  return (
    <Suspense>
      <AuthForm mode="sign-in" />
    </Suspense>
  );
}

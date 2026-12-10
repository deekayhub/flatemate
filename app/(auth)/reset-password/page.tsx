import Link from "next/link";
import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { SetupNotice } from "@/components/auth/setup-notice";
import { FormMessage } from "@/components/shared/form-parts";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type ResetPasswordSearchParams = {
  error?: string;
};

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<ResetPasswordSearchParams>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Choose a new password</CardTitle>
        <CardDescription>
          Set a new password for your FlatMate account.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {isSupabaseConfigured() ? (
          <Suspense fallback={null}>
            <ResetPasswordContent searchParams={searchParams} />
          </Suspense>
        ) : (
          <SetupNotice />
        )}
      </CardContent>

      <CardFooter className="justify-center gap-4 text-sm text-muted-foreground">
        <Link
          href="/forgot-password"
          className="font-medium text-primary hover:underline"
        >
          Request a new link
        </Link>
        <Link href="/login" className="font-medium text-primary hover:underline">
          Back to sign in
        </Link>
      </CardFooter>
    </Card>
  );
}

async function ResetPasswordContent({
  searchParams,
}: {
  searchParams: Promise<ResetPasswordSearchParams>;
}) {
  const params = await searchParams;
  const linkError =
    params.error === "link-invalid"
      ? "This password reset link is invalid or has expired. Request a new one."
      : undefined;

  if (linkError) {
    return <FormMessage status="error" message={linkError} />;
  }

  return <ResetPasswordForm />;
}

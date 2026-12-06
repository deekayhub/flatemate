import Link from "next/link";
import { Suspense } from "react";

import { LoginForm } from "@/components/auth/login-form";
import { SetupNotice } from "@/components/auth/setup-notice";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { safeNextPath } from "@/lib/auth/types";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type LoginSearchParams = {
  next?: string;
  message?: string;
  error?: string;
};

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<LoginSearchParams>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Welcome back</CardTitle>
        <CardDescription>
          Sign in to see your room&apos;s expenses and balances.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <Suspense
          fallback={
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          }
        >
          {isSupabaseConfigured() ? (
            <LoginContent searchParams={searchParams} />
          ) : (
            <SetupNotice />
          )}
        </Suspense>
      </CardContent>

      <CardFooter className="justify-center text-sm text-muted-foreground">
        New to FlatMate?&nbsp;
        <Link
          href="/register"
          className="font-medium text-primary hover:underline"
        >
          Create an account
        </Link>
      </CardFooter>
    </Card>
  );
}

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<LoginSearchParams>;
}) {
  const params = await searchParams;

  const notice =
    params.message === "password-updated"
      ? "Password updated. Sign in with your new password."
      : undefined;

  const error =
    params.error === "link-invalid"
      ? "That link is invalid or has expired. Request a new one."
      : undefined;

  return (
    <LoginForm
      next={safeNextPath(params.next)}
      notice={notice}
      error={error}
    />
  );
}

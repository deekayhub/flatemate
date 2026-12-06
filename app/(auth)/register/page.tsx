import Link from "next/link";
import { Suspense } from "react";

import { RegisterForm } from "@/components/auth/register-form";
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

type RegisterSearchParams = {
  next?: string;
};

export default function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<RegisterSearchParams>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Create your account</CardTitle>
        <CardDescription>
          Join your flatmates and keep every shared expense in one place.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <Suspense
          fallback={
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          }
        >
          {isSupabaseConfigured() ? (
            <RegisterContent searchParams={searchParams} />
          ) : (
            <SetupNotice />
          )}
        </Suspense>
      </CardContent>

      <CardFooter className="justify-center text-sm text-muted-foreground">
        Already have an account?&nbsp;
        <Link href="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </CardFooter>
    </Card>
  );
}

async function RegisterContent({
  searchParams,
}: {
  searchParams: Promise<RegisterSearchParams>;
}) {
  const params = await searchParams;

  return <RegisterForm next={safeNextPath(params.next)} />;
}

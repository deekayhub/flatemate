import {
  KeyRound,
  LogOut,
  Mail,
  Palette,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AvatarUploader } from "@/components/settings/avatar-uploader";
import { PasswordForm } from "@/components/settings/password-form";
import { ProfileForm } from "@/components/settings/profile-form";
import { ThemePreference } from "@/components/settings/theme-preference";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { signOut } from "@/lib/auth/actions";
import { getCurrentProfile } from "@/lib/settings/dal";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  const current = await getCurrentProfile();

  if (!current) redirect("/login");

  return (
    <>
      <PageHeader
        title="Settings"
        description="Manage your profile, password and appearance."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserRound
                  className="size-4 text-muted-foreground"
                  aria-hidden
                />
                Profile
              </CardTitle>
              <CardDescription>
                Update the name and photo your flatmates see across rooms.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <AvatarUploader
                name={current.profile.full_name}
                avatarUrl={current.profile.avatar_url}
              />
              <Separator />
              <ProfileForm
                initialName={current.profile.full_name}
                email={current.user.email}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <KeyRound
                  className="size-4 text-muted-foreground"
                  aria-hidden
                />
                Password
              </CardTitle>
              <CardDescription>
                Confirm your current password, then choose a new one.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PasswordForm />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette
                  className="size-4 text-muted-foreground"
                  aria-hidden
                />
                Appearance
              </CardTitle>
              <CardDescription>
                Choose a theme for this browser. System follows your device.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ThemePreference />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="size-4 text-muted-foreground" aria-hidden />
                Account
              </CardTitle>
              <CardDescription>
                Your sign-in details and session for this browser.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Signed in as
                </p>
                <p className="mt-1 truncate text-sm font-medium">
                  {current.user.email || "No email on file"}
                </p>
              </div>

              <form action={signOut}>
                <Button type="submit" variant="outline" className="w-full">
                  <LogOut aria-hidden />
                  Sign out
                </Button>
              </form>

              <p className="text-xs text-muted-foreground">
                You can sign back in with your email and password at any time.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

function SettingsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-64" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Skeleton className="h-80 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
